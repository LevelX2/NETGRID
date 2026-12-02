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
import publicBoardJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-422-score-threshold-d222.json";
import opaqueBoardJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-score-progress-provider.json";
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

it.each([6, 11])(
  "produces and executes a genuine current %i-credit install quote while retaining observed public facts",
  (credits) => {
    const captured = structuredClone(
      publicBoardJson.input,
    ) as unknown as AiDecisionInputWithDeckCapabilities;
    const before = JSON.stringify(captured);
    const { state, input } = corpVisibleBoardCompanion(captured, {
      missingVisibility: "standard_installation",
      modify: (state) => {
        state.corp.credits = credits;
      },
    });
    expect(JSON.stringify(captured)).toBe(before);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    expect(input.playerView.opponent).toMatchObject({
      credits: captured.playerView.opponent.credits,
      handCount: captured.playerView.opponent.handCount,
      deckCount: captured.playerView.opponent.deckCount,
      discardCount: captured.playerView.opponent.discardCount,
      agendaPoints: captured.playerView.opponent.agendaPoints,
    });
    expect(
      input.playerView.opponent.discardCards?.map((card) => card.instanceId),
    ).toEqual(
      captured.playerView.opponent.discardCards?.map((card) => card.instanceId),
    );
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
  const captured = structuredClone(
    opaqueBoardJson.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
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
  const captured = structuredClone(
    publicBoardJson.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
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
  "keeps the original %s capture without current install proofs closed",
  (_label, json) => {
    const { input, runtime } = structuredClone(json) as unknown as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    const installs = input.legalActions.filter(
      (action) =>
        action.type === "install_card" && action.payload?.placement === "ice",
    );
    expect(installs.length).toBeGreaterThan(0);
    for (const action of installs) {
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
