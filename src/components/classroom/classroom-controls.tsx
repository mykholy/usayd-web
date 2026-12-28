"use client";

import { Button, SelectField } from "@/components/ui/primitives";
import type { Locale } from "@/lib/preferences/display";
import { getClassroomCopy } from "./classroom-copy";
import type { MediaDeviceOption } from "./classroom-session";

export function ClassroomControls({
  locale,
  micEnabled,
  camEnabled,
  remoteAudioMuted,
  busy,
  connected,
  canReconnect,
  audioDevices,
  videoDevices,
  selectedMicId,
  selectedCamId,
  onToggleMic,
  onToggleCam,
  onToggleRemoteAudio,
  onSelectMic,
  onSelectCam,
  onReconnect,
  onLeave,
}: {
  locale: Locale;
  micEnabled: boolean;
  camEnabled: boolean;
  remoteAudioMuted: boolean;
  busy: boolean;
  connected: boolean;
  canReconnect: boolean;
  audioDevices: readonly MediaDeviceOption[];
  videoDevices: readonly MediaDeviceOption[];
  selectedMicId: string;
  selectedCamId: string;
  onToggleMic: () => void;
  onToggleCam: () => void;
  onToggleRemoteAudio: () => void;
  onSelectMic: (deviceId: string) => void;
  onSelectCam: (deviceId: string) => void;
  onReconnect: () => void;
  onLeave: () => void;
}) {
  const c = getClassroomCopy(locale);

  return (
    <div className="u-col" style={{ gap: 10 }}>
      <div className="u-cls-controls" role="toolbar" aria-label={c.pageTitle}>
        <Button
          variant={micEnabled ? "secondary" : "primary"}
          disabled={busy || !connected}
          aria-pressed={!micEnabled}
          onClick={onToggleMic}
        >
          {micEnabled ? c.muteMic : c.unmuteMic}
        </Button>
        <Button
          variant={camEnabled ? "secondary" : "primary"}
          disabled={busy || !connected}
          aria-pressed={!camEnabled}
          onClick={onToggleCam}
        >
          {camEnabled ? c.stopCam : c.startCam}
        </Button>
        <Button
          variant="secondary"
          disabled={busy || !connected}
          aria-pressed={remoteAudioMuted}
          onClick={onToggleRemoteAudio}
        >
          {remoteAudioMuted ? c.unmuteSpeaker : c.muteSpeaker}
        </Button>
        {canReconnect && (
          <Button variant="secondary" disabled={busy} onClick={onReconnect}>
            {c.reconnect}
          </Button>
        )}
        <Button variant="danger" disabled={busy} onClick={onLeave}>
          {c.leave}
        </Button>
      </div>
      {(audioDevices.length > 0 || videoDevices.length > 0) && (
        <div className="u-cls-devices">
          {audioDevices.length > 0 && (
            <SelectField
              label={c.micLabel}
              value={selectedMicId}
              disabled={busy}
              onChange={(e) => onSelectMic(e.target.value)}
            >
              {audioDevices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || d.deviceId}
                </option>
              ))}
            </SelectField>
          )}
          {videoDevices.length > 0 && (
            <SelectField
              label={c.camLabel}
              value={selectedCamId}
              disabled={busy}
              onChange={(e) => onSelectCam(e.target.value)}
            >
              {videoDevices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || d.deviceId}
                </option>
              ))}
            </SelectField>
          )}
        </div>
      )}
    </div>
  );
}
