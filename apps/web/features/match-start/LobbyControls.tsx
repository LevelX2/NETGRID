import {
  LOBBY_TAG_GROUPS,
  MAX_LOBBY_TAGS,
  type LobbyOptions,
  type LobbyTag,
} from "@netgrid/shared";
import { Check, EyeOff, Globe, Link2, LockKeyhole } from "lucide-react";
import type { Ref } from "react";
import { useTranslations } from "use-intl/react";

const accessIcons = { public: Globe, pin: LockKeyhole, private: Link2 };
export type LobbySetup = {
  options: LobbyOptions;
  setOptions: (options: LobbyOptions) => void;
  pin: string;
  setPin: (pin: string) => void;
};

export function LobbyPinField({
  value,
  onChange,
}: {
  value: string;
  onChange: (pin: string) => void;
}) {
  const t = useTranslations("MatchStart.access");
  return (
    <label className="lobbyPinField">
      {t("pinLabel")}
      <input
        type="password"
        autoComplete="off"
        inputMode="numeric"
        pattern="[0-9]{4}"
        minLength={4}
        maxLength={4}
        required
        value={value}
        onChange={(event) => {
          const pin = event.target.value;
          if (/^[0-9]{0,4}$/.test(pin)) onChange(pin);
        }}
      />
    </label>
  );
}

export function LobbyBadges({
  options,
  hideAccess = false,
  showAccessLabel = false,
  spectatorsAllowed = true,
}: {
  options: LobbyOptions;
  hideAccess?: boolean;
  showAccessLabel?: boolean;
  spectatorsAllowed?: boolean | undefined;
}) {
  const t = useTranslations("MatchStart.access");
  const Icon = accessIcons[options.access];
  if (hideAccess && spectatorsAllowed && !options.tags.length) return null;
  return (
    <span className="lobbyBadges">
      {!hideAccess && (
        <span className="lobbyAccessBadge">
          <Icon size={14} aria-hidden="true" />
          {showAccessLabel && `${t("title")} · `}
          {t(options.access)}
        </span>
      )}
      {!spectatorsAllowed && (
        <span className="lobbyAccessBadge">
          <EyeOff size={14} aria-hidden="true" />
          {t("noSpectators")}
        </span>
      )}
      {options.tags.map((tag) => (
        <span key={tag}>{t(tag)}</span>
      ))}
    </span>
  );
}

export function selectLobbyTag(tags: LobbyTag[], tag: LobbyTag): LobbyTag[] {
  if (tags.includes(tag)) return tags.filter((item) => item !== tag);
  const group = Object.values(LOBBY_TAG_GROUPS).find(
    (values: readonly LobbyTag[]) => values.includes(tag),
  ) as readonly LobbyTag[];
  const other = tags.filter((item) => !group.includes(item));
  return other.length >= MAX_LOBBY_TAGS ? tags : [...other, tag];
}

export function LobbyControls({
  options,
  setOptions,
  pin,
  setPin,
  accessRef,
}: LobbySetup & { accessRef?: Ref<HTMLButtonElement> }) {
  const t = useTranslations("MatchStart.access");
  const { access, tags } = options;
  return (
    <section className="lobbySetup">
      <fieldset>
        <legend>{t("title")}</legend>
        <div className="lobbyAccessChoices">
          {(["public", "pin", "private"] as const).map((value) => {
            const Icon = accessIcons[value];
            return (
              <button
                key={value}
                type="button"
                className="button"
                ref={access === value ? accessRef : undefined}
                aria-pressed={access === value}
                onClick={() => {
                  if (value !== access) {
                    setPin("");
                    setOptions({ ...options, access: value });
                  }
                }}
              >
                <Icon size={16} aria-hidden="true" />
                {t(value)}
              </button>
            );
          })}
        </div>
        <p className="meta">{t(`${access}Hint`)}</p>
        {access === "pin" && <LobbyPinField value={pin} onChange={setPin} />}
      </fieldset>
      <details className="lobbyTraits">
        <summary>
          {t("traits")} · {tags.length}/{MAX_LOBBY_TAGS}
          <LobbyBadges options={options} hideAccess />
        </summary>
        <p className="meta">{t("traitsHint")}</p>
        {Object.entries(LOBBY_TAG_GROUPS).map(([group, values]) => (
          <fieldset key={group}>
            <legend>{t(group as keyof typeof LOBBY_TAG_GROUPS)}</legend>
            <div className="lobbyTraitChoices">
              {values.map((tag) => {
                const next = selectLobbyTag(tags, tag);
                return (
                  <button
                    type="button"
                    key={tag}
                    className="button"
                    aria-pressed={tags.includes(tag)}
                    disabled={next === tags}
                    onClick={() => setOptions({ ...options, tags: next })}
                  >
                    {tags.includes(tag) && (
                      <Check size={13} aria-hidden="true" />
                    )}
                    {t(tag)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
      </details>
    </section>
  );
}
