import { projectRunnerRunActions } from "../../actions/run-action-projection";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it, vi } from "vitest";
import {
  chuckLieId,
  clytonId,
  cyberpunkBreachFixture,
  derekId,
  hitOnRdId,
} from "../../../../../tests/cards/cyberpunk-breach/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

// Isolated early Tech test fixture. The same genuine engine and native AI are
// used; only the classification of this fixture resource is changed in the
// test module. Core product specs and published crew are unchanged.
vi.mock("../../../../engine/src/card-definitions", async (factory) => {
  const actual =
    await factory<typeof import("../../../../engine/src/card-definitions")>();
  return {
    ...actual,
    CARD_DEFINITIONS_BY_ID: {
      ...actual.CARD_DEFINITIONS_BY_ID,
      1262: {
        ...actual.CARD_DEFINITIONS_BY_ID[1262]!,
        subtypes: ["cyberpunk", "tech"],
      },
    },
  };
});
vi.mock("@netgrid/cards/planning", async (factory) => {
  const actual = await factory<typeof import("@netgrid/cards/planning")>();
  return {
    ...actual,
    planningCardByDefinitionId: (id: number) => {
      const card = actual.planningCardByDefinitionId(id);
      if (id !== 1262 || !card) return card;
      return {
        ...card,
        engine: {
          ...card.engine,
          characteristics: {
            ...card.engine.characteristics,
            subtypes: ["cyberpunk", "tech"],
          },
        },
      };
    },
  };
});

it.each([
  { cops: 0, solos: 0 },
  { cops: 0, solos: 1 },
  { cops: 2, solos: 1 },
])(
  "chooses and finishes the genuine R&D route with the currently installed crew %o",
  ({ cops, solos }) => {
    const f = cyberpunkBreachFixture({
      cops,
      solos,
      seed: `ai-hit-rd-card-${cops}-${solos}`,
      blockOtherCentrals: true,
      cardId: hitOnRdId,
      target: "rd",
    });
    f.before.runner.credits = 8;
    f.before.runner.clicks = 2;
    // Isolate the actual R&D decision from otherwise profitable hand installs.
    for (const id of f.before.runner.grip.filter((id) => id !== f.source)) {
      f.before.runner.stack.push(id);
      f.before.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    f.before.runner.grip = [f.source];
    const inputFor = (s: GameState, branch = "native") =>
      buildAiDecisionInput(s, s.activeSide, {
        decisionId: `${s.matchId}:${branch}:${s.stateVersion}:${s.activeSide}`,
        difficulty: "hard",
        profileId: `rip-hit-rd-ai-${cops}-${s.activeSide}`,
        ownDeckSnapshot: {
          deckSnapshotId: `rip-hit-${s.activeSide}`,
          side: s.activeSide,
          cards: (s.activeSide === "runner"
            ? [hitOnRdId, chuckLieId, clytonId, derekId]
            : [493]
          ).map((id) => ({ cardId: id, quantity: id === chuckLieId ? 2 : 1 })),
        },
      });
    const decide = (s: GameState, branch = "native") => {
      const input = inputFor(s, branch);
      const decision = chooseAiAction(input);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(action).toBeDefined();
      return { action, choices: decision.selectedChoices };
    };
    function submit(
      s: GameState,
      actionId: string,
      selections?: ReturnType<typeof decide>["choices"],
    ) {
      const r = applyAction(s, {
        matchId: s.matchId,
        side: s.activeSide,
        actionId,
        clientKnownStateVersion: s.stateVersion,
        idempotencyKey: `hit-rd-native-${s.stateVersion}-${actionId}`,
        ...(selections ? { selectedChoices: selections } : {}),
      });
      if (!r.ok) throw Error(r.error.message);
      return r.state;
    }
    function runRoute(
      first: string,
      choices?: ReturnType<typeof decide>["choices"],
      branch = "native",
    ) {
      let s = submit(f.before, first, choices);
      let accessCount = 0;
      let trashCount = 0;
      const seen: string[] = [];
      for (let i = 0; i < 16 && s.run; ++i) {
        const d = decide(s, branch);
        seen.push(d.action.type);
        if (d.action.type === "access_card") accessCount++;
        if (d.action.payload?.cyberpunkBreachTrashSource === hitOnRdId)
          trashCount++;
        s = submit(s, d.action.actionId, d.choices);
      }
      expect(s.run, seen.join(",")).toBeUndefined();
      expect(s.runner.credits).toBe(8);
      expect(
        replayEvents(f.before, s.eventLog.slice(f.before.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(s));
      return { s, accessCount, trashCount };
    }
    const initial = inputFor(f.before);
    expect(JSON.stringify(initial)).not.toContain(f.targetIds[0]);
    const rdRun = initial.legalActions.find(
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    )!;
    const eventRun = initial.legalActions.find(
      (a) => a.type === "play_event" && a.source === f.source,
    )!;
    const projection = projectRunnerRunActions({ input: initial }).find(
      (p) => p.actionId === eventRun.actionId,
    )?.cyberpunkBreachProjection;
    expect(projection).toMatchObject({ server: "rd", extraAccess: cops, soloTrashes: solos });
    const native = decide(f.before);
    if (cops || solos) {
      expect(native.action.actionId).toBe(eventRun.actionId);
      const withCrew = runRoute(native.action.actionId, native.choices);
      expect(withCrew.accessCount).toBe(1 + cops);
      expect(withCrew.trashCount).toBe(1);
      expect(withCrew.s.corp.rd).toHaveLength(3);
    } else {
      expect(native.action.actionId).not.toBe(eventRun.actionId);
      const marginal = runRoute(
        eventRun.actionId,
        undefined,
        "event-counterfactual",
      );
      expect(marginal.accessCount).toBe(1);
      expect(marginal.trashCount).toBe(0);
      expect(marginal.s.corp.rd).toHaveLength(4);
    }
    const basic = runRoute(rdRun.actionId, undefined, "basic-counterfactual");
    expect(basic.accessCount).toBe(1);
    expect(basic.trashCount).toBe(0);
    expect(basic.s.corp.rd).toHaveLength(4);
  },
);
