import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import type { GameState } from "@netgrid/shared";
import {
  apply,
  applyChoice,
  installRunnerProgramForTest,
  removeEverywhere,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  CARD,
  access,
  draw,
  fixture,
} from "../../../../../tests/maintenance-window/sealed-shipment/fixture";

function replayMatches(initial: GameState, final: GameState) {
  expect(validateGameState(final)).toMatchObject({ ok: true });
  const replay = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(final));
}

describe("Sealed Shipment", () => {
  it.each([false, true])(
    "charges once per installed access without changing rez state (%s), then permits trash",
    (rezzed) => {
      const { state, source } = fixture({ rezzed });
      const initial = structuredClone(state);
      const opened = access(state);
      expect(opened.run?.attackedServerId).toBe("r1");
      expect(opened.corp.credits).toBe(2);
      expect(opened.pendingChoice).toMatchObject({
        sourceCardInstanceId: source,
        side: "corp",
        presentationKey: "access_ability",
      });
      expect(getLegalActions(opened, "runner")).toEqual([]);
      expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
      const final = applyChoice(opened, "corp", "pay");
      expect(final.corp.credits).toBe(0);
      expect(final.runner.grip).toHaveLength(initial.runner.grip.length - 3);
      expect(final.cardInstances[source]!.zone.zone).toBe("serverRoot");
      expect(final.cardInstances[source]!.rezzed).toBe(rezzed);
      expect(final.pendingChoice).toBeUndefined();
      expect(final.randomCounter).toBe(initial.randomCounter + 3);
      expect(hashState(applyChoice(opened, "corp", "pay"))).toBe(
        hashState(final),
      );
      const trashed = apply(
        final,
        "runner",
        (action) => action.type === "trash_accessed_card",
      );
      expect(trashed.corp.archives).toContain(source);
      expect(trashed.runner.credits).toBe(8);
      replayMatches(initial, trashed);
    },
  );

  it("allows declining and reoffers payment on a later access, but not without two credits", () => {
    for (const credits of [0, 1, 2]) {
      const { state } = fixture({ credits });
      const initial = structuredClone(state);
      const opened = access(state);
      expect(Boolean(opened.pendingChoice)).toBe(credits === 2);
      let final =
        credits === 2 ? applyChoice(opened, "corp", "decline") : opened;
      expect(final.corp.credits).toBe(credits);
      expect(final.runner.grip).toEqual(initial.runner.grip);
      final = apply(
        final,
        "runner",
        (action) => action.type === "decline_trash",
      );
      if (credits === 2) {
        final = access(final);
        expect(final.pendingChoice?.options.map((option) => option.id)).toEqual(
          ["pay", "decline"],
        );
        final = applyChoice(final, "corp", "pay");
        expect(final.runner.grip).toHaveLength(initial.runner.grip.length - 3);
      }
      replayMatches(initial, final);
    }
  });

  it.each(["hq", "rd", "archives"] as const)(
    "never triggers from %s",
    (zone) => {
      const { state, source } = fixture();
      removeEverywhere(state, source);
      if (zone === "hq") {
        for (const id of state.corp.hq.splice(0)) {
          state.corp.rd.push(id);
          state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
        }
      }
      state.corp[zone].unshift(source);
      state.cardInstances[source]!.zone = { side: "corp", zone };
      const initial = structuredClone(state);
      const final = access(state, zone);
      expect(final.pendingChoice).toBeUndefined();
      expect(final.corp.credits).toBe(2);
      expect(final.runner.grip).toEqual(initial.runner.grip);
      replayMatches(initial, final);
    },
  );

  it("keeps payment spent across prevention and resumes access after actual damage", () => {
    const { state } = fixture();
    const shield = installRunnerProgramForTest(state, 240);
    const initial = structuredClone(state);
    let final = applyChoice(access(state), "corp", "pay");
    expect(final.executionStack?.at(-1)).toMatchObject({
      kind: "access_damage",
      step: "finish_damage",
      paidCredits: 2,
    });
    expect(
      final.imminentEvent?.payload.eventModificationCauseDefinitionId,
    ).toBe(CARD);
    for (const side of ["corp", "runner"] as const)
      expect(
        getPlayerView(final, side).publicEvents.at(-1)?.publicPayload
          .eventModificationCauseDefinitionId,
      ).toBe(CARD);
    expect(final.corp.credits).toBe(0);
    const prevention = getPlayerView(
      final,
      "runner",
    ).pendingChoice?.options.find((option) => option.value === 2);
    expect(prevention).toBeDefined();
    final = applyChoice(final, "runner", prevention!.id);
    while (final.pendingChoice) final = applyChoice(final, "runner", "pass");
    expect(final.runner.grip).toHaveLength(initial.runner.grip.length - 1);
    expect(final.runner.rig.programs).toContain(shield);
    expect(final.executionStack).toBeUndefined();
    expect(
      getLegalActions(final, "runner").some(
        (action) => action.type === "trash_accessed_card",
      ),
    ).toBe(true);
    replayMatches(initial, final);
  });

  it("trashes the active source as an action cost, draws three private HQ cards and does not pay its access trash cost", () => {
    const { state, source } = fixture({
      rezzed: true,
      credits: 0,
      runnerTurn: false,
    });
    state.corp.clicks = 1;
    const initial = structuredClone(state);
    const top = state.corp.rd.slice(0, 3);
    const final = draw(state, source);
    expect(final.corp.credits).toBe(0);
    expect(final.corp.clicks).toBe(0);
    expect(final.corp.archives).toContain(source);
    expect(final.corp.hq).toEqual([...initial.corp.hq, ...top]);
    expect(final.corp.rd).toEqual(initial.corp.rd.slice(3));
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(final, side).publicEvents.at(-1)!;
      expect(event.publicPayload.resolvedEffects).toContainEqual(
        expect.objectContaining({
          kind: "draw_cards",
          side: "corp",
          amount: 3,
          sourceDefinitionId: CARD,
        }),
      );
      for (const id of top) expect(JSON.stringify(event)).not.toContain(id);
    }
    replayMatches(initial, final);
  });

  it.each([0, 2])(
    "allows the draw with only %s R&D cards and applies normal Corp deck exhaustion",
    (remaining) => {
      const { state, source } = fixture({
        rezzed: true,
        credits: 0,
        runnerTurn: false,
      });
      for (const id of state.corp.rd.splice(remaining)) {
        state.corp.archives.push(id);
        state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
        state.cardInstances[id]!.faceup = true;
      }
      const initial = structuredClone(state);
      const final = draw(state, source);
      expect(final.corp.clicks).toBe(initial.corp.clicks - 1);
      expect(final.corp.archives).toContain(source);
      expect(final.corp.hq).toHaveLength(initial.corp.hq.length + remaining);
      expect(final.winner).toBe("runner");
      expect(
        getPlayerView(final, "runner").publicEvents.at(-1)!.publicPayload
          .resolvedEffects,
      ).toContainEqual(
        expect.objectContaining({ kind: "draw_cards", amount: remaining }),
      );
      replayMatches(initial, final);
    },
  );

  it("fully prevents paid damage without refund or random draws, then pays again on the next access", () => {
    const { state, source } = fixture({ credits: 4 });
    installRunnerProgramForTest(state, 240);
    const secondShield = Object.keys(state.cardInstances).find(
      (id) =>
        state.cardInstances[id]!.definitionId === 240 &&
        !state.runner.rig.programs.includes(id),
    )!;
    removeEverywhere(state, secondShield);
    state.runner.rig.programs.push(secondShield);
    state.runner.memoryUsed += 1;
    Object.assign(state.cardInstances[secondShield]!, {
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    });
    const initial = structuredClone(state);
    let final = applyChoice(access(state), "corp", "pay");
    for (const amount of [2, 1]) {
      const prevention = getPlayerView(
        final,
        "runner",
      ).pendingChoice!.options.find((option) => option.value === amount)!;
      final = applyChoice(final, "runner", prevention.id);
    }
    expect(final.pendingChoice).toBeUndefined();
    expect(final.corp.credits).toBe(2);
    expect(final.runner.grip).toEqual(initial.runner.grip);
    expect(final.randomCounter).toBe(initial.randomCounter);
    expect(final.cardInstances[source]!.zone.zone).toBe("serverRoot");
    final = apply(final, "runner", (action) => action.type === "decline_trash");
    final = applyChoice(access(final), "corp", "pay");
    if (final.pendingChoice) final = applyChoice(final, "runner", "pass");
    expect(final.corp.credits).toBe(0);
    expect(final.runner.grip).toHaveLength(initial.runner.grip.length - 3);
    replayMatches(initial, final);
  });

  it("flatlines before the access trash decision", () => {
    const { state, source } = fixture();
    for (const id of state.runner.grip.splice(2)) {
      state.runner.stack.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    const initial = structuredClone(state);
    const final = applyChoice(access(state), "corp", "pay");
    expect(final.winner).toBe("corp");
    expect(final.run).toBeUndefined();
    expect(final.corp.credits).toBe(0);
    expect(final.cardInstances[source]!.zone.zone).toBe("serverRoot");
    expect(getLegalActions(final, "runner")).toEqual([]);
    replayMatches(initial, final);
  });

  it("rejects stale, wrong-side, duplicate and unaffordable choices without partial payment or random draws", () => {
    const opened = access(fixture().state);
    const action = getLegalActions(opened, "corp")[0]!;
    const submitted = {
      matchId: opened.matchId,
      side: "corp" as const,
      actionId: action.actionId,
      clientKnownStateVersion: opened.stateVersion,
      selectedChoices: {
        choiceId: opened.pendingChoice!.choiceId,
        selectedOptionIds: ["pay"],
      },
    };
    for (const variant of [
      { ...submitted, side: "runner" as const },
      { ...submitted, clientKnownStateVersion: opened.stateVersion - 1 },
      {
        ...submitted,
        selectedChoices: {
          ...submitted.selectedChoices,
          selectedOptionIds: ["pay", "pay"],
        },
      },
    ]) {
      const before = hashState(opened);
      expect(applyAction(opened, variant).ok).toBe(false);
      expect(hashState(opened)).toBe(before);
    }
    const poor = structuredClone(opened);
    poor.corp.credits = 1;
    const before = hashState(poor);
    expect(applyAction(poor, submitted).ok).toBe(false);
    expect(hashState(poor)).toBe(before);
    const final = applyChoice(opened, "corp", "pay");
    const finalHash = hashState(final);
    expect(
      applyAction(final, {
        ...submitted,
        clientKnownStateVersion: final.stateVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(final)).toBe(finalHash);
  });

  it("limits the draw action to an active rezzed source in the Corp main phase with an action remaining", () => {
    for (const options of [
      {},
      { rezzed: true },
      { runnerTurn: false },
    ] as const) {
      const { state, source } = fixture(options);
      expect(
        getLegalActions(state, "corp").some(
          (action) =>
            action.type === "activated_card_ability" &&
            action.source === source,
        ),
      ).toBe(false);
    }
    const { state, source } = fixture({ rezzed: true, runnerTurn: false });
    expect(
      getLegalActions(state, "corp").some(
        (action) =>
          action.type === "advance_card" && action.payload?.cardId === source,
      ),
    ).toBe(false);
    state.corp.clicks = 0;
    expect(
      getLegalActions(state, "corp").some(
        (action) =>
          action.type === "activated_card_ability" && action.source === source,
      ),
    ).toBe(false);
  });
});
