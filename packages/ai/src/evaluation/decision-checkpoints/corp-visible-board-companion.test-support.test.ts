import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import {
  applyAction,
  createGameAfterSetup,
  hashGameState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import { putCorpIceOnServer } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { expect, it } from "vitest";
import hqBoardJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-471-r4-g4-d44.json";
import delegatedBoardJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-493-r1-g24-d96.json";
import fireBoardJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta563-fire-defense-install-original.json";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { readPostInstallRezQuoteDomain } from "../../corp/defense/post-install-fort-run-quote";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";

const publicBoardJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-422-score-threshold-d222.json",
    import.meta.url,
  ),
);
const opaqueBoardJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-score-progress-provider.json",
    import.meta.url,
  ),
);

it.each(["corp_bonus", "corp_spend", "runner_spend"] as const)(
  "preserves the primary public score with a declared current point allocation: %s", allocation => {
    const captured = structuredClone(publicBoardJson.input);
    const view = captured.playerView;
    if (allocation === "corp_bonus") view.own.agendaPoints++;
    if (allocation === "corp_spend") {
      const index = view.own.gripOrHq.findIndex(c => c.type === "agenda" && (c.agendaPoints ?? 0) > 0);
      expect(index).toBeGreaterThanOrEqual(0);
      const card = view.own.gripOrHq.splice(index, 1)[0]!;
      view.own.scoreArea.push({ ...card, faceup: true, rezzed: true });
      view.own.agendaPoints += card.agendaPoints! - 1;
    }
    if (allocation === "runner_spend") view.opponent.agendaPoints--;
    const { state, input, scorePointAllocation } = corpVisibleBoardCompanion(captured);
    expect(input.playerView.own.agendaPoints).toBe(view.own.agendaPoints);
    expect(input.playerView.opponent.agendaPoints).toBe(view.opponent.agendaPoints);
    expect(scorePointAllocation.some(p => allocation === "corp_bonus" ? p.side === "corp" && p.bonus === 1 :
      p.side === (allocation === "corp_spend" ? "corp" : "runner") && p.spent === 1)).toBe(true);
    expect(validateGameState(state).ok).toBe(true);
  },
);

it("keeps public global virus pools separate from physical identity counters", () => {
  const captured = structuredClone(publicBoardJson.input);
  captured.playerView.own.identity.counterDisplays = [{ id: "runner_virus_corp_thought", counterType: "thought", amount: 2,
    displayKind: "virus", label: "Thought", ariaLabel: "2 Thought-Zähler" }];
  const { state, input } = corpVisibleBoardCompanion(captured);
  expect(state.purgeableRunnerVirusCounters?.corp?.thought).toBe(2);
  expect(state.cardInstances[state.corp.identity]!.counters?.thought).toBeUndefined();
  expect(input.playerView.own.identity.counterDisplays).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: "runner_virus_corp_thought", counterType: "thought", amount: 2 }),
  ]));
});

it.each([false, true])("preserves a current end-turn obligation and rejects a stale binding: stale=%s", stale => {
  const captured = structuredClone(publicBoardJson.input);
  const obligation = { creditsDue: 4, expiresAtStateVersion: captured.playerView.stateVersion - (stale ? 1 : 0),
    deadline: "end_of_corp_turn" as const, consequence: "lose_game" as const };
  captured.playerView.own.corpEndTurnCreditObligation = obligation;
  if (stale) expect(() => corpVisibleBoardCompanion(captured)).toThrow("Current obligation binding missing");
  else expect(corpVisibleBoardCompanion(captured).input.playerView.own.corpEndTurnCreditObligation).toEqual(obligation);
});

