"use client";

import Link from "next/link";
import type { ChatMessage } from "@/lib/api/chat-client";
import type { Locale } from "@/lib/preferences/display";
import { formatLocalDateTime } from "@/lib/preferences/timezone";
import { getChatCopy } from "./chat-copy";

export function ChatMessageBubble({
  message,
  locale,
  role,
  timezone,
  isOwn,
  canReply,
  canReport,
  onReply,
  onReport,
}: {
  message: ChatMessage;
  locale: Locale;
  role: "learner" | "teacher";
  timezone: string;
  isOwn: boolean;
  canReply: boolean;
  canReport: boolean;
  onReply: (message: ChatMessage) => void;
  onReport: (message: ChatMessage) => void;
}) {
  const c = getChatCopy(locale);

  if (message.type === "system") {
    return (
      <li className="u-chat-msg-row system">
        <div className="u-chat-bubble system" dir="auto" role="status">
          <strong>{c.systemTag}:</strong> {message.body ?? ""}
        </div>
      </li>
    );
  }

  const isDeleted = message.deleted_at !== null;
  const payload = message.payload ?? {};
  const rowClass = `u-chat-msg-row${isOwn ? " own" : ""}`;
  const bubbleClass = `u-chat-bubble${isDeleted ? " deleted" : ""}`;

  const renderContent = () => {
    if (isDeleted) {
      return <p className="u-chat-msg-body">{c.deletedText}</p>;
    }
    if (message.type === "ayah_ref") {
      return (
        <div className="u-col" style={{ gap: 6 }}>
          <div className="u-chat-ref-card">
            <strong>{c.ayahRefTitle}</strong>
            <span>
              {c.ayahRefRange(
                payload.surah ?? "—",
                payload.fromAyah ?? payload.from_ayah ?? "—",
                payload.toAyah ?? payload.to_ayah ?? "—",
              )}
            </span>
          </div>
          {message.body && (
            <p className="u-chat-msg-body" dir="auto">
              {message.body}
            </p>
          )}
        </div>
      );
    }
    if (message.type === "homework") {
      return (
        <div className="u-chat-ref-card">
          <strong>{c.homeworkTitle}</strong>
          {message.body && (
            <span dir="auto">{message.body}</span>
          )}
        </div>
      );
    }
    if (message.type === "lesson_summary") {
      const lessonId =
        typeof payload.lessonId === "string" || typeof payload.lessonId === "number"
          ? String(payload.lessonId)
          : typeof payload.lesson_id === "string" || typeof payload.lesson_id === "number"
            ? String(payload.lesson_id)
            : null;
      const reportHref = lessonId
        ? role === "teacher"
          ? `/teacher/lessons/${encodeURIComponent(lessonId)}/report`
          : `/learner/lessons/${encodeURIComponent(lessonId)}`
        : null;
      return (
        <div className="u-chat-ref-card">
          <strong>{c.lessonSummaryTitle}</strong>
          {message.body && <span dir="auto">{message.body}</span>}
          {reportHref && (
            <Link href={reportHref} className="u-btn sm s">
              {c.openLessonReport}
            </Link>
          )}
        </div>
      );
    }
    if (message.type === "recitation") {
      return (
        <div className="u-chat-ref-card">
          <strong>{c.recitationTitle}</strong>
          <span>
            {c.ayahRefRange(
              payload.surah ?? "—",
              payload.fromAyah ?? payload.from_ayah ?? "—",
              payload.toAyah ?? payload.to_ayah ?? "—",
            )}
          </span>
        </div>
      );
    }
    if (message.type === "voice" || message.type === "image" || message.type === "video" || message.type === "file") {
      return (
        <div className="u-col" style={{ gap: 6 }}>
          <p className="u-bs" style={{ margin: 0 }}>
            {c.attachmentUnavailable}
          </p>
          {message.body && (
            <p className="u-chat-msg-body" dir="auto">
              {message.body}
            </p>
          )}
        </div>
      );
    }
    return (
      <p className="u-chat-msg-body" dir="auto">
        {message.body ?? ""}
      </p>
    );
  };

  return (
    <li className={rowClass}>
      <div className={bubbleClass}>{renderContent()}</div>
      <div className="u-chat-msg-meta">
        <span>
          <bdi>{formatLocalDateTime(message.sent_at, locale, timezone)}</bdi>
        </span>
        {message.edited_at && !isDeleted && <span>{c.editedTag}</span>}
        {!isDeleted && canReply && (
          <button
            type="button"
            className="u-chat-msg-action"
            onClick={() => onReply(message)}
          >
            {c.reply}
          </button>
        )}
        {!isDeleted && !isOwn && canReport && (
          <button
            type="button"
            className="u-chat-msg-action"
            onClick={() => onReport(message)}
          >
            {c.report}
          </button>
        )}
      </div>
    </li>
  );
}
