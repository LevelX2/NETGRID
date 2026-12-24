import { expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  keepOnlyCorpHqCards,
  moveCorpCardCopyToHq,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { chooseAiAction, releaseAiMatchRuntime } from "../../index";

it.each([
  { definition: 559, credits: 2, trash: true },
  { definition: 559, credits: 6, trash: true },
  { definition: 538, credits: 8, trash: false },
])(
  "values a refillable advancement source separately from an empty pool ($definition, $credits credits)",
  ({ definition, credits, trash }) => {
    // Controlled prefix: the runner has already paid for the path to this remote.
    let state = createGameAfterSetup({
      seed: "empty-remote-" + definition + "-" + credits,
      runnerDeck: DEMO_DECKS.demo_runner_001,
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: definition, quantity: 1 },
        ],
      },
    });
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    keepOnlyCorpHqCards(state, []);
    const source = moveCorpCardCopyToHq(state, definition);
    state.corp.credits = 15;
    state = apply(
      state,
      offered(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === source &&
          a.payload?.serverId === "new_remote",
      ),
    );
    state = apply(
      state,
      offered(
        state,
        "corp",
        (a) => a.type === "rez_card" && a.source === source,
      ),
    );
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "end_turn"),
    );
    if (definition === 538) state.cardInstances[source]!.counters = { bit: 0 };
    while (state.runner.clicks > 1)
      state = apply(
        state,
        offered(state, "runner", (a) => a.type === "gain_credit"),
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
    const advance = getLegalActions(state, "runner").find(
      (a) => a.type === "continue_run",
    );
    if (advance) state = apply(state, advance);
    const decline = getLegalActions(state, "corp").find(
      (a) => a.type === "decline_rez",
    );
    if (decline) state = apply(state, decline);
    state = apply(
      state,
      offered(state, "runner", (a) => a.type === "access_card"),
    );
    const input = nativeInput(state, "runner");
    const pay = offered(
      state,
      "runner",
      (a) => a.type === "trash_accessed_card" && a.source === source,
    );
    const keep = offered(state, "runner", (a) => a.type === "decline_trash");
    if (trash) expect(pay.payload?.accessTrashTotalCost).toBe(1);
    try {
      const decision = chooseAiAction(input);
      if (!decision.actionId) throw Error("AI decision must select an action");
      expect(decision.actionId).toBe((trash ? pay : keep).actionId);
      const plan = decision.decisionDebug!.planFirstDecision!;
      expect(plan.selectedStep?.stepId).toBeTruthy();
      expect(plan).toMatchObject({
        selectedPlan: { moduleId: "runner.convert_run_window" },
        route: {
          actionId: decision.actionId,
          stepId: plan.selectedStep!.stepId,
          planInstanceId: plan.selectedStep!.planInstanceId,
          stateVersion: state.stateVersion,
        },
        executionOrigin: {
          windowKind: "access",
          stateVersion: state.stateVersion,
        },
      });
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: decision.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      if (!result.ok) throw Error(result.error.code);
      expect(result.state.runner.credits).toBe(credits - (trash ? 1 : 0));
      expect(result.state.corp.archives.includes(source)).toBe(trash);
      const replay = replayEvents(state, [result.event]);
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(result.state));
    } finally {
      releaseAiMatchRuntime(state.matchId);
    }
  },
);
