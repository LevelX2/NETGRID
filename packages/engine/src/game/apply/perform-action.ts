import type { ChronicleOutputContext } from "../../mechanics/chronicle-output-context";
import { resolveStoredAccessTrashAbility } from "../run/stored-access-trash-run";
import { bankHardwareTrashRun } from "../run/hardware-trash-restricted-run";
import { bankStrengthMarkerCentralRun } from "../run/strength-marker-central-run";
import { beginRunnerDeckHostSwitch } from "../install/runner-deck-host-switch";
import { resolveHiddenSubroutinePrevention } from "../run/hidden-subroutine-prevention";
import { resolveStrengthBoundStealthTrash } from "../run/strength-bound-stealth-trash";
import {
  runnerCurrentEncounterBreakerStrength,
  type RunnerEncounterActionHost,
} from "../run/encounter-actions";
import { resolveStrengthBoundBypass } from "../run/strength-bound-bypass";
import { holdMovementRootRezWindowForPass } from "../run/run-rez-window";
import { resolvePaidOrderedProgramRotation } from "../turn/runner-ordered-program-host";
import { executeRunnerReserveTrade } from "../turn/runner-reserve-trade-actions";
import { executeRunnerSparePartMemory } from "../turn/runner-spare-part-memory-actions";
import { executeRunnerProgramSwap } from "../play/runner-program-swap-execution";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
  TurnBoundExtraActionGrant,
} from "@netgrid/shared";
import {
  handleTriggerAbilityExecution,
  type TriggerAbilityExecutionHost,
} from "../abilities/trigger-ability-execution";
import {
  handleAccessExecution,
  type AccessFlowHost,
} from "../access/access-flow";
import {
  handleBoardStateActionExecution,
  type BoardStateActionExecutionHost,
} from "../board/board-state-action-execution";
import {
  handleActivatedCardImplementationAction,
  type ActivatedCardImplementationExecutionHost,
} from "../card-implementation/activated-action-execution";
import {
  resolvePendingChoice,
  type PendingChoiceResolutionHost,
} from "../choices/pending-choice-resolution";
import {
  handleCreditEconomyExecution,
  type CreditEconomyExecutionHost,
} from "../economy/credit-economy-execution";
import {
  scoreAgenda,
  type ScoredAgendaFlowHost,
} from "../corp/scored-agenda-flow";
import {
  installCard as executeInstallCard,
  type InstallCardHost,
} from "../install/install-card";
import {
  handlePlayCardExecution,
  type PlayCardExecutionHost,
} from "../play/play-card-execution";
import {
  handleRezActionExecution,
  type RezActionExecutionHost,
} from "../rez/rez-action-execution";
import {
  handleRunMovementAction,
  type RunMovementHost,
} from "../run/run-movement";
import {
  handleRunnerBreakerActionExecution,
  type RunnerBreakerActionExecutionHost,
} from "../run/runner-breaker-action-execution";
import {
  handleStartRunActionExecution,
  type StartRunActionExecutionHost,
} from "../run/start-run-action-execution";
import {
  handleTurnBasicExecution,
  type TurnBasicExecutionHost,
} from "../turn/turn-basic-execution";

import { executeMaintenanceAction } from "../access/maintenance-access-protection";

type HandledResult = {
  handled: boolean;
};

export type PerformActionExecutionHost = {
  turn: {
    handleTurnBasicExecution: (legalAction: LegalAction) => HandledResult;
  };
  economy: {
    handleCreditEconomyExecution: (legalAction: LegalAction) => void;
  };
  abilities: {
    handleTriggerAbilityExecution: (legalAction: LegalAction) => void;
  };
  cardImplementation: {
    handleActivatedCardImplementationAction: (legalAction: LegalAction) => void;
  };
  play: {
    handlePlayCardExecution: (legalAction: LegalAction) => void;
  };
  install: {
    executeInstallCard: (legalAction: LegalAction) => void;
  };
  board: {
    handleBoardStateActionExecution: (legalAction: LegalAction) => void;
  };
  corp: {
    scoreAgenda: (legalAction: LegalAction, cardId: CardInstanceId) => void;
  };
  run: {
    handleStartRunActionExecution: (legalAction: LegalAction) => void;
    handleRunMovementAction: (legalAction: LegalAction) => HandledResult;
    handleRunnerBreakerActionExecution: (legalAction: LegalAction) => void;
    continueRun: (legalAction: LegalAction) => void;
    bankStrengthMarkerCentralRun?: (legalAction: LegalAction) => boolean;
    bankHardwareTrashRun?: (legalAction: LegalAction) => boolean;
    resolveStrengthBoundStealthTrash?: (legalAction: LegalAction) => boolean;
    resolveStrengthBoundBypass?: (legalAction: LegalAction) => boolean;
    resolveHiddenSubroutinePrevention?: (legalAction: LegalAction) => boolean;
  };
  rez: {
    handleRezActionExecution: (legalAction: LegalAction) => void;
  };
  access: {
    handleAccessExecution: (legalAction: LegalAction) => HandledResult;
  };
  choices: {
    resolvePendingChoice: (
      legalAction: LegalAction,
      playerAction: PlayerAction,
    ) => void;
  };
};

