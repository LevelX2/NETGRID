import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS, type AiDecisionInput } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";

it.each([false, true])(
  "keeps the successful run Grip choice with Defense (known preparation: %s)",
  (known) => {
    resetResidentPlanPortfolioMemory();
    const irt = 23;
    const runnerBreaker = 31;
    let state = createGameAfterSetup({
      seed: "corp-grip-shuffle-native",
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [...DEMO_DECKS.demo_corp_001.cards, { id: irt, quantity: 1 }],
      },
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [
          ...DEMO_DECKS.demo_runner_001.cards,
          { id: runnerBreaker, quantity: 1 },
        ],
      },
    });
    const fixtures = RealEngineFixtureBuilder.forState(state);
    fixtures
      .withCorpRemoteRoot("r1", irt, 0, { rezzed: true })
      .withCorpHqSize(2)
      .withRunnerCardInGrip(runnerBreaker);
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "end_turn"),
    );
    const start = state;
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "rd",
      ),
    );
    const input = nativeInput(state, "corp");
    const choice = input.playerView.pendingChoice!;
    expect(choice?.source).toMatch(/^classic\.indiscriminate_response_team:/);
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    // In the positive counterpart supply the immediate authorized observation
    // as a fact fixture. The successful run and both choices themselves are native.
    const tail = input.eventTail ?? [];
    const observed = state.stateVersion - 1;
    const newInput: AiDecisionInput = known
      ? {
          ...input,
          eventTail: [
            ...tail.filter((e) => e.stateVersionAfter < observed),
            {
              eventId: observed,
              type: "resolve_choice",
              stateVersionBefore: observed - 1,
              stateVersionAfter: observed,
              publicPayload: {
                actor: "corp",
                hiddenZoneAction: "p3_33_private_look",
                privateLookZone: "runner_grip",
                knownRunnerGripDefinitionIds: state.runner.grip.map(
                  (id) => state.cardInstances[id]!.definitionId,
                ),
              },
            },
            {
              ...tail.at(-1)!,
              stateVersionBefore: observed,
              stateVersionAfter: state.stateVersion,
              publicPayload: {
                actor: "runner",
                hiddenZoneAction: "classic_indiscriminate_response_team_choice",
              },
            },
          ] as NonNullable<AiDecisionInput["eventTail"]>,
        }
      : input;
    const materialized = {
      ...newInput,
      planningStateIdentity: buildPlanningStateIdentity(newInput),
    };
    const decision = chooseAiAction(materialized);
    const id = known ? "shuffle_grip" : "decline";
    expect(decision.selectedChoices).toEqual({
      choiceId: choice.choiceId,
      selectedOptionIds: [id],
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    const after = apply(
      state,
      offered(state, "corp", (a) => a.actionId === decision.actionId),
      decision.selectedChoices,
    );
    expect(after.runner.grip).toHaveLength(state.runner.grip.length);
    expect(after.runner.stack).toHaveLength(state.runner.stack.length);
    const hiddenCards = (s: typeof state) => [...s.runner.grip, ...s.runner.stack].sort();
    expect(hiddenCards(after)).toEqual(hiddenCards(state));
    if (known) {
      // This fixed seed actually exchanges cards; do not require a particular
      // random order or particular card to be redrawn.
      expect(after.runner.grip.some((id) => !state.runner.grip.includes(id))).toBe(true);
      expect(after.runner.stack.some((id) => state.runner.grip.includes(id))).toBe(true);
      expect(after.randomCounter).toBeGreaterThan(state.randomCounter);
    } else {
      expect(after.runner.grip).toEqual(state.runner.grip);
      expect(after.runner.stack).toEqual(state.runner.stack);
      expect(after.randomCounter).toBe(state.randomCounter);
    }
    expect(
      replayEvents(start, after.eventLog.slice(start.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(after),
    });
  },
);
