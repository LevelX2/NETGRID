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
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { quoteAccessTrashCost } from "../../ability-engine/trash-cost-modifiers";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { uninstallCorpInstalledCardToHq } from "../../game/state/zone-mutation";
import { validateRunState } from "../../game/state-validation/run-invariants";

const FLOODGATE = 626;
const GALVESTON = 574;

function prepare(
  seed = "floodgate",
  options: {
    rezSource?: boolean;
    rezTarget?: boolean;
    targetDefinitionId?: number;
    extraGrid?: boolean;
  } = {},
) {
  const targetDefinitionId = options.targetDefinitionId ?? GALVESTON;
  let state = createGameAfterSetup({
    seed,
    runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (c) => c.id !== GALVESTON && c.id !== targetDefinitionId,
        ),
        { id: FLOODGATE, quantity: 1 },
        { id: targetDefinitionId, quantity: 1 },
        ...(options.extraGrid ? [{ id: GALVESTON, quantity: 1 }] : []),
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 30;
  state.corp.clicks = 8;
  state.runner.credits = 20;
  const source = moveCorpCardToHq(state, FLOODGATE);
  const target = moveCorpCardToHq(state, targetDefinitionId);
  const extraGrid = options.extraGrid
    ? moveCorpCardToHq(state, GALVESTON)
    : undefined;
  const initial = structuredClone(state);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.payload?.cardId === target &&
      a.payload?.serverId === "new_remote",
  );
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.payload?.cardId === source &&
      a.payload?.serverId === "r1",
  );
  if (options.rezSource !== false)
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === source,
    );
  if (options.rezTarget)
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === target,
    );
  if (extraGrid)
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.payload?.cardId === extraGrid &&
        a.payload?.serverId === "r1",
    );
  state = toRunnerTurnFromCorpMain(state);
  return { state, source, target, initial };
}

function accessTarget(state: GameState, target: string) {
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
  // Root ordering is an Engine-offered choice when several installed cards exist.
  if (state.pendingChoice) {
    const choice = state.pendingChoice;
    const option = choice.options.find(
      (o) => o.value === target || o.id === target,
    );
    if (!option)
      throw new Error(
        "target access option missing: " + JSON.stringify(choice),
      );
    state = applyChoice(state, choice.side, option.id);
  }
  state = apply(state, "runner", (a) => a.type === "access_card");
  if (state.run?.accessedCardId !== target)
    throw new Error("unexpected accessed card " + state.run?.accessedCardId);
  return state;
}
function replay(initial: GameState, state: GameState) {
  const r = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(r.ok).toBe(true);
  expect(r.actualFinalStateHash).toBe(hashState(state));
}
function quote(state: GameState, target: string) {
  const d = CARD_DEFINITIONS_BY_ID[state.cardInstances[target]!.definitionId]!;
  return quoteAccessTrashCost(state, target, d, d.trashCost!);
}
function finishAccesses(state: GameState): GameState {
  for (let n = 0; state.run && n < 12; n++) {
    const corp = getLegalActions(state, "corp");
    if (corp.some((a) => a.type === "decline_maintenance"))
      state = apply(state, "corp", (a) => a.type === "decline_maintenance");
    else
      state = apply(
        state,
        "runner",
        (a) =>
          a.type === "decline_trash" ||
          a.type === "access_card" ||
          a.type === "continue_run",
      );
  }
  expect(state.run).toBeUndefined();
  return state;
}
function nextCorpMain(state: GameState): GameState {
  state = apply(state, "runner", (a) => a.type === "end_turn");
  while (state.pendingChoice)
    state = applyChoice(
      state,
      state.pendingChoice.side,
      state.pendingChoice.options[0]!.id,
    );
  return apply(state, "corp", (a) => a.type === "mandatory_draw");
}