export type PerformActionExecutionDependencies = {
  turn: {
    turnBasicExecutionHost: (state: GameState, output: ChronicleOutputContext) => TurnBasicExecutionHost;
  };
  economy: {
    creditEconomyExecutionHost: (
      state: GameState,
    ) => CreditEconomyExecutionHost;
  };
  abilities: {
    executeInstalledArchivesRecovery?: (
      state: GameState,
      action: LegalAction,
    ) => boolean;
    triggerAbilityExecutionHost: (
      state: GameState,
      output: ChronicleOutputContext,
    ) => TriggerAbilityExecutionHost;
  };
  cardImplementation: {
    activatedCardImplementationExecutionHost: (
      state: GameState,
      legalAction: LegalAction,
      output: ChronicleOutputContext,
    ) => ActivatedCardImplementationExecutionHost;
  };
  play: {
    playCardExecutionHost: (state: GameState, output: ChronicleOutputContext) => PlayCardExecutionHost;
  };
  install: {
    installCardHost: (
      state: GameState,
      resumedGrant: TurnBoundExtraActionGrant | undefined,
      output: ChronicleOutputContext,
    ) => InstallCardHost;
  };
  board: {
    boardStateActionExecutionHost: (
      state: GameState,
    ) => BoardStateActionExecutionHost;
  };
  corp: {
    scoredAgendaFlowHost: (
      state: GameState,
      legalAction: LegalAction,
    ) => ScoredAgendaFlowHost;
  };
  run: {
    startRunActionExecutionHost: (
      state: GameState,
    ) => StartRunActionExecutionHost;
    runMovementHostForState: (state: GameState) => RunMovementHost;
    runnerBreakerActionExecutionHost: (
      state: GameState,
    ) => RunnerBreakerActionExecutionHost;
    continueRun: (state: GameState, legalAction: LegalAction) => void;
    runnerEncounterActionHostForState?: (
      state: GameState,
    ) => RunnerEncounterActionHost;
    trashRunner?: (
      state: GameState,
      id: CardInstanceId,
      a: LegalAction,
    ) => void;
    trashCorp?: (state: GameState, id: CardInstanceId, a: LegalAction) => void;
  };
  rez: {
    rezActionExecutionHost: (state: GameState) => RezActionExecutionHost;
  };
  access: {
    accessFlowHost: (state: GameState) => AccessFlowHost;
  };
  choices: {
    pendingChoiceResolutionHost: (
      state: GameState,
      output: ChronicleOutputContext,
    ) => PendingChoiceResolutionHost;
  };
};

export function createPerformActionExecutor(
  hostForState: (state: GameState, output: ChronicleOutputContext) => PerformActionExecutionHost,
): (
  state: GameState,
  legalAction: LegalAction,
  playerAction: PlayerAction,
  output: ChronicleOutputContext,
) => void {
  return (state, legalAction, playerAction, output) => {
    if (executeMaintenanceAction(state, legalAction)) return;
    holdMovementRootRezWindowForPass(state, legalAction);
    performAction(hostForState(state, output), legalAction, playerAction);
  };
}

