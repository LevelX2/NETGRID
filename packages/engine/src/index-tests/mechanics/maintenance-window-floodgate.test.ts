import { describe, expect, it } from "vitest";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  toPublicEventForSide,
} from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  apply,
  applyChoice,
  removeEverywhere,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { quoteAccessTrashCost } from "../../ability-engine/trash-cost-modifiers";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { uninstallCorpInstalledCardToHq } from "../../game/state/zone-mutation";

import {
  prepareSecurityZone as prepare,
  accessSecurityZoneTarget as accessTarget,
} from "../../test-fixtures/security-zone-fixture";
function quote(state: GameState, target: string) {
  const definition =
    CARD_DEFINITIONS_BY_ID[state.cardInstances[target]!.definitionId]!;
  return quoteAccessTrashCost(
    state,
    target,
    definition,
    definition.trashCost ?? 0,
  );
}
function trashAction(state: GameState) {
  const action = getLegalActions(state, "runner").find(
    (a) => a.type === "trash_accessed_card",
  );
  if (!action) throw Error("missing affordable access trash");
  return action;
}
function replay(initial: GameState, state: GameState) {
  const result = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(state));
}
function submit(
  state: GameState,
  action: LegalAction,
  side: "corp" | "runner" = "runner",
  version = action.expiresAtStateVersion,
) {
  return applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: version,
  });
}

describe("C22 Security Zone: persistent local access trash protection", () => {
  it.each([false, true])(
    "charges +3 for another installed node (target rezzed=%s), without a maintenance window",
    (rezTarget) => {
      let {
        state,
        sources: [source],
        target,
        initial,
        protectionRezCost,
      } = prepare("security-zone-single-" + rezTarget, { rezTarget });
      expect(protectionRezCost).toBe(5);
      expect(quote(state, target)).toMatchObject({
        baseCost: 5,
        modifier: 3,
        totalCost: 8,
      });
      expect(quote(state, source!).totalCost).toBe(3);
      state = accessTarget(state, target);
      expect(getLegalActions(state, "corp")).toEqual([]);
      expect(trashAction(state).costs).toEqual([{ credits: 8 }]);
      expect(state.run?.accessTrashContributions).toBeUndefined();
      const cash = state.runner.credits;
      state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
      expect(state.runner.credits).toBe(cash - 8);
      expect(state.cardInstances[source!]!.maintenance).toBeUndefined();
      replay(initial, state);
    },
  );

  it("allows two copies, adds their protection and reprices the remaining accesses immediately after removal", () => {
    let {
      state,
      sources: [first, second],
      target,
      initial,
      protectionRezCost,
    } = prepare("security-zone-stacking", { sources: 2 });
    expect(protectionRezCost).toBe(10);
    expect(quote(state, first!).totalCost).toBe(6);
    expect(quote(state, second!).totalCost).toBe(6);
    expect(quote(state, target).totalCost).toBe(11);
    const cash = state.runner.credits;
    state = accessTarget(state, first!);
    expect(trashAction(state).costs).toEqual([{ credits: 6 }]);
    state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
    expect(quote(state, second!).totalCost).toBe(3);
    expect(quote(state, target).totalCost).toBe(8);
    expect(state.runner.credits).toBe(cash - 6);
    expect(state.pendingChoice?.source).toBe("corp.fort_trash_damage");
    state = applyChoice(state, "corp", "decline");
    state = accessTarget(state, second!);
    expect(trashAction(state).costs).toEqual([{ credits: 3 }]);
    state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
    expect(state.runner.credits).toBe(cash - 9);
    replay(initial, state);
  });

  it("stacks with New Galveston: 11 rezcredits, trash prices 8/8/10, then 5/7 with no refund", () => {
    let {
      state,
      sources: [first, second],
      target,
      grid,
      initial,
      protectionRezCost,
    } = prepare("security-zone-galveston", { sources: 2, extraGrid: true });
    expect(protectionRezCost).toBe(11);
    expect(quote(state, first!).totalCost).toBe(8);
    expect(quote(state, second!).totalCost).toBe(8);
    expect(quote(state, grid!).totalCost).toBe(10);
    expect(quote(state, target).totalCost).toBe(13);
    const cash = state.runner.credits;
    state = accessTarget(state, first!);
    expect(trashAction(state).costs).toEqual([{ credits: 8 }]);
    state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
    expect(quote(state, second!).totalCost).toBe(5);
    expect(quote(state, grid!).totalCost).toBe(7);
    const beforeDamage = state.runner.grip.length;
    const beforePayment = state.corp.credits;
    expect(state.pendingChoice?.source).toBe("corp.fort_trash_damage");
    state = applyChoice(state, "corp", "pay_damage");
    expect(state.runner.grip.length).toBe(beforeDamage - 1);
    expect(state.corp.credits).toBe(beforePayment - 1);
    state = accessTarget(state, grid!);
    expect(trashAction(state).costs).toEqual([{ credits: 7 }]);
    state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
    expect(quote(state, second!).totalCost).toBe(3);
    expect(quote(state, target).totalCost).toBe(8);
    expect(state.runner.credits).toBe(cash - 15);
    replay(initial, state);
  });

  it("requires an active local source and an installed node/upgrade; concealed sources remain concealed", () => {
    const hidden = prepare("security-zone-hidden", { rezSource: false });
    expect(quote(hidden.state, hidden.target).modifier).toBe(0);
    const alternate = structuredClone(hidden.state);
    alternate.cardInstances[hidden.sources[0]!]!.definitionId = 652;
    expect(getPlayerView(hidden.state, "runner")).toEqual(
      getPlayerView(alternate, "runner"),
    );
    const publicEvents = hidden.state.eventLog.map((e) =>
      toPublicEventForSide(e, "runner"),
    );
    expect(JSON.stringify(publicEvents)).not.toContain("Security Zone");
    const active = prepare("security-zone-inactive");
    active.state.cardInstances[active.sources[0]!]!.rezzed = false;
    expect(quote(active.state, active.target).modifier).toBe(0);
    active.state.cardInstances[active.sources[0]!]!.rezzed = true;
    active.state.cardInstances[active.sources[0]!]!.maintenance = true;
    expect(quote(active.state, active.target).modifier).toBe(0);
    delete active.state.cardInstances[active.sources[0]!]!.maintenance;
    uninstallCorpInstalledCardToHq(active.state, active.sources[0]!);
    expect(quote(active.state, active.target).modifier).toBe(0);

    const otherFort = prepare("security-zone-other-fort", {
      sourceServer: "hq",
    });
    expect(quote(otherFort.state, otherFort.target).modifier).toBe(0);
    // Even a node stored in the corresponding central is not installed there.
    for (const zone of ["hq", "rd", "archives"] as const) {
      const central = prepare("security-zone-stored-" + zone, {
        // Normal upgrades cannot be installed in Archives. Its stored cards
        // must remain unaffected by the legitimately installed HQ source.
        sourceServer: zone === "archives" ? "hq" : zone,
      });
      removeEverywhere(central.state, central.target);
      central.state.corp[zone].push(central.target);
      central.state.cardInstances[central.target]!.zone = {
        side: "corp",
        zone,
      };
      expect(quote(central.state, central.target).modifier).toBe(0);
    }
    for (const type of ["agenda", "ice"] as const) {
      const definition = ONR_V1_1_2K_CORP_DECK.cards.find(
        (c) => CARD_DEFINITIONS_BY_ID[c.id]?.type === type,
      )!;
      const f = prepare("security-zone-type-" + type, {
        targetDefinitionId: definition.id,
      });
      expect(quote(f.state, f.target).modifier).toBe(0);
    }
  });

  it("revalidates affordability, side and stateVersion without partial payment; does not add rez or repair offers", () => {
    const f = prepare("security-zone-revalidation");
    let state = accessTarget(f.state, f.target);
    const action = trashAction(state);
    expect(getLegalActions(state, "corp")).toEqual([]);
    for (const invalid of ["poor", "side", "stale"] as const) {
      const candidate = structuredClone(state);
      if (invalid === "poor") candidate.runner.credits = 5;
      const before = hashState(candidate);
      expect(
        submit(
          candidate,
          action,
          invalid === "side" ? "corp" : "runner",
          invalid === "stale" ? state.stateVersion - 1 : state.stateVersion,
        ).ok,
      ).toBe(false);
      expect(hashState(candidate)).toBe(before);
      if (invalid === "poor")
        expect(
          getLegalActions(candidate, "runner").some(
            (a) => a.type === "trash_accessed_card",
          ),
        ).toBe(false);
    }
    state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
    expect(submit(state, action).ok).toBe(false);
    replay(f.initial, state);
  });
});

