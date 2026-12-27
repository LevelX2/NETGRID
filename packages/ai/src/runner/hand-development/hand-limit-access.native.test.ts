import { afterEach, expect, it } from "vitest";
import {
  buildEngineDeck,
  classicFormatProfile,
  createDeckSnapshot,
  type DeckSnapshot,
} from "@netgrid/decks";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import {
  installRunnerHardwareForTest,
  installRunnerResourceForTest,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RUNTIME_CARDS } from "../../ai-hints";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import {
  createAiDecisionInputJob,
  runAiDecisionInputJob,
} from "../../runtime/ai-decision-input-job";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { standardSnapshot } from "../../simulation/rd-express.test-support";
import { prepareRunnerHandLimitStudy } from "../../simulation/runner-hand-limit-study";

const rules = {
  format: "unlimited",
  pool: "originalset_proteus",
  traceRules: "modern_open",
  agendaPointsToWin: 7,
} as const;
const matchId = "development-hand-limit";
const profile = classicFormatProfile(rules.format);
const fixer = "trq14_a5_2";
const corp = standardSnapshot("standard_corp_express_shutdown");
function snapshot(id = fixer, remove?: 311 | 345 | "copy") {
  const d = standardSnapshot("standard_runner_" + id);
  const own = remove !== undefined;
  const quantity = d.cards.find((c) => c.cardId === remove)?.quantity ?? 0;
  const cards = d.cards
    .filter((c) => c.cardId !== remove)
    .map((c) =>
      c.cardId === 380 ? { ...c, quantity: c.quantity + quantity } : c,
    );
  if (own) cards.reverse();
  return createDeckSnapshot(
    {
      ...d,
      deckId: own ? "custom" : d.sourceDeckId,
      name: own ? "Custom" : d.name,
      cards,
      createdAt: "",
      updatedAt: "",
    },
    {
      profile,
      cardsById: RUNTIME_CARDS,
      matchCardPool: rules.pool,
      requireAiSupported: true,
    },
    {
      snapshotId: own ? "own-" + remove : d.deckSnapshotId,
      rulesBaselineId: profile.rulesBaselineIds[0]!,
    },
  );
}
function inputFor(
  deck: DeckSnapshot,
  location: "stack" | "installed" | "grip" | "initial" = "stack",
) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "fb-planreview-1",
      matchId,
      runnerDeck: buildEngineDeck(deck),
      corpDeck: buildEngineDeck(corp),
      runnerDeckMetadata: deck.publicMetadata,
      corpDeckMetadata: corp.publicMetadata,
      rulesFormatId: rules.format,
      agendaPointsToWin: rules.agendaPointsToWin,
    }),
  );
  if (location !== "initial") {
    const builder = RealEngineFixtureBuilder.forState(state)
      .withRunnerGripSize(0)
      .withRunnerClicks(3)
      .withRunnerCredits(9)
      .withRunnerCardInGrip(166);
    installRunnerResourceForTest(state, 381);
    if (deck.cards.some((c) => c.cardId === 311))
      builder.withRunnerCardInGrip(311);
    if (location === "installed") installRunnerHardwareForTest(state, 345);
    if (location === "grip") builder.withRunnerCardInGrip(345);
  }
  expect(validateGameState(state).ok).toBe(true);
  const job = createAiDecisionInputJob(state, "runner", {
    ownDeckSnapshot: deck,
    difficulty: "hard",
    decisionId: matchId + ":" + state.stateVersion + ":runner",
    actionNumber: state.stateVersion,
    profileId: "runner-ai-v0.9-hard",
  });
  return structuredClone(runAiDecisionInputJob(structuredClone(job)));
}
afterEach(() => releaseAiMatchRuntime(matchId));

function discovery(
  deck: DeckSnapshot,
  study = prepareRunnerHandLimitStudy(matchId, deck, rules),
  location?: Parameters<typeof inputFor>[1],
) {
  releaseAiMatchRuntime(matchId);
  const input = inputFor(deck, location);
  const plain = chooseAiAction(input);
  releaseAiMatchRuntime(matchId);
  const probe = study.probe();
  expect(probe.observations).toHaveLength(0);
  const decision = chooseAiAction(input, { runnerHandLimitProbe: probe });
  expect(decision).toEqual(plain);
  expect(decision).toMatchObject({ timeoutUsed: false, fallbackUsed: false });
  expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  expect(probe.observations).toHaveLength(1);
  return probe.observations[0]!;
}

