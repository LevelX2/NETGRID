"use client";

import type { ApiMatchDeckMode } from "@netgrid/shared";
import { CircleHelp, Layers, Package } from "lucide-react";
import { useTranslations } from "use-intl/react";

function modeKey(mode: ApiMatchDeckMode | undefined) {
  return mode === "sealed" || mode === "constructed" ? mode : "unknown";
}

/** A result without a proven origin is never inferred from its rules or cards. */
export function GameDeckModeName({
  mode,
}: {
  mode: ApiMatchDeckMode | undefined;
}) {
  const t = useTranslations("Games.deckMode");
  return <>{t(modeKey(mode))}</>;
}

export function GameDeckModeBadge({
  mode,
}: {
  mode: ApiMatchDeckMode | undefined;
}) {
  const t = useTranslations("Games.deckMode");
  const key = modeKey(mode);
  const Icon =
    key === "sealed" ? Package : key === "constructed" ? Layers : CircleHelp;
  const name = t(key);
  const label = t("label", { mode: name });
  return (
    <span
      className="gameDeckModeBadge"
      data-deck-mode={key}
      role="img"
      aria-label={label}
      title={label}
    >
      <Icon size={16} aria-hidden="true" />
      <span className="gameDeckModeBadgeText" aria-hidden="true">
        {name}
      </span>
    </span>
  );
}

export function GameDeckModeDetails({
  mode,
}: {
  mode: ApiMatchDeckMode | undefined;
}) {
  const t = useTranslations("Games.deckMode");
  return (
    <strong className="gameDeckModeDetails">
      {t("label", { mode: t(modeKey(mode)) })}
    </strong>
  );
}
