import { afterEach, expect, it } from "vitest";
import {
  applyRandomizedTurnPlanSelection,
  quoteRandomizedTurnPlanSelection,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { ZoneRef } from "@netgrid/shared";
import { readCorpAgendaInstallRiskProjection } from "../../corp/defense/agenda-install-risk-projection";
import { buildEngineDeck } from "@netgrid/decks";
import { standardSnapshot } from "../../simulation/rd-express.test-support";
import { deckSnapshotForSimulation } from "../../simulation/simulation-config-helpers";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { nativeStep } from "./terminal-score-horizon.native.test-support";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { buildCorpDeckPlaybook } from "../../corp-deck-playbook";
import { buildDeckStrategyProfile } from "../../deck-doctrine-strategy";
import { addInstalledRunnerProgramForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { hasCurrentHqAgenda, scoreAgendaSearchNeed } from "../../corp/score/score-start-draw-need";
import { corpFundedCentralProtectionReserve } from "../../corp/defense/corp-server-protection-reserve";

afterEach(() => resetResidentPlanPortfolioMemory());
function position(index: number) {
  const capture: {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
    provenance: string;
    stateVersion: number;
  } = readCompactReplay(
    new URL(`./fixtures/verschleiss/d${index}.json`, import.meta.url),
  );
  const { input, runtime } = capture;
  expect(capture.provenance).toBe(
    "reconstructed_from_persisted_decision_sources",
  );
  expect(input.matchId).toBe("match_8e65bd9ad088c291");
  expect(input.playerView.stateVersion).toBe(capture.stateVersion);
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  return { input, runtime };
}
const hand = "corp.hand_and_agenda_management",
  score = "corp.score_agenda";
function select(input: AiDecisionInputWithDeckCapabilities, owner: string) {
  const decision = chooseAiAction(input);
  return expectCurrentPlanBinding(input, decision, {
    root: owner,
    executor: owner,
  }).action;
}

it("keeps a funded vacant fort as a search purpose without a known R&D inventory", () => {
  const { ownDeckSnapshot, ...input } = position(46).input;
  expect(ownDeckSnapshot).toBeDefined();
  expect(
    scoreAgendaSearchNeed(
      input,
      corpFundedCentralProtectionReserve(input),
      undefined,
      hasCurrentHqAgenda(input),
    ),
  ).toMatchObject({
    kind: "funded_fort",
    window: { serverId: "r1", rez: 4 },
    reuse: false,
  });
});

it.each([40, 46, 71, 86])(
  "replays Corp decision %i with its real portfolio",
  (index) => {
    const { input, runtime } = position(index);
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    if (index === 40 || index === 46) {
      expect(input.playerView.own.gripOrHq).toHaveLength(6);
      expect(
        scoreAgendaSearchNeed(
          input,
          corpFundedCentralProtectionReserve(input),
          undefined,
          hasCurrentHqAgenda(input),
        ),
      ).toMatchObject({ kind: "funded_fort", window: { serverId: "r1", rez: 4 } });
      expect(select(input, hand).type).toBe("draw_card");
    } else if (index === 71) {
      const action = select(input, score);
      expect(action).toMatchObject({
        type: "install_card",
        payload: { serverId: "r1" },
      });
      expect(
        input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === action.source,
        )?.definitionId,
      ).toBe(702);
    } else {
      expect(select(input, "corp.economy").type).toBe("gain_credit");
    }
  },
);

it.each(["standard_corp_geplanter_verschleiss", "standard_corp_trq16_a6_1"])(
  "carries the source of %s through simulation, with private copies remaining automatic",
  (id) => {
    const snap = standardSnapshot(id);
    const deck = deckSnapshotForSimulation(
      buildEngineDeck(snap),
      snap.publicMetadata,
    );
    const profile = buildDeckStrategyProfile(deck);
    expect(deck.sourceDeckId).toBe(id);
    expect(buildCorpDeckPlaybook(deck, profile)).toMatchObject({
      source: "curated",
      preferFourAdvanceWindow: id === "standard_corp_geplanter_verschleiss",
    });
    for (const changed of [
      { ...deck, sourceDeckId: "private-copy" },
      { ...deck, cards: deck.cards.slice(1) },
    ])
      expect(buildCorpDeckPlaybook(changed, profile)).toMatchObject({
        source: "automatic",
        preferFourAdvanceWindow: false,
      });
  },
);

// Authored draw orders on the public companion. No order is supplied to the chooser.
it.each([697, 705])(
  "replans at the draw boundary with authored card %i",
  (def) => {
    const { state, input } = corpVisibleBoardCompanion(position(46).input, {
      modify(s) {
        // Keep the draw boundary free of a competing asset installation.
        const asset = s.corp.hq.find(
          (id) => s.cardInstances[id]!.definitionId === 695,
        )!;
        const operation = s.corp.rd.find(
          (id) => s.cardInstances[id]!.definitionId === 669,
        )!;
        expect(operation).toBeDefined();
        s.corp.hq[s.corp.hq.indexOf(asset)] = operation;
        s.corp.rd[s.corp.rd.indexOf(operation)] = asset;
        [s.cardInstances[asset]!.zone, s.cardInstances[operation]!.zone] = [
          s.cardInstances[operation]!.zone,
          s.cardInstances[asset]!.zone,
        ];
        const first = s.corp.rd.find(
          (id) => s.cardInstances[id]!.definitionId === def,
        )!;
        expect(first).toBeDefined();
        s.corp.rd = [first, ...s.corp.rd.filter((id) => id !== first)];
      },
    });
    const first = select(input, hand);
    expect(first.type).toBe("draw_card");
    let next = nativeStep(state, first);
    const read = () =>
      buildAiDecisionInput(next, "corp", {
        difficulty: input.difficulty,
        ownDeckSnapshot: input.ownDeckSnapshot!,
      });
    expect(next.corp.hq).toHaveLength(7);
    if (def === 697) {
      const fresh = read();
      const install = select(fresh, score);
      expect(install).toMatchObject({
        type: "install_card",
        source: state.corp.rd[0],
        payload: { serverId: "r1" },
      });
      const projection = readCorpAgendaInstallRiskProjection(fresh, install);
      if (
        !projection.complete ||
        !projection.runnerWindow.complete ||
        projection.runnerWindow.additionalActions !== 2 ||
        !("equivalentNonAgendaDiscards" in projection.runnerWindow)
      )
        throw Error("missing discard proof");
      expect(projection.runnerWindow.equivalentNonAgendaDiscards).toEqual(
        state.corp.hq,
      );
      expect(projection.runnerWindow.projectedView.opponent).not.toHaveProperty(
        "gripOrHq",
      );
      const stale = structuredClone(fresh);
      const invalid = stale.legalActions.find(
        (a) => a.actionId === install.actionId,
      )!;
      invalid.payload!.corpAgendaInstallRiskProjectionJson = JSON.stringify({
        ...projection,
        runnerWindow: {
          ...projection.runnerWindow,
          equivalentNonAgendaDiscards: state.corp.hq.slice(1),
        },
      });
      expect(() =>
        readCorpAgendaInstallRiskProjection(stale, invalid),
      ).toThrow();
      next = nativeStep(next, install);
      const advance = select(read(), score);
      expect(advance).toMatchObject({
        type: "advance_card",
        source: install.source,
      });
      next = nativeStep(next, advance);
      expect(next.corp.credits).toBe(12);
      expect(next.corp.hq).toHaveLength(6);
      const end = read();
      const endAction = chooseAiAction(end);
      next = nativeStep(
        next,
        end.legalActions.find((a) => a.actionId === endAction.actionId)!,
      );
      expect(next.timingPoint).toBe("corp_discard.select_cards");
      const discard = read(),
        pick = chooseAiAction(discard);
      const action = expectCurrentPlanBinding(discard, pick, {
        root: hand,
        executor: hand,
      }).action;
      next = nativeStep(next, action, pick.selectedChoices);
      expect(next.activeSide).toBe("runner");
      expect(next.corp.hq).toHaveLength(5);
      expect(next.corp.servers.find((s) => s.id === "r1")!.root).toContain(
        install.source,
      );
      expect(next.cardInstances[install.source]!.advancementCounters).toBe(1);
    } else {
      const fresh = read();
      const choice = chooseAiAction(fresh);
      expect(choice.fallbackUsed || choice.timeoutUsed).toBe(false);
      const action = fresh.legalActions.find(
        (a) => a.actionId === choice.actionId,
      )!;
      expect(action.type).not.toBe("draw_card");
      next = nativeStep(next, action, choice.selectedChoices);
    }
    expect(validateGameState(next).ok).toBe(true);
    expect(
      replayEvents(state, next.eventLog.slice(state.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(next) });
  },
);
it.each(["matching", "cash", "last_click", "excess"])(
  "keeps a legal draw out of agenda search under %s",
  (mode) => {
    const { input } = corpVisibleBoardCompanion(position(46).input, {
      modify(s) {
        if (mode === "matching") {
          s.runner.memoryLimit += 1;
          addInstalledRunnerProgramForTest(s, 145, "matching_sentry_breaker");
        }
        if (mode === "cash") s.corp.credits = 4;
        if (mode === "last_click") s.corp.clicks = 1;
        if (mode === "excess") s.corp.maxHandSize = 4;
      },
    });
    const draw = input.legalActions.find((a) => a.type === "draw_card")!;
    expect(draw).toBeDefined();
    if (mode === "matching")
      expect(
        scoreAgendaSearchNeed(
          input,
          corpFundedCentralProtectionReserve(input),
          undefined,
          hasCurrentHqAgenda(input),
        ),
      ).not.toMatchObject({ kind: "funded_fort" });
    expect(chooseAiAction(input).actionId).not.toBe(draw.actionId);
  },
);

// Controlled public history and board. Neither the decoy nor this chosen
// opposing rig is claimed to have occurred in the saved game.
it.each(["ignored", "checked", "protected"])(
  "limits seeded bluff alternatives to a real ignored decoy (%s)",
  (mode) => {
    const capture = position(46).input;
    const prior = capture.eventTail!.find(
      (e) =>
        e.type === "install_card" &&
        e.publicPayload.serverId === "r1" &&
        e.publicPayload.installPlacement === "root",
    )!;
    prior.publicPayload.serverId = "r2";
    if (mode === "checked")
      capture.eventTail!.find(
        (e) =>
          e.type === "start_run" &&
          e.stateVersionAfter > prior.stateVersionAfter,
      )!.publicPayload.serverId = "r2";
    const { state, input } = corpVisibleBoardCompanion(capture, {
      modify(s) {
        function pick(def: number, zone: ZoneRef) {
          const id = s.corp.rd.find(
            (i) => s.cardInstances[i]!.definitionId === def,
          )!;
          s.corp.rd = s.corp.rd.filter((i) => i !== id);
          s.cardInstances[id]!.zone = zone;
          return id;
        }
        for (const id of s.corp.hq.splice(2)) {
          s.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
          s.corp.rd.push(id);
        }
        s.corp.hq.push(pick(697, { side: "corp", zone: "hq" }));
        if (mode !== "protected") {
          s.runner.memoryLimit++;
          addInstalledRunnerProgramForTest(s, 145, "sentry_breaker");
        }
        const id = pick(708, {
          side: "corp",
          zone: "serverRoot",
          serverId: "r2",
        });
        s.corp.servers.push({
          id: "r2",
          kind: "remote",
          label: "r2",
          ice: [],
          root: [id],
        });
      },
    });
    const choice = chooseAiAction(input, {
      quoteRandomizedTurnPlanSelection: (request) =>
        quoteRandomizedTurnPlanSelection(state, request),
    });
    if (mode !== "ignored") {
      expect(choice.engineCommand?.kind).not.toBe(
        "engine_randomized_turn_plan_selection",
      );
      const selected = input.legalActions.find(
        (a) => a.actionId === choice.actionId,
      )!;
      if (mode === "protected")
        expect(selected).toMatchObject({
          source: state.corp.hq[2],
          payload: { serverId: "r1" },
        });
      else expect(selected.source).not.toBe(state.corp.hq[2]);
      return;
    }
    const cmd = choice.engineCommand;
    if (cmd?.kind !== "engine_randomized_turn_plan_selection")
      throw Error("missing weighted choice");
    const plan = choice.decisionDebug!.planFirstDecision!;
    expect(choice).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(plan.route).toMatchObject({
      stateVersion: state.stateVersion,
      stepId: plan.selectedStep!.stepId,
    });
    for (const candidate of cmd.quote.candidates) {
      const head = plan.turnPlanning!.heads.find(
        (h) => h.actionId === candidate.actionId,
      );
      expect(head).toMatchObject({ moduleId: score, witnessValid: true });
      expect(
        input.legalActions.find((a) => a.actionId === candidate.actionId),
      ).toMatchObject({
        type: "install_card",
        source: state.corp.hq[2],
        expiresAtStateVersion: state.stateVersion,
      });
    }
    expect(
      cmd.quote.candidates.map((c) => [c.familyKey, c.weight]).sort(),
    ).toEqual([
      ["bluff:new_remote", 1],
      ["bluff:r1", 2],
    ]);
    const result = applyRandomizedTurnPlanSelection(state, cmd);
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.aiTurnPlanRandomCounter).toBe(
      state.aiTurnPlanRandomCounter! + 1,
    );
    expect(result.state.corp.hq).not.toContain(state.corp.hq[2]);
    expect(
      replayEvents(state, result.state.eventLog.slice(state.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(result.state),
    });
  },
);