it("resolves the damage choice before an otherwise completed breach ends the run", () => {
  const f = prepare("security-zone-last-breach-entry");
  let state = accessTarget(f.state, f.target);
  // Controlled last access: the installed defense remains, but no other card
  // is pending in the breach's ordered queue.
  const breach = state.run!.breach!;
  breach.queue = [breach.queue[breach.currentIndex]!];
  breach.currentIndex = 0;
  const initial = structuredClone(state);
  const oldHand = state.runner.grip.length;
  state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
  expect(state.run?.pendingFortTrashDamage?.finishSuccessful).toBe(true);
  expect(state.pendingChoice?.source).toBe("corp.fort_trash_damage");
  state = applyChoice(state, "corp", "pay_damage");
  expect(state.runner.grip.length).toBe(oldHand - 1);
  expect(state.run).toBeUndefined();
  replay(initial, state);
});

it("does not offer an unaffordable response or let a trashed source retaliate for itself", () => {
  const f = prepare("security-zone-unaffordable");
  f.state.corp.credits = 0;
  let state = accessTarget(f.state, f.target);
  state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
  expect(state.pendingChoice?.source).not.toBe("corp.fort_trash_damage");

  const g = prepare("security-zone-source-only");
  state = accessTarget(g.state, g.sources[0]!);
  state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
  expect(state.pendingChoice?.source).not.toBe("corp.fort_trash_damage");
  replay(g.initial, state);
});
