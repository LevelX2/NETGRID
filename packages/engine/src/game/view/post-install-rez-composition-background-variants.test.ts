import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  CardInstanceId,
  GameState,
  VisibleCorpIcePostInstallFortRunQuote,
} from "@netgrid/shared";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-efa215-01-protect-project-babylon-with-visible-breaker-credit.json";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  toRunnerTurnFromCorpMain,
  removeEverywhere,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import * as registry from "../../card-implementations/registry";
import { certifyPostInstallRezComposition } from "./post-install-rez-composition";

afterEach(() => vi.restoreAllMocks());

/** Exactly the currently failing native AI counterprobe: its original hash is
 * verified before moving the resident Babylon into publicly open Archives. */
function fixture(): GameState {
  const value = structuredClone(checkpoint) as unknown as {
    engine: { stateHash: string; testOnlyGameState: GameState };
  };
  const state = value.engine.testOnlyGameState;
  expect(hashState(state)).toBe(value.engine.stateHash);
  removeEverywhere(state, "c2mt");
  state.corp.archives.push("c2mt");
  state.cardInstances.c2mt!.zone = { side: "corp", zone: "archives" };
  state.cardInstances.c2mt!.faceup = true;
  expect(
    state.corp.servers.find((server) => server.id === "r1")!.root,
  ).not.toContain("c2mt");
  expect(state.corpDevelopment.continuouslyInstalledCardIds).not.toContain(
    "c2mt",
  );
  expect(hashState(state)).not.toBe(value.engine.stateHash);
  return state;
}

function head(state: GameState, source: CardInstanceId = "c31a") {
  const action = getLegalActions(state, "corp").find(
    (action) =>
      action.type === "install_card" &&
      action.source === source &&
      action.payload?.placement === "ice" &&
      action.payload.serverId === "archives",
  );
  if (!action)
    throw new Error("Missing actual native Archives ICE installation");
  expect(action.payload?.postInstallRezQuoteDomain).toBe(
    "joint_rez_composition",
  );
  const quote = JSON.parse(
    action.payload!.postInstallFortRunQuoteJson as string,
  ) as VisibleCorpIcePostInstallFortRunQuote;
  if (!quote.complete) throw new Error(quote.reason);
  return { action, quote };
}

function background(state: GameState) {
  return Object.fromEntries(
    [
      ...state.corp.servers.flatMap((server) => server.root),
      ...state.corp.scoreArea,
      ...state.runner.rig.programs,
      ...state.runner.rig.hardware,
      ...state.runner.rig.resources,
    ].map((id) => [id, structuredClone(state.cardInstances[id])]),
  );
}