export function createPerformActionExecutorFromDependencies(
  dependencies: PerformActionExecutionDependencies,
): (
  state: GameState,
  legalAction: LegalAction,
  playerAction: PlayerAction,
  output: ChronicleOutputContext,
) => void {
  return createPerformActionExecutor((state, output) => ({
    turn: {
      handleTurnBasicExecution: (legalAction) =>
        handleTurnBasicExecution(
          dependencies.turn.turnBasicExecutionHost(state, output),
          legalAction,
        ),
    },
    economy: {
      handleCreditEconomyExecution: (legalAction) =>
        handleCreditEconomyExecution(
          dependencies.economy.creditEconomyExecutionHost(state),
          legalAction,
        ),
    },
    abilities: {
      handleTriggerAbilityExecution: (legalAction) => {
        if (
          dependencies.abilities.executeInstalledArchivesRecovery?.(
            state,
            legalAction,
          )
        )
          return;
        const trigger = dependencies.abilities.triggerAbilityExecutionHost(state, output);
        if (resolveStoredAccessTrashAbility(state,legalAction,{
          spendClick:()=>trigger.actions.spendClick(state,"runner"),
          spendCredits:(amount)=>trigger.credits.spend(state,"runner",amount),
          drawCards:(amount)=>{
            const draw=dependencies.turn.turnBasicExecutionHost(state, output).draw;
            const summary=draw.drawRunnerCards(state,amount,"auto");
            draw.applyRunnerDrawSummaryPayload(state,legalAction,summary);
            return summary.drawnCount;
          },
        })) return;
        handleTriggerAbilityExecution(trigger,legalAction);
      },
    },
    cardImplementation: {
      handleActivatedCardImplementationAction: (legalAction) => {
        if (resolvePaidOrderedProgramRotation(state, legalAction)) return;
        if (
          beginRunnerDeckHostSwitch(state, legalAction, (id) => {
            const leave =
              dependencies.install.installCardHost(state, undefined, output).lifecycle
                .executeOnLeavePlay;
            if (!leave) throw Error("deck_host_leave_play_handler_missing");
            leave(legalAction, id);
          })
        )
          return;
        if (executeRunnerSparePartMemory(state, legalAction)) return;
        if (executeRunnerReserveTrade(state, legalAction)) return;
        if (
          executeRunnerProgramSwap(
            state,
            legalAction,
            dependencies.play.playCardExecutionHost(state, output).programSwap,
          )
        )
          return;
        handleActivatedCardImplementationAction(
          dependencies.cardImplementation.activatedCardImplementationExecutionHost(
            state,
            legalAction,
            output,
          ),
        );
      },
    },
    play: {
      handlePlayCardExecution: (legalAction) =>
        handlePlayCardExecution(
          dependencies.play.playCardExecutionHost(state, output),
          legalAction,
        ),
    },
    install: {
      executeInstallCard: (legalAction) =>
        executeInstallCard(
          dependencies.install.installCardHost(state, undefined, output),
          legalAction,
        ),
    },
    board: {
      handleBoardStateActionExecution: (legalAction) =>
        handleBoardStateActionExecution(
          dependencies.board.boardStateActionExecutionHost(state),
          legalAction,
        ),
    },
    corp: {
      scoreAgenda: (legalAction, cardId) =>
        scoreAgenda(
          dependencies.corp.scoredAgendaFlowHost(state, legalAction),
          cardId,
        ),
    },
    run: {
      handleStartRunActionExecution: (legalAction) =>
        handleStartRunActionExecution(
          dependencies.run.startRunActionExecutionHost(state),
          legalAction,
        ),
      handleRunMovementAction: (legalAction) =>
        handleRunMovementAction(
          dependencies.run.runMovementHostForState(state),
          legalAction,
        ),
      handleRunnerBreakerActionExecution: (legalAction) =>
        handleRunnerBreakerActionExecution(
          dependencies.run.runnerBreakerActionExecutionHost(state),
          legalAction,
        ),
      continueRun: (legalAction) =>
        dependencies.run.continueRun(state, legalAction),
      bankStrengthMarkerCentralRun: (action) => bankStrengthMarkerCentralRun(state, action),
      bankHardwareTrashRun: (action) => bankHardwareTrashRun(state, action),
      resolveStrengthBoundStealthTrash: (action) => {
        if (
          !dependencies.run.runnerEncounterActionHostForState ||
          !dependencies.run.trashRunner ||
          !dependencies.run.trashCorp
        )
          return false;
        const host = dependencies.run.runnerEncounterActionHostForState(state);
        return resolveStrengthBoundStealthTrash(state, action, {
          strength: (source, ice) =>
            runnerCurrentEncounterBreakerStrength(host, source, ice),
          iceStrength: (id) => host.ice.strengthForIce(id),
          trashRunner: (id, a) => dependencies.run.trashRunner!(state, id, a),
          trashCorp: (id, a) => dependencies.run.trashCorp!(state, id, a),
          continueRun: (a) => dependencies.run.continueRun(state, a),
        });
      },
      resolveHiddenSubroutinePrevention: (action) => resolveHiddenSubroutinePrevention(state, action),
      resolveStrengthBoundBypass: (action) =>
        resolveStrengthBoundBypass(state, action, (next) =>
          dependencies.run.continueRun(state, next),
        ),
    },
    rez: {
      handleRezActionExecution: (legalAction) =>
        handleRezActionExecution(
          dependencies.rez.rezActionExecutionHost(state),
          legalAction,
        ),
    },
    access: {
      handleAccessExecution: (legalAction) =>
        handleAccessExecution(
          dependencies.access.accessFlowHost(state),
          legalAction,
        ),
    },
    choices: {
      resolvePendingChoice: (legalAction, playerAction) =>
        resolvePendingChoice(
          dependencies.choices.pendingChoiceResolutionHost(state, output),
          legalAction,
          playerAction,
        ),
    },
  }));
}

