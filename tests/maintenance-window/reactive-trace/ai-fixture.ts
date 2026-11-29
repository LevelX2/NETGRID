import { chooseRunnerAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { residentPlanPortfolioSnapshot } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import {
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { fixture, runnerDeck, apply, action } from "./fixture";

export function input(state: ReturnType<typeof fixture>["state"]) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}
/** The plan, Run invocation and encounter choices are all actual AI decisions. */
export function nativeBoundTrace(crash: boolean) {
  const f = fixture(461, crash, "modern_open", true),
    first = input(f.state);
  if (
    getPlayerView(f.state, "corp").own.agendaPoints !== 5 ||
    first.playerView.opponent.agendaPoints !== 5
  )
    throw Error("native urgent remote requires five real Corp agenda points");
  const decision = chooseRunnerAction(first);
  const offer = getLegalActions(f.state, "runner").find(
    (a) => a.actionId === decision.actionId,
  )!;
  if (offer.payload?.serverId !== f.serverId)
    throw Error("native urgent remote invocation missing");
  const origin = residentPlanPortfolioSnapshot(first)!;
  let state = apply(f.state, offer, decision.selectedChoices);
  if (state.run?.attackedServerId !== f.serverId)
    throw Error("native Run did not start");
  for (let n = 0; n < 16 && !state.trace; n++) {
    const side = state.pendingChoice?.side ?? state.activeSide;
    if (side === "runner") {
      const current = input(state),
        d = chooseRunnerAction(current),
        a = getLegalActions(state, "runner").find(
          (a) => a.actionId === d.actionId,
        )!;
      if (d.fallbackUsed || d.timeoutUsed)
        throw Error("native continuation used no legal Plan");
      state = apply(state, a, d.selectedChoices);
    } else
      state = apply(
        state,
        action(
          state,
          "corp",
          (a) =>
            (a.type === "rez_ice" && a.source === f.ice) ||
            a.type === "continue_run",
        ),
      );
  }
  if (state.trace?.status !== "start_reaction")
    throw Error("native current trace-begin window missing");
  const current = input(state),
    previous = residentPlanPortfolioSnapshot(current)!;
  return { f, state, origin, current, previous };
}
