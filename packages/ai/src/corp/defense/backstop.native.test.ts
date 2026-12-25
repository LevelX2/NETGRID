import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it } from "vitest";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  BACKSTOP,
  main,
  ice,
  root,
  moveCorpCardToHq,
  corpDeck,
  start,
  apply,
  visible,
  assertReplay,
} from "../../../../../tests/maintenance-window/backstop/fixture";
import { keepOnlyCorpHqCards } from "../../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";

afterEach(resetResidentPlanPortfolioMemory);
function decide(s: GameState) {
  const input = buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const result = chooseAiAction(input);
  const a = getLegalActions(s, "corp").find(
    (a) => a.actionId === result.actionId,
  )!;
  expect(a).toBeDefined();
  expect(result.fallbackUsed).toBe(false);
  expect(result.timeoutUsed).toBe(false);
  const debug = result.decisionDebug!.planFirstDecision!;
  expect(debug.route).toMatchObject({
    actionId: a.actionId,
    stateVersion: s.stateVersion,
    stepId: debug.selectedStep.stepId,
  });
  const owner = debug.portfolio.find(
    (p) => p.instanceId === debug.leafExecutorInstanceId,
  )?.moduleId;
  return {
    action: a,
    owner,
    debug,
    input,
    state: apply(s, a, result.selectedChoices),
  };
}

it("selects a funded native installation head and its real rez through Defense", () => {
  let s = main("backstop-ai-install");
  const receiver = ice(s, 491, "hq", "receiver");
  const source = moveCorpCardToHq(s, BACKSTOP);
  keepOnlyCorpHqCards(s, [source]);
  s.corp.clicks = 1;
  s.corp.credits = 10;
  const before = structuredClone(s);
  const installed = decide(s);
  expect(installed.action).toMatchObject({
    type: "install_card",
    source,
    payload: { serverId: "hq" },
  });
  expect(installed.owner).toBe("corp.defend_servers");
  expect(installed.debug.turnPlanning?.heads).toContainEqual(
    expect.objectContaining({
      actionId: installed.action.actionId,
      moduleId: "corp.defend_servers",
      selectedInLine: true,
      witnessValid: true,
    }),
  );
  s = installed.state;
  expect(s.corp.servers.find((fort) => fort.id === "hq")!.root).toContain(source);
  expect(s.cardInstances[source]!.rezzed).toBe(false);
  expect(visible(s, receiver).strength).toBe(2);
  const rezzed = decide(s);
  expect(rezzed.action).toMatchObject({ type: "rez_card", source });
  expect(rezzed.owner).toBe("corp.defend_servers");
  s = rezzed.state;
  expect(s.cardInstances[source]!.rezzed).toBe(true);
  expect(s.corp.credits).toBe(installed.state.corp.credits - printedRez(BACKSTOP));
  expect(visible(s, receiver).strength).toBe(4);
  assertReplay(before, s);
});

it("keeps an affordable installation pending when the inner receiver cannot also be funded", () => {
  const s = main("backstop-ai-unfunded-preparation");
  const inner = ice(s, 491, "hq", "inner");
  ice(s, 491, "hq", "already-funded-outer");
  Object.assign(s.cardInstances[inner]!, { rezzed: false, faceup: false });
  const source = moveCorpCardToHq(s, BACKSTOP);
  keepOnlyCorpHqCards(s, [source]);
  s.corp.clicks = 1;
  s.corp.credits = 2;
  const before = structuredClone(s);
  const offered = getLegalActions(s, "corp").find(
    (a) =>
      a.type === "install_card" &&
      a.source === source &&
      a.payload?.serverId === "hq",
  )!;
  expect(offered).toBeDefined();
  expect(s.corp.credits).toBeGreaterThanOrEqual(printedRez(BACKSTOP));
  expect(s.corp.credits).toBeLessThan(printedRez(BACKSTOP) + printedRez(491));
  expect(offered.payload).toMatchObject({
    postInstallRezQuoteComplete: true,
    postInstallRezQuoteFinalCredits: printedRez(BACKSTOP),
  });
  const decision = decide(s);
  expect(decision.action).not.toMatchObject({ type: "install_card", source });
  expect(decision.debug.dispositions).toContainEqual(
    expect.objectContaining({
      actionId: offered.actionId,
      evidenceCode:
        "corp_positional_support_preparation_without_funded_receiver",
    }),
  );
  expect(decision.state.cardInstances[source]!.zone.zone).toBe("hq");
  assertReplay(before, decision.state);
});

it.each([true, false])(
  "rezzes only when the actual inner receiver is funded (inner rezzed: %s)",
  (rezzed) => {
    let s = main(`backstop-ai-rez-${rezzed}`);
    const inner = ice(s, 491, "hq", "inner");
    const outer = ice(s, 491, "hq", "outer");
    const source = root(s, BACKSTOP, "hq", "source");
    Object.assign(s.cardInstances[source]!, { rezzed: false, faceup: false });
    if (!rezzed)
      Object.assign(s.cardInstances[inner]!, { rezzed: false, faceup: false });
    keepOnlyCorpHqCards(s, []);
    s.corp.credits = 2;
    s = start(s);
    expect(
      getLegalActions(s, "corp").some(
        (a) => a.type === "rez_card" && a.source === source,
      ),
    ).toBe(true);
    const before = structuredClone(s);
    const decision = decide(s);
    if (rezzed) {
      expect(decision.action).toMatchObject({ type: "rez_card", source });
      expect(decision.owner).toBe("corp.defend_servers");
      expect(visible(decision.state, inner).strength).toBe(4);
      expect(decision.state.cardInstances[source]!.rezzed).toBe(true);
      expect(decision.state.corp.credits).toBe(before.corp.credits - printedRez(BACKSTOP));
    } else {
      expect(decision.action.type).toBe("decline_rez");
      expect(decision.state.corp.credits).toBe(2);
      expect(decision.state.cardInstances[source]!.rezzed).toBe(false);
      const hidden = getPlayerView(decision.state, "runner").servers.find(
        (x) => x.id === "hq",
      )!.ice[0]!;
      expect(hidden.known).toBe(false);
    }
    expect(visible(decision.state, outer).strength).toBe(2);
    assertReplay(before, decision.state);
  },
);
