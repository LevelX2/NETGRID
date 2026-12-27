"use client";

import {
  isReplaySharing,
  sharedReplayAccess,
  type ReplaySharing,
} from "@netgrid/shared";
import { useTranslations } from "use-intl/react";
import { useId } from "react";

export type ReplayChoice = {
  value: ReplaySharing;
  change: (value: ReplaySharing) => void;
};

export function ReplaySharingChoice({
  choice,
  hostLimit,
  twoPlayers,
}: {
  choice: ReplayChoice;
  hostLimit?: ReplaySharing;
  twoPlayers: boolean;
}) {
  const t = useTranslations("ReplaySharing");
  const hint = useId();
  return (
    <div className="replaySharingChoice">
      <label>
        {t("label")}
        <select
          aria-describedby={hint}
          value={choice.value}
          onChange={(event) => {
            if (isReplaySharing(event.target.value))
              choice.change(event.target.value);
          }}
        >
          {(["private", "view", "download"] as const).map((level) => (
            <option key={level} value={level}>
              {t(level)}
            </option>
          ))}
        </select>
      </label>
      <small id={hint}>
        {twoPlayers && t("agreement") + " "}
        {t("detail")}
      </small>
      {hostLimit && (
        <strong aria-live="polite">
          {t(`result.${sharedReplayAccess(hostLimit, choice.value)}`)}
        </strong>
      )}
    </div>
  );
}
