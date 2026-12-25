import type { AiDecisionInput, DeckDefinition } from "@netgrid/shared";
import { RUNTIME_CARDS } from "../ai-hints";
import type { AiSimulationSummary } from "./ai-simulation-summary";
import {
  projectCorpPosition,
  type CorpPositionFeatures,
} from "./corp-position-features";

const stableSets = new Set([
  "originalset-v1",
  "proteus",
  "classic",
  "chrysalid-matrix",
  "repeat-intrusion-patterns",
]);

// Eligibility is checked separately, before the observer sees a single input.
export function checkCorpStudyDecks(
  corp: DeckDefinition,
  runner: DeckDefinition,
): void {
  for (const [side, deck] of [
    ["corp", corp],
    ["runner", runner],
  ] as const) {
    if (
      deck.side !== side ||
      !deck.cards.length ||
      deck.cards.some(({ id, quantity }) => {
        const card = RUNTIME_CARDS[id];
        return (
          !card ||
          card.side !== side ||
          !stableSets.has(card.setId) ||
          !Number.isSafeInteger(quantity) ||
          quantity <= 0
        );
      })
    )
      throw new Error(`corp_position:ineligible_deck:${side}`);
  }
}

type CorpPosition = {
  actionIndex: number;
  stateVersion: number;
  features: CorpPositionFeatures;
};

export type CorpPositionBatch = {
  schema: "corp-position-v1";
  matchId: string;
  finalStateHash: string;
  termination: AiSimulationSummary["terminationKind"];
  turnsWithoutMain: number;
  positions: CorpPosition[];
  corpWin: 0 | 1 | null;
};

export function assertCorpStudyReplay(
  summary: AiSimulationSummary,
  replayHash: string | null,
) {
  if (
    summary.replayOk === false ||
    summary.replayErrors.length ||
    (summary.replayOk === null
      ? replayHash !== null
      : summary.finalStateHash !== replayHash) ||
    summary.errors.length ||
    summary.runtimeFailures?.length ||
    summary.terminationKind === "runtime_failure" ||
    summary.actions !== summary.actionSequence.length
  ) {
    throw new Error("corp_position:invalid_run", {
      cause: {
        actions: summary.actions,
        termination: summary.terminationKind,
        replay:
          summary.replayOk &&
          !summary.replayErrors.length &&
          summary.finalStateHash === replayHash,
        failures: summary.runtimeFailures?.map(
          ({ code, side, stateVersion, timingPoint }) => ({
            code,
            side,
            stateVersion,
            timingPoint,
          }),
        ),
      },
    });
  }
  if (
    summary.terminationKind === "game_result"
      ? !["corp", "runner", "draw"].includes(summary.winner)
      : summary.winner !== "action_limit_reached"
  ) {
    throw new Error("corp_position:winner_mismatch");
  }
}

export function createCorpPositionRecorder(matchId: string) {
  const turns = new Set<number>();
  const recorded = new Set<number>();
  const positions: CorpPosition[] = [];
  let finished = false;
  return {
    beforeChoice(input: AiDecisionInput) {
      if (finished) throw new Error("corp_position:closed");
      const view = input.playerView;
      if (
        input.side !== "corp" ||
        view.side !== "corp" ||
        input.matchId !== matchId
      ) {
        throw new Error("corp_position:input_binding");
      }
      // The Corp can also be the active decision maker during a Runner run.
      if (
        view.activeSide !== "corp" ||
        (view.phase !== "corp_draw_phase" &&
          view.phase !== "corp_action_phase" &&
          view.phase !== "corp_discard_phase")
      )
        return;
      const turn = view.turnSerial;
      if (turn === undefined || !Number.isSafeInteger(turn) || turn < 0) {
        throw new Error("corp_position:missing_turn");
      }
      turns.add(turn);
      if (
        view.phase !== "corp_action_phase" ||
        view.timingPoint !== "corp_action.main" ||
        view.pendingChoice ||
        recorded.has(turn)
      )
        return;
      const previous = positions.at(-1);
      if (
        !Number.isSafeInteger(input.actionNumber) ||
        input.actionNumber < 0 ||
        !Number.isSafeInteger(view.stateVersion) ||
        view.stateVersion < 0 ||
        (previous &&
          (previous.actionIndex >= input.actionNumber ||
            previous.stateVersion >= view.stateVersion ||
            previous.features.turnSerial >= turn))
      ) {
        throw new Error("corp_position:invalid_sequence");
      }
      positions.push({
        actionIndex: input.actionNumber,
        stateVersion: view.stateVersion,
        features: projectCorpPosition(input),
      });
      recorded.add(turn);
    },
    finish(
      summary: AiSimulationSummary,
      replayHash: string | null,
    ): CorpPositionBatch {
      if (finished) throw new Error("corp_position:closed");
      finished = true;
      assertCorpStudyReplay(summary, replayHash);
      for (const row of positions) {
        const action = summary.actionSequence[row.actionIndex];
        if (
          action?.side !== "corp" ||
          action.stateVersionBefore !== row.stateVersion ||
          action.timingPoint !== "corp_action.main"
        ) {
          throw new Error(
            `corp_position:unconfirmed_action:${row.actionIndex}`,
          );
        }
      }
      const completed = summary.terminationKind === "game_result";
      return {
        schema: "corp-position-v1",
        matchId,
        finalStateHash: summary.finalStateHash,
        termination: summary.terminationKind,
        turnsWithoutMain: turns.size - recorded.size,
        positions,
        corpWin:
          summary.winner === "corp"
            ? 1
            : summary.winner === "runner"
              ? 0
              : null,
      };
    },
  };
}
