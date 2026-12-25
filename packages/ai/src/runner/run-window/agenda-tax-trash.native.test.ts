import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  keepOnlyCorpHqCards,
  moveCorpCardCopyToHq,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction, releaseAiMatchRuntime } from "../../index";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";

const TAX = 578;
const AGENDA = 656;
let matchId: string;
afterEach(() => releaseAiMatchRuntime(matchId));

function exposedAgendaApproach(credits: number) {
  let state = createGameAfterSetup({
    seed: `native-score-tax-${credits}`,
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: TAX, quantity: 1 },
        { id: AGENDA, quantity: 1 },
      ],
    },
  });
  matchId = state.matchId;
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  keepOnlyCorpHqCards(state, []);
  const tax = moveCorpCardCopyToHq(state, TAX);
  const agenda = moveCorpCardCopyToHq(state, AGENDA);
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === tax &&
        a.payload?.serverId === "new_remote",
    ),
  );
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "rez_card" && a.source === tax),
  );
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === agenda &&
        a.payload?.serverId === "r1",
    ),
  );
  // Controlled, already exposed target. Tax and agenda are accessed natively.
  state.cardInstances[agenda]!.faceup = true;
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "gain_credit"),
  );
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "end_turn"),
  );
  state.runner.credits = credits;
  state = apply(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  );
  while (
    !getLegalActions(state, "runner").some((a) => a.type === "access_card")
  ) {
    const continuation =
      getLegalActions(state, "runner").find((a) => a.type === "continue_run") ??
      getLegalActions(state, "corp").find((a) => a.type === "decline_rez");
    if (!continuation)
      throw Error(`Missing access continuation at ${state.timingPoint}`);
    state = apply(state, continuation);
  }
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "access_card"),
  );
  expect(getPlayerView(state, "runner").run?.accessedCard?.instanceId).toBe(
    state.cardInstances[tax]!.publicInstallation,
  );
  return { state, tax, agenda };
}

it.each([
  { credits: 5, actionType: "decline_trash", after: 0 },
  { credits: 14, actionType: "trash_accessed_card", after: 8 },
])(
  "values the future tax and preserves the same-run steal at $credits credits",
  ({ credits, actionType, after }) => {
    const approach = exposedAgendaApproach(credits);
    let state: GameState = approach.state;
    const input = nativeInput(state, "runner");
    expect(input.playerView.run?.agendaImpactQuote?.steal).toMatchObject({
      futureRunCostReduction: 5,
      currentRun: { target: "known_agenda", before: 5, after: 5 },
    });
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe(actionType);
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "runner.convert_run_window" },
      route: { actionId: action.actionId, stateVersion: state.stateVersion },
    });
    const resolved = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!resolved.ok) throw Error(JSON.stringify(resolved.error));
    state = resolved.state;
    expect(state.corp.archives.includes(approach.tax)).toBe(
      actionType === "trash_accessed_card",
    );
    state = apply(
      state,
      offered(state, "runner", (a) => a.type === "access_card"),
    );
    const steal = offered(
      state,
      "runner",
      (a) => a.type === "steal_agenda" && a.source === approach.agenda,
    );
    expect(steal.costs).toEqual([{ credits: 5 }]);
    state = apply(state, steal);
    expect(state.runner.scoreArea).toContain(approach.agenda);
    expect(state.runner.credits).toBe(after);
  },
);
