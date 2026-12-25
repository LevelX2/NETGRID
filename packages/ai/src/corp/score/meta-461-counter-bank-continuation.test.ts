import { getPlayerView } from "@netgrid/engine";
import { corpCounterBankScoreProjects } from "./corp-counter-bank-score-plan";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { afterEach, describe, expect, it } from "vitest";
import type { AiDecision } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { corpRemoteContestabilityAssessment } from "../defense/corp-remote-contestability";
import {
  scoreCheckpoint,
  scoreCheckpointDecision,
  applyScoreCheckpointDecision,
  expectScoreCheckpointReplay,
} from "./score-checkpoint.native.test-support";

function preparedBank(input: ReturnType<typeof scoreCheckpoint>["input"]) {
  const server = input.playerView.servers.find((s) =>
    s.root.some(
      (c) =>
        c.counterBankPreparationQuote?.sourceCardId === c.instanceId &&
        c.counterBankPreparationQuote.advancementCounters > 0,
    ),
  )!;
  expect(server).toBeDefined();
  const bank = server.root.find(
    (c) => c.counterBankPreparationQuote?.sourceCardId === c.instanceId,
  )!;
  return { bank, server };
}

function finishHandoff(
  position: ReturnType<typeof scoreCheckpoint>,
  agendaId: string,
  firstDecision: AiDecision,
) {
  let state = position.state;
  const initial = structuredClone(state);
  const { bank } = preparedBank(position.input);
  const initialCounters =
    state.cardInstances[bank.instanceId]!.advancementCounters!;
  let consumed = 0;
  for (let n = 0; n < 8 && !state.corp.scoreArea.includes(agendaId); n++) {
    const input =
      n === 0
        ? position.input
        : buildAiDecisionInput(state, "corp", {
            ownDeckSnapshot: position.input.ownDeckSnapshot!,
            difficulty: position.input.difficulty,
            profileId: position.input.profileId,
          });
    const decision = n === 0 ? firstDecision : chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action).toBeDefined();
    expect(action.type).not.toBe("end_turn");
    if (action.type === "install_card") {
      const source = input.playerView.own.gripOrHq.find(
        (c) => c.instanceId === action.source,
      );
      if (source?.type === "agenda") expect(source.instanceId).toBe(agendaId);
    }
    const beforeBank =
      state.cardInstances[bank.instanceId]!.advancementCounters!;
    state = applyScoreCheckpointDecision(state, decision);
    consumed += Math.max(
      0,
      beforeBank - state.cardInstances[bank.instanceId]!.advancementCounters!,
    );
  }
  expect(state.corp.scoreArea).toContain(agendaId);
  expect(consumed).toBe(initialCounters);
  expect(state.turnSerial).toBe(initial.turnSerial);
  expectScoreCheckpointReplay(initial, state);
  return state;
}

afterEach(resetResidentPlanPortfolioMemory);

