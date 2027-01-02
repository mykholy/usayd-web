// Typed REST client for Educational Chat (CHAT_CONTRACT.md v0.1 / USYD-756, USYD-757).
// Uses same-origin Sanctum cookie credentials, X-XSRF-TOKEN on mutations, Idempotency-Key on writes,
// RFC 7807 error mapping, strict runtime schema validation, and zero mock data or PII exposure.
import type { Locale } from "../preferences/display";
import { mapFormProblem, type FormProblem } from "../forms/problem-errors";
import { readCsrfCookie } from "./browser-session";

export type ChatMessageType =
  | "text"
  | "voice"
  | "image"
  | "video"
  | "file"
  | "ayah_ref"
  | "recitation"
  | "homework"
  | "lesson_summary"
  | "system";

export type ChatReportReason =
  | "harassment"
  | "contact_sharing"
  | "inappropriate_content"
  | "safeguarding"
  | "spam"
  | "other";

export type ChatFilter = "all" | "unread" | "pinned";

export type ChatCapabilities = {
  can_send: boolean;
  can_report: boolean;
  can_edit: boolean;
  can_delete: boolean;
  can_send_media: boolean;
  can_send_audio: boolean;
  is_minor_supervised: boolean;
  read_only: boolean;
  quiet_hours_active: boolean;
  restriction_reason?: string | null;
};

export type ChatCounterpart = {
  id: string;
  role: "learner" | "teacher" | "admin" | "unknown";
  display_name: string;
};

export type ChatNextLesson = {
  booking_id: string;
  starts_at: string;
  ends_at: string | null;
  status: string;
  can_join: boolean;
};

export type ChatMessage = {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  client_id: string | null;
  seq: number;
  type: ChatMessageType;
  body: string | null;
  payload: Record<string, unknown> | null;
  reply_to_id: string | null;
  edited_at: string | null;
  deleted_at: string | null;
  sent_at: string;
  version: number;
};

export type ChatConversation = {
  id: string;
  assignment_id: string | null;
  status: string;
  last_seq: number;
  last_read_seq: number;
  unread_count: number;
  pinned: boolean;
  muted_until: string | null;
  counterpart: ChatCounterpart;
  last_message: ChatMessage | null;
  capabilities: ChatCapabilities;
  next_lesson: ChatNextLesson | null;
};

export type ChatListResponse<T> = {
  data: T[];
  meta?: {
    next_cursor?: string | number | null;
    has_more?: boolean;
  };
};

export type SendMessageInput = {
  client_id: string;
  type: "text" | "ayah_ref";
  body?: string;
  payload?: Record<string, unknown>;
  reply_to_id?: string | null;
};

export type UpdateConversationPreferencesInput = {
  pinned?: boolean;
  muted_until?: string | null;
  last_read_seq?: number;
};

export type ReportMessageInput = {
  reason: ChatReportReason;
  detail?: string;
};

export type ReportMessageResult = {
  report_id: string;
  status: string;
};

export class ChatApiError extends Error {
  readonly kind: "http" | "network" | "timeout" | "contract" | "csrf" | "validation";
  readonly status?: number;
  readonly code?: string;
  readonly problem?: FormProblem<string>;

  constructor(
    kind: "http" | "network" | "timeout" | "contract" | "csrf" | "validation",
    message: string,
    status?: number,
    code?: string,
    problem?: FormProblem<string>,
  ) {
    super(message);
    this.name = "ChatApiError";
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.problem = problem;
  }
}

const VALID_TYPES = new Set<string>([
  "text",
  "voice",
  "image",
  "video",
  "file",
  "ayah_ref",
  "recitation",
  "homework",
  "lesson_summary",
  "system",
]);

const DEFAULT_CAPABILITIES: ChatCapabilities = {
  can_send: false,
  can_report: true,
  can_edit: false,
  can_delete: false,
  can_send_media: false,
  can_send_audio: false,
  is_minor_supervised: false,
  read_only: true,
  quiet_hours_active: false,
  restriction_reason: null,
};

