// Typed client for OpenAPI 0.18.0 teacher discovery and availability endpoints.
// Cookie credentials, Accept-Language, RFC 7807 problem handling, runtime validation.

export type Teacher = {
  id: number;
  display_name_ar: string;
  display_name_en: string;
  bio_ar: string | null;
  bio_en: string | null;
  languages: string[];
  is_verified: boolean;
};

export type AvailableSlot = {
  id: number | string;
  teacher_id: number | string;
  program_id: number | string | null;
  starts_at: string;
  ends_at: string;
  status: string;
  display_timezone?: string;
  starts_at_local?: string;
  ends_at_local?: string;
};

export type TimezoneInfo = {
  id: string;
  city_label_en: string;
  city_label_ar?: string;
  utc_offset_now: string;
};

export type ListTeachersQuery = {
  language?: string;
  q?: string;
  page?: number;
  per_page?: number;
};

export type AvailabilityQuery = {
  from?: string;
  to?: string;
  timezone?: string;
  program_id?: number;
  limit?: number;
};

type Dict = Record<string, unknown>;

export class TeachersApiError extends Error {
  constructor(
    public readonly kind: "http" | "network" | "timeout" | "contract",
    message: string,
    public readonly status?: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "TeachersApiError";
  }
}

const rec = (v: unknown): v is Dict => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === "string";
const numOrStr = (v: unknown): number | string | null => typeof v === "number" || typeof v === "string" ? v : null;

function parseSlot(v: unknown): AvailableSlot | null {
  if (!rec(v)) return null;
  const id = numOrStr(v.id);
  const teacher_id = numOrStr(v.teacher_id);
  const starts_at = str(v.starts_at) ? v.starts_at : null;
  const ends_at = str(v.ends_at) ? v.ends_at : null;
  const status = str(v.status) ? v.status : "open";
  if (id === null || teacher_id === null || !starts_at || !ends_at) return null;
  return {
    id,
    teacher_id,
    program_id: numOrStr(v.program_id),
    starts_at,
    ends_at,
    status,
    ...(str(v.display_timezone) ? { display_timezone: v.display_timezone } : {}),
    ...(str(v.starts_at_local) ? { starts_at_local: v.starts_at_local } : {}),
    ...(str(v.ends_at_local) ? { ends_at_local: v.ends_at_local } : {}),
  };
}

function resolveBase(input?: string) {
  const raw = input ?? (typeof process !== "undefined" ? process.env.NEXT_PUBLIC_API_BASE_URL : undefined) ?? (typeof window !== "undefined" ? window.location.origin : "");
  const u = new URL(raw), loop = ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname);
  if ((u.protocol !== "https:" && !(u.protocol === "http:" && loop)) || u.username || u.password || u.search || u.hash) throw new Error("Invalid API base URL");
  return { base: u.origin + (u.pathname === "/" ? "" : u.pathname.replace(/\/+$/, "")), same: typeof window !== "undefined" && u.origin === window.location.origin };
}

export function createTeachersClient(opts: { locale: string; baseUrl?: string; fetcher?: typeof fetch; timeoutMs?: number }) {
  const locale = opts.locale;
  const { base, same } = resolveBase(opts.baseUrl);
  const fetcher = opts.fetcher ?? fetch;
  const timeoutMs = opts.timeoutMs ?? 10000;

  async function req<T>(method: "GET", path: string, parse: (v: unknown) => T | null, token?: string): Promise<T> {
    const headers: Record<string, string> = { Accept: "application/json", "Accept-Language": locale };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const ac = new AbortController();
    const tm = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const res = await fetcher(base + path, {
        method,
        headers,
        credentials: "include",
        mode: same ? "same-origin" : "cors",
        cache: "no-store",
        redirect: "error",
        signal: ac.signal,
      });
      const ct = res.headers.get("content-type"), media = ct?.split(";")[0].trim().toLowerCase() ?? "";
      if (!res.ok) {
        let code: string | undefined;
        if (media === "application/problem+json" || media === "application/json") {
          const raw: unknown = await res.json().catch(() => null);
          if (rec(raw) && str(raw.code)) code = raw.code;
        }
        throw new TeachersApiError("http", `API error ${res.status}`, res.status, code);
      }
      if (media !== "application/json") throw new TeachersApiError("contract", "Invalid content type");
      const json = await res.json().catch(() => { throw new TeachersApiError("contract", "Invalid JSON"); });
      const parsed = parse(json);
      if (parsed === null) throw new TeachersApiError("contract", "Contract validation failed");
      return parsed;
    } catch (e) {
      if (e instanceof TeachersApiError) throw e;
      throw new TeachersApiError(ac.signal.aborted ? "timeout" : "network", ac.signal.aborted ? "Timeout" : "Network error");
    } finally {
      clearTimeout(tm);
    }
  }

  const qs = (p?: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(p ?? {})) {
      if (v !== undefined && v !== null && v !== "") u.set(k, String(v));
    }
    return u.size ? `?${u}` : "";
  };

  return {
    async listTeachers(q?: ListTeachersQuery): Promise<{ data: Teacher[]; meta?: Record<string, unknown> }> {
      return req("GET", `/api/v1/teachers${qs(q)}`, (p) => {
        if (!rec(p) || !Array.isArray(p.data)) return null;
        return p as { data: Teacher[]; meta?: Record<string, unknown> };
      });
    },
    async listTeacherAvailability(teacherId: string, q?: AvailabilityQuery, token?: string): Promise<{ data: AvailableSlot[] }> {
      return req("GET", `/api/v1/teachers/${encodeURIComponent(teacherId)}/availability${qs(q)}`, (p) => {
        if (!rec(p) || !Array.isArray(p.data)) return null;
        const slots = p.data.map(parseSlot);
        if (!slots.every((s): s is AvailableSlot => s !== null)) return null;
        return { data: slots, ...(rec(p.meta) ? { meta: p.meta } : {}) };
      }, token);
    },
    async listTimezones(q?: { search?: string; country?: string }): Promise<TimezoneInfo[]> {
      return req("GET", `/api/v1/public/timezones${qs(q)}`, (p) => {
        if (!rec(p) || !Array.isArray(p.data)) return null;
        return p.data as TimezoneInfo[];
      });
    },
  };
}