describe("C22: experimental maintenance and exact access contribution", () => {
  it("legally installs/rezzes, pays maintenance before +4 instead of +1, and replays", () => {
    let { state, source, target, initial } = prepare();
    state = accessTarget(state, target);
    expect(quote(state, target).totalCost).toBe(5);
    expect(getLegalActions(state, "runner")).toEqual([]);
    expect(getLegalActions(state, "corp").map((a) => a.type)).toEqual([
      "enter_maintenance",
      "decline_maintenance",
    ]);
    state = apply(state, "corp", (a) => a.type === "enter_maintenance");
    expect(state.cardInstances[source]!.maintenance).toBe(true);
    const withoutState = structuredClone(state);
    delete withoutState.cardInstances[source]!.maintenance;
    expect(hashState(withoutState)).not.toBe(hashState(state));
    const withoutContribution = structuredClone(state);
    delete withoutContribution.run!.accessTrashContributions;
    expect(hashState(withoutContribution)).not.toBe(hashState(state));
    expect(quote(state, target)).toMatchObject({
      baseCost: 4,
      modifier: 4,
      totalCost: 8,
    });
    expect(getLegalActions(state, "corp")).toEqual([]);
    const trash = getLegalActions(state, "runner").find(
      (a) => a.type === "trash_accessed_card",
    )!;
    expect(trash.costs).toEqual([{ credits: 8 }]);
    const cash = state.runner.credits;
    state = apply(state, "runner", (a) => a.actionId === trash.actionId);
    expect(state.runner.credits).toBe(cash - 8);
    expect(state.run?.accessTrashContributions).toBeUndefined();
    expect(
      getPlayerView(state, "runner")
        .servers.find((s) => s.id === "r1")!
        .root.find((c) => c.definitionId === FLOODGATE)?.maintenance,
    ).toBe(true);
    replay(initial, state);
  });

  it("decline preserves +1 and does not ask the same source twice", () => {
    let { state, source, target, initial } = prepare("floodgate-decline");
    state = accessTarget(state, target);
    state = apply(state, "corp", (a) => a.type === "decline_maintenance");
    expect(state.cardInstances[source]!.maintenance).toBeUndefined();
    expect(quote(state, target).totalCost).toBe(5);
    expect(getLegalActions(state, "corp")).toEqual([]);
    state = apply(state, "runner", (a) => a.type === "decline_trash");
    replay(initial, state);
  });

  it("removes the now-unaffordable trash offer without spending Runner credits", () => {
    const f = prepare("floodgate-denial");
    f.state.runner.credits = 6;
    const initial = structuredClone(f.state);
    let state = accessTarget(f.state, f.target);
    expect(quote(state, f.target).totalCost).toBe(5);
    state = apply(state, "corp", (a) => a.type === "enter_maintenance");
    expect(quote(state, f.target).totalCost).toBe(8);
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "trash_accessed_card",
      ),
    ).toBe(false);
    state = apply(state, "runner", (a) => a.type === "decline_trash");
    expect(state.runner.credits).toBe(6);
    replay(initial, state);
  });

  it("rejects wrong side, stale scope and unaffordable repair without partial cost", () => {
    let { state, source, target } = prepare("floodgate-invalid");
    state = accessTarget(state, target);
    const action = getLegalActions(state, "corp").find(
      (a) => a.type === "enter_maintenance",
    )!;
    const submit = (s: GameState, side: "corp" | "runner", a: LegalAction) =>
      applyAction(s, {
        matchId: s.matchId,
        side,
        actionId: a.actionId,
        clientKnownStateVersion: a.expiresAtStateVersion,
      });
    expect(submit(state, "runner", action).ok).toBe(false);
    const old = structuredClone(state);
    state = apply(state, "corp", (a) => a.type === "enter_maintenance");
    expect(submit(state, "corp", action).ok).toBe(false);
    expect(old.cardInstances[source]!.maintenance).toBeUndefined();
    expect(
      getLegalActions(state, "corp").some((a) => a.type === "repair_card"),
    ).toBe(false);
  });

  it("keeps paid contribution after source leaves; no passive self-protection or hidden source offer", () => {
    let { state, source, target } = prepare("floodgate-leave");
    state = accessTarget(state, target);
    state = apply(state, "corp", (a) => a.type === "enter_maintenance");
    // Exercise the canonical leave-install primitive on the already-paid access snapshot.
    uninstallCorpInstalledCardToHq(state, source);
    expect(quote(state, target).totalCost).toBe(8);
    expect(
      quote(state, source).modifiers.some(
        (m) => m.sourceCardInstanceId === source,
      ),
    ).toBe(false);
    const initial = structuredClone(state);
    state = apply(state, "runner", (a) => a.type === "decline_trash");
    expect(state.cardInstances[source]!.maintenance).toBeUndefined();
    replay(initial, state);
  });

  it("does not refresh automatically; repair pays one normal action and two credits then restores +1", () => {
    let { state, source, target, initial } = prepare("floodgate-repair");
    state = accessTarget(state, target);
    state = apply(state, "corp", (a) => a.type === "enter_maintenance");
    state = finishAccesses(state);
    state = nextCorpMain(state);
    expect(state.cardInstances[source]!.maintenance).toBe(true);
    expect(quote(state, target).modifier).toBe(0);
    const cash = state.corp.credits,
      actions = state.corp.clicks;
    state = apply(
      state,
      "corp",
      (a) => a.type === "repair_card" && a.source === source,
    );
    expect(state.corp.credits).toBe(cash - 2);
    expect(state.corp.clicks).toBe(actions - 1);
    expect(state.cardInstances[source]!.maintenance).toBeUndefined();
    expect(quote(state, target).modifier).toBe(1);
    expect(
      getLegalActions(state, "corp").some((a) => a.type === "repair_card"),
    ).toBe(false);
    replay(initial, state);
  });

  it("repairs a derezzed installed source without rezzing it; refuses poor, actionless, stale and wrong-side attempts", () => {
    let { state, source, target } = prepare("floodgate-derez-repair");
    state = accessTarget(state, target);
    state = apply(state, "corp", (a) => a.type === "enter_maintenance");
    state = nextCorpMain(finishAccesses(state));
    state.cardInstances[source]!.rezzed = false;
    state.cardInstances[source]!.faceup = false;
    const initial = structuredClone(state);
    const repair = getLegalActions(state, "corp").find(
      (a) => a.type === "repair_card",
    )!;
    expect(repair).toBeDefined();
    const poor = structuredClone(state);
    poor.corp.credits = 1;
    const exhausted = structuredClone(state);
    exhausted.corp.clicks = 0;
    for (const invalid of [poor, exhausted]) {
      const before = hashState(invalid);
      expect(
        getLegalActions(invalid, "corp").some((a) => a.type === "repair_card"),
      ).toBe(false);
      expect(
        applyAction(invalid, {
          matchId: invalid.matchId,
          side: "corp",
          actionId: repair.actionId,
          clientKnownStateVersion: invalid.stateVersion,
        }).ok,
      ).toBe(false);
      expect(hashState(invalid)).toBe(before);
    }
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: repair.actionId,
        clientKnownStateVersion: state.stateVersion,
      }).ok,
    ).toBe(false);
    state = apply(state, "corp", (a) => a.type === "repair_card");
    const repairedEvent = state.eventLog.at(-1)!;
    const runnerEvent = toPublicEventForSide(repairedEvent, "runner");
    expect(runnerEvent.publicPayload.label).toBe(
      "Korp repariert eine installierte Karte.",
    );
    for (const event of [
      repairedEvent.publicPayload,
      runnerEvent.publicPayload,
      getPlayerView(state, "runner").publicEvents.at(-1)!.publicPayload,
    ]) {
      expect(JSON.stringify(event)).not.toContain("Floodgate");
      for (const key of [
        "title",
        "cardTitle",
        "sourceTitle",
        "cardDefinitionId",
        "sourceDefinitionId",
      ])
        expect(event[key]).toBeUndefined();
    }
    const repairedView = getPlayerView(state, "runner")
      .servers.find((s) => s.id === "r1")!
      .root.find((c) => !c.known);
    expect(repairedView).toBeDefined();
    expect(repairedView?.definitionId).toBeUndefined();
    expect(repairedView?.maintenance).toBeUndefined();
    expect(state.cardInstances[source]!.rezzed).toBe(false);
    expect(quote(state, target).modifier).toBe(0);
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: repair.actionId,
        clientKnownStateVersion: initial.stateVersion,
      }).ok,
    ).toBe(false);
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === source,
    );
    expect(quote(state, target).modifier).toBe(1);
    replay(initial, state);
  });

  it("binds the spike to one access, including a later access to the same target", () => {
    let { state, source, target, initial } = prepare("floodgate-reaccess");
    state = accessTarget(state, target);
    state = apply(state, "corp", (a) => a.type === "enter_maintenance");
    const firstAccess = state.run!.accessTrashContributions![0]!.accessId;
    state = finishAccesses(state);
    state = accessTarget(state, target);
    expect(state.run!.runId).toBeGreaterThan(0);
    expect(state.run?.accessTrashContributions).toBeUndefined();
    expect(state.run?.accessProtectionDecisions).toBeUndefined();
    expect(quote(state, target).modifier).toBe(0);
    expect(state.cardInstances[source]!.maintenance).toBe(true);
    expect(JSON.stringify(state.run)).not.toContain(firstAccess);
    state = finishAccesses(state);
    replay(initial, state);
  });

  it("does not offer protection on itself or a different fort and does not reveal hidden future cards", () => {
    const f = prepare("floodgate-exclusions");
    let { state, source, target } = f;
    const root = state.corp.servers.find((s) => s.id === "r1")!;
    root.root = [source, target];
    state = accessTarget(state, source);
    expect(
      getLegalActions(state, "corp").some(
        (a) => a.type === "enter_maintenance",
      ),
    ).toBe(false);
    expect(
      quote(state, source).modifiers.some(
        (m) => m.sourceCardInstanceId === source,
      ),
    ).toBe(false);
    let other = prepare("floodgate-other");
    const r = other.state.corp.servers.find((s) => s.id === "r1")!;
    r.root = r.root.filter((id) => id !== other.source);
    other.state.corp.servers
      .find((s) => s.id === "hq")!
      .root.push(other.source);
    other.state.cardInstances[other.source]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId: "hq",
    };
    other.state = accessTarget(other.state, other.target);
    expect(getLegalActions(other.state, "corp")).toEqual([]);
    expect(quote(other.state, other.target).modifier).toBe(0);
    const hidden = prepare("floodgate-hidden", { rezSource: false });
    hidden.state.cardInstances[hidden.source]!.rezzed = false;
    hidden.state.cardInstances[hidden.source]!.faceup = false;
    const alternate = structuredClone(hidden.state);
    alternate.cardInstances[hidden.source]!.definitionId = 557;
    const view = JSON.stringify(getPlayerView(hidden.state, "runner"));
    expect(view).toBe(JSON.stringify(getPlayerView(alternate, "runner")));
    expect(view).not.toContain("Floodgate");
    hidden.state = accessTarget(hidden.state, hidden.target);
    expect(getLegalActions(hidden.state, "corp")).toEqual([]);
  });

  it("preserves installed maintenance through relocation but clears leave/reinstall state", () => {
    let { state, source, target } = prepare("floodgate-move");
    state = accessTarget(state, target);
    state = apply(state, "corp", (a) => a.type === "enter_maintenance");
    state = nextCorpMain(finishAccesses(state));
    const remote = state.corp.servers.find((s) => s.id === "r1")!;
    remote.root = remote.root.filter((id) => id !== source);
    state.corp.servers.find((s) => s.id === "hq")!.root.push(source);
    state.cardInstances[source]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId: "hq",
    };
    const relocated = structuredClone(state);
    state = apply(state, "corp", (a) => a.type === "gain_credit");
    expect(state.cardInstances[source]!.maintenance).toBe(true);
    replay(relocated, state);
    uninstallCorpInstalledCardToHq(state, source);
    expect(state.cardInstances[source]!.maintenance).toBeUndefined();
    const initial = structuredClone(state);
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.payload?.cardId === source &&
        a.payload?.serverId === "r1",
    );
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === source,
    );
    expect(state.cardInstances[source]!.maintenance).toBeUndefined();
    expect(quote(state, target).modifier).toBe(1);
    replay(initial, state);
  });

  it("resolves the existing accessed-card payment first, then adds independent price sources normally", () => {
    let { state, source, target, initial } = prepare("floodgate-ambush", {
      targetDefinitionId: 557,
      extraGrid: true,
      rezTarget: true,
    });
    state = accessTarget(state, target);
    expect(state.pendingChoice?.side).toBe("corp");
    expect(getLegalActions(state, "corp").map((a) => a.type)).toEqual([
      "resolve_choice",
    ]);
    expect(getLegalActions(state, "runner")).toEqual([]);
    expect(state.cardInstances[source]!.maintenance).toBeUndefined();
    const cash = state.corp.credits;
    state = applyChoice(state, "corp", "decline");
    expect(state.corp.credits).toBe(cash);
    expect(quote(state, target).modifier).toBe(3);
    state = apply(state, "corp", (a) => a.type === "enter_maintenance");
    expect(quote(state, target)).toMatchObject({
      baseCost: 0,
      modifier: 6,
      totalCost: 6,
    });
    expect(
      quote(state, target)
        .modifiers.map((m) => m.amount)
        .sort(),
    ).toEqual([2, 4]);
    state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
    expect(state.runner.credits).toBe(14);
    replay(initial, state);
  });

  it("derez/rez does not repair and the visible state does not disclose a derezzed identity", () => {
    let { state, source, target } = prepare("floodgate-derez");
    state = accessTarget(state, target);
    state = apply(state, "corp", (a) => a.type === "enter_maintenance");
    state.cardInstances[source]!.rezzed = false;
    state.cardInstances[source]!.faceup = false;
    const initial = structuredClone(state);
    expect(quote(state, target).totalCost).toBe(8);
    const root = getPlayerView(state, "runner").servers.find(
      (s) => s.id === "r1",
    )!.root;
    expect(root.find((c) => c.maintenance)).toMatchObject({
      known: false,
      maintenance: true,
    });
    expect(root.find((c) => c.maintenance)?.definitionId).toBeUndefined();
    state = nextCorpMain(finishAccesses(state));
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === source,
    );
    expect(state.cardInstances[source]!.maintenance).toBe(true);
    expect(quote(state, target).modifier).toBe(0);
    state = apply(
      state,
      "corp",
      (a) => a.type === "repair_card" && a.source === source,
    );
    expect(quote(state, target).modifier).toBe(1);
    replay(initial, state);
  });

  it("does not protect agendas and never offers repair in the opposing turn or during a run", () => {
    let { state, source, target, initial } = prepare("floodgate-agenda", {
      targetDefinitionId: 638,
    });
    state = accessTarget(state, target);
    expect(getLegalActions(state, "corp")).toEqual([]);
    expect(
      getLegalActions(state, "runner").some((a) => a.type === "steal_agenda"),
    ).toBe(true);
    expect(state.cardInstances[source]!.maintenance).toBeUndefined();
    state = apply(state, "runner", (a) => a.type === "steal_agenda");
    replay(initial, state);
    const maintenance = prepare("floodgate-opponent");
    let s = accessTarget(maintenance.state, maintenance.target);
    s = apply(s, "corp", (a) => a.type === "enter_maintenance");
    expect(
      getLegalActions(s, "corp").some((a) => a.type === "repair_card"),
    ).toBe(false);
    s = finishAccesses(s);
    expect(
      getLegalActions(s, "corp").some((a) => a.type === "repair_card"),
    ).toBe(false);
  });

  it.each([
    [
      "different access",
      (s: GameState) => {
        s.run!.accessTrashContributions![0]!.accessId += "stale";
      },
    ],
    [
      "different source",
      (s: GameState) => {
        s.run!.accessTrashContributions![0]!.sourceCardInstanceId =
          s.corp.identity;
      },
    ],
    [
      "different target",
      (s: GameState) => {
        s.run!.accessTrashContributions![0]!.targetCardInstanceId =
          s.corp.identity;
      },
    ],
    [
      "different fort",
      (s: GameState) => {
        s.run!.accessTrashContributions![0]!.serverId = "hq";
      },
    ],
    [
      "changed amount",
      (s: GameState) => {
        s.run!.accessTrashContributions![0]!.amount = 5;
      },
    ],
    [
      "changed title",
      (s: GameState) => {
        s.run!.accessTrashContributions![0]!.sourceTitle = "unbound";
      },
    ],
    [
      "duplicate contribution",
      (s: GameState) => {
        s.run!.accessTrashContributions!.push({
          ...s.run!.accessTrashContributions![0]!,
        });
      },
    ],
    [
      "unbound decisions",
      (s: GameState) => {
        delete s.run!.accessProtectionDecisions;
      },
    ],
    [
      "new nested field",
      (s: GameState) => {
        Object.assign(s.run!.accessTrashContributions![0]!, {
          futureTarget: "hidden",
        });
      },
    ],
  ])("rejects corrupted resolved provenance: %s", (_name, mutate) => {
    const f = prepare("floodgate-invariant");
    let state = accessTarget(f.state, f.target);
    state = apply(state, "corp", (a) => a.type === "enter_maintenance");
    const good: string[] = [];
    validateRunState(good, state);
    expect(good).toEqual([]);
    mutate(state);
    const errors: string[] = [];
    validateRunState(errors, state);
    expect(errors.length).toBeGreaterThan(0);
  });
});
