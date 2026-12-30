import { corpScoredAgendaFreeRezDefenseTarget } from "../corp/defense/scored-agenda-free-rez-defense-target";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import {
  applyAction,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { assertAiInputIsSideSafe } from "./side-safe-input";
import { play, verifyReplay } from "./corp-fort.test-support";
import {
  corp,
  diagnose,
  meisterEMidgame,
  passRunnerAndDraw,
} from "./meister-money-clicks.test-support";

it.each([
  { cash: 13, bot: "Maestro", reverse: false },
  { cash: 14, bot: "Maestro", reverse: true },
  { cash: 15, bot: "Maestro", reverse: false },
  { cash: 13, bot: "Oldboy", reverse: false },
] as const)(
  "P completes the funded three-step score and the bound defensive rez %j",
  ({ cash, bot, reverse }) => {
    const opening = meisterEMidgame({ cash });
    const inHand = (definition: number) =>
      opening.corp.hq.find(
        (id) => opening.cardInstances[id]!.definitionId === definition,
      )!;
    const scanner = inHand(442);
    const agenda = inHand(424);
    releaseAiMatchRuntime(opening.matchId);
    try {
      // Control only the exposed placement and its first marker. Follow
      // the actual Corp controller after both Runner passes, including
      // the additional draw and the extra layer in front of R&D.
      let state = diagnose(opening, "Maestro", corp, true, true).state;
      expect(state.corp.servers.find((s) => s.id === "rd")!.ice).toContain(
        scanner,
      );
      for (const type of ["install_card", "advance_card"] as const) {
        state = play(
          state,
          getLegalActions(state, "corp").find(
            (a) =>
              a.type === type &&
              a.source === agenda &&
              (type !== "install_card" || a.payload?.serverId === "r1"),
          )!,
        );
      }
      state = diagnose(state, "Maestro", corp, true, true).state;
      state = passRunnerAndDraw(state);
      for (let k = 0; k < 4; k++)
        state = diagnose(state, "Maestro", corp, true, true).state;
      state = passRunnerAndDraw(state);
      expect(state.corp.credits).toBe(cash - 5);
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
      if (bot === "Oldboy") releaseAiMatchRuntime(state.matchId);
      for (let i = 0; i < 3; i++) {
        const step = diagnose(state, bot, corp, true, true, reverse);
        expect(step.summary.owner).toBe("corp.score_agenda");
        expect(
          step.summary.legal.find((a) => a.id === step.summary.choice),
        ).toMatchObject({
          type: "advance_card",
          source: agenda,
        });
        expect(step.state.corp.credits).toBe(state.corp.credits - 1);
        expect(step.state.cardInstances[scanner]!.rezzed).toBe(false);
        state = step.state;
      }
      const score = diagnose(state, bot, corp, true, true, reverse);
      expect(score.summary.owner).toBe("corp.score_agenda");
      expect(score.state.corp.scoreArea).toContain(agenda);
      expect(score.state.cardInstances[scanner]!.rezzed).toBe(false);
      const input = buildAiDecisionInput(score.state, "corp", {
        profileId:
          bot === "Maestro" ? "corp-maestro-v0.1-hard" : "corp-ai-v0.9-hard",
        difficulty: "hard",
        ownDeckSnapshot: corp,
        actionNumber: score.state.stateVersion,
        decisionId: `${state.matchId}:${score.state.stateVersion}:corp`,
      });
      expect(assertAiInputIsSideSafe(input)).toBe(true);
      const portfolio = residentPlanPortfolioSnapshot(input)!;
      const executor = portfolio.instances.find(
        (i) => i.instanceId === portfolio.executorInstanceId,
      )!;
      expect(executor.instanceId).toBe(score.summary.plan);
      expect(executor.moduleState).toMatchObject({
        choiceContinuation: {
          selectedActionId: score.summary.choice,
          selectedAtStateVersion: state.stateVersion,
          targetCardId: agenda,
          freeRezChoiceBinding: {
            targetCardId: scanner,
            selectedVariantId: "fixed",
            selectedOptionId: `rez_${scanner}_fixed`,
          },
        },
      });
      const choice = chooseAiAction(
        input,
        simulationEngineRuntimeOptions(score.state, "corp"),
      );
      expect(choice.actionId).toBe(
        input.legalActions.find((a) => a.type === "resolve_choice")!.actionId,
      );
      expect(choice.selectedChoices?.choiceId).toBe(
        score.state.pendingChoice!.choiceId,
      );
      expect(choice.selectedChoices?.selectedOptionIds).toEqual([
        `rez_${scanner}_fixed`,
      ]);
      expect(residentPlanPortfolioSnapshot(input)?.executorInstanceId).toBe(
        executor.instanceId,
      );
      const result = applyAction(score.state, {
        actionId: choice.actionId!,
        matchId: state.matchId,
        side: "corp",
        clientKnownStateVersion: score.state.stateVersion,
        selectedChoices: choice.selectedChoices!,
      });
      if (!result.ok) throw Error(result.error.message);
      expect(validateGameState(result.state).ok).toBe(true);
      expect(result.state.cardInstances[scanner]!.rezzed).toBe(true);
      expect(result.state.corp.credits).toBe(cash - 8);
      expect(result.state.corp.credits).toBe(score.state.corp.credits);
      verifyReplay(opening, result.state);

      // Control the response. The extra layer stays down. A Runner with
      // Corrosion can pump it but cannot break the activated code gate.
      state = result.state;
      for (const [side, type] of [
        ["corp", "end_turn"],
        ["runner", "start_run"],
        ["corp", "decline_rez"],
        ["runner", "continue_run"],
      ] as const)
        state = play(
          state,
          getLegalActions(state, side).find(
            (a) =>
              a.type === type &&
              (type !== "start_run" || a.payload?.serverId === "rd"),
          )!,
        );
      expect(state.run?.encounteredIceId).toBe(scanner);
      const runnerActions = getLegalActions(state, "runner");
      expect(runnerActions.some((a) => a.type === "break_subroutine")).toBe(
        false,
      );
      state = play(
        state,
        runnerActions.find((a) => a.type === "continue_run")!,
      );
      expect(state.run).toBeFalsy();
      expect(state.timingPoint).toBe("runner_action.main");
      expect(state.corp.credits).toBe(cash - 8);
      verifyReplay(opening, state);
    } finally {
      releaseAiMatchRuntime(opening.matchId);
    }
  },
);

it.each([
  { cash: 8, agenda: 405, other: false, hand: [], outer: 450, target: null },
  { cash: 8, agenda: 424, other: true, hand: [], outer: 450, target: 451 },
  {
    cash: 8,
    agenda: 424,
    other: false,
    hand: [405, 432],
    outer: 450,
    target: 457,
  },
  { cash: 8, agenda: 424, other: false, hand: [], outer: 475, target: 475 },
  { cash: 6, agenda: 424, other: false, hand: [], outer: 475, target: 475 },
  { cash: 6, agenda: 405, other: false, hand: [], outer: 450, target: null },
])(
  "P keeps a funded stop or its priority funding when the score cannot supply that ICE %j",
  ({ cash, agenda, other, hand, outer, target }) => {
    const state = meisterEMidgame({ cash, cards: [...hand, 493, 582] });
    const board = RealEngineFixtureBuilder.forState(state)
      .withCorpIceOnServer("rd", 442)
      .withCorpIceOnServer("rd", outer)
      .withCorpRemoteRoot("r1", agenda, 2);
    if (other)
      board.withCorpIceOnServer("r2", 451).withCorpRemoteRoot("r2", 405, 0);
    expect(validateGameState(state).ok).toBe(true);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: corp,
      profileId: "corp-maestro-v0.1-hard",
    });
    const source = input.playerView.servers.find((s) => s.id === "r1")!.root[0]!
      .instanceId;
    if (target)
      expect(
        corpScoredAgendaFreeRezDefenseTarget(input, source)?.card.definitionId,
      ).toBe(target);
    const scanner = state.corp.servers
      .find((s) => s.id === "rd")!
      .ice.find((id) => state.cardInstances[id]!.definitionId === 442)!;
    const { summary } = diagnose(state, "Maestro");
    const advance = summary.legal.find(
      (a) => a.type === "advance_card" && a.source === source,
    )!;
    expect(summary.choice).not.toBe(advance.id);
    if (cash >= 7)
      expect(
        summary.dispositions.find((d) => d.actionId === advance.id),
      ).toMatchObject({
        ownerModuleId: "corp.score_agenda",
        evidenceCode: expect.stringMatching(
          /^corp_same_turn_score_consumes_funded_defense_reserve:5:0:7/,
        ),
      });
    else
      expect(summary.probe.search!.heads).toContainEqual(
        expect.objectContaining({
          actionId: summary.choice,
          priority: "P2",
          root: "corp.defend_servers",
          need: `terminal-central-rez-reserve:rd:${scanner}`,
        }),
      );
  },
);
