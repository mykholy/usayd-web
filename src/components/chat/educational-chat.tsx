"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Alert,
  Button,
  LoadingSkeleton,
  StatePanel,
  StatusChip,
  TextAreaField,
  TextField,
} from "@/components/ui/primitives";
import { createBrowserSessionClient } from "@/lib/api/browser-session";
import {
  ChatApiError,
  createChatClient,
  createChatId,
  validateAyahRange,
  type ChatConversation,
  type ChatFilter,
  type ChatMessage,
} from "@/lib/api/chat-client";
import type { Locale } from "@/lib/preferences/display";
import { formatLocalDateTime, resolveUserTimezone } from "@/lib/preferences/timezone";
import { getChatCopy } from "./chat-copy";
import { ChatMessageBubble } from "./chat-message-bubble";
import { ChatReportDialog } from "./chat-report-dialog";

type InboxLoad =
  | { kind: "loading" }
  | { kind: "ready"; conversations: ChatConversation[] }
  | { kind: "unavailable"; message: string }
  | { kind: "denied"; status: number; message: string }
  | { kind: "error"; message: string };

type ThreadLoad =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ready"; messages: ChatMessage[]; hasMore: boolean; nextCursor: number | null }
  | { kind: "error"; message: string };

export function EducationalChat({
  role,
  locale,
  timezone,
}: {
  role: "learner" | "teacher";
  locale: Locale;
  timezone?: string;
}) {
  const c = getChatCopy(locale);
  const [userId, setUserId] = useState<string | null>(null);
  const [userTz, setUserTz] = useState<string>(() => resolveUserTimezone(timezone));
  const [nowMs] = useState<number>(() => Date.now());
  const [filter, setFilter] = useState<ChatFilter>("all");
  const [search, setSearch] = useState("");
  const [inboxTick, setInboxTick] = useState(0);
  const [inbox, setInbox] = useState<InboxLoad>({ kind: "loading" });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [threadTick, setThreadTick] = useState(0);
  const [thread, setThread] = useState<ThreadLoad>({ kind: "idle" });
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [mode, setMode] = useState<"text" | "ayah_ref">("text");
  const [draft, setDraft] = useState("");
  const [surah, setSurah] = useState("1");
  const [fromAyah, setFromAyah] = useState("1");
  const [toAyah, setToAyah] = useState("7");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [busySend, setBusySend] = useState(false);
  const [busyPref, setBusyPref] = useState(false);
  const [newAssignmentId, setNewAssignmentId] = useState("");
  const [busyCreate, setBusyCreate] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "warn" | "err"; message: string } | null>(null);

  const isOffline = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener("offline", onStoreChange);
      window.addEventListener("online", onStoreChange);
      return () => {
        window.removeEventListener("offline", onStoreChange);
        window.removeEventListener("online", onStoreChange);
      };
    },
    () => !navigator.onLine,
    () => false,
  );

  // Discover current user id & timezone safely on mount.
  useEffect(() => {
    let active = true;
    const profilePromise = (() => {
      try {
        return createBrowserSessionClient({ locale }).profile();
      } catch {
        return Promise.resolve(null);
      }
    })();
    void profilePromise.then(
      (profile) => {
        if (!active || !profile) return;
        setUserId(profile.id);
        setUserTz(resolveUserTimezone(profile.timezone));
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [locale]);

  // Fetch conversations inbox from real REST API.
  useEffect(() => {
    let active = true;
    const cl = createChatClient({ locale });
    void cl.listConversations({ filter, search: search.trim() || undefined, limit: 30 }).then(
      (res) => {
        if (!active) return;
        setInbox({ kind: "ready", conversations: res.data });
        setSelectedId((cur) => {
          if (cur && res.data.some((conv) => conv.id === cur)) return cur;
          return res.data[0]?.id ?? null;
        });
      },
      (err: unknown) => {
        if (!active) return;
        if (err instanceof ChatApiError) {
          if (err.code === "CHAT_DISABLED" || err.status === 404 || err.status === 503) {
            setInbox({ kind: "unavailable", message: err.message });
            return;
          }
          if (err.status === 401 || err.status === 403) {
            setInbox({ kind: "denied", status: err.status, message: err.message });
            return;
          }
          setInbox({ kind: "error", message: err.message });
          return;
        }
        setInbox({ kind: "error", message: c.unavailableBody });
      },
    );
    return () => {
      active = false;
    };
  }, [locale, filter, search, inboxTick, c.unavailableBody]);

  // Fetch messages for the selected conversation.
  useEffect(() => {
    if (!selectedId) {
      return;
    }
    let active = true;
    const cl = createChatClient({ locale });
    void cl.listMessages(selectedId, { limit: 50 }).then(
      (res) => {
        if (!active) return;
        const sorted = [...res.data].sort((a, b) => a.seq - b.seq);
        const nextCursor =
          typeof res.meta?.next_cursor === "number" ? res.meta.next_cursor : null;
        setThread({
          kind: "ready",
          messages: sorted,
          hasMore: Boolean(res.meta?.has_more),
          nextCursor,
        });
      },
      (err: unknown) => {
        if (!active) return;
        setThread({
          kind: "error",
          message: err instanceof Error ? err.message : c.unavailableBody,
        });
      },
    );
    return () => {
      active = false;
    };
  }, [locale, selectedId, threadTick, c.unavailableBody]);

  const selectedConv =
    inbox.kind === "ready"
      ? inbox.conversations.find((conv) => conv.id === selectedId) ?? null
      : null;

  function triggerInboxReload() {
    setInbox({ kind: "loading" });
    setFeedback(null);
    setInboxTick((k) => k + 1);
  }

  function selectConversation(id: string) {
    setMobileThreadOpen(true);
    setReplyTo(null);
    setFeedback(null);
    if (id !== selectedId) {
      setSelectedId(id);
      setThread({ kind: "loading" });
    }
  }

  async function handleLoadOlder() {
    if (!selectedId || thread.kind !== "ready" || thread.messages.length === 0) return;
    const earliestSeq = thread.nextCursor ?? thread.messages[0].seq;
    setLoadingOlder(true);
    setFeedback(null);
    try {
      const res = await createChatClient({ locale }).listMessages(selectedId, {
        before_seq: earliestSeq,
        limit: 50,
      });
      setThread((cur) => {
        if (cur.kind !== "ready") return cur;
        const seen = new Set(cur.messages.map((m) => m.id));
        const merged = [...res.data.filter((m) => !seen.has(m.id)), ...cur.messages].sort(
          (a, b) => a.seq - b.seq,
        );
        return {
          kind: "ready",
          messages: merged,
          hasMore: Boolean(res.meta?.has_more),
          nextCursor: typeof res.meta?.next_cursor === "number" ? res.meta.next_cursor : null,
        };
      });
    } catch (err) {
      setFeedback({ tone: "err", message: err instanceof Error ? err.message : c.unavailableBody });
    } finally {
      setLoadingOlder(false);
    }
  }

  async function handleSend() {
    if (!selectedConv || !selectedConv.capabilities.can_send || isOffline) return;
    setFeedback(null);

    let input: Parameters<ReturnType<typeof createChatClient>["sendMessage"]>[1];
    if (mode === "ayah_ref") {
      const s = Number(surah);
      const f = Number(fromAyah);
      const t = Number(toAyah);
      if (!validateAyahRange(s, f, t)) {
        setFeedback({ tone: "warn", message: c.ayahInvalid });
        return;
      }
      input = {
        client_id: createChatId(),
        type: "ayah_ref",
        body: draft.trim() || undefined,
        payload: { surah: s, from_ayah: f, to_ayah: t },
        reply_to_id: replyTo?.id ?? null,
      };
    } else {
      const body = draft.trim();
      if (!body) {
        setFeedback({ tone: "warn", message: c.sendEmpty });
        return;
      }
      input = {
        client_id: createChatId(),
        type: "text",
        body,
        reply_to_id: replyTo?.id ?? null,
      };
    }

    setBusySend(true);
    try {
      const created = await createChatClient({ locale }).sendMessage(
        selectedConv.id,
        input,
        createChatId(),
      );
      setThread((cur) => {
        if (cur.kind !== "ready") {
          return { kind: "ready", messages: [created], hasMore: false, nextCursor: null };
        }
        if (cur.messages.some((m) => m.id === created.id)) return cur;
        return {
          ...cur,
          messages: [...cur.messages, created].sort((a, b) => a.seq - b.seq),
        };
      });
      setInbox((cur) =>
        cur.kind !== "ready"
          ? cur
          : {
              ...cur,
              conversations: cur.conversations.map((conv) =>
                conv.id === selectedConv.id
                  ? { ...conv, last_seq: Math.max(conv.last_seq, created.seq), last_message: created }
                  : conv,
              ),
            },
      );
      setDraft("");
      setReplyTo(null);
    } catch (err) {
      setFeedback({ tone: "err", message: err instanceof Error ? err.message : c.unavailableBody });
    } finally {
      setBusySend(false);
    }
  }

  async function updateConvPrefs(
    patch: Parameters<ReturnType<typeof createChatClient>["updatePreferences"]>[1],
  ) {
    if (!selectedConv || isOffline) return;
    setBusyPref(true);
    setFeedback(null);
    try {
      const updated = await createChatClient({ locale }).updatePreferences(selectedConv.id, patch);
      setInbox((cur) =>
        cur.kind !== "ready"
          ? cur
          : {
              ...cur,
              conversations: cur.conversations.map((conv) =>
                conv.id === updated.id ? updated : conv,
              ),
            },
      );
    } catch (err) {
      setFeedback({ tone: "err", message: err instanceof Error ? err.message : c.unavailableBody });
    } finally {
      setBusyPref(false);
    }
  }

  const canSend = Boolean(selectedConv?.capabilities.can_send) && !isOffline;
  const mutedActive = Boolean(
    selectedConv?.muted_until && Date.parse(selectedConv.muted_until) > nowMs,
  );

  return (
    <div className="u-chat-page">
      <header className="u-chat-header">
        <div className="u-chat-header-copy">
          <h1 className="u-h1">{c.pageTitle}</h1>
          <p className="u-bs u-muted">{c.pageSub}</p>
        </div>
        <div className="u-row">
          <StatusChip tone="brand" icon="●">
            {c.safetyBadge}
          </StatusChip>
          <Button variant="secondary" onClick={triggerInboxReload}>
            {c.reload}
          </Button>
        </div>
      </header>

      {isOffline && <Alert tone="warn" title={c.offlineBanner} icon="!" />}
      {feedback && (
        <Alert tone={feedback.tone} title={feedback.message} icon={feedback.tone === "ok" ? "✓" : "!"} />
      )}

      {inbox.kind === "loading" && <LoadingSkeleton label={c.loadingInbox} />}

      {inbox.kind === "unavailable" && (
        <StatePanel
          title={c.unavailableTitle}
          icon="●"
          action={
            <Button variant="secondary" onClick={triggerInboxReload}>
              {c.retry}
            </Button>
          }
        >
          <p style={{ margin: 0 }}>{c.unavailableBody}</p>
        </StatePanel>
      )}

      {inbox.kind === "denied" && (
        <StatePanel
          title={c.deniedTitle}
          icon="!"
          error={inbox.status === 403}
          action={
            inbox.status === 401 ? (
              <Link className="u-btn p" href="/login">
                {c.signInCta}
              </Link>
            ) : undefined
          }
        >
          <p style={{ margin: 0 }}>{inbox.message || c.deniedBody}</p>
        </StatePanel>
      )}

      {inbox.kind === "error" && (
        <StatePanel
          title={inbox.message}
          icon="!"
          error
          action={
            <Button variant="secondary" onClick={triggerInboxReload}>
              {c.retry}
            </Button>
          }
        >
          <p style={{ margin: 0 }}>{c.unavailableBody}</p>
        </StatePanel>
      )}

      {inbox.kind === "ready" && (
        <div className={`u-chat-shell${mobileThreadOpen && selectedConv ? " thread-open" : ""}`}>
          <section className="u-chat-inbox" aria-label={c.inboxHeading}>
            <div className="u-chat-inbox-head">
              <h2 className="u-h3" style={{ margin: 0 }}>
                {c.inboxHeading}
              </h2>
              <TextField
                label={c.searchLabel}
                placeholder={c.searchPlaceholder}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <div className="u-chat-filters" role="group" aria-label={c.filterLabel}>
                {(["all", "unread", "pinned"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    className="u-chat-filter-btn"
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                  >
                    {c.filters[f]}
                  </button>
                ))}
              </div>
              <form
                style={{ display: "flex", gap: 6, marginTop: 8, alignItems: "flex-end" }}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const parsedId = Number(newAssignmentId.trim());
                  if (!Number.isInteger(parsedId) || parsedId < 1 || busyCreate) return;
                  setBusyCreate(true);
                  setFeedback(null);
                  try {
                    const key = `conv-${parsedId}-${Date.now()}`;
                    const conv = await createChatClient({ locale }).createConversation(parsedId, key);
                    setNewAssignmentId("");
                    setInbox((cur) => cur.kind === "ready"
                      ? { kind: "ready", conversations: [conv, ...cur.conversations.filter((item) => item.id !== conv.id)] }
                      : { kind: "ready", conversations: [conv] });
                    setSelectedId(conv.id);
                  } catch (err: unknown) {
                    const msg = err instanceof ChatApiError ? err.message : (locale === "ar" ? "تعذر بدء المحادثة." : "Unable to start conversation.");
                    setFeedback({ tone: "err", message: msg });
                  } finally {
                    setBusyCreate(false);
                  }
                }}
              >
                <div style={{ flex: 1 }}>
                  <TextField
                    label={locale === "ar" ? "رقم الحجز" : "Assignment ID"}
                    placeholder="1"
                    type="number"
                    min={1}
                    value={newAssignmentId}
                    onChange={(e) => setNewAssignmentId(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="secondary" busy={busyCreate} disabled={!newAssignmentId.trim()}>
                  {locale === "ar" ? "بدء" : "Start"}
                </Button>
              </form>
            </div>

            {inbox.conversations.length === 0 ? (
              <div className="u-chat-empty-pane">
                <div className="u-col" style={{ textAlign: "center" }}>
                  <p className="u-t">{c.emptyInboxTitle}</p>
                  <p className="u-bs u-muted">{c.emptyInboxBody}</p>
                </div>
              </div>
            ) : (
              <ul className="u-chat-conv-list">
                {inbox.conversations.map((conv) => (
                  <li key={conv.id}>
                    <button
                      type="button"
                      className="u-chat-conv-btn"
                      aria-current={conv.id === selectedId ? "true" : undefined}
                      onClick={() => selectConversation(conv.id)}
                    >
                      <div className="u-chat-conv-top">
                        <strong>{conv.counterpart.display_name}</strong>
                        {conv.unread_count > 0 && (
                          <span className="u-chat-unread-badge" aria-label={`${conv.unread_count} ${c.unreadTag}`}>
                            {conv.unread_count}
                          </span>
                        )}
                      </div>
                      <div className="u-row" style={{ gap: 6 }}>
                        <span className="u-cap">{c.roleLabels[conv.counterpart.role]}</span>
                        {conv.pinned && <span className="u-chip warn">{c.pinnedTag}</span>}
                        {conv.muted_until && Date.parse(conv.muted_until) > nowMs && (
                          <span className="u-chip lock">{c.mutedTag}</span>
                        )}
                      </div>
                      <p className="u-chat-conv-preview" dir="auto">
                        {conv.last_message?.deleted_at
                          ? c.deletedText
                          : conv.last_message?.type === "ayah_ref"
                            ? c.ayahRefTitle
                            : conv.last_message?.body ?? c.emptyThread}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="u-chat-thread" aria-label={selectedConv?.counterpart.display_name ?? c.pageTitle}>
            {!selectedConv ? (
              <div className="u-chat-empty-pane">
                <p className="u-bs u-muted">{c.selectPrompt}</p>
              </div>
            ) : (
              <>
                <div className="u-chat-thread-head">
                  <div className="u-chat-thread-title">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="u-chat-back-btn"
                      onClick={() => setMobileThreadOpen(false)}
                    >
                      {c.backToInbox}
                    </Button>
                    <div>
                      <h2 className="u-h3" style={{ margin: 0 }}>
                        {selectedConv.counterpart.display_name}
                      </h2>
                      <p className="u-cap" style={{ margin: 0 }}>
                        {c.roleLabels[selectedConv.counterpart.role]}
                        {selectedConv.next_lesson && (
                          <>
                            {" · "}
                            {c.nextLesson}:{" "}
                            <bdi>{formatLocalDateTime(selectedConv.next_lesson.starts_at, locale, userTz)}</bdi>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="u-chat-thread-actions">
                    {selectedConv.next_lesson?.can_join && (
                      <Link
                        className="u-btn sm a"
                        href={`/classroom/${encodeURIComponent(selectedConv.next_lesson.booking_id)}`}
                      >
                        {c.joinLesson}
                      </Link>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyPref || isOffline}
                      onClick={() => void updateConvPrefs({ pinned: !selectedConv.pinned })}
                    >
                      {selectedConv.pinned ? c.unpin : c.pin}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyPref || isOffline}
                      onClick={() =>
                        void updateConvPrefs({
                          muted_until: mutedActive
                            ? null
                            : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
                        })
                      }
                    >
                      {mutedActive ? c.unmute : c.mute}
                    </Button>
                    {selectedConv.unread_count > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busyPref || isOffline}
                        onClick={() =>
                          void updateConvPrefs({ last_read_seq: selectedConv.last_seq })
                        }
                      >
                        {c.markRead}
                      </Button>
                    )}
                  </div>
                </div>

                {/* CHAT-005 Capability & Safeguarding Banners */}
                <div className="u-chat-caps">
                  {selectedConv.capabilities.is_minor_supervised && (
                    <Alert tone="lock" title={c.capMinorBlocked} icon="!" />
                  )}
                  {selectedConv.capabilities.read_only && !selectedConv.capabilities.is_minor_supervised && (
                    <Alert tone="info" title={c.capReadOnly} icon="●" />
                  )}
                  {selectedConv.capabilities.quiet_hours_active && (
                    <Alert tone="warn" title={c.capQuietHours} icon="!" />
                  )}
                  {!selectedConv.capabilities.can_send_media && (
                    <p className="u-cap" style={{ margin: 0 }}>
                      {c.capNoMedia}
                    </p>
                  )}
                </div>

                {/* Messages List */}
                <div className="u-chat-messages" role="log" aria-live="polite" aria-label={c.pageTitle}>
                  {thread.kind === "loading" && <LoadingSkeleton label={c.loadingThread} />}
                  {thread.kind === "error" && (
                    <Alert tone="err" title={thread.message} icon="!">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setThread({ kind: "loading" });
                          setThreadTick((k) => k + 1);
                        }}
                      >
                        {c.retry}
                      </Button>
                    </Alert>
                  )}
                  {thread.kind === "ready" && (
                    <>
                      {thread.hasMore && (
                        <div style={{ alignSelf: "center" }}>
                          <Button
                            variant="ghost"
                            size="sm"
                            busy={loadingOlder}
                            onClick={() => void handleLoadOlder()}
                          >
                            {c.loadOlder}
                          </Button>
                        </div>
                      )}
                      {thread.messages.length === 0 ? (
                        <p className="u-bs u-muted" style={{ textAlign: "center", margin: "auto 0" }}>
                          {c.emptyThread}
                        </p>
                      ) : (
                        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
                          {thread.messages.map((m) => (
                            <ChatMessageBubble
                              key={m.id}
                              message={m}
                              locale={locale}
                              role={role}
                              timezone={userTz}
                              isOwn={Boolean(userId && m.sender_id === userId)}
                              canReply={canSend}
                              canReport={selectedConv.capabilities.can_report}
                              onReply={(msg) => setReplyTo(msg)}
                              onReport={(msg) => setReportTargetId(msg.id)}
                            />
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </div>

                {/* Composer */}
                <form
                  className="u-chat-composer"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSend();
                  }}
                >
                  {replyTo && (
                    <div className="u-chat-reply-bar">
                      <span dir="auto">
                        <strong>{c.replyingTo}:</strong>{" "}
                        {replyTo.type === "ayah_ref" ? c.ayahRefTitle : replyTo.body ?? ""}
                      </span>
                      <Button variant="ghost" size="sm" onClick={() => setReplyTo(null)}>
                        {c.cancelReply}
                      </Button>
                    </div>
                  )}

                  <div className="u-chat-filters" role="group" aria-label={c.composerModeLabel}>
                    <button
                      type="button"
                      className="u-chat-filter-btn"
                      aria-pressed={mode === "text"}
                      disabled={!canSend || busySend}
                      onClick={() => setMode("text")}
                    >
                      {c.modeText}
                    </button>
                    <button
                      type="button"
                      className="u-chat-filter-btn"
                      aria-pressed={mode === "ayah_ref"}
                      disabled={!canSend || busySend}
                      onClick={() => setMode("ayah_ref")}
                    >
                      {c.modeAyah}
                    </button>
                  </div>

                  {mode === "ayah_ref" && (
                    <div className="u-chat-ayah-grid">
                      <TextField
                        label={c.surahLabel}
                        type="number"
                        min={1}
                        max={114}
                        value={surah}
                        disabled={!canSend || busySend}
                        onChange={(e) => setSurah(e.target.value)}
                      />
                      <TextField
                        label={c.fromAyahLabel}
                        type="number"
                        min={1}
                        max={286}
                        value={fromAyah}
                        disabled={!canSend || busySend}
                        onChange={(e) => setFromAyah(e.target.value)}
                      />
                      <TextField
                        label={c.toAyahLabel}
                        type="number"
                        min={1}
                        max={286}
                        value={toAyah}
                        disabled={!canSend || busySend}
                        onChange={(e) => setToAyah(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="u-chat-composer-row">
                    <div style={{ flex: "1 1 260px", minInlineSize: 0 }}>
                      <TextAreaField
                        label={mode === "ayah_ref" ? c.ayahNoteLabel : c.messageLabel}
                        placeholder={c.messagePlaceholder}
                        rows={2}
                        dir="auto"
                        maxLength={4000}
                        value={draft}
                        disabled={!canSend || busySend}
                        onChange={(e) => setDraft(e.target.value)}
                      />
                    </div>
                    <Button type="submit" variant="primary" busy={busySend} disabled={!canSend}>
                      {busySend ? c.sending : c.send}
                    </Button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>
      )}

      {reportTargetId && (
        <ChatReportDialog
          locale={locale}
          messageId={reportTargetId}
          onClose={() => setReportTargetId(null)}
          onSubmitted={(msg) => setFeedback({ tone: "ok", message: msg })}
        />
      )}
    </div>
  );
}
