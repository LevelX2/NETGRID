import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  ServerId,
  VisibleCorpIcePostInstallFortRunQuote,
} from "@netgrid/shared";
import {
  applyAction,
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
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";
import * as implementationRegistry from "../../card-implementations/registry";
import { visibleCorpIcePostInstallFortRunQuote } from "./visible-post-rez-run-quote";

const BOREAS = 622;
const LAYERED_WALL = 655;
const WALL = 491;
const DATA_WALL = 449;
const DIGICONDA = 78;
const CREDIT_BLOCKS = 75;
const CHIHUAHUA = 72;
const DOG_PILE = 79;

afterEach(() => vi.restoreAllMocks());

function fixture(): GameState {
  const required = [
    BOREAS,
    LAYERED_WALL,
    WALL,
    DATA_WALL,
    DIGICONDA,
    CREDIT_BLOCKS,
    CHIHUAHUA,
    DOG_PILE,
  ];
  let state = createGameAfterSetup({
    seed: "post-install-full-fort-quote",
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      id: "post-install-full-fort-corp",
      cards: [
        ...required.map((id) => ({ id, quantity: 1 })),
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (entry) => !required.includes(entry.id),
        ),
      ],
    },
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  state.corp.credits = 50;
  return state;
}

function installAction(
  state: GameState,
  source: CardInstanceId,
  target: ServerId = "hq",
): LegalAction {
  const action = getLegalActions(state, "corp").find(
    (candidate) =>
      candidate.type === "install_card" &&
      candidate.source === source &&
      candidate.payload?.placement === "ice" &&
      candidate.payload?.serverId === target,
  );
  if (!action) throw new Error(`Missing ICE install ${source} at ${target}`);
  return action;
}

function fortQuote(action: LegalAction): VisibleCorpIcePostInstallFortRunQuote {
  const value = action.payload?.postInstallFortRunQuoteJson;
  if (typeof value !== "string")
    throw new Error("Missing post-install fort quote");
  return JSON.parse(value) as VisibleCorpIcePostInstallFortRunQuote;
}

function applyInstall(state: GameState, action: LegalAction): GameState {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `post-install-${state.stateVersion}`,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function actualIce(state: GameState, id: CardInstanceId) {
  const card = getPlayerView(state, "corp")
    .servers.flatMap((server) => server.ice)
    .find((entry) => entry.instanceId === id);
  if (!card) throw new Error(`Missing projected ICE ${id}`);
  return card;
}

describe("Corp post-install whole-fort run quote", () => {
  it.each([true, false])(
    "requotes an existing outer position modifier on the real installed board (rezzed=%s)",
    (rezzed) => {
      const state = fixture();
      const previousOuter = putCorpIceOnServer(state, "hq", BOREAS);
      state.cardInstances[previousOuter]!.rezzed = rezzed;
      state.cardInstances[previousOuter]!.faceup = rezzed;
      const source = moveCorpCardToHq(state, WALL);
      const before = actualIce(state, previousOuter);
      expect(
        rezzed
          ? before.effectiveRunQuote?.effectiveStrength
          : before.effectivePostRezRunQuote?.complete &&
              before.effectivePostRezRunQuote.effectiveRunQuote
                .effectiveStrength,
      ).toBe(4);
      const original = structuredClone(state);
      const action = installAction(state, source);
      const quote = fortQuote(action);
      expect(quote).toMatchObject({
        schemaVersion: 1,
        context: "post_install_fort",
        complete: true,
        actionId: action.actionId,
        cardId: source,
        iceDefinitionId: WALL,
        targetServerId: "hq",
        projectedServerId: "hq",
        expiresAtStateVersion: state.stateVersion,
        iceOrder: [previousOuter, source],
      });
      if (!quote.complete) throw new Error(quote.reason);
      expect(quote.ice.map((entry) => entry.instanceId)).toEqual(
        quote.iceOrder,
      );
      const afterInstall = applyInstall(state, action);
      for (const entry of quote.ice) {
        const actual = actualIce(afterInstall, entry.instanceId);
        if (entry.rezzed) {
          expect(entry.effectiveRunQuote).toEqual(actual.effectiveRunQuote);
        } else {
          const { expiresAtStateVersion: _runVersion, ...run } =
            entry.effectivePostRezRunQuote;
          const { expiresAtStateVersion: _actualRunVersion, ...actualRun } =
            actual.effectivePostRezRunQuote!;
          expect(run).toEqual(actualRun);
          const { expiresAtStateVersion: _costVersion, ...cost } =
            entry.effectiveRezCostQuote;
          const { expiresAtStateVersion: _actualCostVersion, ...actualCost } =
            actual.effectiveRezCostQuote!;
          expect(cost).toEqual(actualCost);
        }
      }
      const oldLayer = quote.ice[0]!;
      expect(
        oldLayer.rezzed
          ? oldLayer.effectiveRunQuote.effectiveStrength
          : oldLayer.effectivePostRezRunQuote.effectiveRunQuote
              .effectiveStrength,
      ).toBe(1);
      expect(state).toEqual(original);
      const replay = replayEvents(
        original,
        afterInstall.eventLog.slice(original.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(afterInstall));
    },
  );

  it("quotes the new outer source at its actual outer strength", () => {
    const state = fixture();
    const inner = putCorpIceOnServer(state, "hq", DATA_WALL);
    const source = moveCorpCardToHq(state, BOREAS);
    const action = installAction(state, source);
    const quote = fortQuote(action);
    if (!quote.complete) throw new Error(quote.reason);
    // Boreas can remove credits before the next encounter. Its strength
    // remains known, but the fixed-branch proof excludes that routine.
    expect(quote.rezComposition).toEqual({
      status: "not_certified",
      reason: "non_fixed_run_facts",
    });
    expect(quote.iceOrder).toEqual([inner, source]);
    const outer = quote.ice[1]!;
    expect(outer.rezzed).toBe(false);
    if (outer.rezzed) throw new Error("Source was projected rezzed");
    expect(
      outer.effectivePostRezRunQuote.effectiveRunQuote.effectiveStrength,
    ).toBe(4);
    const installed = applyInstall(state, action);
    expect(actualIce(installed, source).effectivePostRezRunQuote).toEqual({
      ...outer.effectivePostRezRunQuote,
      expiresAtStateVersion: installed.stateVersion,
    });
  });

  it.each(["hq", "new_remote"] as const)(
    "quotes the entire single-layer %s fort, preserving the source ETR quote",
    (target) => {
      const state = fixture();
      const source = moveCorpCardToHq(state, DATA_WALL);
      const action = installAction(state, source, target);
      const quote = fortQuote(action);
      if (!quote.complete) throw new Error(quote.reason);
      expect(quote.iceOrder).toEqual([source]);
      expect(quote.projectedServerId).toBe(
        target === "new_remote" ? "r1" : target,
      );
      const entry = quote.ice[0]!;
      if (entry.rezzed) throw new Error("New source must stay unrezzed");
      expect(entry.effectiveRezCostQuote).toMatchObject({
        context: "installed",
        complete: true,
        costKind: "fixed",
        cardId: source,
        targetServerId: quote.projectedServerId,
        projectedServerId: quote.projectedServerId,
        expiresAtStateVersion: state.stateVersion,
      });
      expect(entry.effectivePostRezRunQuote.effectiveRunQuote).toEqual(
        JSON.parse(action.payload?.postInstallEffectiveRunQuoteJson as string),
      );
      expect(
        entry.effectivePostRezRunQuote.effectiveRunQuote.subroutines,
      ).toEqual([expect.objectContaining({ type: "end_the_run" })]);
      const installed = applyInstall(state, action);
      expect(
        installed.corp.servers.find(
          (server) => server.id === quote.projectedServerId,
        )?.ice,
      ).toEqual(quote.iceOrder);
      expect(actualIce(installed, source).effectivePostRezRunQuote).toEqual({
        ...entry.effectivePostRezRunQuote,
        expiresAtStateVersion: installed.stateVersion,
      });
    },
  );

  it.each([DIGICONDA, CREDIT_BLOCKS])(
    "does not promote source minimum/base branch %s to a complete fort",
    (definitionId) => {
      const state = fixture();
      const source = moveCorpCardToHq(state, definitionId);
      const action = installAction(state, source);
      expect(typeof action.payload?.postInstallEffectiveRunQuoteJson).toBe(
        "string",
      );
      const quote = fortQuote(action);
      expect(quote).toMatchObject({
        complete: false,
        reason: "variable_rez_choice_required",
        unavailableIceId: source,
      });
      expect(quote).not.toHaveProperty("ice");
    },
  );

  it.each([DIGICONDA, CREDIT_BLOCKS])(
    "fails closed on an existing hidden variable/choice-dependent layer %s",
    (definitionId) => {
      const state = fixture();
      const inner = putCorpIceOnServer(state, "hq", definitionId);
      const source = moveCorpCardToHq(state, WALL);
      const quote = fortQuote(installAction(state, source));
      expect(quote).toMatchObject({
        complete: false,
        reason: "variable_rez_choice_required",
        unavailableIceId: inner,
        iceOrder: [inner, source],
      });
      expect(quote).not.toHaveProperty("ice");
    },
  );

  it("reuses resolved variable state only for already rezzed ICE", () => {
    const state = fixture();
    const inner = putCorpIceOnServer(state, "hq", DIGICONDA);
    state.cardInstances[inner]!.rezzed = true;
    state.cardInstances[inner]!.faceup = true;
    state.cardInstances[inner]!.variableIceState = {
      family: "x_strength",
      value: 4,
      strength: 4,
      cap: 15,
      additionalCostPaid: 4,
    };
    const source = moveCorpCardToHq(state, WALL);
    const action = installAction(state, source);
    const quote = fortQuote(action);
    if (!quote.complete) throw new Error(quote.reason);
    expect(quote.ice[0]!.effectiveRunQuote?.effectiveStrength).toBe(4);
    const installed = applyInstall(state, action);
    expect(quote.ice[0]!.effectiveRunQuote).toEqual(
      actualIce(installed, inner).effectiveRunQuote,
    );
  });

  it("projects credit-only rez lifecycle after the actual legal install payment", () => {
    const state = fixture();
    const inner = putCorpIceOnServer(state, "hq", CHIHUAHUA);
    const source = moveCorpCardToHq(state, WALL);
    const action = installAction(state, source);
    const quote = fortQuote(action);
    if (!quote.complete) throw new Error(quote.reason);
    const entry = quote.ice[0]!;
    if (entry.rezzed) throw new Error("Expected independent fixed-rez branch");
    const installed = applyInstall(state, action);
    expect(entry.effectivePostRezRunQuote.creditGainOnRez).toEqual({
      creditsBefore: installed.corp.credits,
      creditGain: 2,
      creditsAfter: installed.corp.credits + 2,
    });
    expect(entry.effectivePostRezRunQuote).toEqual({
      ...actualIce(installed, inner).effectivePostRezRunQuote,
      expiresAtStateVersion: state.stateVersion,
    });
  });

  it("marks an unquotable existing identity incomplete instead of returning partial layers", () => {
    const state = fixture();
    const inner = putCorpIceOnServer(state, "hq", BOREAS);
    const source = moveCorpCardToHq(state, WALL);
    const action = installAction(state, source);
    delete state.cardInstances[inner];
    expect(visibleCorpIcePostInstallFortRunQuote(state, action)).toMatchObject({
      complete: false,
      reason: "ice_identity_unavailable",
      unavailableIceId: inner,
    });
    expect(
      visibleCorpIcePostInstallFortRunQuote(state, action),
    ).not.toHaveProperty("ice");
  });

  it("does not publish any hidden layer identity or fort quote to Runner views or player offers", () => {
    const state = fixture();
    const inner = putCorpIceOnServer(state, "hq", BOREAS);
    const source = moveCorpCardToHq(state, WALL);
    const action = installAction(state, source);
    const quote = fortQuote(action);
    expect(quote.complete).toBe(true);
    const runnerView = getPlayerView(state, "runner");
    expect(
      runnerView.servers.find((server) => server.id === "hq")?.ice,
    ).toEqual([expect.objectContaining({ known: false })]);
    const hidden = runnerView.servers.find((server) => server.id === "hq")!
      .ice[0]!;
    expect(hidden.instanceId).not.toBe(inner);
    expect(hidden.definitionId).toBeUndefined();
    expect(hidden.effectivePostRezRunQuote).toBeUndefined();
    expect(JSON.stringify(runnerView)).not.toContain(
      "postInstallFortRunQuoteJson",
    );
    const offer = buildMatchPlayerOffer(getPlayerView(state, "corp"));
    expect(
      offer.legalActions.find(
        (entry) => entry.source === source && entry.payload?.serverId === "hq",
      )?.payload,
    ).not.toHaveProperty("postInstallFortRunQuoteJson");
    const installed = applyInstall(state, action);
    const afterRunnerView = getPlayerView(installed, "runner");
    const concealedIce = afterRunnerView.servers.find(
      (server) => server.id === "hq",
    )!.ice;
    expect(concealedIce).toHaveLength(2);
    for (const card of concealedIce) {
      expect(card.known).toBe(false);
      expect(card.definitionId).toBeUndefined();
      expect(card.effectivePostRezRunQuote).toBeUndefined();
    }
    const delivered = JSON.stringify(afterRunnerView);
    expect(delivered).not.toContain(JSON.stringify(inner));
    expect(delivered).not.toContain(JSON.stringify(source));
    expect(delivered).not.toContain("postInstallFortRunQuoteJson");
    expect(
      JSON.stringify(
        installed.eventLog
          .slice(state.eventLog.length)
          .map((event) => event.publicPayload),
      ),
    ).not.toMatch(/postInstallFortRunQuoteJson|Boreas|iceDefinitionId/);
  });

  it("keeps install-triggered random outcomes incomplete without consuming RNG", () => {
    const state = fixture();
    const source = moveCorpCardToHq(state, WALL);
    state.purgeableRunnerVirusCounters = { corp: { doom: 1 } };
    const original = structuredClone(state);
    const quote = fortQuote(installAction(state, source));
    expect(quote).toMatchObject({
      complete: false,
      reason: "install_trigger_projection_required",
      unavailableIceId: source,
    });
    expect(quote).not.toHaveProperty("ice");
    expect(state).toEqual(original);
  });

  it("binds both install previews to the current counters even at the same state version", () => {
    const state = fixture();
    const source = moveCorpCardToHq(state, WALL);
    const before = installAction(state, source);
    expect(fortQuote(before).complete).toBe(true);
    state.purgeableRunnerVirusCounters = { corp: { doom: 1 } };
    const blocked = installAction(state, source);
    expect(blocked.actionId).toBe(before.actionId);
    for (const key of [
      "postInstallFortRunQuoteJson",
      "postInstallSourceRezBranchesQuoteJson",
    ]) {
      expect(JSON.parse(blocked.payload![key] as string)).toMatchObject({
        complete: false,
        reason: "install_trigger_projection_required",
        unavailableIceId: source,
      });
    }
    // A zero counter no longer triggers installation, but its pool still
    // prevents certification of joint rez until the pool itself is gone.
    state.purgeableRunnerVirusCounters = { corp: { doom: 0 } };
    expect(fortQuote(installAction(state, source))).toMatchObject({
      complete: true,
      rezComposition: {
        status: "not_certified",
        reason: "unmodeled_state_dependency",
      },
    });
    delete state.purgeableRunnerVirusCounters;
    expect(installAction(state, source).payload).toEqual(before.payload);
  });

  it("refuses stale, wrong-side and source-drift action bindings", () => {
    const state = fixture();
    const source = moveCorpCardToHq(state, WALL);
    const action = installAction(state, source);
    expect(
      visibleCorpIcePostInstallFortRunQuote(state, {
        ...action,
        expiresAtStateVersion: state.stateVersion - 1,
      }),
    ).toBeUndefined();
    expect(
      visibleCorpIcePostInstallFortRunQuote(state, {
        ...action,
        side: "runner",
      }),
    ).toBeUndefined();
    expect(
      visibleCorpIcePostInstallFortRunQuote(state, {
        ...action,
        source: "other_source",
      }),
    ).toBeUndefined();
  });
});

describe("Corp post-install fixed-rez composition proof", () => {
  it.each([BOREAS, LAYERED_WALL])(
    "checks composition and both actual quotes after rezzing the new outer Wall over %i",
    (innerDefinition) => {
      const state = fixture();
      const inner = putCorpIceOnServer(state, "hq", innerDefinition);
      state.cardInstances[inner]!.rezzed = true;
      state.cardInstances[inner]!.faceup = true;
      const source = moveCorpCardToHq(state, WALL);
      const action = installAction(state, source);
      const quote = fortQuote(action);
      if (!quote.complete) throw new Error(quote.reason);
      expect(quote.rezComposition).toEqual(
        innerDefinition === BOREAS
          ? { status: "not_certified", reason: "non_fixed_run_facts" }
          : { status: "independent_fixed_branches" },
      );
      let installed = toRunnerTurnFromCorpMain(applyInstall(state, action));
      installed = apply(
        installed,
        "runner",
        (candidate) =>
          candidate.type === "start_run" &&
          candidate.payload?.serverId === "hq",
      );
      installed = apply(
        installed,
        "corp",
        (candidate) =>
          candidate.type === "rez_ice" && candidate.source === source,
      );
      expect(actualIce(installed, inner).effectiveRunQuote).toEqual(
        quote.ice[0]!.effectiveRunQuote,
      );
      const outer = quote.ice[1]!;
      if (outer.rezzed) throw new Error("Expected new unrezzed source");
      expect(actualIce(installed, source).effectiveRunQuote).toEqual(
        outer.effectivePostRezRunQuote.effectiveRunQuote,
      );
    },
  );

  it("does not compose relative ICE: rezzing the other layer changes existing strength and damage", () => {
    const state = fixture();
    const inner = putCorpIceOnServer(state, "hq", DOG_PILE);
    state.cardInstances[inner]!.rezzed = true;
    state.cardInstances[inner]!.faceup = true;
    const source = moveCorpCardToHq(state, WALL);
    const action = installAction(state, source);
    const quote = fortQuote(action);
    if (!quote.complete) throw new Error(quote.reason);
    expect(quote.rezComposition).toEqual({
      status: "not_certified",
      reason: "relative_ice_dependency",
    });
    expect(quote.ice[0]!.effectiveRunQuote?.effectiveStrength).toBe(0);
    expect(
      quote.ice[0]!.effectiveRunQuote?.subroutines.find(
        (routine) => routine.type === "do_damage",
      )?.amount,
    ).toBe(0);
    let installed = toRunnerTurnFromCorpMain(applyInstall(state, action));
    installed = apply(
      installed,
      "runner",
      (candidate) =>
        candidate.type === "start_run" && candidate.payload?.serverId === "hq",
    );
    installed = apply(
      installed,
      "corp",
      (candidate) =>
        candidate.type === "rez_ice" && candidate.source === source,
    );
    const changed = actualIce(installed, inner).effectiveRunQuote;
    expect(changed?.effectiveStrength).toBe(1);
    expect(
      changed?.subroutines.find((routine) => routine.type === "do_damage")
        ?.amount,
    ).toBe(1);
  });

  it("retains a complete snapshot but refuses a credit-producing on-rez lifecycle", () => {
    const state = fixture();
    putCorpIceOnServer(state, "hq", BOREAS);
    const source = moveCorpCardToHq(state, CHIHUAHUA);
    const quote = fortQuote(installAction(state, source));
    if (!quote.complete) throw new Error(quote.reason);
    expect(quote.ice).toHaveLength(2);
    expect(quote.rezComposition).toEqual({
      status: "not_certified",
      reason: "rez_lifecycle_dependency",
    });
  });

  it.each(["root", "runner", "score"] as const)(
    "checks the %s background's passive modifiers",
    (background) => {
      const state = fixture();
      putCorpIceOnServer(state, "hq", BOREAS);
      const source = moveCorpCardToHq(state, WALL);
      if (background === "root")
        addRezzedCorpRootForTest(state, 572, "hq", "fort-composition");
      if (background === "runner")
        addInstalledRunnerProgramForTest(state, 224, "fort-composition");
      if (background === "score") {
        const agendaId = "fort_composition_agenda";
        state.cardInstances[agendaId] = {
          instanceId: agendaId,
          definitionId: 431,
          owner: "corp",
          controller: "corp",
          zone: { side: "corp", zone: "scoreArea" },
          faceup: true,
          rezzed: false,
          advancementCounters: 0,
          strengthModifier: 0,
        };
        state.corp.scoreArea.push(agendaId);
      }
      const quote = fortQuote(installAction(state, source));
      if (!quote.complete) throw new Error(quote.reason);
      expect(quote.rezComposition).toEqual({
        status: "not_certified",
        reason: "modifier_dependency",
      });
    },
  );

  it.each([BOREAS, LAYERED_WALL])(
    "does not depend on inactive opposing grip or stack identities for %i",
    (innerDefinition) => {
      const state = fixture();
      putCorpIceOnServer(state, "hq", innerDefinition);
      const source = moveCorpCardToHq(state, WALL);
      const before = fortQuote(installAction(state, source));
      for (const id of [...state.runner.grip, ...state.runner.stack]) {
        state.cardInstances[id]!.definitionId = 50;
      }
      const after = fortQuote(installAction(state, source));
      expect(after).toEqual(before);
      expect(after.complete && after.rezComposition).toEqual(
        innerDefinition === BOREAS
          ? { status: "not_certified", reason: "non_fixed_run_facts" }
          : { status: "independent_fixed_branches" },
      );
    },
  );

  it("refuses a publicly concealed installed source independently of its private identity", () => {
    const state = fixture();
    putCorpIceOnServer(state, "hq", BOREAS);
    const source = moveCorpCardToHq(state, WALL);
    const concealed = "fort_composition_concealed";
    state.runner.rig.resources.push(concealed);
    state.cardInstances[concealed] = {
      instanceId: concealed,
      definitionId: 50,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
      faceup: false,
      rezzed: true,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    const before = fortQuote(installAction(state, source));
    state.cardInstances[concealed]!.definitionId = 54;
    const after = fortQuote(installAction(state, source));
    expect(after).toEqual(before);
    expect(after).toMatchObject({
      complete: false,
      reason: "hidden_background_source",
    });
    expect(after).not.toHaveProperty("ice");
  });

  it.each(["family", "self_modifier"] as const)(
    "rejects unclassified implicit %s fields",
    (extension) => {
      const original = implementationRegistry.cardImplementationForDefinitionId;
      vi.spyOn(
        implementationRegistry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => {
        const implementation = original(id);
        if (id !== BOREAS || !implementation) return implementation;
        if (extension === "family")
          return {
            ...implementation,
            unknownRezDependentMechanic: { readsRezzedCount: true },
          };
        if (!implementation.modifiers)
          throw new Error("Expected the fixture's own strength modifier");
        return {
          ...implementation,
          modifiers: implementation.modifiers.map((modifier) =>
            modifier.kind === "ice_strength"
              ? {
                  ...modifier,
                  appliesTo: { ...modifier.appliesTo, rezzedCount: true },
                }
              : modifier,
          ),
        };
      });
      const state = fixture();
      const source = moveCorpCardToHq(state, BOREAS);
      const quote = fortQuote(installAction(state, source));
      if (!quote.complete) throw new Error(quote.reason);
      expect(quote.rezComposition).toEqual({
        status: "not_certified",
        reason:
          extension === "family"
            ? "unmodeled_card_mechanics"
            : "modifier_dependency",
      });
    },
  );
});
