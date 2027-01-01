"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Button, SelectField, TextAreaField } from "@/components/ui/primitives";
import { createChatClient, type ChatReportReason } from "@/lib/api/chat-client";
import type { Locale } from "@/lib/preferences/display";
import { getChatCopy } from "./chat-copy";

const REASONS: readonly ChatReportReason[] = [
  "inappropriate_content",
  "harassment",
  "contact_sharing",
  "safeguarding",
  "spam",
  "other",
];

export function ChatReportDialog({
  locale,
  messageId,
  onClose,
  onSubmitted,
}: {
  locale: Locale;
  messageId: string;
  onClose: () => void;
  onSubmitted: (msg: string) => void;
}) {
  const c = getChatCopy(locale);
  const [reason, setReason] = useState<ChatReportReason>("inappropriate_content");
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    dialogRef.current?.querySelector("select")?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose]);

  async function handleSubmit() {
    setBusy(true);
    setError(null);
    try {
      await createChatClient({ locale }).reportMessage(messageId, {
        reason,
        detail: detail.trim() || undefined,
      });
      onSubmitted(c.reportSent);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : c.unavailableBody);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="u-chat-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="u-chat-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chat-report-dialog-title"
      >
        <h2 id="chat-report-dialog-title" className="u-h2" style={{ margin: 0 }}>
          {c.reportTitle}
        </h2>
        <p className="u-bs u-muted" style={{ margin: 0 }}>
          {c.reportPrivacy}
        </p>
        {error && <Alert tone="err" title={error} icon="!" />}
        <SelectField
          label={c.reportReason}
          value={reason}
          disabled={busy}
          onChange={(e) => setReason(e.target.value as ChatReportReason)}
        >
          {REASONS.map((r) => (
            <option key={r} value={r}>
              {c.reasons[r]}
            </option>
          ))}
        </SelectField>
        <TextAreaField
          label={c.reportDetail}
          rows={3}
          maxLength={1000}
          value={detail}
          disabled={busy}
          onChange={(e) => setDetail(e.target.value)}
        />
        <div className="u-row">
          <Button variant="danger" busy={busy} onClick={() => void handleSubmit()}>
            {c.reportSubmit}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            {c.reportCancel}
          </Button>
        </div>
      </div>
    </div>
  );
}
