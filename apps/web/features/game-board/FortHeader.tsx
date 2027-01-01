"use client";

import { Route } from "lucide-react";
import { useState } from "react";
import type { LegalAction } from "../../lib/presented-player-view";
import { useTranslations } from "use-intl/react";

import { actionConsumesClick } from "../../app/action-board-ui";
import { ZoneIdentityIcon, serverZoneIdentityIconKind } from "./ZoneFrame";

// A direct Run on a touch screen needs a second tap on the Run button.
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
    <>
      <button
        className="serverContextButton fortHeader"
        type="button"
        aria-label={[label, countLabel].filter(Boolean).join(", ")}
        onClick={onSelect}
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
        {detail && <span className="fortDetail">{detail}</span>}
      </button>
      {runnable && (
        <button
          className={confirming ? "fortRunButton confirmRun" : "fortRunButton"}
          type="button"
          aria-label={confirming ? [runLabel, detail].join(", ") : runLabel}
          title={runLabel}
          onClick={activate}
          onBlur={() => setArmed(null)}
          data-testid="server-run-action"
          data-server-id={serverId}
        >
          <span className="fortRunIcon" aria-hidden="true">
            <Route />
            {direct && actionConsumesClick(direct) && (
              <span className="costActionIcon" />
            )}
          </span>
        </button>
      )}
    </>
  );
}
