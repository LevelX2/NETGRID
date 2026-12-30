"use client";

import { Route } from "lucide-react";
import { useState } from "react";
import type { LegalAction } from "../../lib/presented-player-view";
import { useTranslations } from "use-intl/react";

import { actionConsumesClick } from "../../app/action-board-ui";
import { ZoneIdentityIcon, serverZoneIdentityIconKind } from "./ZoneFrame";

// On touch screens the header is easy to hit while scrolling. There, a direct
// Run needs a second tap on the same fort.
const needsSecondTap = () => window.matchMedia("(pointer: coarse)").matches;

export function FortHeader({
  serverId,
  label,
  countLabel,
  offers,
  runLabel,
  disabled,
  onSelect,
  onAction,
}: {
  serverId: string;
  label: string;
  countLabel: string | null;
  offers: LegalAction[];
  runLabel: string;
  disabled: boolean;
  onSelect(): void;
  onAction(action: LegalAction): void;
}) {
  const t = useTranslations("Board.servers");
  const [armed, setArmed] = useState<LegalAction["actionId"] | null>(null);
  const runnable = offers.length > 0 && !disabled;
  const direct = runnable && offers.length === 1 ? offers[0]! : null;
  const confirming = direct !== null && armed === direct.actionId;
  const number = /^r(\d+)$/.exec(serverId)?.[1];
  const name = number ? label.replace(number, "").trim() : label;
  const detail = confirming ? t("confirmRun") : countLabel;

  const activate = () => {
    if (!direct) return onSelect();
    if (!confirming && needsSecondTap()) return setArmed(direct.actionId);
    setArmed(null);
    onAction(direct);
  };

  return (
    <button
      className={`serverContextButton fortHeader${runnable ? " canRun" : ""}${confirming ? " confirmRun" : ""}`}
      type="button"
      aria-label={[runnable ? runLabel : label, detail]
        .filter(Boolean)
        .join(", ")}
      title={runnable ? runLabel : undefined}
      onClick={activate}
      onBlur={() => setArmed(null)}
      {...(runnable
        ? { "data-testid": "server-run-action", "data-server-id": serverId }
        : {})}
    >
      {number ? (
        <span className="fortNumber">{number}</span>
      ) : (
        <ZoneIdentityIcon
          side="corp"
          kind={serverZoneIdentityIconKind(serverId)}
          label={label}
        />
      )}
      <span className="fortName">{name}</span>
      {runnable && (
        <span className="fortRunIcon" aria-hidden="true">
          <Route />
          {direct && actionConsumesClick(direct) && (
            <span className="costActionIcon" />
          )}
        </span>
      )}
      {detail && <span className="fortDetail">{detail}</span>}
    </button>
  );
}