export function performAction(
  host: PerformActionExecutionHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): void {
  if (host.turn.handleTurnBasicExecution(legalAction).handled) return;

  switch (legalAction.type) {
    case "set_hosted_credit_reservation":
      host.board.handleBoardStateActionExecution(legalAction);
      return;
    case "activated_card_ability":
      host.cardImplementation.handleActivatedCardImplementationAction(
        legalAction,
      );
      return;
    case "gain_credit":
      host.economy.handleCreditEconomyExecution(legalAction);
      return;
    case "play_event":
    case "play_operation":
      host.play.handlePlayCardExecution(legalAction);
      return;
    case "install_card":
      host.install.executeInstallCard(legalAction);
      return;
    case "advance_card":
      host.board.handleBoardStateActionExecution(legalAction);
      return;
    case "score_agenda":
      host.corp.scoreAgenda(
        legalAction,
        String(legalAction.payload?.cardId) as CardInstanceId,
      );
      return;
    case "start_run":
      host.run.handleStartRunActionExecution(legalAction);
      return;
    case "jack_out":
      host.run.handleRunMovementAction(legalAction);
      return;
    case "rez_ice":
    case "rez_card":
    case "decline_rez":
      host.rez.handleRezActionExecution(legalAction);
      return;
    case "pump_breaker":
    case "break_subroutine":
      host.run.handleRunnerBreakerActionExecution(legalAction);
      return;
    case "continue_run":
      if (host.run.handleRunMovementAction(legalAction).handled) return;
      host.run.continueRun(legalAction);
      return;
    case "access_card":
    case "steal_agenda":
    case "trash_accessed_card":
      if (host.access.handleAccessExecution(legalAction).handled) return;
      throw new Error("Die Access-Aktion ist nicht gueltig.");
    case "trash_resource":
      host.board.handleBoardStateActionExecution(legalAction);
      return;
    case "decline_trash":
      if (host.access.handleAccessExecution(legalAction).handled) return;
      throw new Error("Die Access-Aktion ist nicht gueltig.");
    case "move_to_set_aside":
    case "move_to_removed_from_game":
    case "return_from_set_aside":
    case "change_card_control":
      host.board.handleBoardStateActionExecution(legalAction);
      return;
    case "resolve_choice":
      host.choices.resolvePendingChoice(legalAction, playerAction);
      return;
    case "trigger_ability":
      if (host.run.bankStrengthMarkerCentralRun?.(legalAction)) return;
      if (host.run.bankHardwareTrashRun?.(legalAction)) return;
      if (host.run.resolveStrengthBoundBypass?.(legalAction)) return;
      if (host.run.resolveHiddenSubroutinePrevention?.(legalAction)) return;
      if (host.run.resolveStrengthBoundStealthTrash?.(legalAction)) return;
      host.abilities.handleTriggerAbilityExecution(legalAction);
      return;
  }
}
