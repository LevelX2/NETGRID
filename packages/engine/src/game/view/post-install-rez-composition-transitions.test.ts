import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  CardInstanceId,
  GameState,
  VisibleCorpIcePostInstallFortRunQuote,
} from "@netgrid/shared";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { cardSpecImplementationDefinitionIds } from "@netgrid/cards/engine";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  installRunnerHardwareForTest,
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  moveCorpCardToHq,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import * as registry from "../../card-implementations/registry";
import { addRezzedCorpRootForTest } from "../../test-fixtures/index-test-helpers";
import { certifyPostInstallRezComposition } from "./post-install-rez-composition";

const WALL = 491;
const COLONEL_FAILURE = 73;
const ZOMBIE = 492;
const MARIONETTE = 87;
const INSTALLER = 287;
const INTERFACE = 351;
const DRAW_REPLACEMENT = 369;
const BOREAS = 622;
const CREDIT_ON_REZ_PAY_STOP = 90;
const TRACE_ON_REZ = 72;
const WALL_OF_ICE = 490;
const NEURAL_BLADE = 470;
const RANDOM_DAMAGE = 11;
const GLOBAL_INSTALL_DISCOUNT = 536;
const LOCAL_INSTALL_DISCOUNT = 564;
const DATA_WALL = 449;

afterEach(() => vi.restoreAllMocks());

function fixture(): GameState {
  const corpIds = [
    WALL,
    COLONEL_FAILURE,
    ZOMBIE,
    MARIONETTE,
    BOREAS,
    CREDIT_ON_REZ_PAY_STOP,
    TRACE_ON_REZ,
    WALL_OF_ICE,
    NEURAL_BLADE,
    RANDOM_DAMAGE,
    DATA_WALL,
  ];
  const runnerIds = [INSTALLER, INTERFACE, DRAW_REPLACEMENT];
  let state = createGameAfterSetup({
    seed: "post-install-rez-transition-proof",
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...corpIds.map((id) => ({ id, quantity: 1 })),
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (card) => !corpIds.includes(card.id),
        ),
      ],
    },
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [
        ...runnerIds.map((id) => ({ id, quantity: 1 })),
        ...ONR_V1_1_2K_RUNNER_DECK.cards.filter(
          (card) => !runnerIds.includes(card.id),
        ),
      ],
    },
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  state.corp.credits = 100;
  return state;
}

function installHead(state: GameState, source: CardInstanceId) {
  const action = getLegalActions(state, "corp").find(
    (action) =>
      action.type === "install_card" &&
      action.source === source &&
      action.payload?.placement === "ice" &&
      action.payload.serverId === "hq",
  );
  if (!action) throw new Error("Expected real ICE installation head");
  const quote = JSON.parse(
    action.payload!.postInstallFortRunQuoteJson as string,
  ) as VisibleCorpIcePostInstallFortRunQuote;
  if (!quote.complete) throw new Error(quote.reason);
  return { action, quote };
}

/** Compare the complete projected fort with the actual legal install and rez,
 * including unchanged non-ETR recipients. This never fabricates a future action. */
