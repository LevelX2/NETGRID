"use client";

import { Check, UserRound } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { useTranslations } from "use-intl/react";
import {
  DEFAULT_PORTRAIT_ID,
  PORTRAIT_GROUPS,
  portraitIds,
  type PortraitGroup,
  type PortraitId,
} from "@netgrid/shared";
import {
  useProfilePortrait,
  useProfileStorage,
} from "../settings/ProfilePreferences";
import { PlayerPortrait } from "./PlayerPortrait";

export function PortraitPicker({
  name,
  ...section
}: { name: string } & Pick<ComponentProps<"details">, "open" | "onToggle">) {
  const t = useTranslations("Account.portrait");
  const profile = useProfileStorage();
  const current = useProfilePortrait();
  const [draft, setDraft] = useState<PortraitId>();
  const [group, setGroup] = useState<PortraitGroup>();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const selected = draft ?? current;
  const active =
    group ??
    PORTRAIT_GROUPS.find((g) => current?.startsWith(g + "-")) ??
    "runner";
  const changed = draft && draft !== current;
  async function save() {
    if (!profile || !draft || saving) return;
    setSaving(true);
    setFailed(false);
    try {
      await profile.save("portrait", draft);
      setDraft(undefined);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <details className="accountSegment portraitPicker" {...section}>
      <summary>{current ? t("change") : t("choose")}</summary>
      <div className="portraitLayout">
        <div className="portraitPreview">
          {selected ? (
            <PlayerPortrait id={selected} />
          ) : (
            <UserRound size={72} aria-hidden="true" />
          )}
          <strong>
            <bdi>{name}</bdi>
          </strong>
          <p>{t("hint")}</p>
          <button
            type="button"
            className="button primary"
            disabled={!profile || !changed || saving}
            onClick={save}
          >
            {saving ? t("saving") : t("save")}
          </button>
          {selected !== DEFAULT_PORTRAIT_ID && (
            <button
              type="button"
              className="button"
              disabled={!profile || saving}
              onClick={() => {
                setDraft(DEFAULT_PORTRAIT_ID);
                setFailed(false);
              }}
            >
              {t("useDefault")}
            </button>
          )}
          {changed && (
            <button
              className="button"
              type="button"
              disabled={saving}
              onClick={() => {
                setDraft(undefined);
                setFailed(false);
                setGroup(undefined);
              }}
            >
              {t("cancel")}
            </button>
          )}
          {failed && <p role="alert">{t("failed")}</p>}
          {selected && selected === current && !failed && (
            <small role="status">{t("current")}</small>
          )}
        </div>
        <div className="portraitBrowser">
          <div
            className="portraitGroups"
            role="group"
            aria-label={t("category")}
          >
            {PORTRAIT_GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                className="button"
                aria-pressed={g === active}
                onClick={() => setGroup(g)}
              >
                {t(g)}
              </button>
            ))}
          </div>
          <div className="portraitGrid" role="group" aria-label={t(active)}>
            {portraitIds(active).map((id, i) => (
              <button
                type="button"
                key={id}
                disabled={!profile || saving}
                aria-pressed={selected === id}
                aria-label={t("item", { category: t(active), number: i + 1 })}
                onClick={() => {
                  setDraft(id);
                  setFailed(false);
                }}
              >
                <PlayerPortrait id={id} />
                {selected === id && <Check size={18} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>
      </div>
    </details>
  );
}