type Dict = Record<string, unknown>;
const rec = (v: unknown): v is Dict => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === "string";
const bool = (v: unknown): v is boolean => typeof v === "boolean";
const int = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v);
const idOf = (v: unknown): string | null =>
  str(v) && v.trim().length > 0 ? v.trim() : int(v) && v >= 0 ? String(v) : null;
const nstr = (v: unknown): string | null => (v == null ? null : str(v) ? v : null);

function seg(v: string): string {
  if (!str(v) || !v.trim() || v.length > 128 || /[\\/\s\u0000-\u001f]/.test(v) || v === "." || v === "..") {
    throw new Error("Invalid path segment");
  }
  return encodeURIComponent(v.trim());
}

export function createChatId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `chat-${crypto.randomUUID()}`;
  }
  throw new Error("Secure random UUID unavailable");
}

function assertIdempotencyKey(key: string): void {
  if (typeof key !== "string" || !/^[!-~]{8,128}$/.test(key)) {
    throw new Error("Invalid idempotency key");
  }
}

export function validateAyahRange(surah: number, fromAyah: number, toAyah: number): boolean {
  return int(surah) && surah >= 1 && surah <= 114 && int(fromAyah) && fromAyah >= 1 && int(toAyah) && toAyah >= fromAyah && toAyah <= 286;
}

export function parseChatMessage(raw: unknown): ChatMessage | null {
  if (!rec(raw)) return null;
  const id = idOf(raw.id);
  const conversation_id = idOf(raw.conversation_id ?? raw.conversationId);
  const seq = raw.seq;
  const type = raw.type;
  const sent_at = raw.sent_at ?? raw.sentAt ?? raw.created_at;
  if (!id || !conversation_id || !int(seq) || seq < 0 || !str(type) || !VALID_TYPES.has(type) || !str(sent_at)) {
    return null;
  }
  const senderRaw = raw.sender_id ?? raw.senderId;
  const sender_id = senderRaw == null ? null : idOf(senderRaw);
  const replyRaw = raw.reply_to_id ?? raw.replyToId;
  const reply_to_id = replyRaw == null ? null : idOf(replyRaw);
  const versionRaw = raw.version;
  const version = int(versionRaw) && versionRaw >= 1 ? versionRaw : 1;

  return {
    id,
    conversation_id,
    sender_id,
    client_id: nstr(raw.client_id ?? raw.clientId),
    seq,
    type: type as ChatMessageType,
    body: nstr(raw.body),
    payload: rec(raw.payload) ? raw.payload : null,
    reply_to_id,
    edited_at: nstr(raw.edited_at ?? raw.editedAt),
    deleted_at: nstr(raw.deleted_at ?? raw.deletedAt),
    sent_at,
    version,
  };
}

function parseCapabilities(raw: unknown): ChatCapabilities {
  if (!rec(raw)) return { ...DEFAULT_CAPABILITIES };
  const canSend = bool(raw.can_send) ? raw.can_send : false;
  return {
    can_send: canSend,
    can_report: bool(raw.can_report) ? raw.can_report : true,
    can_edit: bool(raw.can_edit) ? raw.can_edit : false,
    can_delete: bool(raw.can_delete) ? raw.can_delete : false,
    can_send_media: bool(raw.can_send_media) ? raw.can_send_media : false,
    can_send_audio: bool(raw.can_send_audio) ? raw.can_send_audio : false,
    is_minor_supervised: bool(raw.is_minor_supervised) ? raw.is_minor_supervised : false,
    read_only: bool(raw.read_only) ? raw.read_only : !canSend,
    quiet_hours_active: bool(raw.quiet_hours_active) ? raw.quiet_hours_active : false,
    restriction_reason: nstr(raw.restriction_reason),
  };
}

