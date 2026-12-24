import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  ServerId,
  VisibleCorpIcePostInstallSourceRezBranchesQuote,
} from "@netgrid/shared";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  apply,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  ONR_V1_1_2K_RUNNER_DECK,
  putCorpIceOnServer,
  removeEverywhere,
  scoreCorpAgendaForTest,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import * as registry from "../../card-implementations/registry";
import {
  visibleCorpIcePostInstallFortRunQuote,
  visibleCorpIcePostInstallRunQuote,
  visibleCorpIcePostInstallSourceRezBranchesQuote,
} from "./visible-post-rez-run-quote";
import { certifyPostInstallRezComposition } from "./post-install-rez-composition";
import { agendaPoints } from "../win-conditions";
import * as agendaPointPayment from "../state/corp-agenda-point-cost";

afterEach(() => vi.restoreAllMocks());

function fixture(credits: number, glacierCopies = 1) {
  const required = [
    9, 18, 94, 75, 83, 456, 79, 622, 491, 90, 11, 72, 15, 401, 1021,
  ];
  const runnerRequired = [50, 54, 248, 351];
  let state = createGameAfterSetup({
    seed: "post-install-exact-source-rez",
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      id: "exact-source-rez",
      cards: [
        ...required.map((id) => ({
          id,
          quantity: id === 15 ? glacierCopies : 1,
        })),
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (entry) => !required.includes(entry.id),
        ),
      ],
    },
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [
        ...runnerRequired.map((id) => ({ id, quantity: 1 })),
        ...ONR_V1_1_2K_RUNNER_DECK.cards.filter(
          (entry) => !runnerRequired.includes(entry.id),
        ),
      ],
    },
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  state.corp.credits = credits;
  return state;
}

function install(
  state: GameState,
  source: CardInstanceId,
  serverId: ServerId,
): LegalAction {
  const action = getLegalActions(state, "corp").find(
    (action) =>
      action.type === "install_card" &&
      action.source === source &&
      action.payload?.serverId === serverId &&
      action.payload?.placement === "ice",
  );
  if (!action) throw new Error("Expected real source install action");
  return action;
}

function quote(
  action: LegalAction,
): VisibleCorpIcePostInstallSourceRezBranchesQuote {
  const value = action.payload?.postInstallSourceRezBranchesQuoteJson;
  if (typeof value !== "string")
    throw new Error("Expected exact source-rez branch payload");
  return JSON.parse(value) as VisibleCorpIcePostInstallSourceRezBranchesQuote;
}

