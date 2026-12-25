import { printedPlay } from "../../test-fixtures/printed-card.test-support";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { sameTurnScoreConversionPreventsTerminalSteal } from "./score-project-signals";
import {
  scoreCheckpoint,
  scoreCheckpointDecision,
  applyScoreCheckpointDecision,
  expectScoreCheckpointReplay,
} from "./score-checkpoint.native.test-support";

afterEach(resetResidentPlanPortfolioMemory);
it("finishes the installed terminal-steal agenda before a speculative defense draw despite other HQ agendas", () => {
  const position = scoreCheckpoint("cp-meta590-installed-acceleration");
  const { input, state: initial } = position;
  const installed = input.playerView.servers.flatMap((s) =>
    s.root
      .filter((c) => c.type === "agenda")
      .map((agenda) => ({ agenda, serverId: s.id })),
  );
  expect(installed).toHaveLength(1);
  const { agenda, serverId } = installed[0]!;
  expect(
    input.playerView.own.gripOrHq.filter((c) => c.type === "agenda").length,
  ).toBeGreaterThan(1);
  expect(
    input.playerView.opponent.agendaPoints + agenda.agendaPoints!,
  ).toBeGreaterThanOrEqual(input.playerView.agendaPointsToWin!);
  const first = scoreCheckpointDecision(input);
  expect(first.action.type).toBe("play_operation");
  expect(initial.cardInstances[first.action.source]!.definitionId).toBe(516);
  expect(first.root.moduleId).toBe("corp.score_agenda");
  expect(first.root.moduleState).toMatchObject({
    signal: {
      agendaInstanceId: agenda.instanceId,
      serverId,
      phase: "convert_agenda",
    } satisfies Partial<CorpScoreProjectSignal>,
  });
  let current = applyScoreCheckpointDecision(initial, first.decision);
  const actions = [first.action.type];
  for (
    let step = 0;
    step < 6 && !current.corp.scoreArea.includes(agenda.instanceId);
    step++
  ) {
    const nextInput = buildAiDecisionInput(current, "corp", {
      ownDeckSnapshot: input.ownDeckSnapshot!,
      difficulty: "hard",
    });
    if (nextInput.playerView.pendingChoice) {
      // A single mandatory target is an Engine window, not a new strategic
      // Score decision. Its option still binds the actual installed agenda.
      const choice = nextInput.playerView.pendingChoice;
      const decision = chooseAiAction(nextInput);
      const action = nextInput.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      expect(action.type).toBe("resolve_choice");
      expect(decision.decisionDebug?.planFirstDecision?.lane).toBe(
        "engine_window",
      );
      expect(decision.selectedChoices?.choiceId).toBe(choice.choiceId);
      expect(choice.options.filter((o) => o.selectable !== false)).toHaveLength(
        1,
      );
      expect(decision.selectedChoices?.selectedOptionIds).toEqual([
        choice.options[0]!.id,
      ]);
      const advancementBefore =
        current.cardInstances[agenda.instanceId]!.advancementCounters ?? 0;
      current = applyScoreCheckpointDecision(current, decision);
      expect(
        current.cardInstances[agenda.instanceId]!.advancementCounters,
      ).toBe(advancementBefore + 2);
      expect(current.corp.scoreArea).not.toContain(agenda.instanceId);
      expect(current.corp.credits).toBe(initial.corp.credits - printedPlay(516));
      expect(current.corp.clicks).toBe(1);
      const short = structuredClone(current);
      short.corp.credits = 0;
      expect(getLegalActions(short, "corp").some((a) =>
        a.source === agenda.instanceId &&
        (a.type === "advance_card" || a.type === "score_agenda"),
      )).toBe(false);
      actions.push(action.type);
      continue;
    }
    const next = scoreCheckpointDecision(nextInput);
    expect(next.root.instanceId).toBe(first.root.instanceId);
    if (
      next.action.type === "advance_card" ||
      next.action.type === "score_agenda"
    )
      expect(next.action.source).toBe(agenda.instanceId);
    actions.push(next.action.type);
    current = applyScoreCheckpointDecision(current, next.decision);
  }
  expect(actions).toContain("advance_card");
  expect(actions).toContain("score_agenda");
  expect(current.corp.scoreArea).toContain(agenda.instanceId);
  expect(getPlayerView(current, "corp").own.agendaPoints).toBe(
    input.playerView.own.agendaPoints + agenda.agendaPoints!,
  );
  expect(current.runner.scoreArea).toEqual(initial.runner.scoreArea);
  expect(current.corp.clicks).toBe(0);
  expect(current.corp.credits).toBe(initial.corp.credits - printedPlay(516) - 1);
  expect(current.turnSerial).toBe(initial.turnSerial);
  expect(current.winner).toBeNull();
  expectScoreCheckpointReplay(initial, current);
});
it.each([1, 2, 3])(
  "uses the installed agenda's actual %s points at the exact terminal threshold",
  (agendaPoints) => {
    const f = {
      agendaPoints,
      targetServerId: "r1",
      opponentAgendaPoints: 7 - agendaPoints,
      agendaPointsToWin: 7,
      visibleHqAgendaIds: ["hq-a", "hq-b"],
      agendaCardId: "installed",
      installedAgendaId: "installed",
      hasOtherInstalledAgenda: false,
    };
    expect(sameTurnScoreConversionPreventsTerminalSteal(f)).toBe(true);
    expect(
      sameTurnScoreConversionPreventsTerminalSteal({
        ...f,
        opponentAgendaPoints: 6 - agendaPoints,
      }),
    ).toBe(false);
    expect(
      sameTurnScoreConversionPreventsTerminalSteal({
        ...f,
        installedAgendaId: "other",
      }),
    ).toBe(false);
    expect(
      sameTurnScoreConversionPreventsTerminalSteal({
        ...f,
        hasOtherInstalledAgenda: true,
      }),
    ).toBe(false);
    expect(
      sameTurnScoreConversionPreventsTerminalSteal({
        ...f,
        targetServerId: "new_remote",
      }),
    ).toBe(false);
  },
);
