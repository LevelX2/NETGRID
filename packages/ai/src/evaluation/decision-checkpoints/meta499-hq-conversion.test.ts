import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import {
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import type { AiDecisionInput } from "@netgrid/shared";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import { corpHandDispositionScore } from "../../corp/hand-management/hand-disposition-score";
import { corpTerminalHqAgendaShuffleExposure } from "../../corp/defense/corp-server-protection-reserve";

function checkpoint(name: string) {
  const cp = JSON.parse(
    readFileSync(new URL(`fixtures/${name}.json`, import.meta.url), "utf8"),
  );
  expect(Object.values(cp.validation).every((value) => value === true)).toBe(
    true,
  );
  const input: AiDecisionInput = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  };
  return { cp, input };
}

function nativeShufflePosition() {
  const { input: captured } = checkpoint("meta499-g35-d195-score-parent");
  // Authored fixed-protection control: the unresolved on-rez source is held
  // in HQ, where it contributes no invented future encounter effect.
  const { state: beforeState } = corpVisibleBoardCompanion(captured, {
    missingVisibility: "standard_installation",
    modify: (state) => {
      const rd = state.corp.servers.find((s) => s.id === "rd")!;
      const id = rd.ice.find(
        (id) => state.cardInstances[id]!.definitionId === 96,
      )!;
      if (!id) throw Error("Explicit conditional on-rez control missing");
      removeFromAllZones(state, id);
      state.corp.hq.push(id);
      Object.assign(state.cardInstances[id]!, {
        zone: { side: "corp", zone: "hq" },
        faceup: false,
        rezzed: false,
      });
    },
  });
  const options = {
    difficulty: captured.difficulty,
    profileId: captured.profileId,
    ownDeckSnapshot: (
      captured as Parameters<typeof corpVisibleBoardCompanion>[0]
    ).ownDeckSnapshot!,
  };
  const before = buildAiDecisionInput(beforeState, "corp", options);
  const score = chooseAiAction(before);
  if (!score.actionId) throw Error("Current score action missing");
  expect(
    before.legalActions.find((a) => a.actionId === score.actionId)?.type,
  ).toBe("score_agenda");
  const result = applyAction(beforeState, {
    matchId: beforeState.matchId,
    side: "corp",
    actionId: score.actionId,
    clientKnownStateVersion: beforeState.stateVersion,
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  return {
    beforeState,
    before,
    score,
    state: result.state,
    input: buildAiDecisionInput(result.state, "corp", options),
  };
}

afterEach(resetResidentPlanPortfolioMemory);

describe("native meta499 HQ conversion", () => {
  it("admits the fully funded paid HQ route for its bound success-window payoff", () => {
    const { cp, input } = checkpoint("meta499-g20-d134-paid-hq-window");
    restoreAiRuntimeCheckpoint(
      input,
      cp.input.ownDeckSnapshot.deckSnapshotId,
      cp.runtime,
    );
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(currentOffer(input, "start_run", "hq").actionId);
    expect(decision.fallbackUsed).toBe(false);
    const owner = residentPlanPortfolioSnapshot(input)!.instances.find(
      (p) => p.moduleId === "runner.pressure_central" && p.target?.id === "hq",
    )!;
    expect(decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
      owner.instanceId,
    );
    expect(owner.moduleState).toMatchObject({
      signal: {
        reachable: true,
        purpose: "access",
        marginalValue: 320,
        evidenceCode: expect.stringContaining("hq_success_window_setup"),
      },
    });
  });

  it("binds the endangered HQ matchpoint shuffle at the original score parent", () => {
    const native = nativeShufflePosition();
    const after = {
      input: native.input,
      cp: checkpoint("meta499-g35-d196-hq-shuffle").cp,
    };
    const agenda = after.input.playerView.own.gripOrHq.find(
      (c) => c.type === "agenda",
    )!;
    const option = after.input.playerView.pendingChoice!.options.find(
      (o) => o.value === agenda.instanceId,
    )!;
    expect(option).toBeDefined();
    expectCurrentPlanBinding(native.before, native.score, {
      root: "corp.score_agenda",
      executor: "corp.score_agenda",
    });
    const choice = chooseAiAction(after.input);
    expect(choice.fallbackUsed).toBe(false);
    expect(choice.selectedChoices?.selectedOptionIds).toEqual([option.id]);
    expect(choice.selectedChoices?.choiceId).toBe(
      after.input.playerView.pendingChoice!.choiceId,
    );
    if (!choice.actionId) throw Error("Current shuffle action missing");
    const applied = applyAction(native.state, {
      matchId: native.state.matchId,
      side: "corp",
      actionId: choice.actionId,
      clientKnownStateVersion: native.state.stateVersion,
      ...(choice.selectedChoices
        ? { selectedChoices: choice.selectedChoices }
        : {}),
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) throw Error(JSON.stringify(applied.error));
    expect(applied.state.corp.hq).not.toContain(agenda.instanceId);
    expect(applied.state.corp.rd).toContain(agenda.instanceId);
    expect(validateGameState(applied.state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      native.beforeState,
      applied.state.eventLog.slice(native.beforeState.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(applied.state));
    // The resolver consumes the exact recorded parent binding. Restoring the
    // historical parent with its empty selection must still produce no shuffle.
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      after.input,
      after.cp.input.ownDeckSnapshot.deckSnapshotId,
      after.cp.runtime,
    );
    expect(
      chooseAiAction(after.input).selectedChoices?.selectedOptionIds,
    ).toEqual([]);
  });

  it.each([
    "not_terminal",
    "click_remaining",
    "missing_quote",
    "stale_quote",
    "current_plan",
  ] as const)(
    "retains matchpoint protection when the native relocation proof is %s",
    (countercase) => {
      const { input } = nativeShufflePosition();
      const card = input.playerView.own.gripOrHq.find(
        (c) => c.type === "agenda",
      )!;
      const proof = corpTerminalHqAgendaShuffleExposure(
        input,
        card.instanceId,
      )!;
      expect(proof).toMatchObject({
        cardId: card.instanceId,
        observedAtStateVersion: input.playerView.stateVersion,
        lowerDestinationExposure: true,
      });
      const unprotected = corpHandDispositionScore({
        input,
        card,
        destination: "rd_shuffle",
        baseKeepScore: { total: 500 },
      });
      expect(unprotected.evidence).toContain(
        "corp_hand_destination_terminal_hq_exposure_lower_after_shuffle",
      );
      expect(unprotected.destinationAdjustment).toBeLessThan(0);
      if (countercase === "not_terminal")
        input.playerView.opponent.agendaPoints = 5;
      if (countercase === "click_remaining") input.playerView.own.clicks = 1;
      if (countercase === "missing_quote")
        delete input.playerView.corpCentralAccessQuotes;
      if (countercase === "stale_quote")
        input.playerView.corpCentralAccessQuotes =
          input.playerView.corpCentralAccessQuotes!.map((q) => ({
            ...q,
            stateVersion: input.playerView.stateVersion - 1,
          }));
      const protectedScore = corpHandDispositionScore({
        input,
        card,
        destination: "rd_shuffle",
        baseKeepScore: {
          total: 500,
          ...(countercase === "current_plan"
            ? { planDisposition: "current_plan_route" as const }
            : {}),
        },
      });
      expect(protectedScore.evidence).toContain(
        countercase === "current_plan"
          ? "corp_hand_destination_current_plan_protected"
          : "corp_hand_destination_matchpoint_protected",
      );
    },
  );
  it("does not claim lower destination exposure from an unresolved on-rez projection", () => {
    const { input } = checkpoint("meta499-g35-d196-hq-shuffle");
    const source = input.playerView.servers
      .find((s) => s.id === "rd")!
      .ice.find((c) => c.definitionId === 96)!;
    expect(source.effectivePostRezRunQuote).toMatchObject({
      complete: false,
      reason: "on_rez_lifecycle_projection_required",
    });
    const agenda = input.playerView.own.gripOrHq.find(
      (c) => c.type === "agenda",
    )!;
    expect(
      corpTerminalHqAgendaShuffleExposure(input, agenda.instanceId),
    ).toBeUndefined();
  });
});
