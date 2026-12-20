import {
  Music,
  Bell,
  AlertTriangle,
  MousePointerClick,
  Play,
  RotateCcw,
} from "lucide-react";
import { useTranslations } from "use-intl/react";
import { playPremiumAudioCue } from "../../lib/audio";
import { DEFAULT_AUDIO_MIX, type AudioMix } from "../../lib/audio-mix";
import { DEFAULT_VOLUME } from "./useAudioPreferences";
import { Switch } from "./Switch";

const channels = [
  { group: "actions", icon: MousePointerClick, cue: "credit" },
  { group: "warnings", icon: AlertTriangle, cue: "gain-tag" },
  { group: "music", icon: Bell, cue: "runner-turn" },
] as const;

function Level({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  onChange(value: number): void;
  disabled: boolean;
}) {
  const percent = Math.round(value * 100);
  return (
    <label className="audioLevel">
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={percent}
        aria-label={label}
        aria-valuetext={percent + " %"}
        disabled={disabled}
        onChange={(event) => onChange(event.target.valueAsNumber / 100)}
      />
      <output>{percent} %</output>
    </label>
  );
}

export function AudioSettings({
  enabled,
  volume,
  mix,
  onMix,
  onEnabled,
  onVolume,
  muteInBackground,
  onMuteInBackground,
}: {
  enabled: boolean;
  volume: number;
  mix: AudioMix;
  onMix(value: AudioMix | ((mix: AudioMix) => AudioMix)): void;
  onEnabled(value: boolean): void;
  onVolume(value: number): void;
  muteInBackground: boolean;
  onMuteInBackground(value: boolean): void;
}) {
  const t = useTranslations("Settings.audio");
  return (
    <>
      <section className="optionGroup audioMaster">
        <h3>{t("volume")}</h3>
        <Level
          label={t("volume")}
          value={volume}
          disabled={!enabled}
          onChange={onVolume}
        />
        <Switch
          label={t("mute")}
          checked={!enabled}
          onChange={(checked) => onEnabled(!checked)}
        />
        <Switch
          label={t("background")}
          checked={muteInBackground}
          onChange={onMuteInBackground}
          help={t("backgroundHelp")}
        />
        <div className="audioChannel">
          <div>
            <Music size={17} aria-hidden="true" />
            <strong>{t("menuMusic")}</strong>
          </div>
          <Level
            label={t("menuMusic")}
            value={mix.menuMusic}
            disabled={!enabled}
            onChange={(menuMusic) =>
              onMix((current) => ({ ...current, menuMusic }))
            }
          />
          <small className="settingsHelp">{t("musicHelp")}</small>
        </div>
        <button
          type="button"
          className="button resetLevels"
          onClick={() => {
            onVolume(DEFAULT_VOLUME);
            onMix(DEFAULT_AUDIO_MIX);
          }}
        >
          <RotateCcw size={15} />
          {t("reset")}
        </button>
      </section>
      <section className="optionGroup audioMix">
        <h3>{t("mix")}</h3>
        <p className="settingsHelp">{t("mixHelp")}</p>
        {channels.map((channel) => {
          const { group, icon: Icon } = channel;
          const label = t(group);
          return (
            <div key={group} className="audioChannel">
              <div>
                <Icon size={17} aria-hidden="true" />
                <strong>{label}</strong>
                <button
                  className="button previewAudio"
                  type="button"
                  disabled={!enabled || !volume || !mix[group]}
                  aria-label={t("previewLabel", { label })}
                  onClick={() => playPremiumAudioCue(channel.cue, 1)}
                >
                  <Play size={14} />
                  {t("preview")}
                </button>
              </div>
              <Level
                label={label}
                value={mix[group]}
                disabled={!enabled}
                onChange={(level) =>
                  onMix((current) => ({ ...current, [group]: level }))
                }
              />
            </div>
          );
        })}
      </section>
    </>
  );
}
