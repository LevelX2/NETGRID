import { currentPublicityProof } from "./terminal-win-publicity";
import { runnerCanForceEmptyCorpDraw } from "./terminal-win-mandatory-draw";
import { currentRunnerLicenseEncounterVictory } from "../../actions/runner-license-encounter-break-facts";
import { currentRunnerLicenseRdDeckPressure } from "../../actions/runner-license-rd-deck-pressure-facts";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { runnerImmediateAgendaPointGain } from "../../actions/runner-agenda-point-effect";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { isStandardEndTurnCandidate } from "../../plans/plan-early-end-turn";
import type { RunnerTerminalWinSignal } from "./terminal-win-types";

export function runnerImmediateAgendaPointTerminalWinSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): RunnerTerminalWinSignal[] {
  if (input.playerView.runnerAgendaWinBlocked) return [];
  return candidates.flatMap((candidate) => {
    const agendaPointAmount = runnerImmediateAgendaPointGain(candidate, input);
    if (
      agendaPointAmount === undefined ||
      input.playerView.own.agendaPoints + agendaPointAmount <
        input.playerView.agendaPointsToWin
    ) {
      return [];
    }
    return [
      {
        terminalId: `immediate-agenda-point:${candidate.actionId}`,
        semanticActionTypes: [candidate.semanticActionType],
        actionIds: [candidate.actionId],
        terminalCondition: "runner_immediate_agenda_point" as const,
        evidenceCode: "runner_legal_immediate_agenda_point_closeout",
      },
    ];
  });
}

export function runnerTerminalWinSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  immediateAgendaPointTerminalWins: readonly RunnerTerminalWinSignal[],
): RunnerTerminalWinSignal[] {
  const endTurn =
    runnerCanForceEmptyCorpDraw(input)
      ? input.legalActions.find(
          (action) =>
            actionMatchesCurrentDecision(input, action) &&
            action.type === "end_turn" &&
            action.source === "game_rule" &&
            candidates.some(
              (candidate) =>
                candidate.actionId === action.actionId &&
                isStandardEndTurnCandidate(candidate),
            ),
        )
      : undefined;
  return [
    ...(endTurn
      ? [
          {
            terminalId: "force-corp-empty-rd-draw",
            semanticActionTypes: ["turn_flow.end_turn"],
            actionIds: [endTurn.actionId],
            terminalCondition: "corp_empty_rd_mandatory_draw" as const,
            evidenceCode: "corp_visible_empty_rd_forced_mandatory_draw",
          },
        ]
      : []),
    ...candidates.flatMap((candidate) => {
      const action = input.legalActions.find(
        (a) => a.actionId === candidate.actionId,
      );
      const quote = currentRunnerLicenseRdDeckPressure(input, action);
      return quote
        ? [
            {
              terminalId: `licensed-rd-pressure:${quote.kind}:${candidate.actionId}`,
              semanticActionTypes: [candidate.semanticActionType],
              actionIds: [candidate.actionId],
              terminalCondition: "licensed_rd_last_card" as const,
              evidenceCode: `runner_license_current_last_card_rd:${quote.kind}`,
            },
          ]
        : [];
    }),
    ...candidates.flatMap((candidate) => {
      const action = input.legalActions.find(
        (a) => a.actionId === candidate.actionId,
      );
      const q = currentRunnerLicenseEncounterVictory(input, action);
      return q
        ? [
            {
              terminalId: `licensed-encounter-victory:${q.mode}:${candidate.actionId}`,
              semanticActionTypes: [candidate.semanticActionType],
              actionIds: [candidate.actionId],
              terminalCondition: "licensed_encounter_victory" as const,
              evidenceCode: `runner_license_exact_encounter_victory:${q.mode}`,
            },
          ]
        : [];
    }),
    ...immediateAgendaPointTerminalWins,
    ...candidates.flatMap((candidate): RunnerTerminalWinSignal[] => {
      const proof = currentPublicityProof(input, candidate);
      if (!proof) return [];
      return [{
        terminalId: `immediate-publicity:${proof.stateVersion}:${proof.actionId}`,
        semanticActionTypes: [candidate.semanticActionType],
        actionIds: [proof.actionId],
        terminalCondition: "runner_immediate_bad_publicity",
        evidenceCode: "runner_unopposed_publicity_closeout",
        proof,
      }];
    }),
  ];
}
