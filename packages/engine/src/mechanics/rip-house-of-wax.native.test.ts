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
      const copied = applyChoice(f.encounter, "corp", offer.id);
      expect(copied.corp.credits).toBe(0);
      expect(getPlayerView(copied, "runner").run?.encounteredIce).toMatchObject(
        { instanceId: f.ice, definitionId: wax, strength: 5 },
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
