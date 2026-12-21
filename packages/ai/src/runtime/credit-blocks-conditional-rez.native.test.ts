import {
  createGameAfterSetup,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { assessBestFundedCorpScoreProtection } from "./corp-funded-score-protection";

const creditBlocks = 75;
const tuningFork = 711;
const diagnosis = 713;

it("treats a variable installed ICE branch with native unavailability as unknown", () => {
  const started = createGameAfterSetup({
    seed: "native-credit-blocks-conditional-diagnosis",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: creditBlocks, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: diagnosis, quantity: 1 },
        { id: tuningFork, quantity: 1 },
      ],
    },
  });
  const s = apply(
    started,
    offered(started, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(s)
    .withCorpCredits(8)
    .withRunnerCredits(5)
    .withCorpIceOnServer("r1", creditBlocks)
    .withRunnerProgramInstalled(tuningFork)
    .withRunnerProgramInstalled(diagnosis);
  s.runner.memoryUsed = 2;
  const ice = s.corp.servers.find((f) => f.id === "r1")!.ice[0]!;
  expect(validateGameState(s)).toEqual({ ok: true, errors: [] });
  const stateHash = hashState(s);
  const input = nativeInput(s, "corp");
  const projected = input.playerView.servers.find((f) => f.id === "r1")!
    .ice[0]!;
  expect(projected.effectiveRunQuote).toBeUndefined();
  expect(projected.effectiveRezCostQuote).toMatchObject({
    complete: true,
    context: "installed",
    costKind: "variable",
    variableParameter: { kind: "alternate_subtype" },
  });
  const { effectivePostRezRunQuote: post, ...withoutPost } = projected;
  expect(post).toMatchObject({
    context: "installed_post_rez",
    complete: false,
    reason: "variable_rez_choice_required",
    cardId: ice,
    iceDefinitionId: 75,
    targetServerId: "r1",
    projectedServerId: "r1",
    expiresAtStateVersion: s.stateVersion,
  });
  if (!post || post.complete)
    throw Error("missing documented native unavailability");
  const assumptions = {
    serverIce: [projected],
    runnerRig: input.playerView.opponent.rig ?? [],
    runnerCredits: input.playerView.opponent.credits,
    targetServerId: "r1" as const,
    observedAtStateVersion: s.stateVersion,
    availableCorpCredits: s.corp.credits,
    availableCorpClicks: s.corp.clicks,
    availableCorpAgendaPoints: 0,
    scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  };
  expect(assessBestFundedCorpScoreProtection(assumptions)).toMatchObject({
    knowledge: "unknown",
    unknownReason: "missing_post_rez_run_quote",
    fundedProtection: false,
  });
  // The Engine can also publish this exact bound unavailability during a
  // real approach window, where an ordinary post-rez view is out of scope.
  const approach = {
    ...projected,
    effectivePostRezRunQuote: {
      ...post,
      reason: "active_run_context" as const,
    },
  };
  expect(
    assessBestFundedCorpScoreProtection({
      ...assumptions,
      serverIce: [approach],
    }),
  ).toMatchObject({
    knowledge: "unknown",
    unknownReason: "missing_post_rez_run_quote",
    fundedProtection: false,
  });
  const stale = {
    ...projected,
    effectivePostRezRunQuote: {
      ...post,
      expiresAtStateVersion: s.stateVersion + 1,
    },
  };
  expect(
    assessBestFundedCorpScoreProtection({ ...assumptions, serverIce: [stale] }),
  ).toMatchObject({
    knowledge: "unknown",
    unknownReason: "post_rez_run_quote_drift",
    fundedProtection: false,
  });
  expect(() =>
    assessBestFundedCorpScoreProtection({
      ...assumptions,
      serverIce: [withoutPost],
    }),
  ).toThrow("conditional_icebreaker_strength_quote_missing");
  expect(hashState(s)).toBe(stateHash);
});
