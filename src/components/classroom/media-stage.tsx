"use client";

import { useEffect, useRef } from "react";
import type { RemoteAudioTrack, VideoTrack } from "livekit-client";
import type { Locale } from "@/lib/preferences/display";
import { getClassroomCopy } from "./classroom-copy";

export type StageParticipant = {
  identity: string;
  label: string;
  role: string;
  isLocal: boolean;
  isSpeaking: boolean;
  micEnabled: boolean;
  camEnabled: boolean;
  videoTrack: VideoTrack | null;
  audioTrack: RemoteAudioTrack | null;
};

function VideoAttachment({ track, muted }: { track: VideoTrack; muted: boolean }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);
  return <video ref={ref} autoPlay playsInline muted={muted} />;
}

function AudioAttachment({ track, muted }: { track: RemoteAudioTrack; muted: boolean }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);
  return <audio ref={ref} autoPlay muted={muted} />;
}

export function MediaStage({
  locale,
  participants,
  remoteAudioMuted,
  connected,
  waitingMessage,
}: {
  locale: Locale;
  participants: readonly StageParticipant[];
  remoteAudioMuted: boolean;
  connected: boolean;
  waitingMessage?: string;
}) {
  const c = getClassroomCopy(locale);
  const hasRemote = participants.some((p) => !p.isLocal);

  if (participants.length === 0) {
    return (
      <div className="u-cls-stage" role="region" aria-label={c.pageTitle}>
        <div className="u-cls-waiting">
          <p className="u-b">{waitingMessage ?? c.remoteWaiting}</p>
          <p className="u-cap">{c.recordingOffDesc}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="u-cls-stage" role="region" aria-label={c.pageTitle}>
      <div className="u-cls-stage-grid">
        {participants.map((p) => (
          <div key={p.identity} className={`u-cls-tile${p.isSpeaking ? " speaking" : ""}`}>
            {p.videoTrack && p.camEnabled ? (
              <VideoAttachment track={p.videoTrack} muted={p.isLocal} />
            ) : (
              <div className="u-cls-tile-avatar">
                <strong className="u-h3">{p.label}</strong>
                <span className="u-cap" style={{ color: "#bfb8a9" }}>
                  {p.camEnabled ? c.camOn : c.camOff}
                </span>
              </div>
            )}
            {!p.isLocal && p.audioTrack && (
              <AudioAttachment track={p.audioTrack} muted={remoteAudioMuted} />
            )}
            <div className="u-cls-tile-badge">
              <span>
                {p.label}
                {p.isLocal ? ` (${c.youTag})` : ""}
              </span>
              {p.isSpeaking && <span style={{ color: "var(--lamp)" }}>{c.speaking}</span>}
              <span>{p.micEnabled ? c.micOn : c.micOff}</span>
            </div>
          </div>
        ))}
      </div>
      {connected && !hasRemote && (
        <p className="u-cap" role="status" style={{ color: "#bfb8a9", textAlign: "center" }}>
          {c.remoteWaiting}
        </p>
      )}
    </div>
  );
}
