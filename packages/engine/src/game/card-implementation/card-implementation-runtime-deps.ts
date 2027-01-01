import { startNegotiatedExchange } from "../choices/negotiated-exchange";
import { startDamageControlVirusChoice } from "../corp/damage-control-virus-choice";
import { startRunnerTemporaryConnectionChoice } from "../choices/runner-stack-connection-choice";
import { startRunnerUninstallForStackInstall } from "../choices/runner-uninstall-for-stack-install";
import { startBadPublicityTrade } from "../choices/bad-publicity-trade";
import { queueRequiredInstallRun } from "../run/required-install-run";
import { evaluateRunStartEligibility } from "../run/run-start-eligibility";
import { addCurrentEncounterSubroutines } from "../../ability-engine/encounter-additional-subroutines";
import { cloneGameStateForAction } from "../apply-action-state";
import {
  quoteCorpOperationDrawZoneTransition,
  corpZoneTransitionProjectionPayload,
} from "../hidden-zone/corp-zone-transition-projection";
import type { CardInstanceId } from "@netgrid/shared";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import {
  canStartCorpHandArchiveAbility,
  startCorpHandArchiveAbility,
} from "../hidden-zone/corp-hand-archive";
import type { CardImplementationRuntimeDependencies } from "../../ability-engine/card-implementation-runtime";
import {
  createCounterLifecycleCardImplementationRuntimeDeps,
  type CounterLifecycleCardImplementationRuntimeDeps,
  type CounterLifecycleRuntimeDepsHost,
} from "./counter-lifecycle-runtime-deps";
import {
  createDamageCardImplementationRuntimeDeps,
  type DamageCardImplementationRuntimeDeps,
  type DamageRuntimeDepsHost,
} from "./damage-runtime-deps";
import {
  createHiddenZoneCardImplementationRuntimeDeps,
  type HiddenZoneRuntimeDepsHost,
} from "./hidden-zone-runtime-deps";
import type { HiddenZoneCardImplementationRuntimeDeps } from "./hidden-zone-runtime-types";
import {
  createInstallRezCardImplementationRuntimeDeps,
  type InstallRezCardImplementationRuntimeDeps,
  type InstallRezRuntimeDepsHost,
} from "./install-rez-runtime-deps";
import {
  fundSignedActivatedRun,
  signedActivatedRunRoutes,
  startRunForCardImplementation,
} from "./card-implementation-run-deps";
import { prepaidRunRoutes, resumePrepaidRunPayment } from "./prepaid-run-route";
import type {
  GameCardImplementationRuntimeDepsHost,
  RuntimeLegalAction,
  RuntimePublicPayload,
  RuntimeState,
} from "./card-implementation-runtime-deps-types";
import {
  createTraceCardImplementationRuntimeDeps,
  type TraceCardImplementationRuntimeDeps,
  type TraceRuntimeDepsHost,
} from "./trace-runtime-deps";

export type {
  CardImplementationStartRunOptions,
  GameCardImplementationRuntimeDepsHost,
  RuntimeLegalAction,
  RuntimePublicPayload,
  RuntimeState,
} from "./card-implementation-runtime-deps-types";

export type {
  CounterLifecycleRuntimeDepsHost,
  DamageRuntimeDepsHost,
  HiddenZoneRuntimeDepsHost,
  InstallRezRuntimeDepsHost,
  TraceRuntimeDepsHost,
};

type DomainDependencies = [
  GameCardImplementationRuntimeDepsHost["callbacks"]["effectAdapters"],
  TraceCardImplementationRuntimeDeps,
  DamageCardImplementationRuntimeDeps,
  CounterLifecycleCardImplementationRuntimeDeps,
  HiddenZoneCardImplementationRuntimeDeps,
  InstallRezCardImplementationRuntimeDeps,
];

type KeysOf<Groups> = Groups extends [infer First, ...infer Rest]
  ? keyof First | KeysOf<Rest>
  : never;

type DuplicateKeys<Groups, Seen = never> = Groups extends [
  infer First,
  ...infer Rest,
]
  ? (keyof First & Seen) | DuplicateKeys<Rest, Seen | keyof First>
  : never;

/** Every dependency has exactly one owner. A spread would let a second
 * definition replace the first silently, so both types reject it instead: this
 * file cannot define a key of a domain module, and two domain modules cannot
 * share one. */
type OwnRuntimeDependencies = Omit<
  CardImplementationRuntimeDependencies,
  KeysOf<DomainDependencies>
> &
  ([DuplicateKeys<DomainDependencies>] extends [never]
    ? unknown
    : { duplicateDomainDependency: DuplicateKeys<DomainDependencies> });

