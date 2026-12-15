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
