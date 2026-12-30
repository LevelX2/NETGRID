import { setCorpRunBudgetForTest } from "../test-fixtures/index-test-helpers";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { apply, applyChoice } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  wax,
  waxEncounter,
} from "../../../../tests/cards/house-of-wax/fixture";

describe("RIP-C023 House of Wax", () => {
  it.each([false, true])(
    "copies the current rezzed strength for exactly one installed or Dreff encounter: %s",
    (temporary) => {
      const f = waxEncounter({ temporary });
      const view = getPlayerView(f.encounter, "corp");
      const c = view.pendingChoice!;
      const offer = c.options.find((o) => o.id === `copy_ice_${f.copyTarget}`)!;
      expect(offer.metadata).toMatchObject({ strength: 5, creditCost: 2 });
      expect(c.options.some((o) => o.value === f.secondCopy)).toBe(false);
      expect(f.encounter.run?.encounteredIceId).toBe(f.ice);
      expect(view.run?.encounteredIce).toMatchObject({
        instanceId: f.ice,
        definitionId: wax,
        strength: 0,
      });
      let encounterRef: string | undefined;
      if (temporary) {
        const slot = f.encounter.specialZones!.setAside.indexOf(f.ice);
        expect(slot).toBeGreaterThanOrEqual(0);
        encounterRef = `hs${slot.toString(36)}`;
      } else {
        encounterRef = f.encounter.cardInstances[f.ice]!.publicInstallation;
      }
      expect(encounterRef).toBeDefined();
      expect(encounterRef).not.toBe(f.ice);
      expect(getPlayerView(f.encounter, "runner").run?.encounteredIce).toMatchObject(
        { instanceId: encounterRef, definitionId: wax, strength: 0 },
      );
      const copied = applyChoice(f.encounter, "corp", offer.id);
      expect(copied.corp.credits).toBe(0);
      expect(copied.run?.encounteredIceId).toBe(f.ice);
      expect(getPlayerView(copied, "runner").run?.encounteredIce).toMatchObject(
        { instanceId: encounterRef, definitionId: wax, strength: 5 },
      );
      expect(copied.cardInstances[f.copyTarget]!.strengthModifier).toBe(0);
      const after = apply(copied, "runner", (a) => a.type === "continue_run");
      expect(after.run).toBeUndefined();
      if (!temporary)
        expect(
          getPlayerView(after, "corp")
            .servers.find((s) => s.id === f.server)
            ?.ice.find((c) => c.instanceId === f.ice)?.strength,
        ).toBe(0);
      expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
      expect(
        replayEvents(
          f.encounter,
          after.eventLog.slice(f.encounter.eventLog.length),
        ).actualFinalStateHash,
      ).toBe(hashState(after));
      const pass = applyChoice(f.encounter, "corp", "decline");
      expect(pass.corp.credits).toBe(2);
      expect(getPlayerView(pass, "runner").run?.encounteredIce?.strength).toBe(
        0,
      );
    },
  );
  it("debits run credits once and refuses a newly restricted copy price", () => {
    const { encounter, copyTarget } = waxEncounter();
    const id = `copy_ice_${copyTarget}`;
    const restricted = structuredClone(encounter);
    setCorpRunBudgetForTest(restricted, "install_rez", 2);
    const before = hashState(restricted);
    expect(() => applyChoice(restricted, "corp", id)).toThrow(
      "encounter_strength_copy_target_or_funds_changed",
    );
    expect(hashState(restricted)).toBe(before);
    setCorpRunBudgetForTest(encounter, "run", 2);
    const paid = applyChoice(encounter, "corp", id);
    expect(paid.corp.credits).toBe(0);
    expect(paid.run?.corpRunTemporaryCredits?.remaining).toBe(0);
    expect(replayEvents(encounter, paid.eventLog.slice(encounter.eventLog.length))
      .actualFinalStateHash).toBe(hashState(paid));
  });

  it("does not offer a paid window at one credit and revalidates the rezzed copy target", () => {
    expect(waxEncounter({ funds: 1 }).encounter.pendingChoice).toBeUndefined();
    const f = waxEncounter({ funds: 2 });
    const a = getLegalActions(f.encounter, "corp").find(
      (o) => o.type === "resolve_choice",
    )!;
    const stale = structuredClone(f.encounter);
    stale.cardInstances[f.copyTarget]!.rezzed = false;
    stale.cardInstances[f.copyTarget]!.faceup = false;
    const before = hashState(stale);
    const refused = applyAction(stale, {
      matchId: stale.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: stale.stateVersion,
      idempotencyKey: "wax-derezzed-option",
      selectedChoices: {
        choiceId: stale.pendingChoice!.choiceId,
        selectedOptionIds: [`copy_ice_${f.copyTarget}`],
      },
    });
    expect(refused.ok).toBe(false);
    expect(hashState(stale)).toBe(before);
    expect(stale.corp.credits).toBe(2);
  });
});