function rezBranch(
  state: GameState,
  action: LegalAction,
  branch: Extract<
    VisibleCorpIcePostInstallSourceRezBranchesQuote,
    { complete: true }
  >["branches"][number],
) {
  const original = structuredClone(state);
  let next = apply(
    state,
    "corp",
    (candidate) => candidate.actionId === action.actionId,
  );
  expect(next.corp.credits).toBe(branch.funding.availableCreditsAfterInstall);
  // Explicitly satisfy the quoted funding precondition in this test fixture;
  // the quote never claims that the unfunded original state executed a rez.
  next.corp.credits += branch.funding.requiredAdditionalCredits;
  expect(next.corp.credits).toBe(branch.funding.creditsBeforeSourceRez);
  next = toRunnerTurnFromCorpMain(next);
  const serverId = branch.sourceRez.projectedServerId;
  next = apply(
    next,
    "runner",
    (candidate) =>
      candidate.type === "start_run" &&
      candidate.payload?.serverId === serverId,
  );
  const choice = branch.sourceRez.variableRezChoice;
  const rezAction = getLegalActions(next, "corp").find((candidate) => {
    if (candidate.type !== "rez_ice" || candidate.source !== action.source)
      return false;
    if (choice === null)
      return candidate.payload?.variableRezKind === undefined;
    if (choice.kind === "x_strength" || choice.kind === "x_counters")
      return candidate.payload?.variableRezValue === choice.value;
    if (choice.kind === "paid_end_the_run_subroutines")
      return (
        candidate.payload?.effectiveSubroutineCountAfterRez ===
        choice.subroutineCount
      );
    return (
      candidate.payload?.selectedSubtypesAfterRez ===
      choice.selectedSubtypes.join(",")
    );
  });
  if (!rezAction) throw new Error("Expected actual current source rez action");
  expect(rezAction.actionId).not.toBe(branch.sourceRez.actionId);
  expect(rezAction.expiresAtStateVersion).toBe(next.stateVersion);
  expect(
    rezAction.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
  ).toBe(branch.sourceRez.credits);
  const pointsBefore = agendaPoints(next, "corp");
  const pointCost = branch.sourceRez.mandatoryAdditionalCosts.agendaPoints;
  if (pointCost > 0) expect(rezAction.payload?.agendaPointCost).toBe(pointCost);
  next = apply(
    next,
    "corp",
    (candidate) => candidate.actionId === rezAction.actionId,
  );
  expect(next.corp.credits).toBe(branch.funding.creditsAfterSourceRez);
  expect(agendaPoints(next, "corp")).toBe(pointsBefore - pointCost);
  const actualIce = getPlayerView(next, "corp").servers.find(
    (server) => server.id === serverId,
  )!.ice;
  for (const card of branch.ice) {
    const actual = actualIce.find(
      (entry) => entry.instanceId === card.instanceId,
    )!;
    expect(card.effectiveRunQuote).toEqual(actual.effectiveRunQuote);
    expect(card.subtypes).toEqual(actual.subtypes);
  }
  if (branch.funding.requiredAdditionalCredits === 0) {
    const replay = replayEvents(
      original,
      next.eventLog.slice(original.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(next));
  }
  return next;
}

function runQuoteOf(
  card: Extract<
    VisibleCorpIcePostInstallSourceRezBranchesQuote,
    { complete: true }
  >["branches"][number]["ice"][number],
) {
  if (!card.rezzed) throw new Error("expected_rezzed_branch_layer");
  return card.effectiveRunQuote;
}

function nativeRunnerInstallation(definitionId: number) {
  let state = toRunnerTurnFromCorpMain(fixture(50));
  state.runner.credits = 100;
  const id = moveRunnerCardToGrip(state, definitionId);
  state = apply(
    state,
    "runner",
    (action) => action.type === "install_card" && action.source === id,
  );
  expect(state.cardInstances[id]!.zone).toEqual({
    side: "runner",
    zone: "rig",
  });
  state = apply(state, "runner", (action) => action.type === "end_turn");
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  return { state, id };
}

describe("exact source-only post-install rez branches", () => {
  it.each([491, 622, 90, 1021])(
    "binds the sole fixed source %s to one fresh whole-fort branch and its actual replay",
    (definitionId) => {
      const state = fixture(30);
      const source = moveCorpCardToHq(state, definitionId);
      const original = structuredClone(state);
      const action = install(state, source, "new_remote");
      expect(action.payload?.postInstallRezQuoteDomain).toBe(
        "single_source_rez",
      );
      const result = quote(action);
      if (!result.complete) throw new Error(result.reason);
      expect(result.branches).toHaveLength(1);
      expect(result.iceOrder).toEqual([source]);
      const branch = result.branches[0]!;
      expect(branch.sourceRez).toEqual({
        actionId: action.actionId,
        cardId: source,
        iceDefinitionId: definitionId,
        targetServerId: "new_remote",
        projectedServerId: result.projectedServerId,
        expiresAtStateVersion: state.stateVersion,
        credits: action.payload!.postInstallRezQuoteFinalCredits,
        mandatoryAdditionalCosts: { agendaPoints: 0 },
        variableRezChoice: null,
      });
      expect(branch.funding.requiredAdditionalCredits).toBe(0);
      expect(result.installedIce[0]!.rezzed).toBe(false);
      expect(state).toEqual(original);
      rezBranch(state, action, branch);
    },
  );

  it.each([491, 1021])(
    "freshly quotes Dog Pile and source %s after its actual rez lifecycle instead of composing old rows",
    (definitionId) => {
      const state = fixture(30);
      const inner = putCorpIceOnServer(state, "hq", 79);
      state.cardInstances[inner]!.rezzed = true;
      state.cardInstances[inner]!.faceup = true;
      const source = moveCorpCardToHq(state, definitionId);
      const action = install(state, source, "hq");
      expect(action.payload?.postInstallRezQuoteDomain).toBe(
        "single_source_rez",
      );
      const fort = JSON.parse(
        action.payload!.postInstallFortRunQuoteJson as string,
      );
      expect(fort.rezComposition).toMatchObject({
        status: "not_certified",
        reason: "relative_ice_dependency",
      });
      const result = quote(action);
      if (!result.complete) throw new Error(result.reason);
      const before = result.installedIce[0]!;
      if (!before.rezzed)
        throw new Error("Expected the existing rezzed receiver");
      expect(before.effectiveRunQuote.effectiveStrength).toBe(0);
      const after = runQuoteOf(result.branches[0]!.ice[0]!);
      expect(after.effectiveStrength).toBe(1);
      expect(
        after.subroutines.find((sub) => sub.type === "do_damage")?.amount,
      ).toBe(1);
      rezBranch(state, action, result.branches[0]!);
    },
  );

  it("keeps an unaffordable fixed source as an explicit future funding precondition without a negative live state", () => {
    const state = fixture(0);
    const source = moveCorpCardToHq(state, 491);
    const original = structuredClone(state);
    const action = install(state, source, "new_remote");
    const result = quote(action);
    if (!result.complete) throw new Error(result.reason);
    const branch = result.branches[0]!;
    expect(branch.sourceRez.credits).toBeGreaterThan(0);
    expect(branch.funding).toEqual({
      kind: "minimum_credit_precondition",
      availableCreditsAfterInstall: 0,
      requiredAdditionalCredits: branch.sourceRez.credits,
      creditsBeforeSourceRez: branch.sourceRez.credits,
      creditsAfterSourceRez: 0,
      creditGainOnSourceRez: 0,
    });
    expect(state).toEqual(original);
    const installed = apply(
      state,
      "corp",
      (candidate) => candidate.actionId === action.actionId,
    );
    expect(installed.corp.credits).toBe(0);
    expect(installed.cardInstances[source]!.rezzed).toBe(false);
  });

  it("rejects stale state, side, timing and source bindings before producing a future source receipt", () => {
    const state = fixture(30);
    const source = moveCorpCardToHq(state, 491);
    const action = install(state, source, "new_remote");
    for (const wrong of [
      { ...action, expiresAtStateVersion: state.stateVersion - 1 },
      { ...action, side: "runner" as const },
      { ...action, timingPoint: "run.approach_ice" as const },
      { ...action, source: "other-source" },
    ])
      expect(
        visibleCorpIcePostInstallSourceRezBranchesQuote(state, wrong),
      ).toBeUndefined();
  });

  it("quotes and natively pays the source-only subset while a conditional-price sibling remains unrezzed", () => {
    const state = fixture(4);
    const inner = putCorpIceOnServer(state, "hq", 9);
    const source = moveCorpCardToHq(state, 18);
    const action = install(state, source, "hq");
    const fort = JSON.parse(
      String(action.payload?.postInstallFortRunQuoteJson),
    );
    expect(fort.rezComposition).toMatchObject({
      status: "not_certified",
      reason: "additional_rez_cost_dependency",
    });
    expect(action.payload?.postInstallRezQuoteDomain).toBe(
      "joint_rez_composition",
    );
    const result = quote(action);
    expect(result).toMatchObject({
      complete: true,
      sourceOnlyScope: "preserve_unrezzed_siblings",
    });
    if (!result.complete) throw Error(result.reason);
    expect(result.branches[0]!.funding).toMatchObject({
      requiredAdditionalCredits: 0,
      creditsBeforeSourceRez: 3,
      creditsAfterSourceRez: 0,
    });
    expect(
      result.branches[0]!.ice.find((c) => c.instanceId === inner)?.rezzed,
    ).toBe(false);
    const next = rezBranch(state, action, result.branches[0]!);
    expect(next.cardInstances[source]!.rezzed).toBe(true);
    expect(next.cardInstances[inner]!.rezzed).toBe(false);
    expect(next.corp.credits).toBe(0);
  });

  it("preserves the joint domain while quoting only the source against an unrezzed sibling", () => {
    const state = fixture(30);
    const inner = putCorpIceOnServer(state, "hq", 622);
    const source = moveCorpCardToHq(state, 491);
    const action = install(state, source, "hq");
    expect(action.payload?.postInstallRezQuoteDomain).toBe(
      "joint_rez_composition",
    );
    const subset = quote(action);
    expect(subset).toMatchObject({
      complete: true,
      sourceOnlyScope: "preserve_unrezzed_siblings",
    });
    if (!subset.complete) throw Error(subset.reason);
    expect(
      subset.branches[0]!.ice.find((c) => c.instanceId === inner)?.rezzed,
    ).toBe(false);
    const next = rezBranch(state, action, subset.branches[0]!);
    expect(next.cardInstances[inner]!.rezzed).toBe(false);
  });

  it("retains the install snapshot but refuses a source whose point cost has no current funding", () => {
    const state = fixture(30);
    expect(agendaPoints(state, "corp")).toBe(0);
    const source = moveCorpCardToHq(state, 15);
    const action = install(state, source, "new_remote");
    expect(action.payload?.postInstallRezQuoteDomain).toBe("single_source_rez");
    expect(quote(action)).toMatchObject({
      complete: false,
      reason: "mandatory_rez_cost_projection_required",
      unavailableIceId: source,
    });
    expect(
      JSON.parse(action.payload!.postInstallFortRunQuoteJson as string)
        .complete,
    ).toBe(true);
  });

  it.each(["scored", "bonus", "bonus_before_scored"] as const)(
    "pays the actual %s point pool on independent source branches and matches native rez plus replay",
    (pool) => {
      const state = fixture(30);
      const agenda =
        pool === "bonus" ? undefined : scoreCorpAgendaForTest(state, 401);
      if (pool !== "scored") state.corpBonusAgendaPoints = 1;
      const source = moveCorpCardToHq(state, 15);
      const original = structuredClone(state);
      const pointsBefore = agendaPoints(state, "corp");
      const payments = vi.spyOn(agendaPointPayment, "spendCorpAgendaPoints");
      const action = install(state, source, "new_remote");
      const result = quote(action);
      expect(result.complete).toBe(true);
      if (!result.complete) throw new Error(result.reason);
      expect(result.branches).toHaveLength(1);
      expect(result.branches[0]!.sourceRez.mandatoryAdditionalCosts).toEqual({
        agendaPoints: 1,
      });
      // These are actual canonical payment transitions, not a quoted numeric
      // subtraction. Each fort offer must own an independent paid point bank.
      expect(payments.mock.calls.length).toBeGreaterThan(1);
      for (const [paid, cost] of payments.mock.calls) {
        expect(paid).not.toBe(state);
        expect(cost).toBe(1);
        expect(agendaPoints(paid, "corp")).toBe(pointsBefore - cost);
        if (agenda)
          expect(paid.cardInstances[agenda]!.agendaPointsSpent ?? 0).toBe(
            pool === "scored" ? 1 : 0,
          );
      }
      expect(new Set(payments.mock.calls.map(([paid]) => paid)).size).toBe(
        payments.mock.calls.length,
      );
      expect(state).toEqual(original);
      const next = rezBranch(state, action, result.branches[0]!);
      expect(agendaPoints(next, "corp")).toBe(pointsBefore - 1);
      if (pool !== "scored") expect(next.corpBonusAgendaPoints).toBe(0);
      expect(state).toEqual(original);
    },
  );

  it("keeps the joint point-paid combination uncertified and pays only the quoted source subset", () => {
    const state = fixture(30, 2);
    state.corpBonusAgendaPoints = 2;
    const inner = putCorpIceOnServer(state, "hq", 15);
    const source = Object.values(state.cardInstances).find(
      (card) => card.definitionId === 15 && card.instanceId !== inner,
    )!.instanceId;
    removeEverywhere(state, source);
    state.corp.hq.unshift(source);
    state.cardInstances[source]!.zone = { side: "corp", zone: "hq" };
    state.cardInstances[source]!.faceup = false;
    state.cardInstances[source]!.rezzed = false;
    const original = structuredClone(state);
    const action = install(state, source, "hq");
    expect(action.payload?.postInstallRezQuoteDomain).toBe(
      "joint_rez_composition",
    );
    const subset = quote(action);
    expect(subset).toMatchObject({
      complete: true,
      sourceOnlyScope: "preserve_unrezzed_siblings",
    });
    if (!subset.complete) throw Error(subset.reason);
    expect(
      subset.branches[0]!.ice.find((c) => c.instanceId === inner)?.rezzed,
    ).toBe(false);
    const next = rezBranch(state, action, subset.branches[0]!);
    expect(next.cardInstances[inner]!.rezzed).toBe(false);
    expect(
      JSON.parse(action.payload!.postInstallFortRunQuoteJson as string),
    ).toMatchObject({
      complete: true,
      rezComposition: {
        status: "not_certified",
        reason: "additional_rez_cost_dependency",
      },
    });
    expect(state).toEqual(original);
  });

  it.each([11, 72])(
    "does not execute a later RNG/trace routine while projecting fixed source %s",
    (definitionId) => {
      const state = fixture(30);
      const source = moveCorpCardToHq(state, definitionId);
      const original = structuredClone(state);
      const action = install(state, source, "new_remote");
      const result = quote(action);
      if (!result.complete) throw new Error(result.reason);
      expect(
        runQuoteOf(result.branches[0]!.ice[0]!).subroutines.length,
      ).toBeGreaterThan(0);
      expect(state).toEqual(original);
      const next = rezBranch(state, action, result.branches[0]!);
      expect(next.randomCounter).toBe(original.randomCounter);
      expect(next.trace).toBeUndefined();
      if (definitionId === 72)
        expect(result.branches[0]!.funding.creditGainOnSourceRez).toBe(2);
    },
  );

  it.each(["rng", "trace", "unknown_gain_field"] as const)(
    "keeps an unmodeled %s OnRez lifecycle incomplete without executing it",
    (kind) => {
      const lookup = registry.cardImplementationForDefinitionId;
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => {
        const value = lookup(id);
        if (id !== 622 || !value) return value;
        const effect =
          kind === "rng"
            ? ({
                kind: "corp_random_discard_from_hq",
                count: 1,
                visibility: "hidden_info_barrier",
              } as const)
            : kind === "trace"
              ? ({
                  kind: "trace",
                  traceLimit: 1,
                  onSuccess: [],
                  visibility: "public",
                } as const)
              : ({
                  kind: "gain_credits",
                  recipient: "corp",
                  amount: 2,
                  visibility: "public",
                  unmodeledCreditGainDependency: true,
                } as const);
        return {
          ...value,
          lifecycle: { ...value.lifecycle, on_rez: [effect] },
        };
      });
      const state = fixture(30);
      const source = moveCorpCardToHq(state, 622);
      const original = structuredClone(state);
      const result = quote(install(state, source, "new_remote"));
      expect(result).toMatchObject({
        complete: false,
        reason: "on_rez_lifecycle_projection_required",
      });
      expect(result).not.toHaveProperty("branches");
      expect(state).toEqual(original);
    },
  );

  it.each([248, 351])(
    "recognizes actual public Runner installation %s without guessing visibility metadata",
    (definitionId) => {
      const { state, id } = nativeRunnerInstallation(definitionId);
      expect(state.cardInstances[id]!.faceup).toBe(true);
      const source = moveCorpCardToHq(state, 491);
      const action = install(state, source, "new_remote");
      const result = quote(action);
      if (!result.complete) throw new Error(result.reason);
      expect(action.payload).toHaveProperty("postInstallEffectiveRunQuoteJson");
      rezBranch(state, action, result.branches[0]!);
    },
  );

  it.each([491, 94])(
    "keeps every private future payload identical under opaque installed identity changes for source %s",
    (definitionId) => {
      const { state, id } = nativeRunnerInstallation(50);
      expect(state.cardInstances[id]!.faceup).toBe(false);
      const source = moveCorpCardToHq(state, definitionId);
      const before = install(state, source, "new_remote");
      const beforeView = getPlayerView(state, "corp");
      // Synthetic alternate concealed identity at the same installed position.
      state.cardInstances[id]!.definitionId = 54;
      const after = install(state, source, "new_remote");
      const afterView = getPlayerView(state, "corp");
      expect(afterView).toEqual(beforeView);
      expect(JSON.stringify(afterView)).not.toContain(JSON.stringify(id));
      expect(after.payload).toEqual(before.payload);
      expect(quote(after)).toMatchObject({
        complete: false,
        reason: "hidden_background_source",
        unavailableIceId: null,
      });
      expect(
        JSON.parse(after.payload!.postInstallFortRunQuoteJson as string),
      ).toMatchObject({
        complete: false,
        reason: "hidden_background_source",
        unavailableIceId: null,
      });
      expect(after.payload).not.toHaveProperty(
        "postInstallEffectiveRunQuoteJson",
      );
      expect(quote(after)).not.toHaveProperty("branches");
      expect(quote(after)).not.toHaveProperty("installedIce");
      expect(after.costs).toEqual(before.costs);
    },
  );

  it("refuses concealed background before any definition lookup in every future producer and certification", () => {
    const { state, id } = nativeRunnerInstallation(50);
    const source = moveCorpCardToHq(state, 94);
    const action = install(state, source, "new_remote");
    Object.defineProperty(state.cardInstances[id]!, "definitionId", {
      configurable: true,
      get: () => {
        throw new Error("Concealed definition must not be examined");
      },
    });
    expect(
      visibleCorpIcePostInstallSourceRezBranchesQuote(state, action),
    ).toMatchObject({ complete: false, reason: "hidden_background_source" });
    expect(visibleCorpIcePostInstallFortRunQuote(state, action)).toMatchObject({
      complete: false,
      reason: "hidden_background_source",
    });
    expect(
      visibleCorpIcePostInstallRunQuote(state, source, "new_remote", "r1"),
    ).toBeUndefined();
    expect(certifyPostInstallRezComposition(state, [])).toEqual({
      status: "not_certified",
      reason: "hidden_background_source",
    });
    Reflect.deleteProperty(state.cardInstances[id]!, "faceup");
    expect(
      visibleCorpIcePostInstallSourceRezBranchesQuote(state, action),
    ).toMatchObject({ complete: false, reason: "hidden_background_source" });
  });

  it("quotes Sandstorm first ETR behind rezzed Filter with an honest one-credit precondition", () => {
    const state = fixture(6);
    const inner = putCorpIceOnServer(state, "hq", 456);
    state.cardInstances[inner]!.rezzed = true;
    state.cardInstances[inner]!.faceup = true;
    const source = moveCorpCardToHq(state, 94);
    const original = structuredClone(state);
    const action = install(state, source, "hq");
    const result = quote(action);
    expect(result).toMatchObject({
      complete: true,
      actionId: action.actionId,
      cardId: source,
      iceDefinitionId: 94,
      targetServerId: "hq",
      projectedServerId: "hq",
      expiresAtStateVersion: state.stateVersion,
      iceOrder: [inner, source],
    });
    if (!result.complete) throw new Error(result.reason);
    expect(result.installedIce.map((card) => card.rezzed)).toEqual([
      true,
      false,
    ]);
    expect(result.branches).toHaveLength(1);
    const branch = result.branches[0]!;
    expect(branch.sourceRez).toMatchObject({
      actionId: action.actionId,
      credits: 6,
      mandatoryAdditionalCosts: { agendaPoints: 0 },
      variableRezChoice: {
        kind: "paid_end_the_run_subroutines",
        subroutineCount: 1,
      },
    });
    expect(branch.funding).toEqual({
      kind: "minimum_credit_precondition",
      availableCreditsAfterInstall: 5,
      requiredAdditionalCredits: 1,
      creditsBeforeSourceRez: 6,
      creditsAfterSourceRez: 0,
      creditGainOnSourceRez: 0,
    });
    expect(runQuoteOf(branch.ice[1]!).subroutines).toHaveLength(1);
    expect(state).toEqual(original);
    rezBranch(state, action, branch);
  });

  it("separately certifies both exact Credit Blocks subtype payments in a new remote", () => {
    const state = fixture(7);
    const source = moveCorpCardToHq(state, 75);
    const action = install(state, source, "new_remote");
    const result = quote(action);
    if (!result.complete) throw new Error(result.reason);
    expect(result.projectedServerId).toBe("r1");
    expect(result.branches.map((branch) => branch.sourceRez)).toEqual([
      expect.objectContaining({
        credits: 6,
        variableRezChoice: {
          kind: "alternate_subtype",
          selectedSubtypes: ["sentry"],
        },
      }),
      expect.objectContaining({
        credits: 7,
        variableRezChoice: {
          kind: "alternate_subtype",
          selectedSubtypes: ["wall"],
        },
      }),
    ]);
    for (const branch of result.branches) {
      expect(branch.funding.requiredAdditionalCredits).toBe(0);
      rezBranch(state, action, branch);
    }
  });

  it("quotes Homing Missile only at X=0 without promising trace success", () => {
    const state = fixture(12);
    const source = moveCorpCardToHq(state, 83);
    const action = install(state, source, "new_remote");
    const result = quote(action);
    if (!result.complete) throw new Error(result.reason);
    expect(result.branches).toHaveLength(1);
    const branch = result.branches[0]!;
    expect(branch.sourceRez).toMatchObject({
      credits: 4,
      variableRezChoice: { kind: "x_strength", value: 0 },
    });
    expect(runQuoteOf(branch.ice[0]!)).toMatchObject({
      effectiveStrength: 0,
      subroutines: [
        expect.objectContaining({ type: "initiate_trace", traceLimit: 0 }),
      ],
    });
    expect(
      runQuoteOf(branch.ice[0]!).subroutines.some(
        (routine) => routine.type === "end_the_run",
      ),
    ).toBe(false);
    rezBranch(state, action, branch);
  });

  it("requotes an existing relative layer after the exact source rez", () => {
    const state = fixture(20);
    const inner = putCorpIceOnServer(state, "hq", 79);
    state.cardInstances[inner]!.rezzed = true;
    state.cardInstances[inner]!.faceup = true;
    const source = moveCorpCardToHq(state, 94);
    const action = install(state, source, "hq");
    const result = quote(action);
    if (!result.complete) throw new Error(result.reason);
    expect(result.installedIce[0]!.effectiveRunQuote?.effectiveStrength).toBe(
      0,
    );
    expect(runQuoteOf(result.branches[0]!.ice[0]!).effectiveStrength).toBe(1);
    expect(
      runQuoteOf(result.branches[0]!.ice[0]!).subroutines.find(
        (routine) => routine.type === "do_damage",
      )?.amount,
    ).toBe(1);
    rezBranch(state, action, result.branches[0]!);
  });

  it("stays unavailable when another layer would require a further rez", () => {
    const state = fixture(20);
    const inner = putCorpIceOnServer(state, "hq", 456);
    const source = moveCorpCardToHq(state, 94);
    const result = quote(install(state, source, "hq"));
    expect(result).toMatchObject({
      complete: false,
      reason: "other_ice_unrezzed",
      unavailableIceId: inner,
    });
    expect(result).not.toHaveProperty("branches");
  });

  it("preserves a missing resolved variable state on another rezzed layer as incomplete", () => {
    const state = fixture(20);
    const inner = putCorpIceOnServer(state, "hq", 83);
    state.cardInstances[inner]!.rezzed = true;
    state.cardInstances[inner]!.faceup = true;
    const source = moveCorpCardToHq(state, 94);
    const result = quote(install(state, source, "hq"));
    expect(result).toMatchObject({
      complete: false,
      reason: "variable_rez_choice_required",
      unavailableIceId: inner,
    });
    expect(result).not.toHaveProperty("branches");
  });

  it.each(["corp", "runner"] as const)(
    "reuses the canonical strict %s-credit lifecycle boundary",
    (recipient) => {
      const lookup = registry.cardImplementationForDefinitionId;
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => {
        const value = lookup(id);
        return id === 94 && value
          ? {
              ...value,
              lifecycle: {
                on_rez: [
                  {
                    kind: "gain_credits",
                    recipient,
                    amount: 2,
                    visibility: "public",
                  },
                ],
              },
            }
          : value;
      });
      const state = fixture(6);
      const source = moveCorpCardToHq(state, 94);
      const action = install(state, source, "new_remote");
      const result = quote(action);
      if (recipient === "runner") {
        expect(result).toMatchObject({
          complete: false,
          reason: "on_rez_lifecycle_projection_required",
        });
        return;
      }
      if (!result.complete) throw new Error(result.reason);
      expect(result.branches[0]!.funding).toMatchObject({
        creditsBeforeSourceRez: 6,
        creditsAfterSourceRez: 2,
        creditGainOnSourceRez: 2,
      });
      rezBranch(state, action, result.branches[0]!);
    },
  );

  it("strips the private branch packet from match offers and Runner projections", () => {
    const state = fixture(7);
    const source = moveCorpCardToHq(state, 75);
    const action = install(state, source, "new_remote");
    expect(quote(action).complete).toBe(true);
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, "corp"))),
    ).not.toMatch(
      /postInstallSourceRezBranchesQuoteJson|postInstallRezQuoteDomain/,
    );
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toMatch(
      /postInstallSourceRezBranchesQuoteJson|postInstallRezQuoteDomain/,
    );
    const next = apply(
      state,
      "corp",
      (candidate) => candidate.actionId === action.actionId,
    );
    const afterRunnerView = getPlayerView(next, "runner");
    const concealed = afterRunnerView.servers.find(
      (server) => server.id === quote(action).projectedServerId,
    )!.ice;
    expect(concealed).toHaveLength(1);
    expect(concealed[0]).toMatchObject({ known: false });
    expect(concealed[0]?.definitionId).toBeUndefined();
    const delivered = JSON.stringify(afterRunnerView);
    expect(delivered).not.toContain(JSON.stringify(source));
    expect(delivered).not.toMatch(
      /postInstallSourceRezBranchesQuoteJson|postInstallRezQuoteDomain/,
    );
    expect(
      JSON.stringify(
        next.eventLog
          .slice(state.eventLog.length)
          .map((event) => event.publicPayload),
      ),
    ).not.toMatch(
      /postInstallSourceRezBranchesQuoteJson|postInstallRezQuoteDomain/,
    );
  });
});
