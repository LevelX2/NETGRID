import { afterEach, expect, it } from "vitest";
import { createGameAfterSetup, getLegalActions } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  apply,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { runnerRequiredInstallRunWithOnlyReservationAlternatives } from "./run-window-action-facts";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  [1178, 1],
  [1180, 3],
  [1179, 0],
] as const)(
  "uses the current restricted-run owner and an engine-offered fort for %i",
  (cardId, installCost) => {
    const runnerDeck = {
      ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards, { id: cardId, quantity: 1 }],
    };
    let s = createGameAfterSetup({
      seed: "native-required-install-run",
      runnerDeck,
    });
    s = apply(s, "corp", (a) => a.type === "mandatory_draw");
    s = toRunnerTurnFromCorpMain(s);
    putCorpIceOnServer(s, "hq", 449);
    s.cardInstances[
      s.corp.servers.find((x) => x.id === "hq")!.ice[0]!
    ]!.rezzed = true;
    s.cardInstances[
      s.corp.servers.find((x) => x.id === "hq")!.ice[0]!
    ]!.faceup = true;
    s.runner.credits = installCost;
    s.runner.clicks = 1;
    const source = moveRunnerCardCopyToGrip(s, cardId);
    // Controlled predecessor: the actual plan must decide between native fort offers
    // after installation, not merely propose the card as ordinary rig development.
    s = apply(
      s,
      "runner",
      (a) => a.type === "install_card" && a.source === source,
    );
    const input = buildAiDecisionInput(s, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "native-required-install-run",
        side: "runner",
        cards: runnerDeck.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
      },
    });
    const result = chooseAiAction(input);
    const selected = getLegalActions(s, "runner").find(
      (a) => a.actionId === result.actionId,
    );
    expect(input.legalActions.map((a) => a.payload?.serverId).sort()).toEqual([
      "archives",
      "hq",
      "rd",
    ]);
    expect(selected).toMatchObject({
      type: "start_run",
      source,
      payload: { requiredInstallRun: "start" },
    });
    expect(selected?.payload?.serverId).not.toBe("hq");
    expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(
      result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.convert_run_window");
    const next = apply(s, "runner", (a) => a.actionId === result.actionId);
    expect(next.run?.attackedServerId).toBe(selected?.payload?.serverId);
    expect(next.runner).toMatchObject({ credits: 0, clicks: 0 });
    resetResidentPlanPortfolioMemory();
    const locked = structuredClone(s);
    locked.runnerTurnFlags!.runnerRunLockCreditCost = 9;
    const impossibleInput = buildAiDecisionInput(locked, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "native-required-install-run",
        side: "runner",
        cards: runnerDeck.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
      },
    });
    const impossible = chooseAiAction(impossibleInput);
    expect(impossible).toMatchObject({
      fallbackUsed: false,
      timeoutUsed: false,
    });
    expect(
      impossibleInput.legalActions.find(
        (a) => a.actionId === impossible.actionId,
      )?.payload?.requiredInstallRun,
    ).toBe("unavailable");
    expect(
      impossible.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.convert_run_window");
    expect(
      apply(locked, "runner", (a) => a.actionId === impossible.actionId).run,
    ).toBeUndefined();
  },
);

it("does not mistake the hosted-credit instruction for a way to avoid a compulsory install-run", () => {
  const runnerDeck = {
    ...DEMO_DECKS.demo_runner_001,
    cards: [
      ...DEMO_DECKS.demo_runner_001.cards,
      { id: 1180, quantity: 1 },
      { id: 1188, quantity: 1 },
    ],
  };
  const corpDeck = {
    ...DEMO_DECKS.demo_corp_001,
    cards: [
      ...DEMO_DECKS.demo_corp_001.cards,
      { id: 449, quantity: 1 },
      { id: 450, quantity: 1 },
      { id: 451, quantity: 1 },
    ],
  };
  let s = createGameAfterSetup({
    seed: "native-required-install-run-with-reservation",
    runnerDeck,
    corpDeck,
  });
  s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  s = toRunnerTurnFromCorpMain(s);
  // Controlled fixture: each central has a visible rezzed uncompensated path.
  for (const [server, iceId] of [
    ["hq", 449],
    ["rd", 450],
    ["archives", 451],
  ] as const) {
    const ice = putCorpIceOnServer(s, server, iceId);
    s.cardInstances[ice]!.rezzed = true;
    s.cardInstances[ice]!.faceup = true;
  }
  s.runner.credits = 7;
  s.runner.clicks = 4;
  const reservation = moveRunnerCardCopyToGrip(s, 1188);
  s = apply(
    s,
    "runner",
    (a) => a.type === "install_card" && a.source === reservation,
  );
  const source = moveRunnerCardCopyToGrip(s, 1180);
  s = apply(
    s,
    "runner",
    (a) => a.type === "install_card" && a.source === source,
  );
  const input = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "native-required-install-run-with-reservation",
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const actions = getLegalActions(s, "runner");
  expect(
    actions.some(
      (a) =>
        a.type === "set_hosted_credit_reservation" && a.source === reservation,
    ),
  ).toBe(true);
  expect(
    actions.every(
      (a) =>
        a.type === "set_hosted_credit_reservation" ||
        a.payload?.requiredInstallRun === "start",
    ),
  ).toBe(true);
  // These altered side-safe offers are explicit negative controls, never
  // submitted to Engine: the exception must bind the native source and window.
  const offered = input.legalActions.find(
    (a) => a.payload?.requiredInstallRun === "start",
  )!;
  expect(
    runnerRequiredInstallRunWithOnlyReservationAlternatives(input, offered),
  ).toBe(true);
  for (const foreign of [
    { ...offered, expiresAtStateVersion: offered.expiresAtStateVersion - 1 },
    { ...offered, source: reservation },
    { ...offered, payload: { ...offered.payload, optionalBonusRun: true } },
    { ...offered, payload: { ...offered.payload, serverId: "foreign-fort" } },
  ]) {
    expect(
      runnerRequiredInstallRunWithOnlyReservationAlternatives(input, foreign),
    ).toBe(false);
  }
  const ordinary = {
    ...offered,
    actionId: "synthetic-gain",
    type: "gain_credit" as const,
  };
  expect(
    runnerRequiredInstallRunWithOnlyReservationAlternatives(
      { ...input, legalActions: [...input.legalActions, ordinary] },
      offered,
    ),
  ).toBe(false);
  const result = chooseAiAction(input);
  const action = actions.find((a) => a.actionId === result.actionId);
  expect(action?.type).toBe("start_run");
  expect(action?.source).toBe(source);
  expect(result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.convert_run_window",
  );
  const next = apply(s, "runner", (a) => a.actionId === result.actionId);
  expect(next.run?.attackedServerId).toBe(action?.payload?.serverId);
  expect(next.runner.clicks).toBe(s.runner.clicks);
  expect(next.runner.credits).toBe(s.runner.credits);
  expect(next.runnerTurnFlags?.requiredInstallRuns).toBeUndefined();
});
