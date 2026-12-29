import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
  buildMatchPlayerOffer,
} from "../../index";
import {
  apply,
  applyChoice,
  ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
  toRunnerTurn,
  installRunnerProgramCopyForTest,
  moveRunnerCardToGrip,
  putCorpRootInRemote,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  stillWorthSomethingFixture,
  stillWorthSomethingDeck,
  sellHardware,
} from "../../test-fixtures/still-worth-something";
import { boundOnPlayInstalledCardCost, onPlayInstalledCardCostTargets } from "../../mechanics/on-play-installed-card-cost";
import { runnerHardwareTrashReplacement } from "../../game/install/runner-hardware-trash-replacement";
import { bindMatchActionOffer } from "../../game/player-offer";
import { placeProgramsOnMicrotechBackupDrive } from "../../game/state/microtech-backup";
import { trashRunnerInstalledCardToHeap } from "../../game/damage/damage-runtime-context";

describe("Still Worth Something: installed hardware as an additional play cost", () => {
  it.each([0, 3])(
    "pays exactly one hardware with %i credits remaining, then gains and draws once",
    (stock) => {
      const f = stillWorthSomethingFixture();
      f.state.cardInstances[f.target]!.counters = { bit: stock };
      const initial = structuredClone(f.state);
      const before = hashState(initial);
      const offered = getLegalActions(f.state, "runner").find(
        (a) => a.source === f.source && a.type === "play_event",
      )!;
      expect(offered.costs).toEqual([
        { clicks: 1, credits: 0 },
        { trashInstalledCardId: f.target },
      ]);
      expect(offered.runnerInstalledCardCostQuote).toMatchObject({
        complete: true,
        targetCardInstanceId: f.target,
        before: { own: { memoryLimit: 5 } },
        after: { own: { memoryLimit: 4 } },
      });
      expect(hashState(f.state)).toBe(before);
      const after = sellHardware(f.state, f.source, f.target);
      expect(after.runner.credits).toBe(4);
      expect(after.runner.clicks).toBe(3);
      expect(after.runner.grip.length).toBe(initial.runner.grip.length);
      expect(after.runner.stack.length).toBe(initial.runner.stack.length - 1);
      const drawn = initial.runner.stack.filter((id) => !after.runner.stack.includes(id));
      expect(drawn).toHaveLength(1);
      expect(after.runner.grip).toEqual([...initial.runner.grip.filter((id) => id !== f.source), ...drawn]);
      expect(after.runner.rig.hardware).toEqual(initial.runner.rig.hardware.filter((id) => id !== f.target));
      expect(after.cardInstances[f.target]?.zone).toEqual({ side: "runner", zone: "heap" });
      expect(after.runner.heap).toEqual(
        expect.arrayContaining([f.source, f.target]),
      );
      expect(after.cardInstances[f.target]!.counters?.bit ?? 0).toBe(0);
      expect(validateGameState(after).errors).toEqual([]);
      for (const side of ["runner", "corp"] as const) {
        const view = getPlayerView(after, side);
        expect(JSON.stringify(view.publicEvents)).not.toContain(
          "runnerInstalledCardCostQuote",
        );
        expect(JSON.stringify(view.publicEvents)).not.toContain(
          after.runner.grip[0]!,
        );
        expect(view.publicEvents.at(-1)!.publicPayload.resolvedEffects).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              kind: "trash_card",
              cardDefinitionId: 668,
            }),
            expect.objectContaining({ kind: "gain_credits", amount: 4 }),
            expect.objectContaining({ kind: "draw_cards", amount: 1 }),
          ]),
        );
      }
      const replay = replayEvents(
        initial,
        after.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(after));
      const numbered = buildMatchPlayerOffer(getPlayerView(initial, "runner"));
      expect(JSON.stringify(numbered)).not.toContain(
        "runnerInstalledCardCostQuote",
      );
      const selection = numbered.legalActions.find(
        (a) =>
          a.source === f.source && a.payload?.onPlayTrashCardId === f.target,
      )!;
      const binding = bindMatchActionOffer(initial, {
        matchId: initial.matchId,
        side: "runner",
        actionId: selection.actionId,
        clientKnownStateVersion: initial.stateVersion,
        clientKnownMatchVersion: 1,
        idempotencyKey: "hardware-sale",
      });
      expect("action" in binding).toBe(true);
      if (!("action" in binding)) throw Error(binding.errorCode);
      const numberedResult = applyAction(initial, binding.action);
      expect(numberedResult.ok).toBe(true);
      if (numberedResult.ok)
        expect(hashState(numberedResult.state)).toBe(hashState(after));
    },
  );

  it("does not offer or partially pay without installed hardware, and rejects an obsolete target", () => {
    const f = stillWorthSomethingFixture();
    const offered = getLegalActions(f.state, "runner").find(
      (a) => a.source === f.source && a.type === "play_event",
    )!;
    trashRunnerInstalledCardToHeap(f.state, f.target);
    moveRunnerCardToGrip(f.state, 668);
    const before = hashState(f.state);
    expect(
      getLegalActions(f.state, "runner").filter(
        (a) => a.type === "play_event" && a.source === f.source,
      ),
    ).toEqual([]);
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "runner",
      actionId: offered.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    expect(result.ok).toBe(false);
    expect(hashState(f.state)).toBe(before);
  });

  it("rejects a printed hardware trash cost replaced by a native EBM return without hiding ordinary legal actions", () => {
    const initial = toRunnerTurn(createGameAfterSetup({
      seed: "still-worth-something-ebm-replacement-cost",
      runnerDeck: {
        ...stillWorthSomethingDeck,
        cards: [...stillWorthSomethingDeck.cards, { id: 1237, quantity: 1 }, { id: 1298, quantity: 1 }],
      },
      corpDeck: {
        ...ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
        cards: [...ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK.cards, { id: 491, quantity: 3 }],
      },
    }));
    initial.runner.credits = 6;
    initial.runner.clicks = 4;
    const source = moveRunnerCardToGrip(initial, 1224);
    const target = moveRunnerCardToGrip(initial, 1237);
    const license = moveRunnerCardToGrip(initial, 1298);
    const ordinary = apply(initial, "runner", a => a.type === "install_card" && a.source === target);
    expect(ordinary.runner.credits).toBe(4);
    expect(ordinary.runner.clicks).toBe(3);
    expect(runnerHardwareTrashReplacement(ordinary, target)).toBeUndefined();
    const sale = getLegalActions(ordinary, "runner").find(a =>
      a.type === "play_event" && a.source === source && a.payload?.onPlayTrashCardId === target)!;
    expect(sale.costs).toEqual([{ clicks: 1, credits: 0 }, { trashInstalledCardId: target }]);
    expect(sale.runnerInstalledCardCostQuote).toMatchObject({ complete: true, sourceCardInstanceId: source, targetCardInstanceId: target });
    const paid = sellHardware(ordinary, source, target);
    expect(paid.runner.credits).toBe(ordinary.runner.credits + 4);
    expect(paid.runner.clicks).toBe(ordinary.runner.clicks - 1);
    expect(paid.runner.stack).toHaveLength(ordinary.runner.stack.length - 1);
    expect(paid.runner.heap).toEqual(expect.arrayContaining([target, source]));
    expect(paid.runner.grip).not.toContain(target);
    expect(paid.eventLog.at(-1)!.publicPayload.resolvedEffects).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: "trash_card", cardDefinitionId: 1237 }),
      expect.objectContaining({ kind: "gain_credits", amount: 4 }),
      expect.objectContaining({ kind: "draw_cards", amount: 1 }),
    ]));
    expect(replayEvents(ordinary, paid.eventLog.slice(ordinary.eventLog.length)).actualFinalStateHash).toBe(hashState(paid));

    const licensed = apply(ordinary, "runner", a => a.type === "install_card" && a.source === license);
    expect(licensed.runner.credits).toBe(0);
    expect(licensed.runner.clicks).toBe(2);
    expect(runnerHardwareTrashReplacement(licensed, target)).toBe(license);
    expect(licensed.runner.rig.hardware).toContain(target);
    expect(licensed.runner.rig.resources).toContain(license);
    const before = hashState(licensed);
    // Real native generation previously threw in the installed-card cost quote.
    const offers = getLegalActions(licensed, "runner");
    expect(offers.some(a => a.type === "gain_credit")).toBe(true);
    expect(offers.some(a => a.type === "play_event" && a.source === source)).toBe(false);
    expect(onPlayInstalledCardCostTargets(licensed, source)).toEqual([]);
    expect(() => boundOnPlayInstalledCardCost(licensed, sale)).toThrow("on_play_installed_card_cost_target_invalid");
    const rejected = applyAction(licensed, {
      matchId: licensed.matchId,
      side: "runner",
      actionId: sale.actionId,
      clientKnownStateVersion: licensed.stateVersion,
    });
    expect(rejected.ok).toBe(false);
    expect(hashState(licensed)).toBe(before);
    expect(licensed.runner.rig.hardware).toContain(target);
    expect(licensed.runner.grip).toContain(source);
    expect(licensed.runner.heap).not.toContain(target);
    expect(licensed.runner.credits).toBe(0);
    expect(licensed.runner.clicks).toBe(2);
    expect(validateGameState(licensed).errors).toEqual([]);
    expect(replayEvents(ordinary, licensed.eventLog.slice(ordinary.eventLog.length)).actualFinalStateHash).toBe(hashState(licensed));
  });

  it("disposes hosted backups through the normal owner and reports their actual trash", () => {
    const f = stillWorthSomethingFixture();
    f.state.cardInstances[f.target]!.definitionId = 343;
    const program = installRunnerProgramCopyForTest(f.state, 251);
    placeProgramsOnMicrotechBackupDrive(f.state, f.target, [program]);
    const before = structuredClone(f.state);
    const after = sellHardware(f.state, f.source, f.target);
    expect(after.runner.heap).toEqual(
      expect.arrayContaining([f.source, f.target, program]),
    );
    expect(after.cardInstances[program]!.hostedOn).toBeUndefined();
    expect(after.cardInstances[f.target]!.maintenance).toBeUndefined();
    expect(after.runner.memoryUsed).toBe(0);
    expect(after.runner.credits).toBe(4);
    expect(after.pendingChoice).toBeUndefined();
    expect(after.eventLog.at(-1)!.publicPayload.resolvedEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "trash_card", cardDefinitionId: 343 }),
        expect.objectContaining({ kind: "trash_card", cardDefinitionId: 251 }),
      ]),
    );
    expect(validateGameState(after).errors).toEqual([]);
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  });

  it.each([false, true])(
    "quotes loss of passive hand capacity and accepts maintained hardware=%s",
    (maintenance) => {
      const f = stillWorthSomethingFixture();
      f.state.cardInstances[f.target]!.definitionId = 733;
      if (maintenance) f.state.cardInstances[f.target]!.maintenance = true;
      const action = getLegalActions(f.state, "runner").find(
        (a) => a.source === f.source && a.type === "play_event",
      )!;
      expect(action.runnerInstalledCardCostQuote).toMatchObject({
        complete: true,
        before: { own: { maxHandSize: maintenance ? 5 : 7 } },
        after: { own: { maxHandSize: 5 } },
      });
      const after = sellHardware(f.state, f.source, f.target);
      expect(after.runner.heap).toContain(f.target);
      expect(after.cardInstances[f.target]!.maintenance).toBeUndefined();
      expect(getPlayerView(after, "runner").own.maxHandSize).toBe(5);
      expect(after.runner.credits).toBe(4);
    },
  );

  it("keeps the normal memory cleanup after losing Aster's capacity", () => {
    const f = stillWorthSomethingFixture();
    for (let n = 0; n < 5; n++) installRunnerProgramCopyForTest(f.state, 251);
    let after = sellHardware(f.state, f.source, f.target);
    expect(after.runner.credits).toBe(4);
    expect(after.pendingChoice?.source).toContain(
      "runner.checkpoint_memory_cleanup",
    );
    after = applyChoice(after, "runner", after.pendingChoice!.options[0]!.id);
    expect(after.runner.memoryUsed).toBe(4);
    expect(after.runner.credits).toBe(4);
    expect(after.pendingChoice).toBeUndefined();
    expect(validateGameState(after).errors).toEqual([]);
    const replay = replayEvents(
      f.state,
      after.eventLog.slice(f.state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  });

  it("continues a taxed draw without sacrificing or gaining again", () => {
    const f = stillWorthSomethingFixture();
    const city = putCorpRootInRemote(f.state, 525);
    f.state.cardInstances[city]!.rezzed = true;
    f.state.cardInstances[city]!.faceup = true;
    let after = sellHardware(f.state, f.source, f.target);
    expect(after.pendingChoice?.presentationKey).toBe("runner_draw_tax");
    expect(after.runner.credits).toBe(4);
    after = applyChoice(after, "runner", "pay_credit");
    expect(after.runner.credits).toBe(3);
    expect(after.runner.clicks).toBe(3);
    expect(after.runner.heap.filter((id) => id === f.target)).toHaveLength(1);
    expect(after.runner.stack).toHaveLength(f.state.runner.stack.length - 1);
    const replay = replayEvents(
      f.state,
      after.eventLog.slice(f.state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
  });
});