describe("meta 461 counter-bank current-turn conversion", () => {
  it("keeps the original funded first agenda install", () => {
    const position = scoreCheckpoint("cp-meta-461-r5-g10-d138");
    const { input } = position;
    const { bank } = preparedBank(input);
    const consumers = input.playerView.own.gripOrHq.filter(
      (c) =>
        c.type === "agenda" &&
        c.advancementRequirement! <=
          bank.counterBankPreparationQuote!.advancementCounters,
    );
    expect(consumers.length).toBeGreaterThan(1);
    const { decision, action, root } = scoreCheckpointDecision(input);
    expect(action.type).toBe("install_card");
    expect(consumers.some((c) => c.instanceId === action.source)).toBe(true);
    expect(root.moduleId).toBe("corp.score_agenda");
    expect(
      (root.moduleState as { signal: CorpScoreProjectSignal }).signal,
    ).toMatchObject({
      agendaInstanceId: action.source,
      sameTurnCloseout: true,
      counterBank: { sourceCardInstanceId: bank.instanceId },
    });
    const final = finishHandoff(position, action.source, decision);
    const chosen = consumers.find((c) => c.instanceId === action.source)!;
    // The chosen agenda needs three stored advances: one install click and
    // one Vapor Ops transfer click, not a further advance. Rez and score
    // consume no clicks. The native continuation must actually score it.
    expect(final.corp.clicks).toBe(position.state.corp.clicks - 2);
    expect(getPlayerView(final, "corp").own.agendaPoints).toBe(
      input.playerView.own.agendaPoints + chosen.agendaPoints!,
    );
    const projectsFor = (current: typeof input) =>
      corpCounterBankScoreProjects(current, buildActionSemanticCandidates({
        legalActions: current.legalActions,
        observerSide: current.side,
        stateVersion: current.playerView.stateVersion,
        visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(current.playerView),
        cardSemanticProfilesByDefinitionId: buildActionCardSemanticProfilesByDefinitionId(),
      }), []);
    expect(projectsFor(input).some((p) => p.agendaInstanceId === action.source && p.sameTurnCloseout)).toBe(true);
    // Controlled native board, one click short of the install+transfer bill.
    // The installation remains legal preparation, but no complete handoff.
    resetResidentPlanPortfolioMemory();
    const reduced = scoreCheckpoint("cp-meta-461-r5-g10-d138", {
      modify: (s) => { s.corp.clicks = 1; },
    }).input;
    expect(reduced.legalActions.some((a) => a.type === "install_card" && a.source === action.source)).toBe(true);
    expect(projectsFor(reduced).some((p) => p.agendaInstanceId === action.source && p.sameTurnCloseout)).toBe(false);
    expect(
      final.corp.scoreArea.filter((id) =>
        consumers.some((c) => c.instanceId === id),
      ),
    ).toEqual([action.source]);
  });

  it("rezzes for the existing agenda instead of exposing a second consumer of the same counters", () => {
    const position = scoreCheckpoint("cp-meta-461-r5-g10-d139");
    const { input, state } = position;
    const { bank, server } = preparedBank(input);
    const agenda = input.playerView.servers
      .filter((s) => s.id !== server.id)
      .flatMap((s) => s.root)
      .find((c) => c.type === "agenda")!;
    expect(agenda).toBeDefined();
    expect(bank.rezzed).toBe(false);
    const remaining =
      agenda.advancementRequirement! - (agenda.advancementCounters ?? 0);
    expect(bank.counterBankPreparationQuote!.advancementCounters).toBe(
      remaining,
    );
    expect(
      input.legalActions.some(
        (a) =>
          a.type === "install_card" &&
          input.playerView.own.gripOrHq.some(
            (c) =>
              c.instanceId === a.source &&
              c.type === "agenda" &&
              c.advancementRequirement! <= remaining,
          ),
      ),
    ).toBe(true);
    const { decision, action, root } = scoreCheckpointDecision(input);
    expect(action).toMatchObject({ type: "rez_card", source: bank.instanceId });
    expect(root.moduleId).toBe("corp.score_agenda");
    expect(
      (root.moduleState as { signal: CorpScoreProjectSignal }).signal
        .agendaInstanceId,
    ).toBe(agenda.instanceId);
    const after = applyScoreCheckpointDecision(state, decision);
    expect(after.cardInstances[bank.instanceId]!.rezzed).toBe(true);
    expect(after.cardInstances[bank.instanceId]!.advancementCounters).toBe(
      remaining,
    );
    expect(after.corp.hq).toEqual(state.corp.hq);
    expectScoreCheckpointReplay(state, after);
  });

  it("uses a funded winning handoff even when the bank cannot survive another Runner turn", () => {
    const position = scoreCheckpoint("cp-meta-461-r5-g40-d203");
    const { input } = position;
    const { bank, server } = preparedBank(input);
    const reachability = corpRemoteContestabilityAssessment(input, server.id);
    expect(server.ice.length === 0 || reachability?.contestable === true).toBe(
      true,
    );
    const { decision, action, root, plan } = scoreCheckpointDecision(input);
    expect(action.type).toBe("install_card");
    const agenda = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === action.source,
    )!;
    expect(agenda.type).toBe("agenda");
    expect(
      input.playerView.own.agendaPoints + agenda.agendaPoints!,
    ).toBeGreaterThanOrEqual(input.playerView.agendaPointsToWin);
    expect(root.moduleId).toBe("corp.score_agenda");
    expect(plan.priority?.effectiveClass).toBe("P1");
    expect(
      bank.counterBankPreparationQuote!.advancementCounters,
    ).toBeGreaterThanOrEqual(agenda.advancementRequirement!);
    const final = finishHandoff(position, agenda.instanceId, decision);
    expect(final.winner).toBe("corp");
  });
});