function parseCounterpart(raw: unknown, fallbackLabel: string): ChatCounterpart {
  if (!rec(raw)) {
    return { id: "unknown", role: "unknown", display_name: fallbackLabel };
  }
  const roleVal = raw.role;
  const role: ChatCounterpart["role"] =
    roleVal === "learner" || roleVal === "teacher" || roleVal === "admin" ? roleVal : "unknown";
  // Privacy: never surface email or phone fields even if accidentally present.
  const display =
    str(raw.display_name) && raw.display_name.trim()
      ? raw.display_name.trim()
      : str(raw.display_label) && raw.display_label.trim()
        ? raw.display_label.trim()
        : fallbackLabel;
  return {
    id: idOf(raw.id) ?? "unknown",
    role,
    display_name: display,
  };
}

export function parseChatConversation(raw: unknown, fallbackLabel = "Participant"): ChatConversation | null {
  if (!rec(raw)) return null;
  const id = idOf(raw.id);
  if (!id) return null;
  const last_seq = int(raw.last_seq) && raw.last_seq >= 0 ? raw.last_seq : 0;
  const last_read_seq = int(raw.last_read_seq) && raw.last_read_seq >= 0 ? raw.last_read_seq : 0;
  const unread_count = int(raw.unread_count) && raw.unread_count >= 0 ? raw.unread_count : 0;
  const lastMsg = raw.last_message == null ? null : parseChatMessage(raw.last_message);
  const status = str(raw.status) ? raw.status : "active";

  let next_lesson: ChatNextLesson | null = null;
  if (rec(raw.next_lesson)) {
    const lid = idOf(raw.next_lesson.booking_id ?? raw.next_lesson.id);
    const lstart = raw.next_lesson.starts_at;
    if (lid && str(lstart)) {
      const lstatus = str(raw.next_lesson.status) ? raw.next_lesson.status : "confirmed";
      const explicitJoin = bool(raw.next_lesson.can_join) ? raw.next_lesson.can_join : lstatus === "confirmed";
      next_lesson = {
        booking_id: lid,
        starts_at: lstart,
        ends_at: nstr(raw.next_lesson.ends_at),
        status: lstatus,
        can_join: explicitJoin && lstatus !== "cancelled" && lstatus !== "completed",
      };
    }
  }

  const capabilities = parseCapabilities(raw.capabilities);
  if (status === "read_only" || status === "archived") {
    capabilities.can_send = false;
    capabilities.read_only = true;
  }

  return {
    id,
    assignment_id: raw.assignment_id == null ? null : idOf(raw.assignment_id),
    status,
    last_seq,
    last_read_seq,
    unread_count,
    pinned: bool(raw.pinned) ? raw.pinned : raw.pinned_at != null,
    muted_until: nstr(raw.muted_until ?? raw.mute_until),
    counterpart: parseCounterpart(raw.counterpart, fallbackLabel),
    last_message: lastMsg,
    capabilities,
    next_lesson,
  };
}

function resolveBase(input?: string) {
  const raw =
    input ??
    (typeof process !== "undefined" ? process.env.NEXT_PUBLIC_API_BASE_URL : undefined) ??
    (typeof window !== "undefined" ? window.location.origin : "");
  const u = new URL(raw);
  const loop = ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname);
  if ((u.protocol !== "https:" && !(u.protocol === "http:" && loop)) || u.username || u.password || u.search || u.hash) {
    throw new Error("Invalid API base URL");
  }
  return {
    base: u.origin + (u.pathname === "/" ? "" : u.pathname.replace(/\/+$/, "")),
    same: typeof window !== "undefined" && u.origin === window.location.origin,
  };
}

const errText = {
  ar: {
    csrf: "تعذر التحقق من رمز الحماية.",
    net: "تعذر الاتصال بالخادم.",
    to: "انتهت مهلة الطلب.",
    bad: "استجابة غير متوقعة من الخادم.",
    participant: "مشارك",
  },
  en: {
    csrf: "Security token verification failed.",
    net: "Could not reach the server.",
    to: "Request timed out.",
    bad: "Unexpected server response.",
    participant: "Participant",
  },
} as const;