it("reads the two links at Development discovery without admitting either unbound step", () => {
  const deck = snapshot();
  const study = prepareRunnerHandLimitStudy(matchId, deck, rules);
  const start = discovery(deck, study);
  expect(start.access).toEqual([
    {
      searchId: 311,
      copies: 3,
      playCost: { kind: "fixed", credits: 3 },
      filter: "any_card",
      picksPerPlay: 1,
      targets: expect.arrayContaining([
        { cardId: 166, purposes: ["credit_publicity"] },
        { cardId: 345, purposes: ["extend_hand_limit"] },
        { cardId: 380, purposes: ["fund_sequence"] },
      ]),
      selectors: [
        {
          cardId: 381,
          copies: 9,
          kind: "selection",
          look: 4,
          actions: 1,
          creditsPerCard: 1,
          allowedTypes: ["event", "resource"],
          shuffleRemainder: true,
        },
      ],
      handLimit: [{ cardId: 345, copies: 1, increase: 3, installCost: 2 }],
    },
  ]);
  expect(start.current[0]?.searchInGrip).toBe(true);
  expect(start.current[0]?.offers).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        source: 381,
        disposition:
          "runner_filtered_stack_search_has_no_bound_acquisition_route",
      }),
      expect.objectContaining({
        source: 311,
        disposition: "runner_one_shot_search_has_no_bound_target_plan",
      }),
    ]),
  );
  expect(start.current[0]?.targets[0]?.possibleUnrepresentedCopy).toBe(true);
  for (const location of ["installed", "grip"] as const) {
    const changed = discovery(deck, study, location);
    expect(changed.access).toEqual(start.access);
    expect(changed.current[0]?.targets).toEqual([
      {
        cardId: 345,
        installed: location === "installed",
        inGrip: location === "grip",
        inHeap: false,
        possibleUnrepresentedCopy: false,
      },
    ]);
  }
  expect(discovery(snapshot(fixer, "copy")).access).toEqual(start.access);
  expect(discovery(snapshot(fixer, 345)).access).toEqual([]);
  expect(discovery(snapshot(fixer, 311)).access).toEqual([]);
});

it("requires both partners and the damage-related hand-limit use across TRQ lists", () => {
  for (const id of [
    "trq13_a4_1",
    "trq13_a4_2",
    "trq14_a5_1",
    fixer,
    "trq14_a5_3",
    "trq14_a5_4",
    "trq17_a2_1",
    "trq17_a2_2",
  ]) {
    const deck = snapshot(id);
    const study = prepareRunnerHandLimitStudy(matchId, deck, rules);
    const data = study.probe().read(inputFor(deck, "initial"));
    expect(
      data.map((x) => [x.searchId, x.copies]),
      id,
    ).toEqual(
      id === fixer ? [[311, 3]] : id === "trq14_a5_4" ? [[311, 7]] : [],
    );
  }
});

it("rejects foreign, altered and stale input instead of reusing the search", () => {
  const deck = snapshot();
  const probe = prepareRunnerHandLimitStudy(matchId, deck, rules).probe();
  const input = inputFor(deck);
  expect(() => probe.read({ ...input, matchId: "other" })).toThrow(
    "input_binding",
  );
  expect(() => probe.read({ ...input, side: "corp" })).toThrow("input_binding");
  expect(() => probe.read(inputFor(snapshot(fixer, 345)))).toThrow(
    "input_binding",
  );
  const first = probe.read(input);
  first.length = 0;
  expect(probe.read(input)).toHaveLength(1);
  const changed = structuredClone(input);
  changed.ownDeckSnapshot!.cards[0]!.quantity++;
  expect(() => probe.read(changed)).toThrow("input_binding");
  expect(() =>
    prepareRunnerHandLimitStudy(
      matchId,
      { ...deck, deckHash: "foreign" },
      rules,
    ),
  ).toThrow("invalid_snapshot");
  expect(() =>
    prepareRunnerHandLimitStudy(matchId, deck, {
      ...rules,
      agendaPointsToWin: 6,
    })
      .probe()
      .read(input),
  ).toThrow("input_binding");
});
