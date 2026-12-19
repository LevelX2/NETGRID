import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { AiDecisionInput, CorpBoardRunProjection } from "@netgrid/shared";
import {
  assessCorpScoreProtection,
  compareExactProbabilities,
} from "../../runtime/corp-score-protection-assessment";
import { currentRunEncounterPath } from "../../run-analysis/current-run-path-context";
import { visibleRunnerRunOnlyCredits } from "../../run-analysis/visible-run-credit-budget";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { corpRedirectServerExposure } from "./server-exposure";
import { sameStructure } from "./current-encounter-strength-quote";

/** Shared Defense assessment of Engine-recomputed boards. Geometry, passive
 * receivers and Rig changes retain the same current-run resource budget. */
export function assessCorpBoardProtectionDelta(
  input: AiDecisionInput,
  beforeBoard: CorpBoardRunProjection,
  afterBoard: CorpBoardRunProjection,
  targetServerId: string,
  comparisonScope:
    | "whole_board"
    | "swap_active_layers"
    | "reserve_outer_layer"
    | "reserve_inner_layer"
    | { before: number; after: number } = "whole_board",
): { known: true; gain: number } | { known: false; reason: string } {
  const remaining =
    typeof comparisonScope === "object" ? comparisonScope : undefined;
  const q = { before: beforeBoard, after: afterBoard, targetServerId };
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      owner: "rules_contract",
      removalCondition:
        "Supply a current bound whole-board Engine projection for Defense.",
    });
  };
  let gain = 0;
  for (const before of q.before.servers) {
    const exposure = corpRedirectServerExposure(
      input,
      before.id,
      undefined,
      [],
    );
    if (exposure <= 0) continue;
    const after = q.after.servers.find((s) => s.id === before.id)!;
    // An unchanged unrelated fort has no protection delta, even if its next rez
    // is unknown. Every changed receiver still requires a complete assessment.
    if (
      before.id !== q.targetServerId &&
      sameStructure(before, after) &&
      sameStructure(q.before.runnerRig, q.after.runnerRig)
    )
      continue;
    // A swap preserves slots. Compare the active paths with the same optional
    // outer ICE left down on both sides. Retain the full quoted geometry.
    const activeSwap =
      comparisonScope === "swap_active_layers" &&
      before.id === targetServerId &&
      before.ice.length === after.ice.length &&
      before.ice.every((ice, i) =>
        ice.rezzed === true
          ? after.ice[i]?.rezzed === true
          : ice.rezzed === false && sameStructure(ice, after.ice[i]),
      );
    // Service Bay adds the innermost layer. A scored reserve adds the
    // outermost one. Keep identical inactive ICE down on both paths while
    // comparing every active receiver at its new Engine-quoted position.
    const inner = comparisonScope === "reserve_inner_layer";
    const activeReserve =
      (inner || comparisonScope === "reserve_outer_layer") &&
      !input.playerView.run &&
      before.id === targetServerId &&
      after.ice.length === before.ice.length + 1 &&
      after.ice.at(inner ? 0 : -1)?.rezzed === true &&
      before.ice.every((ice, i) => {
        const retained = after.ice[inner ? i + 1 : i];
        return (
          ice.instanceId === retained?.instanceId &&
          ice.rezzed === retained.rezzed &&
          (ice.rezzed === true ||
            (ice.rezzed === false && sameStructure(ice, retained)))
        );
      });
    const activeOnly = activeSwap || activeReserve;
    if (
      !activeOnly &&
      before.ice
        .slice(
          0,
          before.id === targetServerId && remaining
            ? remaining.before + 1
            : undefined,
        )
        .some((c) => c.rezzed !== true)
    )
      return { known: false, reason: "future_rez_unresolved" };
    const assess = (board: typeof q.before, fort: typeof before) =>
      assessCorpScoreProtection({
        serverIce:
          before.id === q.targetServerId
            ? currentRunEncounterPath(
                input,
                fort.id,
                fort.ice,
                remaining
                  ? board === q.before
                    ? remaining.before
                    : remaining.after
                  : fort.ice.length - 1,
              ).filter((ice) => !activeOnly || ice.rezzed)
            : fort.ice,
        serverRoot: visibleInstalledRoot(fort),
        runnerRig: board.runnerRig,
        runnerCredits: input.playerView.opponent.credits,
        runnerRunOnlyCredits:
          before.id === q.targetServerId
            ? input.playerView.run
              ? visibleRunnerRunOnlyCredits(input.playerView.run)
              : (input.playerView.runnerNextRunBadPublicityCredits ?? 0)
            : 0,
        runnerPreparationCreditClicks: 0,
        maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      });
    const a = assess(q.before, before),
      b = assess(q.after, after);
    if (a.knowledge !== "known" || b.knowledge !== "known")
      return {
        known: false,
        reason:
          a.knowledge === "unknown"
            ? a.unknownReason
            : b.knowledge === "unknown"
              ? b.unknownReason
              : "unresolved_path",
      };
    const comparison = compareExactProbabilities(
      b.runnerAccessSuccessProbability,
      a.runnerAccessSuccessProbability,
    );
    if (comparison === undefined) return fail();
    if (comparison > 0) {
      const contentsFor = (id: string) =>
        id === "hq"
          ? input.playerView.own.gripOrHq
          : q.before.servers.find((s) => s.id === id)!.root;
      const contents = contentsFor(before.id);
      const terminal = (cards: typeof contents) =>
        cards.some(
          (c) =>
            c.known &&
            c.type === "agenda" &&
            typeof c.agendaPoints === "number" &&
            c.agendaPoints + input.playerView.opponent.agendaPoints >=
              input.playerView.agendaPointsToWin,
        );
      // Preserve agenda donors; preventing an actual current terminal theft
      // precedes a possible later theft at the donor.
      // Non-agenda exposure remains part of the same weighted comparison.
      const currentTerminalTarget =
        input.playerView.run?.attackedServerId === q.targetServerId &&
        terminal(contentsFor(q.targetServerId));
      if (
        contents.some((c) => c.known && c.type === "agenda") &&
        !currentTerminalTarget
      )
        return { known: true, gain: 0 };
      gain -= exposure * 100000;
    }
    if (comparison < 0) gain += exposure * 100000;
    else if (a.runnerAccessSuccessProbability.numerator > 0) {
      const tax =
        a.runnerCreditsRemainingOnBestAccessPath -
        b.runnerCreditsRemainingOnBestAccessPath;
      gain += exposure * tax * 8;
    }
  }
  return { known: true, gain: Math.max(0, gain) };
}