it.each([6, 11])(
  "produces and executes a genuine current %i-credit install quote while retaining observed public facts",
  (credits) => {
    const captured = structuredClone(publicBoardJson.input);
    const before = JSON.stringify(captured);
    const { state, input } = corpVisibleBoardCompanion(captured, {
      missingVisibility: "standard_installation",
      modify: (state) => {
        state.corp.credits = credits;
      },
    });
    expect(JSON.stringify(captured)).toBe(before);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    expect(input.playerView.own.stackOrRdCount).toBe(
      captured.playerView.own.stackOrRdCount,
    );
    const inventory = Object.values(state.cardInstances).filter(
      (card) => card.owner === "corp" && card.instanceId !== state.corp.identity,
    );
    for (const { cardId, quantity } of captured.ownDeckSnapshot!.cards)
      expect(inventory.filter((card) => card.definitionId === cardId)).toHaveLength(quantity);
    expect(input.playerView.opponent).toMatchObject({
      credits: captured.playerView.opponent.credits,
      handCount: captured.playerView.opponent.handCount,
      deckCount: captured.playerView.opponent.deckCount,
      discardCount: captured.playerView.opponent.discardCount,
      agendaPoints: captured.playerView.opponent.agendaPoints,
    });
    const observedHeap = captured.playerView.opponent.discardCards;
    if (!observedHeap) throw Error("Missing observed public heap");
    expect(state.runner.heap).toEqual(observedHeap.map(card => card.instanceId));
    expect(input.playerView.opponent.discardCards?.map(card => ({
      instanceId: card.instanceId, definitionId: card.definitionId, known: card.known,
    }))).toEqual(observedHeap.map((card, index) => ({
      instanceId: `heap-${index + 1}`, definitionId: card.definitionId, known: true,
    })));
    for (const card of observedHeap)
      expect(JSON.stringify({view: input.playerView, offers: input.legalActions})).not.toContain(`"${card.instanceId}"`);
    const action = input.legalActions.find(
      (action) => action.actionId === "cc.c2ol.rd.c2ol.1",
    )!;
    expect(action).toBeDefined();
    const quote = JSON.parse(
      String(action.payload?.postInstallSourceRezBranchesQuoteJson),
    );
    expect(quote).toMatchObject({
      actionId: action.actionId,
      expiresAtStateVersion: state.stateVersion,
      complete: true,
    });
    const installCredits = action.costs.reduce(
      (sum, cost) => sum + (cost.credits ?? 0),
      0,
    );
    expect(quote.branches[0].funding.availableCreditsAfterInstall).toBe(
      credits - installCredits,
    );
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!applied.ok) throw new Error(applied.error.message);
    expect(applied.state.corp.credits).toBe(credits - installCredits);
    expect(
      applied.state.corp.servers.find((server) => server.id === "rd")?.ice,
    ).toContain(action.source);
    expect(replayEvents(state, [applied.event])).toMatchObject({
      ok: true,
      actualFinalStateHash: hashGameState(applied.state),
    });
  },
);

it("refuses an opaque opposing installation without guessing its definition", () => {
  const captured = structuredClone(opaqueBoardJson.input);
  expect(() => corpVisibleBoardCompanion(captured)).toThrow(
    "cannot infer a concealed Runner installation",
  );
});

it("preserves known Corp ICE visibility and Maintenance instead of reactivating its text", () => {
  const deck = {
    ...ORIGINALSET_DEFAULT_DECKS.corp,
    cards: [...ORIGINALSET_DEFAULT_DECKS.corp.cards, { id: 658, quantity: 1 }],
  };
  const source = createGameAfterSetup({
    seed: "companion-maintenance-visibility",
    corpDeck: deck,
  });
  source.activeSide = "corp";
  source.phase = "corp_action_phase";
  source.timingPoint = "corp_action.main";
  source.corp.clicks = 3;
  const iceId = putCorpIceOnServer(source, "rd", 658);
  source.cardInstances[iceId]!.maintenance = true;
  const captured = buildAiDecisionInput(source, "corp", {
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side: "corp",
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const ice = captured.playerView.servers.find((server) => server.id === "rd")!
    .ice[0]!;
  ice.faceup = false;
  ice.maintenance = true;
  const { state, input } = corpVisibleBoardCompanion(captured, {
    missingVisibility: "standard_installation",
  });
  expect(state.cardInstances[ice.instanceId]).toMatchObject({
    faceup: false,
    maintenance: true,
    rezzed: ice.rezzed,
  });
  expect(
    input.playerView.servers.find((server) => server.id === "rd")!.ice[0],
  ).toMatchObject({ faceup: false, maintenance: true });
});

it("refuses missing visibility without an explicit authored scenario declaration", () => {
  const captured = structuredClone(publicBoardJson.input);
  delete captured.playerView.own.gripOrHq[0]!.faceup;
  expect(() => corpVisibleBoardCompanion(captured)).toThrow(
    "requires explicit visibility",
  );
});

it.each([
  ["score provider", opaqueBoardJson],
  ["HQ priority", hqBoardJson],
  ["Score reserve delegation", delegatedBoardJson],
  ["Fire Wall protection", fireBoardJson],
  ["terminal R&D", publicBoardJson],
] as const)(
  "keeps %s closed when its current install proof is explicitly removed",
  (_label, json) => {
    const { input: captured, runtime } = structuredClone(json) as unknown as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    const { input } = corpVisibleBoardCompanion(captured, {
      missingVisibility: "standard_installation",
      omitOpaqueRunnerInstallations: true,
    });
    const installs = input.legalActions.filter(
      (action) =>
        action.type === "install_card" && action.payload?.placement === "ice",
    );
    expect(installs.length).toBeGreaterThan(0);
    for (const action of installs) {
      delete action.payload!.postInstallRezQuoteDomain;
      const ice =
        input.playerView.servers.find(
          (server) => server.id === action.payload?.serverId,
        )?.ice ?? [];
      expect(readPostInstallRezQuoteDomain(action, ice)).toEqual({
        status: "unknown",
        reason: "post_install_rez_quote_domain_missing",
      });
    }
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(installs.map((action) => action.actionId)).not.toContain(
      decision.actionId,
    );
  },
);
