import { afterEach, expect, it } from "vitest";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { createCorpPurgeImpactEvaluator } from "../corp/virus-pressure/corp-purge-impact";
import { deriveCardSpecAiHint } from "../card-spec-ai-hint-compiler";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import {
  moveRunnerCardToGrip,
  toCorpTurnFromRunnerMain,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import {
  CAM_ID,
  CAM_TEST_INACTIVE_HQ_EVENTS,
  apply,
  assertReplay,
  camFixture,
  camCorpDeck,
  camRunnerDeck,
  finishCameraRun,
  installCamera,
  offer,
} from "../../../../tests/chrysalid-matrix/dumpster-cam/fixture";

const runnerDeck = {
  deckSnapshotId: camRunnerDeck.id,
  side: "runner" as const,
  cards: camRunnerDeck.cards.map(({ id, quantity }) => ({
    cardId: id,
    quantity,
  })),
};

afterEach(resetResidentPlanPortfolioMemory);

it("describes successful Archives runs and future public HQ discards, not HQ access", () => {
  const entry = listPlanningCardsWithFacts().find(
    (card) => card.facts.id === CAM_ID,
  )!;
  const hint = deriveCardSpecAiHint(entry);
  expect(hint.effects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "persistent_counter_effect",
        scope: "archives",
        timing: "successful_run",
        amount: 1,
      }),
      expect.objectContaining({
        kind: "hq_info",
        scope: "hq",
        timing: "persistent",
        target: "public_hq_discards_at_counter_threshold",
        amount: 3,
      }),
    ]),
  );
  expect(hint.effects).not.toEqual(
    expect.arrayContaining([
      expect.objectContaining({ kind: "hq_info", timing: "on_access" }),
    ]),
  );
});

it.each([
  { markers: 2, hq: 5, useArchives: true },
  { markers: 3, hq: 5, useArchives: false },
  { markers: 2, hq: 1, useArchives: false },
])(
  "makes a real threshold-pressure decision (markers=$markers, HQ=$hq)",
  ({ markers, hq, useArchives }) => {
    const f = camFixture(hq);
    const initial = installCamera(f.state, f.camera);
    // Existing preservation/sabotage events require a successful HQ run.
    // Leave them in the Grip rather than fabricating a restricted legal menu.
    for (const id of initial.runner.grip.splice(0)) {
      initial.runner.stack.push(id);
      Object.assign(initial.cardInstances[id]!, {
        zone: { side: "runner", zone: "stack" },
        faceup: false,
        rezzed: false,
      });
    }
    CAM_TEST_INACTIVE_HQ_EVENTS.forEach((id) =>
      moveRunnerCardToGrip(initial, id),
    );
    // Both other central routes are visibly blocked by unbreakable Walls.
    initial.runner.credits = 12;
    for (const server of ["hq", "rd"] as const) {
      const ice = initial.corp.rd.find(
        (id) => initial.cardInstances[id]?.definitionId === 589,
      )!;
      removeFromAllZones(initial, ice);
      initial.corp.servers.find(({ id }) => id === server)!.ice.push(ice);
      Object.assign(initial.cardInstances[ice]!, {
        faceup: true,
        rezzed: true,
        zone: { side: "corp", zone: "serverIce", serverId: server },
      });
    }
    initial.purgeableRunnerVirusCounters = { corp: { cam: markers } };
    const input = buildAiDecisionInput(initial, "runner", {
      ownDeckSnapshot: runnerDeck,
      difficulty: "hard",
      decisionId: `camera-run-native-${markers}-${hq}`,
    });
    const targets = evaluateRunnerRunTargets({ input });
    const archives = targets.find((t) => t.targetServerId === "archives")!;
    expect(archives.installedRunPayoff.futureSetupValue).toBe(
      useArchives ? 44 : 0,
    );
    expect(archives.installedRunPayoff.immediateAccessValue).toBe(0);
    if (useArchives)
      expect(archives.installedRunPayoff.evidence).toContain(
        "installed_run_payoff:archives:public_hq_discard_threshold",
      );
    const selected = chooseAiAction(input);
    expect(selected.fallbackUsed).toBe(false);
    const action = offer(
      initial,
      "runner",
      (candidate) => candidate.actionId === selected.actionId,
    );
    expect(
      action.type === "start_run" && action.payload?.serverId === "archives",
    ).toBe(useArchives);
    const executed = apply(initial, action, selected.selectedChoices);
    const final = useArchives ? finishCameraRun(executed) : executed;
    expect(final.purgeableRunnerVirusCounters?.corp?.cam).toBe(
      useArchives ? 3 : markers,
    );
    assertReplay(initial, final);
  },
);

it("the Corp does not burn three actions solely to hide future optional discards", () => {
  const f = camFixture(1);
  const runner = installCamera(f.state, f.camera);
  runner.purgeableRunnerVirusCounters = { corp: { cam: 3 } };
  const state = toCorpTurnFromRunnerMain(runner);
  const input = buildAiDecisionInput(state, "corp", {
    ownDeckSnapshot: {
      deckSnapshotId: camCorpDeck.id,
      side: "corp",
      cards: camCorpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
    difficulty: "hard",
    decisionId: "cam-corp-no-pressure",
  });
  const purge = offer(
    state,
    "corp",
    (a) => a.type === "purge_runner_virus_counters",
  );
  expect(createCorpPurgeImpactEvaluator(input)(purge)).toMatchObject({
    activeCounterTotal: 3,
    clickCost: 3,
  });
  expect(createCorpPurgeImpactEvaluator(input)(purge)!.value).toBeLessThan(0);
  const selected = chooseAiAction(input);
  expect(selected.fallbackUsed).toBe(false);
  const chosen = offer(
    state,
    "corp",
    (action) => action.actionId === selected.actionId,
  );
  expect(chosen.type).not.toBe("purge_runner_virus_counters");
  const result = apply(state, chosen, selected.selectedChoices);
  expect(result.purgeableRunnerVirusCounters?.corp?.cam).toBe(3);
  assertReplay(state, result);
});
