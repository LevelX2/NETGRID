import { matchesPublicityProof } from "./terminal-win-publicity";
import { runnerCanForceEmptyCorpDraw } from "./terminal-win-mandatory-draw";
import { currentRunnerLicenseEncounterVictory } from "../../actions/runner-license-encounter-break-facts";
import { currentRunnerLicenseRdDeckPressure } from "../../actions/runner-license-rd-deck-pressure-facts";
import { isCurrentStandardEndTurn } from "../../plans/plan-early-end-turn";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { runnerImmediateAgendaPointGain } from "../../actions/runner-agenda-point-effect";
import type {
  PlanModule,
  PlanMaterialization,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import {
  runnerTacticalProposal as proposal,
  runnerTacticalAssessment as assessment,
  runnerTacticalPlanDomain,
} from "../../plans/runner-tactical-module-support";
import type {
  RunnerTerminalWinSignal,
  TerminalWinState,
} from "./terminal-win-types";

export function createRunnerTerminalWinModule(): PlanModule {
  return {
    moduleId: "runner.secure_terminal_win",
    side: "runner",
    discover: (context) =>
      runnerTacticalPlanDomain<{ terminalWins: RunnerTerminalWinSignal[] }>(
        context,
      ).terminalWins.map((signal) => {
        const candidates = terminalWinCandidates(context, signal);
        return proposal(
          "runner.secure_terminal_win",
          signal.terminalId,
          { kind: "terminal_win", signal } satisfies TerminalWinState,
          "P1",
          [],
          { kind: "player", id: "corp" },
          candidates.length > 0,
          signal.evidenceCode,
        );
      }),
    assess: (instance, context, portfolio) => {
      const current = instance.moduleState as TerminalWinState;
      return assessment(
        instance,
        "P1",
        terminalWinCandidates(context, current.signal).length > 0,
        1,
        portfolio.executorInstanceId,
        undefined,
        "rules_proven",
      );
    },
    materialize: (instance, _assessment, context) => {
      const current = instance.moduleState as TerminalWinState;
      const publicity =
        current.signal.terminalCondition === "runner_immediate_bad_publicity";
      const immediate =
        publicity ||
        current.signal.terminalCondition === "runner_immediate_agenda_point";
      const forcesCorpMandatoryDraw =
        current.signal.terminalCondition === "corp_empty_rd_mandatory_draw";
      return {
        step: {
          stepId: `${instance.instanceId}:force_terminal`,
          ...(immediate ? { endsGame: true } : {}),
          capability: {
            capabilityId: forcesCorpMandatoryDraw
              ? "force_corp_mandatory_draw_deckout"
              : current.signal.terminalCondition === "licensed_rd_last_card"
                ? "licensed_rd_last_card"
                : current.signal.terminalCondition ===
                    "licensed_encounter_victory"
                  ? "licensed_encounter_victory"
                  : publicity
                    ? "convert_immediate_runner_bad_publicity"
                    : "convert_immediate_runner_agenda_point",
            semanticActionTypes: current.signal.semanticActionTypes,
          },
          purpose: forcesCorpMandatoryDraw
            ? "End the Runner turn to force the rules-proven empty-R&D mandatory draw."
            : current.signal.terminalCondition === "licensed_rd_last_card"
              ? "Use the exact current license route to exhaust the publicly counted R&D."
              : current.signal.terminalCondition ===
                  "licensed_encounter_victory"
                ? "Trade the exact future action for a witnessed current-turn agenda victory."
                : publicity
                  ? "Reach the Corp Bad Publicity loss threshold before simultaneous flatline."
                  : "Resolve the exact legal action that immediately reaches the Runner agenda-point threshold.",
        },
        candidates: terminalWinCandidates(context, current.signal),
        ...(forcesCorpMandatoryDraw
          ? {
              earlyEndTurnJustification: {
                kind: "rules_proven_terminal_win" as const,
                terminalCondition: "corp_empty_rd_mandatory_draw" as const,
              },
            }
          : {}),
      };
    },
  };
}

function terminalWinCandidates(
  context: PlanSchedulerContext,
  signal: RunnerTerminalWinSignal,
): PlanMaterialization["candidates"] {
  const exactActionIds = new Set(signal.actionIds);
  if (context.input.side !== "runner" || exactActionIds.size === 0) return [];
  const actionsById = currentLegalActionsById(context.input);
  return context.actionCandidates
    .filter((candidate) => {
      if (
        !signal.semanticActionTypes.includes(candidate.semanticActionType) ||
        !exactActionIds.has(candidate.actionId) ||
        !actionsById.has(candidate.actionId)
      )
        return false;
      if (signal.terminalCondition === "runner_immediate_bad_publicity")
        return matchesPublicityProof(context.input, candidate, signal.proof);
      if (signal.terminalCondition === "corp_empty_rd_mandatory_draw") {
        return (
          runnerCanForceEmptyCorpDraw(context.input) &&
          isCurrentStandardEndTurn(
            context.input,
            candidate,
            actionsById.get(candidate.actionId),
          )
        );
      }
      if (signal.terminalCondition === "licensed_encounter_victory")
        return (
          currentRunnerLicenseEncounterVictory(
            context.input,
            actionsById.get(candidate.actionId),
          ) !== undefined
        );
      if (signal.terminalCondition === "licensed_rd_last_card")
        return (
          currentRunnerLicenseRdDeckPressure(
            context.input,
            actionsById.get(candidate.actionId),
          ) !== undefined
        );
      if (
        signal.terminalCondition !== "runner_immediate_agenda_point" ||
        context.input.playerView.runnerAgendaWinBlocked
      )
        return false;
      const gain = runnerImmediateAgendaPointGain(candidate, context.input);
      return (
        gain !== undefined &&
        gain > 0 &&
        context.input.playerView.own.agendaPoints + gain >=
          context.input.playerView.agendaPointsToWin
      );
    })
    .map((candidate) => ({
      candidate,
      stepValue:
        signal.terminalCondition === "runner_immediate_agenda_point" ||
        signal.terminalCondition === "runner_immediate_bad_publicity"
          ? 10_000
          : signal.terminalCondition === "licensed_rd_last_card"
            ? 9_000
            : signal.terminalCondition === "licensed_encounter_victory"
              ? 9_800
              : 1,
    }));
}