export function createGameCardImplementationRuntimeDeps(
  host: GameCardImplementationRuntimeDepsHost,
): CardImplementationRuntimeDependencies {
  assertRequiredHostGroups(host);

  const own: OwnRuntimeDependencies = {
    cloneStateForQuote: cloneGameStateForAction,
    startNegotiatedExchange,
    startDamageControlVirusChoice,
    bindCorpDrawZoneQuote: (state, paid, action, amount) => {
      const source = state.cardInstances[action.source];
      if (!source) throw Error("corp_activated_draw_source_missing");
      action.payload = {
        ...action.payload,
        ...corpZoneTransitionProjectionPayload(
          quoteCorpOperationDrawZoneTransition(
            state,
            action,
            source.instanceId,
            source.definitionId,
            amount,
            "draw_cards",
            paid,
          ),
        ),
      };
    },
    startRunnerTemporaryConnectionChoice,
    startRunnerUninstallForStackInstall,
    startBadPublicityTrade,
    canStartCorpHandArchiveAbility,
    startCorpHandArchiveAbility,
    corpGeneralCreditAvailability,
    definitionFor: host.cards.definitionFor,
    effectiveIceRunSubroutines: host.run.effectiveIceRunSubroutines,
    mustInstance: host.cards.mustInstance,
    rezzedCorpRootCardIds: host.cards.rezzedCorpRootCardIds,
    runnerInstalledCardIds: host.cards.runnerInstalledCardIds,
    spendClick: host.credits.spendClick,
    spendCredits: host.credits.spendCredits,
    syncPendingChoiceAfterRunnerCostPenaltySupport:
      host.credits.syncPendingChoiceAfterRunnerCostPenaltySupport,
    gainCredits: host.credits.gainCredits,
    createAction: host.actions.createAction,
    appendResolvedEffectsToPayload: host.actions.appendResolvedEffectsToPayload,
    grantSourceBoundActions: host.actions.grantSourceBoundActions,
    queueRequiredInstallRun,
    canStartRunOnServer: (state, serverId) =>
      evaluateRunStartEligibility(state, serverId).allowed,
    startRun: (state, legalAction, serverId, options) =>
      startRunForCardImplementation(
        host,
        state,
        legalAction,
        serverId,
        options,
      ),
    finishRun: (state, legalAction, successful) => {
      host.run.finishRun(state, legalAction, successful);
      return {
        publicPayload: {
          runEnded: true,
          runSuccessful: successful,
        },
      };
    },
    moveAdvancementCounterOptionCount:
      host.callbacks.moveAdvancementCounterOptionCount,
    startCorpDiscardHqWithRetainPayment:
      host.hiddenZone.startCorpDiscardHqWithRetainPayment,
    shuffleSourceIntoCorpRd: host.callbacks.shuffleSourceIntoCorpRd,
    trashCorpInstalledCardsInSourceServer:
      host.callbacks.trashCorpInstalledCardsInSourceServer,
    ...(host.callbacks.resolveInstalledCostCleanup
      ? {
          resolveInstalledCostCleanup:
            host.callbacks.resolveInstalledCostCleanup,
        }
      : {}),
    trashCorpInstalledCardToArchives:
      host.callbacks.trashCorpInstalledCardToArchives,
    gainRunnerEventAgendaPoint: (
      state,
      legalAction,
      sourceDefinitionId,
      amount,
    ) => {
      if (amount !== 1)
        throw new Error("Runner event agenda point amount must be 1.");
      host.callbacks.awardRunnerEventAgendaPoint(
        state,
        legalAction,
        sourceDefinitionId,
      );
      return { publicPayload: legalAction.payload ?? {} };
    },
    scoreSourceAsAgenda: host.callbacks.scoreSourceAsAgenda,
    corpRandomDiscardFromHq: (state, sourceDefinitionId, count) => {
      const discardedCardIds = host.callbacks.discardRandomCorpHqCards(
        state,
        sourceDefinitionId,
        count,
      );
      return {
        publicPayload: {
          hiddenZoneBarrier: true,
          hiddenZoneAction: "hq_random_discard",
          discardedCardsCount: discardedCardIds.length,
        },
      };
    },
    startDistributeAdvancementCounters:
      host.callbacks.startDistributeAdvancementCounters,
    startMoveAdvancementCounters: host.callbacks.startMoveAdvancementCounters,
    addRunnerTagsWithPrevention: host.callbacks.addRunnerTagsWithPrevention,
    addCorpPurgeableRunnerVirusCounter:
      host.callbacks.addCorpPurgeableRunnerVirusCounter,
    revealHiddenRunnerResource: (state, sourceCardId) =>
      host.callbacks.revealHiddenRunnerResource?.(state, sourceCardId) ?? {},
    addCurrentRunAccessCount: (state, server, amount) => {
      if (!host.callbacks.addCurrentRunAccessCount)
        throw new Error("Current-run access count callback is not configured.");
      return host.callbacks.addCurrentRunAccessCount(state, server, amount);
    },
    passCurrentEncounteredIce: (state, legalAction, subtypeRequired) => {
      if (!host.callbacks.passCurrentEncounteredIce)
        throw new Error("Encounter pass callback is not configured.");
      return host.callbacks.passCurrentEncounteredIce(
        state,
        legalAction,
        subtypeRequired,
      );
    },
    rezInstalledIceWithLifecycleCounters:
      host.callbacks.rezInstalledIceWithLifecycleCounters,
    ...(host.callbacks.startCorpArchivesIceHostRez
      ? {
          startCorpArchivesIceHostRez:
            host.callbacks.startCorpArchivesIceHostRez,
        }
      : {}),
    ...(host.callbacks.startCorpIceRedistribution
      ? {
          startCorpIceRedistribution: host.callbacks.startCorpIceRedistribution,
        }
      : {}),
    rezInstalledIceWithCreditReduction:
      host.callbacks.rezInstalledIceWithCreditReduction,
    replaceFortCardsFromHq: host.callbacks.replaceFortCardsFromHq,
    doubleChosenIceStrengthUntilEndOfTurn:
      host.callbacks.doubleChosenIceStrengthUntilEndOfTurn,
    trashTopCorpRdCards: host.callbacks.trashTopCorpRdCards,
    rezCostForCard: host.callbacks.rezCostForCard,
    startCorpChoiceDerezLastRezzedBlackIceOrBadPublicityChoice:
      host.callbacks.startCorpChoiceDerezLastRezzedBlackIceOrBadPublicityChoice,
    addCurrentEncounterAdditionalSubroutine: (
      state,
      sourceCardId,
      sourceDefinitionId,
      input,
    ) =>
      addCurrentEncounterSubroutines(state, sourceCardId, sourceDefinitionId, {
        ...input,
        count: 1,
      }),
    returnSourceToGripIfPaid: (state, legalAction, sourceCardId, amount) =>
      startReturnSourceToGripIfPaidChoice(
        host,
        state,
        legalAction,
        sourceCardId,
        amount,
      ),
    fundSignedActivatedRun,
    signedActivatedRunRoutes,
    quotePrepaidRunRoutes: (state, sourceId, ability) =>
      prepaidRunRoutes(result, state, sourceId, ability),
    resumePrepaidRunPayment: (state, action) =>
      resumePrepaidRunPayment(host, state, action),
  };
  const result: CardImplementationRuntimeDependencies = {
    ...own,
    ...host.callbacks.effectAdapters,
    ...createTraceCardImplementationRuntimeDeps(host.trace),
    ...createDamageCardImplementationRuntimeDeps(host.damage),
    ...createCounterLifecycleCardImplementationRuntimeDeps(host.counters),
    ...createHiddenZoneCardImplementationRuntimeDeps(
      host.hiddenZone.runtimeDepsHost,
    ),
    ...createInstallRezCardImplementationRuntimeDeps(
      host.install.runtimeDepsHost,
    ),
  };
  return result;
}

