"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Room,
  RoomEvent,
  Track,
  type LocalParticipant,
  type Participant,
  type RemoteAudioTrack,
  type RemoteParticipant,
  type VideoTrack,
} from "livekit-client";
import { Alert, Button, Card, StatusChip } from "@/components/ui/primitives";
import { PublicDisplaySettings } from "@/components/publication/display-settings";
import { createBrowserSessionClient } from "@/lib/api/browser-session";
import { createMvpClient, type ClassroomParticipant, type LessonJoin } from "@/lib/api/mvp-client";
import type { Locale, Theme } from "@/lib/preferences/display";
import { resolveUserTimezone } from "@/lib/preferences/timezone";
import { classifyPortalError, portalErrorMessage } from "@/components/portal/portal-mappers";
import { getClassroomCopy } from "./classroom-copy";
import {
  classifyDeviceError,
  isRecordingStrictlyDisabled,
  isTokenExpiringSoon,
  safeLiveKitUrl,
  type ClassroomConnectionState,
  type DevicePermissionStatus,
  type MediaDeviceOption,
} from "./classroom-session";
import { ClassroomControls } from "./classroom-controls";
import { ClassroomSidebar } from "./classroom-sidebar";
import { MediaStage, type StageParticipant } from "./media-stage";

function parseParticipantRole(p: Participant): string {
  if (!p.metadata) return "";
  try {
    const parsed: unknown = JSON.parse(p.metadata);
    if (parsed && typeof parsed === "object" && "role" in parsed && typeof parsed.role === "string") {
      return parsed.role;
    }
  } catch {
    return "";
  }
  return "";
}

function mapStageParticipant(
  p: Participant,
  isLocal: boolean,
  activeSpeakerIds: Set<string>,
  locale: Locale,
): StageParticipant {
  const c = getClassroomCopy(locale);
  const role = parseParticipantRole(p);
  const roleLabel =
    role === "teacher"
      ? locale === "ar" ? "المعلم" : "Teacher"
      : role === "learner"
        ? locale === "ar" ? "المتعلم" : "Learner"
        : role === "admin"
          ? locale === "ar" ? "الإدارة" : "Admin"
          : isLocal
            ? c.youTag
            : p.identity;

  const camPub = p.getTrackPublication(Track.Source.Camera);
  const micPub = p.getTrackPublication(Track.Source.Microphone);

  const videoTrack = (camPub?.videoTrack as VideoTrack | undefined) ?? null;
  const audioTrack = !isLocal ? ((micPub?.audioTrack as RemoteAudioTrack | undefined) ?? null) : null;

  return {
    identity: p.identity,
    label: p.name?.trim() || roleLabel,
    role,
    isLocal,
    isSpeaking: activeSpeakerIds.has(p.identity) || p.isSpeaking,
    micEnabled: p.isMicrophoneEnabled,
    camEnabled: p.isCameraEnabled,
    videoTrack,
    audioTrack,
  };
}

