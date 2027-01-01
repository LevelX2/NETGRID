"use client";

import { useEffect } from "react";
import { useTranslations } from "use-intl/react";
import { AI_DETAIL_INFORMATION_STORAGE_KEY } from "./ai-detail-information-setting";
import * as keys from "../../lib/storage-keys";
import type messages from "../../messages/de.json";
import type { PreferenceStorageIssue } from "./usePersistentPreference";

const areas: Record<string, keyof typeof messages.Settings.storage.areas> = {
  profile: "profile",
  [AI_DETAIL_INFORMATION_STORAGE_KEY]: "debug",
  "netgrid.aiDecisionDebugOverlay.v1": "debug",
  [keys.PROFILE_SECTIONS_STORAGE_KEY]: "profile",
  [keys.GAMEPLAY_SETTINGS_STORAGE_KEY]: "gameplay",
  [keys.ACTION_PANEL_OVERLAY_POSITION_STORAGE_KEY]: "actionPanelPosition",
  [keys.AI_DECISION_DEBUG_OVERLAY_POSITION_STORAGE_KEY]: "debugPosition",
  [keys.CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY]: "cardImages",
  [keys.CARD_TOOLTIP_SETTINGS_STORAGE_KEY]: "cardTooltips",
  [keys.CHRONICLE_DETAIL_MODE_STORAGE_KEY]: "chronicle",
  [keys.MATCH_RAIL_LAYOUT_KEY]: "matchRail",
  [keys.BACKGROUND_MUTE_STORAGE_KEY]: "audio",
  [keys.AUDIO_STORAGE_KEY]: "audio",
  [keys.ACTION_CUE_SETTINGS_STORAGE_KEY]: "actionCues",
  [keys.ACTION_CUE_POSITION_STORAGE_KEY]: "cuePosition",
  [keys.CARD_SIZE_SETTINGS_STORAGE_KEY]: "cardSize",
  [keys.COLOR_SCHEME_STORAGE_KEY]: "appearance",
  [keys.ACTION_CARD_PREVIEW_STORAGE_KEY]: "cardImages",
  [keys.CARD_DISPLAY_MODE_STORAGE_KEY]: "cardImages",
  [keys.AI_PACING_MODE_STORAGE_KEY]: "pacing",
  [keys.MATCH_START_SETTINGS_STORAGE_KEY]: "matchSetup",
  [keys.DISPLAY_NAME_STORAGE_KEY]: "displayName",
};

export function PreferenceStorageNotice({
  issues,
  onObserve,
  onResolved,
}: {
  issues: readonly PreferenceStorageIssue[];
  onObserve?(cause: string, text: string): void;
  onResolved?(cause: string): void;
}) {
  const t = useTranslations("Settings.storage");
  const descriptions = issues.map((issue) => ({
    issue, cause: `preference:${issue.key}:${issue.operation}`,
    text: t(`${issue.operation}Failed`, { setting: t(`areas.${areas[issue.key] ?? "other"}`) }),
  }));
  const descriptionKey = JSON.stringify(descriptions.map(({cause,text}) => [cause,text]));
  useEffect(() => {
    for (const { cause, text } of descriptions) onObserve?.(cause, text);
  }, [descriptionKey, onObserve]);
  if (!issues.length) return null;
  return (
    <section className="notice" role="alert" aria-label={t("title")}>
      <strong>{t("title")}</strong>
      {descriptions.map(({ issue, cause, text }) => {
        return (
          <div key={issue.key}>
            <p>
              {text}
            </p>
            <button type="button" className="button" onClick={() => { if (issue.retry()) onResolved?.(cause); }}>
              {t("retry")}
            </button>
            {issue.operation === "parse" && issue.reset ? (
              <>
                <p className="meta">{t("resetHint")}</p>
                <button type="button" className="button" onClick={() => { if (issue.reset?.()) onResolved?.(cause); }}>
                  {t("reset")}
                </button>
              </>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}
