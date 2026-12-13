import { describe, expect, it } from "vitest";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  toPublicEventForSide,
} from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  applyChoice,
  moveCorpCardToHq,
  removeEverywhere,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { quoteAccessTrashCost } from "../../ability-engine/trash-cost-modifiers";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { uninstallCorpInstalledCardToHq } from "../../game/state/zone-mutation";

const SECURITY_ZONE = 626;
const GALVESTON = 574;
const BANDWIDTH_EXCHANGE = 637;

function prepare(
  seed: string,
  options: {
    sources?: number;
    rezSource?: boolean;
    rezTarget?: boolean;
    targetDefinitionId?: number;
    extraGrid?: boolean;
    sourceServer?: "r1" | "hq" | "rd";
  } = {},
) {
  const targetDefinitionId = options.targetDefinitionId ?? BANDWIDTH_EXCHANGE;
  let state = createGameAfterSetup({
    seed,
    runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (c) => ![SECURITY_ZONE, GALVESTON, targetDefinitionId].includes(c.id),
        ),
        { id: SECURITY_ZONE, quantity: options.sources ?? 1 },
        { id: targetDefinitionId, quantity: 1 },
        ...(options.extraGrid ? [{ id: GALVESTON, quantity: 1 }] : []),
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 50;
  state.corp.clicks = 12;
  state.runner.credits = 30;
  const target = moveCorpCardToHq(state, targetDefinitionId);
  const sources = Object.keys(state.cardInstances).filter(
    (id) => state.cardInstances[id]!.definitionId === SECURITY_ZONE,
  );
  expect(sources).toHaveLength(options.sources ?? 1);
  for (const id of sources) {
    removeEverywhere(state, id);
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  const grid = options.extraGrid
    ? moveCorpCardToHq(state, GALVESTON)
    : undefined;
  const initial = structuredClone(state);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === target &&
      a.payload?.serverId === "new_remote",
  );
  if (options.rezTarget)
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === target,
    );
  const beforeProtection = state.corp.credits;
  for (const source of sources) {
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === (options.sourceServer ?? "r1"),
    );
    if (options.rezSource !== false) {
      const cash = state.corp.credits;
      state = apply(
        state,
        "corp",
        (a) => a.type === "rez_card" && a.source === source,
      );
      expect(cash - state.corp.credits).toBe(3);
    }
  }
  if (grid)
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === grid &&
        a.payload?.serverId === "r1",
    );
  const protectionRezCost = beforeProtection - state.corp.credits;
  state = toRunnerTurnFromCorpMain(state);
  return { state, sources, target, grid, initial, protectionRezCost };
}

function accessTarget(state: GameState, target: string) {
  if (!state.run)
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    );
  for (let n = 0; state.timingPoint !== "access.resolve_card" && n < 8; n++) {
    if (getLegalActions(state, "corp").some((a) => a.type === "decline_rez"))
      state = apply(state, "corp", (a) => a.type === "decline_rez");
    else state = apply(state, "runner", (a) => a.type === "continue_run");
  }
  // Follow the Engine's ordinary access order, declining earlier cards.
  for (let n = 0; n < 8; n++) {
    if (state.pendingChoice) {
      const choice = state.pendingChoice;
      const option = choice.options.find(
        (o) => o.value === target || o.id === target,
      );
      if (!option) throw Error("missing target in the Engine access choice");
      state = applyChoice(state, choice.side, option.id);
    }
    state = apply(state, "runner", (a) => a.type === "access_card");
    if (state.run?.accessedCardId === target) return state;
    state = apply(state, "runner", (a) => a.type === "decline_trash");
  }
  throw Error("target not reached in the Engine access order");
}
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
      expect(protectionRezCost).toBe(3);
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
    expect(protectionRezCost).toBe(6);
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
    state = accessTarget(state, second!);
    expect(trashAction(state).costs).toEqual([{ credits: 3 }]);
    state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
    expect(state.runner.credits).toBe(cash - 9);
    replay(initial, state);
  });

  it("stacks with New Galveston: 7 rezcredits, trash prices 8/8/10, then 5/7 with no refund", () => {
    let {
      state,
      sources: [first, second],
      target,
      grid,
      initial,
      protectionRezCost,
    } = prepare("security-zone-galveston", { sources: 2, extraGrid: true });
    expect(protectionRezCost).toBe(7);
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
