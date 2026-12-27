"use client";

import type {
  ApiReplayAnalysisFrame,
  ApiMatchMode,
  PublicGameEvent,
  Side,
} from "@netgrid/shared";
import { useMemo, type ComponentProps } from "react";
import { useTranslations } from "use-intl/react";
import { aiParticipantNames } from "../games/public-games-model";
import { SpectatorTable } from "../spectate/SpectatorTable";

export function ReplayBoard({
  frame,
  openHands,
  matchId,
  mode,
  displayNames,
  publicEvents,
  ...table
}: Omit<
  ComponentProps<typeof SpectatorTable>,
  "match" | "chronicleSide" | "statePanel"
> & {
  frame: ApiReplayAnalysisFrame;
  openHands: boolean;
  matchId: string;
  mode: ApiMatchMode;
  displayNames: Partial<Record<Side, string>>;
  publicEvents: PublicGameEvent[];
}) {
  const t = useTranslations("Replay.board");
  const { perspective } = table;
  const playerViews = useMemo(
    () => ({
      runner: { ...frame.playerViews.runner, publicEvents },
      corp: { ...frame.playerViews.corp, publicEvents },
    }),
    [frame, publicEvents],
  );
  const view = playerViews[perspective];
  const aiSides = Object.keys(
    aiParticipantNames(mode, { runner: "runner", corp: "corp" }),
  ) as Side[];
  return (
    <SpectatorTable
      {...table}
      match={{
        matchId,
        playerViews,
        participantNames: displayNames,
        aiSides,
        publicEvents,
        openHands,
      }}
      chronicleSide={openHands ? perspective : "observer"}
      statePanel={
        <section className="section replayStatePanel">
          <h2>{t("stateTitle")}</h2>
          <p>
            {t("activeTurn", {
              side: t(`side.${view.activeSide}`),
              phase: t(`phase.${view.phase}`),
            })}
          </p>
          <small>
            {t("stateHash", {
              version: frame.stateVersion,
              status: frame.stateHashVerified
                ? t("hashVerified")
                : t("hashMismatch"),
            })}
          </small>
        </section>
      }
    />
  );
}