export function LiveKitClassroom({
  lessonId,
  locale,
  theme,
}: {
  lessonId: string;
  locale: Locale;
  theme: Theme;
}) {
  const c = getClassroomCopy(locale);
  const roomRef = useRef<Room | null>(null);
  const activeSpeakersRef = useRef<Set<string>>(new Set());

  const [connState, setConnState] = useState<ClassroomConnectionState>("idle");
  const [role, setRole] = useState<"learner" | "teacher" | "admin" | "unknown">("unknown");
  const [learnerId, setLearnerId] = useState<string | undefined>(undefined);
  const [userTz, setUserTz] = useState<string>(() => resolveUserTimezone());
  const [joinInfo, setJoinInfo] = useState<LessonJoin | null>(null);
  const [apiParticipants, setApiParticipants] = useState<ClassroomParticipant[]>([]);
  const [stageParticipants, setStageParticipants] = useState<StageParticipant[]>([]);
  const [permStatus, setPermStatus] = useState<DevicePermissionStatus>("unknown");
  const [audioDevices, setAudioDevices] = useState<MediaDeviceOption[]>([]);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceOption[]>([]);
  const [selectedMicId, setSelectedMicId] = useState("");
  const [selectedCamId, setSelectedCamId] = useState("");
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [remoteAudioMuted, setRemoteAudioMuted] = useState(false);
  const [tokenExpiring, setTokenExpiring] = useState(false);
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
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "warn" | "err" | "lock"; message: string } | null>(null);

  const syncParticipants = useCallback(
    (room: Room) => {
      const speakers = activeSpeakersRef.current;
      const list: StageParticipant[] = [
        mapStageParticipant(room.localParticipant as LocalParticipant, true, speakers, locale),
      ];
      room.remoteParticipants.forEach((rp: RemoteParticipant) => {
        list.push(mapStageParticipant(rp, false, speakers, locale));
      });
      setStageParticipants(list);
      setMicEnabled(room.localParticipant.isMicrophoneEnabled);
      setCamEnabled(room.localParticipant.isCameraEnabled);
    },
    [locale],
  );

  const disconnectRoom = useCallback(async () => {
    const room = roomRef.current;
    roomRef.current = null;
    activeSpeakersRef.current = new Set();
    if (room) {
      room.removeAllListeners();
      await room.disconnect(true).catch(() => undefined);
    }
    setStageParticipants([]);
  }, []);

  // Load lesson metadata, user role & timezone without minting a room token yet.
  useEffect(() => {
    let active = true;
    const cl = createMvpClient({ locale });
    const profilePromise = (() => {
      try {
        return createBrowserSessionClient({ locale }).profile();
      } catch {
        return Promise.resolve(null);
      }
    })();
    void Promise.allSettled([cl.getPreferences(), cl.listBookings(), cl.getLessonParticipants(lessonId), profilePromise]).then(
      ([prefRes, bookRes, partRes, profRes]) => {
        if (!active) return;
        if (profRes.status === "fulfilled" && profRes.value) {
          const roles = profRes.value.roles;
          if (roles.includes("admin")) setRole("admin");
          else if (roles.includes("teacher")) setRole("teacher");
          else if (roles.includes("learner")) setRole("learner");
        }
        if (prefRes.status === "fulfilled") {
          setUserTz(resolveUserTimezone(prefRes.value.timezone_id));
        }
        if (bookRes.status === "fulfilled") {
          const booking = bookRes.value.data.find((b) => b.id === lessonId);
          if (booking) setLearnerId(booking.learner_id);
        }
        if (partRes.status === "fulfilled") {
          setApiParticipants(partRes.value.participants);
        } else {
          const k = classifyPortalError(partRes.reason);
          if (k === "unauthenticated" || k === "forbidden") {
            setConnState("denied");
            setNotice({ tone: "lock", message: portalErrorMessage(locale, partRes.reason) });
          } else if (k === "offline") {
            setConnState("error");
            setNotice({ tone: "err", message: portalErrorMessage(locale, partRes.reason) });
          }
        }
      },
    );
    return () => {
      active = false;
    };
  }, [lessonId, locale]);

  // Watch token expiry while connected.
  useEffect(() => {
    const expiresAt = joinInfo?.livekit?.expires_at;
    if (!expiresAt || connState !== "connected") {
      return;
    }
    const check = () => setTokenExpiring(isTokenExpiringSoon(expiresAt));
    const immediate = window.setTimeout(check, 0);
    const timer = window.setInterval(check, 15_000);
    return () => {
      window.clearTimeout(immediate);
      window.clearInterval(timer);
    };
  }, [joinInfo?.livekit?.expires_at, connState]);

  // Clean up LiveKit room on unmount.
  useEffect(() => {
    return () => {
      void disconnectRoom();
    };
  }, [disconnectRoom]);

  const checkDevices = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setPermStatus("not-found");
      setNotice({ tone: "warn", message: c.permNotFound });
      return;
    }
    setConnState("checking-devices");
    setNotice(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      stream.getTracks().forEach((t) => t.stop());
      setPermStatus("granted");
      if (navigator.mediaDevices.enumerateDevices) {
        const list = await navigator.mediaDevices.enumerateDevices();
        const mics = list
          .filter((d) => d.kind === "audioinput")
          .map((d, i) => ({ deviceId: d.deviceId, label: d.label || `${c.micLabel} ${i + 1}` }));
        const cams = list
          .filter((d) => d.kind === "videoinput")
          .map((d, i) => ({ deviceId: d.deviceId, label: d.label || `${c.camLabel} ${i + 1}` }));
        setAudioDevices(mics);
        setVideoDevices(cams);
        setSelectedMicId((cur) => cur || mics[0]?.deviceId || "");
        setSelectedCamId((cur) => cur || cams[0]?.deviceId || "");
      }
      setNotice({ tone: "ok", message: c.permGranted });
      setConnState("idle");
    } catch (err) {
      const status = classifyDeviceError(err);
      setPermStatus(status);
      setNotice({
        tone: status === "denied" ? "warn" : "err",
        message: status === "denied" ? c.permDenied : status === "not-found" ? c.permNotFound : c.permError,
      });
      setConnState("idle");
    }
  }, [c.camLabel, c.micLabel, c.permDenied, c.permError, c.permGranted, c.permNotFound]);

  const connectToClassroom = useCallback(async () => {
    setBusy(true);
    setNotice(null);
    setTokenExpiring(false);
    setConnState("connecting");
    await disconnectRoom();

    try {
      const joined = await createMvpClient({ locale }).joinLesson(lessonId);
      setJoinInfo(joined);
      if (joined.participants) {
        setApiParticipants(joined.participants);
      }

      // Hard client-side privacy guard: refuse any session where recording is enabled.
      if (!isRecordingStrictlyDisabled(joined.recording_enabled, joined.livekit?.recording_enabled)) {
        setConnState("recording-blocked");
        setNotice({ tone: "lock", message: c.recordingBlockedBody });
        return;
      }

      const lk = joined.livekit;
      if (lk?.role === "teacher" || lk?.role === "learner" || lk?.role === "admin") {
        setRole(lk.role);
      }

      if (!lk || joined.provider_status === "unavailable") {
        setConnState("provider-unavailable");
        setNotice({ tone: "warn", message: c.providerUnavailableBody });
        return;
      }

      const safeUrl = safeLiveKitUrl(lk.url);
      if (!safeUrl) {
        setConnState("provider-unavailable");
        setNotice({ tone: "warn", message: c.providerUnavailableBody });
        return;
      }

      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;

      const refresh = () => syncParticipants(room);
      room.on(RoomEvent.ParticipantConnected, refresh);
      room.on(RoomEvent.ParticipantDisconnected, () => {
        refresh();
        setNotice({ tone: "warn", message: c.remoteLeft });
        void createMvpClient({ locale }).getLessonParticipants(lessonId).then(
          (res) => setApiParticipants(res.participants),
          () => undefined,
        );
      });
      room.on(RoomEvent.TrackSubscribed, refresh);
      room.on(RoomEvent.TrackUnsubscribed, refresh);
      room.on(RoomEvent.TrackMuted, refresh);
      room.on(RoomEvent.TrackUnmuted, refresh);
      room.on(RoomEvent.LocalTrackPublished, refresh);
      room.on(RoomEvent.LocalTrackUnpublished, refresh);
      room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        activeSpeakersRef.current = new Set(speakers.map((s) => s.identity));
        refresh();
      });
      room.on(RoomEvent.Reconnecting, () => setConnState("reconnecting"));
      room.on(RoomEvent.Reconnected, () => {
        setConnState("connected");
        refresh();
      });
      room.on(RoomEvent.Disconnected, () => {
        setConnState((cur) => (cur === "left" ? "left" : "disconnected"));
        setStageParticipants([]);
      });

      await room.connect(safeUrl, lk.token);
      setConnState("connected");

      if (permStatus !== "denied") {
        await room.localParticipant.setMicrophoneEnabled(true, selectedMicId ? { deviceId: selectedMicId } : undefined).catch(() => {
          setMicEnabled(false);
        });
        await room.localParticipant.setCameraEnabled(true, selectedCamId ? { deviceId: selectedCamId } : undefined).catch(() => {
          setCamEnabled(false);
        });
      } else {
        setMicEnabled(false);
        setCamEnabled(false);
      }

      syncParticipants(room);
    } catch (err) {
      await disconnectRoom();
      const kind = classifyPortalError(err);
      if (kind === "unauthenticated" || kind === "forbidden") {
        setConnState("denied");
        setNotice({ tone: "lock", message: portalErrorMessage(locale, err) });
      } else if (kind === "conflict") {
        setConnState("window-closed");
        setNotice({ tone: "warn", message: portalErrorMessage(locale, err) });
      } else {
        setConnState("error");
        setNotice({ tone: "err", message: portalErrorMessage(locale, err) });
      }
    } finally {
      setBusy(false);
    }
  }, [
    c.providerUnavailableBody,
    c.recordingBlockedBody,
    c.remoteLeft,
    disconnectRoom,
    lessonId,
    locale,
    permStatus,
    selectedCamId,
    selectedMicId,
    syncParticipants,
  ]);

  const handleLeave = useCallback(async () => {
    setBusy(true);
    try {
      await disconnectRoom();
      const left = await createMvpClient({ locale }).leaveLesson(lessonId).catch(() => null);
      if (left?.participants) {
        setApiParticipants(left.participants);
      }
      setConnState("left");
    } finally {
      setBusy(false);
    }
  }, [disconnectRoom, lessonId, locale]);

  const toggleMic = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !micEnabled;
    try {
      await room.localParticipant.setMicrophoneEnabled(next, selectedMicId ? { deviceId: selectedMicId } : undefined);
      syncParticipants(room);
    } catch {
      setNotice({ tone: "warn", message: c.permDenied });
    }
  }, [c.permDenied, micEnabled, selectedMicId, syncParticipants]);

  const toggleCam = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !camEnabled;
    try {
      await room.localParticipant.setCameraEnabled(next, selectedCamId ? { deviceId: selectedCamId } : undefined);
      syncParticipants(room);
    } catch {
      setNotice({ tone: "warn", message: c.permDenied });
    }
  }, [c.permDenied, camEnabled, selectedCamId, syncParticipants]);

  const handleSelectMic = useCallback(
    async (deviceId: string) => {
      setSelectedMicId(deviceId);
      const room = roomRef.current;
      if (room && connState === "connected") {
        await room.switchActiveDevice("audioinput", deviceId).catch(() => undefined);
      }
    },
    [connState],
  );

  const handleSelectCam = useCallback(
    async (deviceId: string) => {
      setSelectedCamId(deviceId);
      const room = roomRef.current;
      if (room && connState === "connected") {
        await room.switchActiveDevice("videoinput", deviceId).catch(() => undefined);
      }
    },
    [connState],
  );

  const backHref = role === "teacher" ? "/teacher" : `/learner/lessons/${encodeURIComponent(lessonId)}`;
  const backLabel = role === "teacher" ? c.backTeacher : c.backLearner;
  const statusTone =
    connState === "connected"
      ? "ok"
      : connState === "reconnecting" || connState === "provider-unavailable" || connState === "window-closed"
        ? "warn"
        : connState === "denied" || connState === "recording-blocked" || connState === "error"
          ? "err"
          : "info";

  return (
    <div className="u-cls-page">
      <header className="u-cls-topbar">
        <div className="u-cls-topbar-title">
          <Link href={backHref}>{backLabel}</Link>
          <h1 className="u-h2" style={{ color: "inherit", margin: 0 }}>
            {c.pageTitle} — {c.lessonLabel} #{lessonId}
          </h1>
          <span className="u-cls-rec-pill" role="status">
            {c.recordingOff}
          </span>
        </div>
        <div className="u-cls-topbar-tools">
          <span className="u-cap" style={{ color: "var(--tx-on-brand2)" }}>
            {c.timezoneLabel}: <bdi>{userTz}</bdi>
          </span>
          <PublicDisplaySettings locale={locale} theme={theme} />
        </div>
      </header>

      <main className="u-cls-main">
        {isOffline && <Alert tone="warn" title={c.offlineBanner} icon="!" />}
        {tokenExpiring && (
          <Alert tone="warn" title={c.tokenExpiring} icon="!">
            <Button variant="secondary" disabled={busy} onClick={() => void connectToClassroom()}>
              {c.reconnect}
            </Button>
          </Alert>
        )}
        {notice && (
          <Alert
            tone={notice.tone}
            title={
              connState === "recording-blocked"
                ? c.recordingBlockedTitle
                : notice.message
            }
            icon={notice.tone === "ok" ? "✓" : "!"}
          >
            {connState === "recording-blocked" && <p className="u-bs">{notice.message}</p>}
          </Alert>
        )}

        <div className="u-between">
          <StatusChip tone={statusTone} icon="●">{c.status[connState]}</StatusChip>
          {joinInfo?.livekit?.room && (
            <span className="u-cap u-muted">
              Room: <bdi>{joinInfo.livekit.room}</bdi>
            </span>
          )}
        </div>

        <div className="u-cls-layout">
          <section className="u-cls-stage-col">
            {connState === "idle" || connState === "checking-devices" ? (
              <Card className="u-portal-card-wrap">
                <div className="u-col">
                  <h2 className="u-h2">{c.joinTitle}</h2>
                  <p className="u-bs u-muted">{c.joinSub}</p>
                  <p className="u-cap u-muted">{c.audioOnlyNote}</p>
                  <div className="u-portal-actions">
                    <Button variant="secondary" busy={connState === "checking-devices"} onClick={() => void checkDevices()}>
                      {c.checkDevices}
                    </Button>
                    <Button variant="primary" busy={busy} onClick={() => void connectToClassroom()}>
                      {c.joinNow}
                    </Button>
                  </div>
                </div>
              </Card>
            ) : connState === "left" ? (
              <Card className="u-portal-card-wrap">
                <div className="u-col">
                  <h2 className="u-h2">{c.leftTitle}</h2>
                  <p className="u-bs u-muted">{c.leftBody}</p>
                  <div className="u-portal-actions">
                    <Button variant="primary" busy={busy} onClick={() => void connectToClassroom()}>
                      {c.rejoin}
                    </Button>
                    <Link className="u-btn s u-portal-link-row" href={backHref}>
                      {backLabel}
                    </Link>
                  </div>
                </div>
              </Card>
            ) : (
              <>
                <MediaStage
                  locale={locale}
                  participants={stageParticipants}
                  remoteAudioMuted={remoteAudioMuted}
                  connected={connState === "connected"}
                  waitingMessage={
                    connState === "provider-unavailable"
                      ? c.providerUnavailableBody
                      : connState === "connecting" || connState === "reconnecting"
                        ? c.status[connState]
                        : c.remoteWaiting
                  }
                />
                <ClassroomControls
                  locale={locale}
                  micEnabled={micEnabled}
                  camEnabled={camEnabled}
                  remoteAudioMuted={remoteAudioMuted}
                  busy={busy}
                  connected={connState === "connected"}
                  canReconnect={connState !== "connected" && connState !== "denied" && connState !== "recording-blocked"}
                  audioDevices={audioDevices}
                  videoDevices={videoDevices}
                  selectedMicId={selectedMicId}
                  selectedCamId={selectedCamId}
                  onToggleMic={() => void toggleMic()}
                  onToggleCam={() => void toggleCam()}
                  onToggleRemoteAudio={() => setRemoteAudioMuted((v) => !v)}
                  onSelectMic={(id) => void handleSelectMic(id)}
                  onSelectCam={(id) => void handleSelectCam(id)}
                  onReconnect={() => void connectToClassroom()}
                  onLeave={() => void handleLeave()}
                />
              </>
            )}

            {(connState === "error" || connState === "disconnected" || connState === "window-closed") && (
              <div className="u-portal-actions">
                <Button variant="primary" busy={busy} onClick={() => void connectToClassroom()}>
                  {c.retry}
                </Button>
              </div>
            )}
          </section>

          <ClassroomSidebar
            lessonId={lessonId}
            locale={locale}
            role={role}
            learnerId={learnerId}
            initialParticipants={apiParticipants}
          />
        </div>
      </main>
    </div>
  );
}