function proveRezTransition(state: GameState, source: CardInstanceId) {
  const original = structuredClone(state);
  const { action, quote } = installHead(state, source);
  expect(quote.rezComposition).toEqual({
    status: "independent_fixed_branches",
  });
  expect(state).toEqual(original);
  let next = apply(
    state,
    "corp",
    (candidate) => candidate.actionId === action.actionId,
  );
  next = toRunnerTurnFromCorpMain(next);
  next = apply(
    next,
    "runner",
    (candidate) =>
      candidate.type === "start_run" && candidate.payload?.serverId === "hq",
  );
  next = apply(
    next,
    "corp",
    (candidate) => candidate.type === "rez_ice" && candidate.source === source,
  );
  expect(next.run?.nextEncounterNoBreakSubroutines).not.toBe(true);
  expect(next.run?.noBreakSubroutinesActive).not.toBe(true);
  const sourceLayer = quote.ice.find((layer) => layer.instanceId === source)!;
  if (sourceLayer.rezzed) throw new Error("Expected a new unrezzed source");
  expect(next.corp.credits).toBe(
    original.corp.credits -
      action.costs.reduce((total, cost) => total + (cost.credits ?? 0), 0) -
      sourceLayer.effectiveRezCostQuote.finalCredits,
  );
  const actual = getPlayerView(next, "corp").servers.find(
    (server) => server.id === "hq",
  )!.ice;
  for (const layer of quote.ice) {
    const expected = layer.rezzed
      ? layer.effectiveRunQuote
      : layer.effectivePostRezRunQuote.effectiveRunQuote;
    expect(
      actual.find((card) => card.instanceId === layer.instanceId)!
        .effectiveRunQuote,
    ).toEqual(expected);
  }
  const replay = replayEvents(
    original,
    next.eventLog.slice(original.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(next));
  return quote;
}

function installBackground(
  state: GameState,
  kind: "install_credits" | "access_count" | "draw",
) {
  if (kind === "install_credits")
    return installRunnerProgramForTest(state, INSTALLER);
  if (kind === "access_count")
    return installRunnerHardwareForTest(state, INTERFACE);
  return installRunnerResourceForTest(state, DRAW_REPLACEMENT);
}

describe("post-install rez composition follows actual rez dependencies", () => {
  it("recognizes a canonical background ICE without an extra runtime family", () => {
    const state = fixture();
    expect(cardSpecImplementationDefinitionIds()).not.toContain(
      COLONEL_FAILURE,
    );
    expect(
      registry.cardImplementationForDefinitionId(COLONEL_FAILURE),
    ).toBeUndefined();
    putCorpIceOnServer(state, "rd", COLONEL_FAILURE);
    const source = moveCorpCardToHq(state, WALL);
    proveRezTransition(state, source);
  });

  it.each([COLONEL_FAILURE, ZOMBIE, CREDIT_ON_REZ_PAY_STOP])(
    "preserves already rezzed fixed non-ETR routines of %s",
    (definitionId) => {
      const state = fixture();
      const inner = putCorpIceOnServer(state, "hq", definitionId);
      state.cardInstances[inner]!.rezzed = true;
      state.cardInstances[inner]!.faceup = true;
      const source = moveCorpCardToHq(state, WALL);
      const quote = proveRezTransition(state, source);
      expect(
        quote.ice[0]!.effectiveRunQuote!.subroutines.some(
          (routine) => routine.type !== "end_the_run",
        ),
      ).toBe(true);
    },
  );

  it("keeps an unsupported trace receiver outside the fixed-routine proof", () => {
    const state = fixture();
    const inner = putCorpIceOnServer(state, "hq", TRACE_ON_REZ);
    state.cardInstances[inner]!.rezzed = true;
    state.cardInstances[inner]!.faceup = true;
    const { quote } = installHead(state, moveCorpCardToHq(state, WALL));
    expect(quote.rezComposition).toEqual({
      status: "not_certified",
      reason: "non_fixed_run_facts",
    });
  });

  it.each([WALL_OF_ICE, COLONEL_FAILURE])(
    "certifies a newly rezzed fixed non-ETR source %s against the real transition",
    (definitionId) => {
      const state = fixture();
      const inner = putCorpIceOnServer(state, "hq", ZOMBIE);
      state.cardInstances[inner]!.rezzed = true;
      state.cardInstances[inner]!.faceup = true;
      proveRezTransition(state, moveCorpCardToHq(state, definitionId));
    },
  );

  it.each(
    [GLOBAL_INSTALL_DISCOUNT, LOCAL_INSTALL_DISCOUNT].flatMap(
      (definitionId) => [
        { definitionId, rezzed: true },
        { definitionId, rezzed: false },
      ],
    ),
  )(
    "keeps install-only discount $definitionId with unchanged rezzed=$rezzed out of the rez dependency graph",
    ({ definitionId, rezzed }) => {
      const state = fixture();
      const root = addRezzedCorpRootForTest(
        state,
        definitionId,
        "hq",
        "rez-transition-install-discount",
      );
      state.cardInstances[root]!.rezzed = rezzed;
      state.cardInstances[root]!.faceup = rezzed;
      const inner = putCorpIceOnServer(state, "hq", ZOMBIE);
      state.cardInstances[inner]!.rezzed = true;
      state.cardInstances[inner]!.faceup = true;
      proveRezTransition(state, moveCorpCardToHq(state, WALL));
    },
  );

  it("keeps Neural Blade's fixed later-run instruction unchanged while rezzing it outside Data Wall", () => {
    const state = fixture();
    const inner = putCorpIceOnServer(state, "hq", DATA_WALL);
    state.cardInstances[inner]!.rezzed = true;
    state.cardInstances[inner]!.faceup = true;
    const quote = proveRezTransition(
      state,
      moveCorpCardToHq(state, NEURAL_BLADE),
    );
    const outer = quote.ice.at(-1)!;
    if (outer.rezzed) throw new Error("Expected an unrezzed source snapshot");
    expect(
      outer.effectivePostRezRunQuote.effectiveRunQuote.subroutines,
    ).toContainEqual(
      expect.objectContaining({
        type: "set_next_encounter_no_break_subroutines",
        unbrokenRunEffect: { preventsFutureBreaking: true },
      }),
    );
  });

  it.each([
    "unknown",
    "amount",
    "derived",
    "nested_unknown",
    "nested_strength",
    "missing_effect",
    "null_effect",
  ] as const)(
    "does not certify an extra or missing %s field in the later-run instruction",
    (change) => {
      const state = fixture();
      const inner = putCorpIceOnServer(state, "hq", DATA_WALL);
      state.cardInstances[inner]!.rezzed = true;
      state.cardInstances[inner]!.faceup = true;
      const source = moveCorpCardToHq(state, NEURAL_BLADE);
      const { action, quote } = installHead(state, source);
      const outer = quote.ice.at(-1)!;
      if (outer.rezzed) throw new Error("Expected an unrezzed source snapshot");
      const routine =
        outer.effectivePostRezRunQuote.effectiveRunQuote.subroutines.find(
          (routine) =>
            routine.type === "set_next_encounter_no_break_subroutines",
        )!;
      expect(routine).toBeDefined();
      if (change === "unknown")
        Reflect.set(routine, "foreignRezDependency", true);
      if (change === "amount") Reflect.set(routine, "amount", 1);
      if (change === "derived")
        Reflect.set(routine, "derivedAmount", {
          kind: "relative_ice_dynamic_damage",
          ownerCapabilityKey: "unknown",
        });
      if (change === "nested_unknown")
        Reflect.set(routine.unbrokenRunEffect!, "foreignRezDependency", true);
      if (change === "nested_strength")
        Reflect.set(
          routine.unbrokenRunEffect!,
          "increasesFutureIceStrength",
          1,
        );
      if (change === "missing_effect")
        Reflect.deleteProperty(routine, "unbrokenRunEffect");
      if (change === "null_effect")
        Reflect.set(routine, "unbrokenRunEffect", null);
      const installed = apply(
        state,
        "corp",
        (candidate) => candidate.actionId === action.actionId,
      );
      expect(certifyPostInstallRezComposition(installed, quote.ice)).toEqual({
        status: "not_certified",
        reason: "non_fixed_run_facts",
      });
    },
  );

  it.each([RANDOM_DAMAGE, TRACE_ON_REZ])(
    "does not promote an unmodeled new source %s",
    (definitionId) => {
      const state = fixture();
      const { quote } = installHead(
        state,
        moveCorpCardToHq(state, definitionId),
      );
      expect(quote.rezComposition.status).toBe("not_certified");
    },
  );

  it("still refuses a new pay-stop source whose rez would generate credits", () => {
    const state = fixture();
    const { quote } = installHead(
      state,
      moveCorpCardToHq(state, CREDIT_ON_REZ_PAY_STOP),
    );
    expect(quote.rezComposition).toEqual({
      status: "not_certified",
      reason: "rez_lifecycle_dependency",
    });
  });

  it.each(
    (["nested_dependency", "rez_cost"] as const).flatMap((change) => [
      { change, rezzed: true },
      { change, rezzed: false },
    ]),
  )(
    "does not confuse $change with an invariant installation modifier (rezzed=$rezzed)",
    ({ change, rezzed }) => {
      const original = registry.cardImplementationForDefinitionId;
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => {
        const implementation = original(id);
        if (id !== GLOBAL_INSTALL_DISCOUNT || !implementation)
          return implementation;
        return {
          ...implementation,
          modifiers: implementation.modifiers!.map((modifier) => {
            if (modifier.kind !== "install_cost") return modifier;
            return change === "nested_dependency"
              ? {
                  ...modifier,
                  appliesTo: {
                    ...modifier.appliesTo,
                    foreignRezDependency: true,
                  },
                }
              : {
                  kind: "rez_cost",
                  operation: "reduce",
                  amount: modifier.amount,
                  activeWhile: "rezzed",
                  sourceZone: "corp_root",
                  visibility: "public",
                  appliesTo: { cardType: "ice" },
                };
          }),
        };
      });
      const state = fixture();
      const root = addRezzedCorpRootForTest(
        state,
        GLOBAL_INSTALL_DISCOUNT,
        "hq",
        "rez-transition-invalid-cost",
      );
      state.cardInstances[root]!.rezzed = rezzed;
      state.cardInstances[root]!.faceup = rezzed;
      const { quote } = installHead(state, moveCorpCardToHq(state, WALL));
      expect(quote.rezComposition).toEqual({
        status: "not_certified",
        reason: "modifier_dependency",
      });
    },
  );

  it.each(["install_credits", "access_count", "draw"] as const)(
    "does not invent a foreign-rez dependency for %s",
    (kind) => {
      const state = fixture();
      installBackground(state, kind);
      const source = moveCorpCardToHq(state, WALL);
      proveRezTransition(state, source);
    },
  );

  it("keeps another fort's source-owned pass window separate from this rez", () => {
    const state = fixture();
    putCorpIceOnServer(state, "rd", MARIONETTE);
    const source = moveCorpCardToHq(state, WALL);
    proveRezTransition(state, source);
  });

  it("composes the independently scoped native background families together", () => {
    const state = fixture();
    putCorpIceOnServer(state, "rd", COLONEL_FAILURE);
    putCorpIceOnServer(state, "rd", MARIONETTE);
    for (const kind of ["install_credits", "access_count", "draw"] as const)
      installBackground(state, kind);
    const inner = putCorpIceOnServer(state, "hq", ZOMBIE);
    state.cardInstances[inner]!.rezzed = true;
    state.cardInstances[inner]!.faceup = true;
    proveRezTransition(state, moveCorpCardToHq(state, WALL));
  });

  it("does not confuse a lost required implementation with canonical absence", () => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => (id === BOREAS ? undefined : original(id)),
    );
    const state = fixture();
    const { quote } = installHead(state, moveCorpCardToHq(state, BOREAS));
    expect(quote.rezComposition).toEqual({
      status: "not_certified",
      reason: "unmodeled_card_mechanics",
    });
  });

  it.each(["install_credits", "access_count", "draw", "pass_return"] as const)(
    "refuses an unknown dependency nested in %s",
    (kind) => {
      const definitionId =
        kind === "install_credits"
          ? INSTALLER
          : kind === "access_count"
            ? INTERFACE
            : kind === "draw"
              ? DRAW_REPLACEMENT
              : MARIONETTE;
      const original = registry.cardImplementationForDefinitionId;
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => {
        const implementation = original(id);
        if (id !== definitionId || !implementation) return implementation;
        if (kind === "install_credits")
          return {
            ...implementation,
            restrictedHostedCreditSource: {
              ...implementation.restrictedHostedCreditSource!,
              foreignRezDependency: true,
            },
          };
        if (kind === "access_count")
          return {
            ...implementation,
            modifiers: implementation.modifiers!.map((modifier) => ({
              ...modifier,
              foreignRezDependency: true,
            })),
          };
        if (kind === "draw")
          return {
            ...implementation,
            remainingReplacementLongtail: {
              ...implementation.remainingReplacementLongtail!,
              foreignRezDependency: true,
            },
          };
        return {
          ...implementation,
          fortRunWindows: implementation.fortRunWindows!.map((window) => ({
            ...window,
            foreignRezDependency: true,
          })),
        };
      });
      const state = fixture();
      if (kind === "pass_return") putCorpIceOnServer(state, "rd", MARIONETTE);
      else installBackground(state, kind);
      const { quote } = installHead(state, moveCorpCardToHq(state, WALL));
      expect(quote.rezComposition.status).toBe("not_certified");
    },
  );
});