export type ChatClientOptions = {
  locale: Locale;
  baseUrl?: string;
  fetcher?: typeof fetch;
  timeoutMs?: number;
  getCsrfToken?: () => string;
};

export function createChatClient(opts: ChatClientOptions) {
  const { locale } = opts;
  const { base, same } = resolveBase(opts.baseUrl);
  const fetcher = opts.fetcher ?? fetch;
  const timeoutMs = opts.timeoutMs ?? 10000;
  if (!int(timeoutMs) || timeoutMs < 1 || timeoutMs > 30000) {
    throw new Error("Invalid timeout");
  }
  const csrf =
    opts.getCsrfToken ??
    (() => {
      if (typeof document === "undefined") {
        throw new ChatApiError("csrf", errText[locale].csrf, 419);
      }
      return readCsrfCookie(document.cookie);
    });

  async function req<T>(
    method: "GET" | "POST" | "PATCH",
    path: string,
    parse: (p: unknown) => T | null,
    o?: { body?: Dict; key?: string; fields?: readonly string[] },
  ): Promise<T> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "Accept-Language": locale,
    };
    if (method !== "GET") {
      try {
        headers["X-XSRF-TOKEN"] = csrf();
      } catch {
        throw new ChatApiError("csrf", errText[locale].csrf, 419);
      }
      headers["Content-Type"] = "application/json";
    }
    if (o?.key !== undefined) {
      assertIdempotencyKey(o.key);
      headers["Idempotency-Key"] = o.key;
    }

    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const r = await fetcher(base + path, {
        method,
        headers,
        ...(o?.body ? { body: JSON.stringify(o.body) } : {}),
        credentials: "include",
        mode: same ? "same-origin" : "cors",
        cache: "no-store",
        redirect: "error",
        signal: ac.signal,
      });
      const ct = r.headers.get("content-type");
      const media = ct?.split(";")[0].trim().toLowerCase() ?? "";
      if (!r.ok) {
        const raw: unknown =
          media === "application/problem+json" || media === "application/json"
            ? await r.json().catch(() => null)
            : null;
        const prob = mapFormProblem(r.status, ct, raw, o?.fields ?? [], locale);
        const code =
          rec(raw) && str(raw.code) && /^[A-Z][A-Z0-9_]{0,79}$/.test(raw.code)
            ? raw.code
            : undefined;
        throw new ChatApiError(
          r.status === 419 ? "csrf" : "http",
          r.status === 419 ? errText[locale].csrf : prob.message,
          r.status,
          code,
          prob,
        );
      }
      if (media !== "application/json") {
        throw new ChatApiError("contract", errText[locale].bad, r.status);
      }
      const json: unknown = await r.json().catch(() => {
        throw new ChatApiError("contract", errText[locale].bad, r.status);
      });
      const parsed = parse(json);
      if (parsed === null) {
        throw new ChatApiError("contract", errText[locale].bad, r.status);
      }
      return parsed;
    } catch (e) {
      if (e instanceof ChatApiError) throw e;
      throw new ChatApiError(
        ac.signal.aborted ? "timeout" : "network",
        ac.signal.aborted ? errText[locale].to : errText[locale].net,
      );
    } finally {
      clearTimeout(timer);
    }
  }

  const parseMeta = (p: unknown): ChatListResponse<never>["meta"] => {
    if (!rec(p) || !rec(p.meta)) return undefined;
    const m = p.meta;
    const nc = m.next_cursor;
    return {
      next_cursor: nc === null || str(nc) || int(nc) ? nc : undefined,
      has_more: bool(m.has_more) ? m.has_more : undefined,
    };
  };

  return {
    createConversation(assignmentId: number, idempotencyKey: string) {
      assertIdempotencyKey(idempotencyKey);
      return req(
        "POST",
        "/api/v1/conversations",
        (p) => (rec(p) ? parseChatConversation(p.data, errText[locale].participant) : null),
        {
          body: { assignment_id: assignmentId },
          key: idempotencyKey,
          fields: ["assignment_id"],
        },
      );
    },

    listConversations(q?: { filter?: ChatFilter; search?: string; cursor?: string; limit?: number }) {
      const u = new URLSearchParams();
      if (q?.filter && q.filter !== "all") u.set("filter", q.filter);
      if (q?.search?.trim()) u.set("search", q.search.trim());
      if (q?.cursor) u.set("cursor", q.cursor);
      if (q?.limit && int(q.limit)) u.set("limit", String(q.limit));
      const qs = u.size ? `?${u}` : "";
      return req("GET", `/api/v1/conversations${qs}`, (p) => {
        if (!rec(p) || !Array.isArray(p.data)) return null;
        const rows = p.data.map((item) => parseChatConversation(item, errText[locale].participant));
        if (!rows.every((x): x is ChatConversation => x !== null)) return null;
        const meta = parseMeta(p);
        return meta ? { data: rows, meta } : { data: rows };
      });
    },

    listMessages(conversationId: string, q?: { before_seq?: number; after_seq?: number; limit?: number }) {
      const u = new URLSearchParams();
      if (q?.before_seq !== undefined && int(q.before_seq)) u.set("before_seq", String(q.before_seq));
      if (q?.after_seq !== undefined && int(q.after_seq)) u.set("after_seq", String(q.after_seq));
      if (q?.limit !== undefined && int(q.limit)) u.set("limit", String(q.limit));
      const qs = u.size ? `?${u}` : "";
      return req("GET", `/api/v1/conversations/${seg(conversationId)}/messages${qs}`, (p) => {
        if (!rec(p) || !Array.isArray(p.data)) return null;
        const rows = p.data.map(parseChatMessage);
        if (!rows.every((x): x is ChatMessage => x !== null)) return null;
        const meta = parseMeta(p);
        return meta ? { data: rows, meta } : { data: rows };
      });
    },

    sendMessage(conversationId: string, input: SendMessageInput, idempotencyKey: string) {
      assertIdempotencyKey(idempotencyKey);
      return req(
        "POST",
        `/api/v1/conversations/${seg(conversationId)}/messages`,
        (p) => (rec(p) ? parseChatMessage(p.data) : null),
        {
          body: {
            client_id: input.client_id,
            type: input.type,
            ...(input.body !== undefined ? { body: input.body } : {}),
            ...(input.payload !== undefined ? { payload: input.payload } : {}),
            ...(input.reply_to_id
              ? { reply_to_id: /^\d+$/.test(input.reply_to_id) ? Number(input.reply_to_id) : input.reply_to_id }
              : {}),
          },
          key: idempotencyKey,
          fields: ["body", "type", "payload", "reply_to_id", "client_id"],
        },
      );
    },

    updatePreferences(conversationId: string, input: UpdateConversationPreferencesInput) {
      return req(
        "PATCH",
        `/api/v1/conversations/${seg(conversationId)}/preferences`,
        (p) => (rec(p) ? parseChatConversation(p.data, errText[locale].participant) : null),
        {
          body: {
            ...(input.pinned !== undefined ? { pinned: input.pinned } : {}),
            ...(input.muted_until !== undefined ? { muted_until: input.muted_until } : {}),
            ...(input.last_read_seq !== undefined ? { last_read_seq: input.last_read_seq } : {}),
          },
          fields: ["pinned", "muted_until", "last_read_seq"],
        },
      );
    },

    reportMessage(messageId: string, input: ReportMessageInput) {
      return req(
        "POST",
        `/api/v1/messages/${seg(messageId)}/report`,
        (p) => {
          if (!rec(p) || !rec(p.data)) return null;
          const report_id = idOf(p.data.report_id ?? p.data.id);
          const status = str(p.data.status) ? p.data.status : "received";
          return report_id ? { report_id, status } : null;
        },
        {
          body: {
            reason: input.reason,
            ...(input.detail?.trim() ? { detail: input.detail.trim() } : {}),
          },
          fields: ["reason", "detail"],
        },
      );
    },
  };
}