function proveNativeJointRez(source: CardInstanceId) {
  const original = fixture();
  const unchanged = structuredClone(original);
  const { action, quote } = head(original, source);
  expect(quote.iceOrder).toEqual(["c2tj", "c2za", source]);
  expect(quote.rezComposition).toEqual({
    status: "independent_fixed_branches",
  });
  expect(original).toEqual(unchanged);
  let state = apply(
    original,
    "corp",
    (candidate) => candidate.actionId === action.actionId,
  );
  const creditsAfterInstall = state.corp.credits;
  state = toRunnerTurnFromCorpMain(state);
  // Use only actual choice options. Delayed targets may be handled at this
  // separate real turn boundary; the certificate never reads their identities.
  for (let i = 0; i < 20 && state.pendingChoice; i++) {
    const choice = state.pendingChoice;
    state = applyChoice(state, choice.side, choice.options[0]!.id);
  }
  expect(state.pendingChoice).toBeUndefined();
  state = apply(
    state,
    "runner",
    (candidate) =>
      candidate.type === "start_run" &&
      candidate.payload?.serverId === "archives",
  );
  const rezzed: CardInstanceId[] = [];
  let paid = 0;
  for (let i = 0; i < 40 && rezzed.length < quote.iceOrder.length; i++) {
    const corp = getLegalActions(state, "corp"),
      runner = getLegalActions(state, "runner");
    const rez = corp.find((candidate) => candidate.type === "rez_ice");
    const needsBreak =
      state.run?.phase === "encounter_ice" &&
      state.run.brokenSubroutineIndexes.length === 0;
    const selected =
      rez ??
      corp.find((candidate) => candidate.type === "decline_rez") ??
      (needsBreak
        ? (runner.find(
            (candidate) =>
              candidate.type === "break_subroutine" &&
              candidate.source === "c7v",
          ) ??
          runner.find(
            (candidate) =>
              candidate.type === "pump_breaker" && candidate.source === "c7v",
          ))
        : undefined) ??
      runner.find((candidate) => candidate.type === "continue_run") ??
      corp.find((candidate) => candidate.type === "continue_run");
    if (!selected)
      throw new Error("Native run cannot reach the next actual ICE rez");
    const before = rez ? background(state) : null;
    const counter = state.randomCounter;
    state = apply(
      state,
      selected.side,
      (candidate) => candidate.actionId === selected.actionId,
    );
    if (!rez) continue;
    expect(background(state)).toEqual(before);
    expect(state.randomCounter).toBe(counter);
    expect(state.trace).toBeUndefined();
    rezzed.push(rez.source as CardInstanceId);
    paid += rez.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0);
    const actual = getPlayerView(state, "corp").servers.find(
      (server) => server.id === "archives",
    )!.ice;
    expect(actual.map((card) => card.instanceId)).toEqual(quote.iceOrder);
    for (const card of actual.filter((card) => card.rezzed)) {
      const projected = quote.ice.find(
        (layer) => layer.instanceId === card.instanceId,
      )!;
      const expected = projected.rezzed
        ? projected.effectiveRunQuote
        : projected.effectivePostRezRunQuote.effectiveRunQuote;
      expect(card.effectiveRunQuote).toEqual(expected);
    }
  }
  expect(rezzed).toEqual([...quote.iceOrder].reverse());
  expect(state.corp.credits).toBe(creditsAfterInstall - paid);
  expect(paid).toBe(
    quote.ice.reduce(
      (sum, card) =>
        sum + (card.rezzed ? 0 : card.effectiveRezCostQuote.finalCredits),
      0,
    ),
  );
  const replay = replayEvents(
    original,
    state.eventLog.slice(original.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
}

describe("joint rez proof for the actual EFA215 background variants", () => {
  it.each(["c31a", "c2zb"])(
    "preserves every fort layer through the actual three rezzes after installing %s",
    (source) => {
      proveNativeJointRez(source);
    },
  );

  it.each([413, 406, 415, 247, 388, 49])(
    "refuses an unknown nested mechanic field on background %s",
    (definitionId) => {
      const lookup = registry.cardImplementationForDefinitionId;
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => {
        const value = lookup(id);
        if (id !== definitionId || !value) return value;
        if (id === 413)
          return {
            ...value,
            modifiers: value.modifiers!.map((modifier) =>
              modifier.kind === "agenda_difficulty"
                ? {
                    ...modifier,
                    appliesTo: {
                      ...modifier.appliesTo,
                      foreignRezDependency: true,
                    },
                  }
                : modifier,
            ),
          };
        if (
          id === 247 &&
          value.restrictedHostedCreditSource?.refresh?.timing ===
            "start_of_runner_turn"
        )
          return {
            ...value,
            restrictedHostedCreditSource: {
              counterType: value.restrictedHostedCreditSource.counterType,
              usableFor: value.restrictedHostedCreditSource.usableFor,
              capacity: value.restrictedHostedCreditSource.capacity!,
              refresh: {
                ...value.restrictedHostedCreditSource!.refresh,
                foreignRezDependency: true,
              },
            },
          };
        if (id === 388)
          return {
            ...value,
            hiddenReplacementLongtail: {
              ...value.hiddenReplacementLongtail!,
              foreignRezDependency: true,
            },
          };
        if (id === 49)
          return {
            ...value,
            runnerUtilityLongtail: {
              ...value.runnerUtilityLongtail!,
              foreignRezDependency: true,
            },
          };
        return {
          ...value,
          scoredAgenda: { ...value.scoredAgenda!, foreignRezDependency: true },
        };
      });
      expect(head(fixture()).quote.rezComposition).toMatchObject({
        status: "not_certified",
      });
    },
  );

  it("does not promote a different scored mechanism explicitly coupled to install or rez", () => {
    const lookup = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const value = lookup(id);
        return id === 415 && value
          ? {
              ...value,
              scoredAgenda: {
                kind: "scored_agenda_credit_until_install_or_rez",
                counterType: "mark",
                gainAmount: 1,
                visibility: "public",
              },
            }
          : value;
      },
    );
    expect(head(fixture()).quote.rezComposition).toEqual({
      status: "not_certified",
      reason: "unmodeled_card_mechanics",
    });
  });

  it.each(["hidden_replacement", "runner_utility", "credit_use"] as const)(
    "keeps other known %s variants outside this proof",
    (kind) => {
      const lookup = registry.cardImplementationForDefinitionId;
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => {
        const value = lookup(id);
        if (!value) return value;
        if (kind === "hidden_replacement" && id === 388)
          return {
            ...value,
            hiddenReplacementLongtail: {
              kind: "conceal_and_reorder_installed_ice",
              visibility: "hidden_info_barrier",
            },
          };
        if (kind === "runner_utility" && id === 49)
          return {
            ...value,
            runnerUtilityLongtail: {
              kind: "field_reporter_end_turn_rezzed_ice_payout",
              amountPerRezzedIce: 1,
              visibility: "public",
            },
          };
        if (
          kind === "credit_use" &&
          id === 247 &&
          value.restrictedHostedCreditSource?.refresh
        )
          return {
            ...value,
            restrictedHostedCreditSource: {
              ...value.restrictedHostedCreditSource!,
              usableFor: ["using_icebreaker_during_run"],
            },
          };
        return value;
      });
      expect(head(fixture()).quote.rezComposition).toEqual({
        status: "not_certified",
        reason: "unmodeled_card_mechanics",
      });
    },
  );

  it("never reads future prepared-card identities while certifying the public delayed-install source", () => {
    const state = fixture();
    const { quote } = head(state);
    for (const id of [
      ...state.specialZones!.setAside,
      ...state.runner.grip,
      ...state.runner.stack,
    ])
      Object.defineProperty(state.cardInstances[id]!, "definitionId", {
        configurable: true,
        get: () => {
          throw new Error("Future/private card identity must not be inspected");
        },
      });
    expect(certifyPostInstallRezComposition(state, quote.ice)).toEqual({
      status: "independent_fixed_branches",
    });
  });

  it("retains identity-neutral hidden refusal before considering the newly admitted public background shapes", () => {
    const state = fixture();
    const { quote } = head(state);
    const hidden = "efa215_concealed_resource";
    state.runner.rig.resources.push(hidden);
    state.cardInstances[hidden] = {
      instanceId: hidden,
      definitionId: 50,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "rig" },
      faceup: false,
      rezzed: true,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    const before = certifyPostInstallRezComposition(state, quote.ice);
    state.cardInstances[hidden]!.definitionId = 54;
    expect(certifyPostInstallRezComposition(state, quote.ice)).toEqual(before);
    expect(before).toEqual({
      status: "not_certified",
      reason: "hidden_background_source",
    });
    Object.defineProperty(state.cardInstances[hidden]!, "definitionId", {
      configurable: true,
      get: () => {
        throw new Error("Hidden background identity must not be inspected");
      },
    });
    expect(certifyPostInstallRezComposition(state, quote.ice)).toEqual(before);
  });
});