function startReturnSourceToGripIfPaidChoice(
  host: GameCardImplementationRuntimeDepsHost,
  state: RuntimeState,
  legalAction: RuntimeLegalAction,
  sourceCardId: CardInstanceId,
  amount: number,
): { choiceOpened: boolean; publicPayload: RuntimePublicPayload } {
  if (state.runner.credits < amount) {
    return {
      choiceOpened: false,
      publicPayload: {
        returnToGripCost: amount,
        returnToGripChoiceOpened: false,
      },
    };
  }
  host.callbacks.startPaidSourceReturnToGripChoice(state, sourceCardId);
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    v1922RunnerEventAbility: "remove_tag_optional_return",
    returnToGripCost: amount,
    returnToGripChoiceOpened: true,
  };
  return {
    choiceOpened: true,
    publicPayload: {
      v1922RunnerEventAbility: "remove_tag_optional_return",
      returnToGripCost: amount,
      returnToGripChoiceOpened: true,
    },
  };
}

function assertRequiredHostGroups(
  host: Partial<GameCardImplementationRuntimeDepsHost>,
): asserts host is GameCardImplementationRuntimeDepsHost {
  const requiredGroups: Array<keyof GameCardImplementationRuntimeDepsHost> = [
    "cards",
    "credits",
    "actions",
    "run",
    "hiddenZone",
    "install",
    "trace",
    "counters",
    "callbacks",
  ];
  for (const group of requiredGroups) {
    if (!host[group])
      throw new Error(`GameCardImplementationRuntimeDepsHost fehlt: ${group}.`);
  }
}
