import { accessQueueZone, type AccessQueueZone } from "./access-queue-zone";
import { currentStoredAccessTrashOffer } from "../run/stored-access-trash-run";
import { runnerMayTrashAccessedCorpCards } from "../../ability-engine/runner-corp-trash-prohibition";
import { runnerTrashBlockedInFort } from "../run/fort-trash-protection";
import { canonicalCapabilityId } from "@netgrid/cards/engine";
import { currentRunnerCorpTrashReward } from "../economy/runner-corp-trash-reward";
import { currentCyberpunkBreachTrash } from "./cyberpunk-breach";
import {
  agendaAccessDeclinePayload,
  installedAgendaStealDeclineSource,
} from "./optional-agenda-steal";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  CorpServer,
  GameState,
  LegalAction,
  PurgeableRunnerVirusCounterType,
  ServerId,
} from "@netgrid/shared";
import { quoteStealCostForAccessedAgenda } from "../../ability-engine/steal-cost-modifiers";
import { quoteAccessTrashCost } from "../../ability-engine/trash-cost-modifiers";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import type { RestrictedHostedCreditUse } from "../../ability-engine/definition-types";
import {
  CARD_IMPLEMENTATIONS,
  cardImplementationForDefinitionId,
} from "../../card-implementations/registry";
import { runnerCostPenaltySupportCreditCapacity } from "../payment/runner-payment-support";
import {
  runnerInstalledProgramMemoryCost,
  runnerProgramInstallMemoryReachable,
} from "../install/runner-program-install-memory";

import { delayedAgendaAccessReplacementEffect } from "./access-run-effects";

type ActiveRun = NonNullable<GameState["run"]>;
type AccessTrashCounterType = Extract<
  PurgeableRunnerVirusCounterType,
  "crumble" | "garbage"
>;

type AccessTrashCounterSource = {
  enabled: boolean;
  counterType?: AccessTrashCounterType;
  sourceDefinitionId?: CardDefinitionId;
  counterRemoval?:
    | { timing: "none" }
    | { timing: "run_end_if_used"; amount: 2 };
};

export type RunnerAccessActionHost = {
  state: GameState;
  cards: {
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
    cardInstanceFor: (cardId: CardInstanceId) => CardInstance;
    cardHasSubtype: (definition: CardDefinition, subtype: string) => boolean;
    runnerProgramUsesMemory?: (cardId: CardInstanceId) => boolean;
  };
  servers: {
    mustServer: (serverId: Exclude<ServerId, "new_remote">) => CorpServer;
  };
  actions: {
    buildLegalAction: (
      side: "runner",
      type: LegalAction["type"],
      label: string,
      source: LegalAction["source"],
      costs?: LegalAction["costs"],
      payload?: LegalAction["payload"],
      metadata?: Pick<LegalAction, "executionParameters">,
    ) => LegalAction;
  };
  payment: {
    hostedPaymentCredits: (cardId: CardInstanceId) => number;
    restrictedHostedCreditSourceIds: (
      use: RestrictedHostedCreditUse,
      options?: {
        accessedCardId?: CardInstanceId | undefined;
        installCardType?: CardDefinition["type"] | undefined;
        breakerId?: CardInstanceId | undefined;
      },
    ) => CardInstanceId[];
    isRestrictedHostedCreditSource: (definition: CardDefinition) => boolean;
  };
  counters: {
    cardCounter: (cardId: CardInstanceId, counterType: string) => number;
  };
  callbacks: {
    // Optional activations before the first access.
    successfulRunProgramActions: (run: ActiveRun) => LegalAction[];
    runnerDuringRunCardImplementationLegalActions: () => LegalAction[];
    hiddenStackInstallRunActions: (run: ActiveRun) => LegalAction[];
  };
};

export type RunnerAccessActionBuildResult = {
  handled: boolean;
  legalActions: LegalAction[];
};

export function buildRunnerAccessActions(
  host: RunnerAccessActionHost,
): RunnerAccessActionBuildResult {
  if (host.state.run?.accessedIceInstallation && host.state.run.accessedCardId)
    return { handled: true, legalActions: [host.actions.buildLegalAction(
      "runner", "decline_trash", "Zugriff ohne Stehlen oder Trash beenden", "game_rule", [],
      { accessedIceInstallRunNoStealTrash: true },
    )] };
  const base = buildOrdinaryRunnerAccessActions(host);
  if (!runnerMayTrashAccessedCorpCards(host.state))
    return {
      ...base,
      legalActions: base.legalActions.filter(
        (action) => action.type !== "trash_accessed_card",
      ),
    };
  const targetId = host.state.run?.accessedCardId;
  const reward = targetId
    ? currentRunnerCorpTrashReward(
        host.state,
        host.cards.definitionFor(targetId),
      )
    : undefined;
  const withReward = (action: LegalAction) =>
    reward &&
    action.type === "trash_accessed_card" &&
    action.source === targetId
      ? {
          ...action,
          payload: {
            ...action.payload,
            runnerTrashRewardOfferCredits: reward.credits,
            runnerTrashRewardOfferSourceDefinitionIds: reward.sources
              .map((c) => c.definitionId)
              .join(","),
          },
        }
      : action;
  const stored = currentStoredAccessTrashOffer(host.state);
  if (stored && base.legalActions.some(a=>a.type==="decline_trash" || a.type==="steal_agenda" || a.type==="trash_accessed_card")) {
    base.legalActions.unshift(host.actions.buildLegalAction("runner","trash_accessed_card",
      "Aktuell aufgerufene gespeicherte Karte kostenlos trashen",stored.targetId,[],{
        cardId:stored.targetId,accessTrashCostOverride:0,freeAccessTrash:true,
        storedAccessTrashOfferSourceDefinitionId:stored.grant.sourceDefinitionId,
        storedAccessTrashForRunId:stored.runId,storedAccessTrashBreachIndex:stored.index,
      }));
  }
  const offer = currentCyberpunkBreachTrash(host.state);
  if (
    !offer ||
    !base.legalActions.some(
      (action) =>
        action.type === "decline_trash" ||
        action.type === "steal_agenda" ||
        action.type === "trash_accessed_card",
    )
  )
    return reward
      ? { ...base, legalActions: base.legalActions.map(withReward) }
      : base;
  return {
    ...base,
    legalActions: [
      host.actions.buildLegalAction(
        "runner",
        "trash_accessed_card",
        "Aktuelle Karte mit einem Solo kostenlos trashen",
        offer.targetId,
        [],
        {
          accessTrashCostOverride: 0,
          freeAccessTrash: true,
          cyberpunkBreachTrashSource: offer.sourceDefinitionId,
          cyberpunkBreachFreeTrashes: offer.freeTrashesRemaining,
        },
      ),
      ...base.legalActions,
    ].map(withReward),
  };
}

function buildOrdinaryRunnerAccessActions(
  host: RunnerAccessActionHost,
): RunnerAccessActionBuildResult {
  if (!host.state.run) return { handled: false, legalActions: [] };
  const run = host.state.run;
  if (isBetweenBreachAccesses(run)) {
    return {
      handled: true,
      legalActions: [
        host.actions.buildLegalAction(
          "runner",
          "access_card",
          "Karte accessen",
          "game_rule",
        ),
      ],
    };
  }
  if (!run.accessedCardId) {
    const successfulRunActions =
      host.callbacks.successfulRunProgramActions(run);
    const accessPending = hasPendingAccessCandidate(host, run);
    if (successfulRunActions.length > 0) {
      return {
        handled: true,
        legalActions: [
          ...successfulRunActions,
          host.actions.buildLegalAction(
            "runner",
            accessPending ? "access_card" : "continue_run",
            accessPending ? "Karte accessen" : "Zugriff abschließen",
            "game_rule",
          ),
        ],
      };
    }
    const hiddenStackInstallActions = [
      ...host.callbacks.runnerDuringRunCardImplementationLegalActions(),
      ...host.callbacks.hiddenStackInstallRunActions(run),
    ];
    if (accessPending)
      return {
        handled: true,
        legalActions: [
          ...hiddenStackInstallActions,
          host.actions.buildLegalAction(
            "runner",
            "access_card",
            "Karte accessen",
            "game_rule",
          ),
        ],
      };
    if (hiddenStackInstallActions.length > 0)
      return { handled: true, legalActions: hiddenStackInstallActions };
    return {
      handled: true,
      legalActions: [
        host.actions.buildLegalAction(
          "runner",
          "continue_run",
          "Zugriff abschließen",
          "game_rule",
        ),
      ],
    };
  }
  const definition = host.cards.definitionFor(run.accessedCardId);
  const currentAccessTrashActions = hiddenResourceCurrentAccessTrashActions(
    host,
    run,
  );
  const freeTrashSource = freeTrashAccessSourceForCurrentAccessCard(
    host,
    run,
    definition,
  );
  const canTrash = !runnerTrashBlockedInFort(host.state, run.accessedCardId);
  const freeTrashEnabled = canTrash && freeTrashSource.enabled;
  const accessedFromArchives = isCurrentAccessFromArchives(host, run);
  if (definition.type === "agenda") {
    const freeTrashAction = freeTrashEnabled
      ? [
          host.actions.buildLegalAction(
            "runner",
            "trash_accessed_card",
            `${definition.title} kostenlos trashen`,
            run.accessedCardId,
            [],
            {
              accessTrashCostOverride: 0,
              freeAccessTrash: true,
              ...(freeTrashSource.counterType
                ? {
                    proteusRunnerVirusFreeTrashCounterType:
                      freeTrashSource.counterType,
                  }
                : {}),
              ...(freeTrashSource.sourceDefinitionId
                ? {
                    proteusRunnerVirusFreeTrashSourceDefinitionId:
                      freeTrashSource.sourceDefinitionId,
                  }
                : {}),
            },
          ),
        ]
      : [];
    const agendaTrashOffer = quoteUnscorableAgendaTrash(host);
    if (agendaTrashOffer) {
      freeTrashAction.unshift(
        host.actions.buildLegalAction(
          "runner",
          "trash_accessed_card",
          `${agendaTrashOffer.sourceTitle}: ${definition.title} kostenlos trashen`,
          run.accessedCardId,
          [],
          {
            accessTrashCostOverride: 0,
            freeAccessTrash: true,
            agendaTrashProgramId: agendaTrashOffer.sourceId,
            agendaTrashProgramDefinitionId: agendaTrashOffer.sourceDefinitionId,
            agendaTrashProgramCapabilityId: agendaTrashOffer.capabilityId,
            agendaTrashProgramReason: agendaTrashOffer.reason,
            ...agendaAccessDeclinePayload(host.state, definition),
          },
        ),
      );
    }
    const accessReplacement = agendaAccessReplacementForDefinition(definition);
    if (accessReplacement?.kind === "install_as_runner_program") {
      const legalActions: LegalAction[] = [
        ...currentAccessTrashActions,
        ...freeTrashAction,
      ];
      if (
        runnerAgendaProgramInstallMemoryReachable(
          host,
          accessReplacement.memoryCost,
        )
      ) {
        legalActions.push(
          host.actions.buildLegalAction(
            "runner",
            "steal_agenda",
            `${definition.title} als Programm installieren`,
            run.accessedCardId,
            [],
            {
              cardId: run.accessedCardId,
              agendaAccessReplacement: "install_as_runner_program",
              installedRunnerProgramMemoryCost: accessReplacement.memoryCost,
            },
          ),
        );
      }
      legalActions.push(
        host.actions.buildLegalAction(
          "runner",
          "decline_trash",
          `${definition.title} nicht installieren`,
          "game_rule",
          [],
          {
            cardId: run.accessedCardId,
            agendaAccessReplacement: "declined_install_as_runner_program",
            installedRunnerProgramMemoryCost: accessReplacement.memoryCost,
          },
        ),
      );
      return { handled: true, legalActions };
    }
    const replacementPayload = delayedAgendaAccessReplacementEffect(run)
      ? { agendaAccessReplacement: "delay_score_until_runner_next_turn_start" }
      : undefined;
    const stealCostQuote = currentAgendaAccessStealQuote(
      host.state,
      run,
      definition,
    );
    const declineReward = agendaAccessDeclinePayload(host.state, definition);
    const voluntaryDeclineSource = installedAgendaStealDeclineSource(
      host.state,
    );
    if (
      stealCostQuote.totalCost > 0 ||
      declineReward.accessAgendaDeclineGainCredits !== undefined ||
      voluntaryDeclineSource !== undefined
    ) {
      const declineStealAction = host.actions.buildLegalAction(
        "runner",
        "decline_trash",
        `${definition.title} nicht stehlen`,
        "game_rule",
        [],
        {
          cardId: run.accessedCardId,
          ...stealCostQuote.publicPayload,
          ...declineReward,
          ...(voluntaryDeclineSource !== undefined &&
          runnerCanPayCurrentAgendaSteal(host.state, stealCostQuote.totalCost)
            ? {
                agendaVoluntaryDeclineSourceDefinitionId:
                  voluntaryDeclineSource,
              }
            : {}),
        },
      );
      if (
        !runnerCanPayCurrentAgendaSteal(host.state, stealCostQuote.totalCost)
      ) {
        declineStealAction.payload = {
          ...(declineStealAction.payload ?? {}),
          stealBlockedByCost: true,
        };
        return {
          handled: true,
          legalActions: [
            ...currentAccessTrashActions,
            ...freeTrashAction,
            declineStealAction,
          ],
        };
      }
      return {
        handled: true,
        legalActions: [
          ...currentAccessTrashActions,
          ...freeTrashAction,
          host.actions.buildLegalAction(
            "runner",
            "steal_agenda",
            `${definition.title} stehlen`,
            run.accessedCardId,
            stealCostQuote.totalCost === 0
              ? []
              : [{ credits: stealCostQuote.totalCost }],
            {
              cardId: run.accessedCardId,
              ...stealCostQuote.publicPayload,
              ...replacementPayload,
            },
          ),
          declineStealAction,
        ],
      };
    }
    return {
      handled: true,
      legalActions: [
        ...currentAccessTrashActions,
        ...freeTrashAction,
        host.actions.buildLegalAction(
          "runner",
          "steal_agenda",
          `${definition.title} stehlen`,
          run.accessedCardId,
          [],
          replacementPayload,
        ),
      ],
    };
  }
  if (accessedFromArchives) {
    return {
      handled: true,
      legalActions: [
        host.actions.buildLegalAction(
          "runner",
          "decline_trash",
          run.breach ? "Weiter accessen" : "Zugriff abschließen",
          "game_rule",
        ),
      ],
    };
  }
  if (definition.type === "asset" || definition.type === "upgrade") {
    const legalActions: LegalAction[] = [];
    legalActions.push(...hiddenResourceCurrentAccessTrashActions(host, run));
    const trashCost = effectiveAccessTrashCost(host, run.accessedCardId);
    if (freeTrashEnabled) {
      legalActions.push(
        host.actions.buildLegalAction(
          "runner",
          "trash_accessed_card",
          `${definition.title} kostenlos trashen`,
          run.accessedCardId,
          [],
          {
            accessTrashCostOverride: 0,
            freeAccessTrash: true,
            ...(freeTrashSource.counterType
              ? {
                  proteusRunnerVirusFreeTrashCounterType:
                    freeTrashSource.counterType,
                }
              : {}),
          },
        ),
      );
    } else if (
      canTrash && availableRunnerAccessTrashCredits(host, run.accessedCardId) +
        runnerCostPenaltySupportCreditCapacity(host.state) >=
      trashCost.totalCost
    ) {
      const upgradeTrashRecurringCreditsAvailable =
        upgradeTrashRecurringCreditSourceIds(host, run.accessedCardId).reduce(
          (sum, cardId) => sum + host.payment.hostedPaymentCredits(cardId),
          0,
        );
      const poltergeistRecurringCreditsAvailable =
        poltergeistRecurringCreditSourceIds(host, run.accessedCardId).reduce(
          (sum, cardId) => sum + host.payment.hostedPaymentCredits(cardId),
          0,
        );
      legalActions.push(
        host.actions.buildLegalAction(
          "runner",
          "trash_accessed_card",
          `${definition.title} trashen`,
          run.accessedCardId,
          [{ credits: trashCost.totalCost }],
          {
            accessTrashBaseCost: trashCost.baseCost,
            accessTrashCostModifier: trashCost.modifier,
            accessTrashTotalCost: trashCost.totalCost,
            ...(trashCost.sourceDefinitionIds.length > 0
              ? {
                  accessTrashCostSourceDefinitionIds:
                    trashCost.sourceDefinitionIds.join(","),
                  accessTrashCostSourceTitles: trashCost.sourceTitles.join(","),
                }
              : {}),
            ...(upgradeTrashRecurringCreditsAvailable > 0 &&
            definition.type === "upgrade"
              ? {
                  v1922RunnerProgramAbility: "upgrade_trash_recurring_credit",
                  upgradeTrashRecurringCreditsAvailable,
                }
              : {}),
            ...(poltergeistRecurringCreditsAvailable > 0 &&
            definition.type === "asset"
              ? {
                  v1922RunnerProgramAbility:
                    "poltergeist_node_trash_recurring_credit",
                  poltergeistRecurringCreditsAvailable,
                }
              : {}),
          },
        ),
      );
    }
    legalActions.push(
      host.actions.buildLegalAction(
        "runner",
        "decline_trash",
        "Nicht trashen",
        "game_rule",
      ),
    );
    return { handled: true, legalActions };
  }
  if (freeTrashEnabled) {
    return {
      handled: true,
      legalActions: [
        ...hiddenResourceCurrentAccessTrashActions(host, run),
        host.actions.buildLegalAction(
          "runner",
          "trash_accessed_card",
          `${definition.title} kostenlos trashen`,
          run.accessedCardId,
          [],
          {
            accessTrashCostOverride: 0,
            freeAccessTrash: true,
            ...(freeTrashSource.counterType
              ? {
                  proteusRunnerVirusFreeTrashCounterType:
                    freeTrashSource.counterType,
                }
              : {}),
          },
        ),
        host.actions.buildLegalAction(
          "runner",
          "decline_trash",
          run.breach ? "Weiter accessen" : "Access abschließen",
          "game_rule",
        ),
      ],
    };
  }
  return {
    handled: true,
    legalActions: [
      ...hiddenResourceCurrentAccessTrashActions(host, run),
      host.actions.buildLegalAction(
        "runner",
        "decline_trash",
        run.breach ? "Weiter accessen" : "Access abschließen",
        "game_rule",
      ),
    ],
  };
}

export function currentAgendaAccessStealQuote(
  state: GameState,
  run: ActiveRun,
  definition: CardDefinition,
) {
  return quoteStealCostForAccessedAgenda(
    state,
    run.breach?.serverId ?? run.accessServerOverride ?? run.attackedServerId,
    definition,
  );
}

export function runnerCanPayCurrentAgendaSteal(
  state: GameState,
  credits: number,
): boolean {
  return (
    state.runner.credits + runnerCostPenaltySupportCreditCapacity(state) >=
    credits
  );
}

export function quoteUnscorableAgendaTrash(host: RunnerAccessActionHost) {
  const state = host.state;
  const run = state.run;
  const targetId = run?.accessedCardId;
  if (!run || !targetId || !runnerMayTrashAccessedCorpCards(state) || runnerTrashBlockedInFort(state, targetId) || isCurrentAccessFromArchives(host, run)) return;
  const definition = host.cards.definitionFor(targetId);
  if (definition.type !== "agenda") return;
  const replacement = agendaAccessReplacementForDefinition(definition);
  const reason =
    replacement?.kind === "install_as_runner_program"
      ? "printed_access_forbids_scoring"
      : runnerCanPayCurrentAgendaSteal(
            state,
            currentAgendaAccessStealQuote(state, run, definition).totalCost,
          )
        ? undefined
        : "steal_cost_unaffordable";
  if (!reason) return;
  for (const id of state.runner.rig.programs.slice().sort()) {
    const card = state.cardInstances[id];
    if (
      card?.controller !== "runner" ||
      card.zone.side !== "runner" ||
      !card.faceup ||
      card.maintenance
    )
      continue;
    const rule = cardImplementationForDefinitionId(
      card.definitionId,
    )?.runnerUtilityLongtail;
    if (rule?.kind === "trash_accessed_unscorable_agenda")
      return {
        sourceId: id,
        sourceDefinitionId: card.definitionId,
        sourceTitle: host.cards.definitionFor(id).title,
        capabilityId: canonicalCapabilityId(
          card.definitionId,
          rule.capabilityKey,
        ),
        reason,
      };
  }
}

export function runnerAgendaProgramInstallMemoryReachable(
  host: RunnerAccessActionHost,
  targetMemoryCost: number,
): boolean {
  return runnerProgramInstallMemoryReachable({
    memoryUsed: host.state.runner.memoryUsed,
    targetMemoryCost,
    memoryLimit: runnerMemoryLimit(host.state),
    trashableMemoryCosts: host.state.runner.rig.programs
      .filter((cardId) =>
        host.cards.runnerProgramUsesMemory
          ? host.cards.runnerProgramUsesMemory(cardId)
          : !host.cards.cardInstanceFor(cardId).hostedOn,
      )
      .map((cardId) =>
        runnerInstalledProgramMemoryCost(
          host.cards.cardInstanceFor(cardId),
          host.cards.definitionFor(cardId),
        ),
      ),
  });
}

function agendaAccessReplacementForDefinition(
  definition: CardDefinition,
):
  | NonNullable<
      ReturnType<typeof cardImplementationForDefinitionId>
    >["agendaAccessReplacement"]
  | undefined {
  return cardImplementationForDefinitionId(definition.id)
    ?.agendaAccessReplacement;
}

function hiddenResourceCurrentAccessTrashActions(
  host: RunnerAccessActionHost,
  run: ActiveRun,
): LegalAction[] {
  const accessedCardId = run.accessedCardId;
  if (!accessedCardId) return [];
  const breach = run.breach;
  const ids = breach ? breach.queue.slice(0, breach.currentIndex + 1)
    .filter((entry) => entry.status === "accessed" || entry.status === "declined")
    .map((entry) => entry.cardInstanceId) : [accessedCardId];
  if (!ids.some((id) => {
    const card = host.state.cardInstances[id];
    return card?.zone.side === "corp" && card.zone.zone !== "archives" &&
      !(card.zone.zone === "hq" && breach?.queue.some((entry) => entry.cardInstanceId === id && entry.zone === "remote_root")) &&
      !runnerTrashBlockedInFort(host.state, id);
  })) return [];
  return affordableHiddenResourceAccessTrashSources(host).map(
    ({ sourceCardId, sourceDefinition, credits }) =>
      host.actions.buildLegalAction(
        "runner",
        "trash_accessed_card",
        `${sourceDefinition.title}: zugreifbare Karten kostenlos trashen`,
        accessedCardId,
        [{ credits }],
        {
          cardId: accessedCardId,
          accessTrashCostOverride: 0,
          freeAccessTrash: true,
          hiddenResourceCurrentAccessTrash: true,
          hiddenResourceSourceCardId: sourceCardId,
          hiddenResourceSourceDefinitionId: sourceDefinition.id,
        },
        { executionParameters: { hiddenResourceSourceCardId: sourceCardId } },
      ),
  );
}

export function affordableHiddenResourceAccessTrashSources(
  host: Pick<RunnerAccessActionHost, "state" | "cards">,
) {
  return host.state.runner.rig.resources
    .slice()
    .sort()
    .flatMap((sourceCardId) => {
      const sourceDefinition = host.cards.definitionFor(sourceCardId);
      const utility = cardImplementationForDefinitionId(
        sourceDefinition.id,
      )?.runnerUtilityLongtail;
      if (
        utility?.kind !== "hidden_resource_current_access_free_trash" ||
        utility.cost.kind !== "credit_and_trash_source" ||
        host.state.runner.credits +
          runnerCostPenaltySupportCreditCapacity(host.state) <
          utility.cost.amount
      )
        return [];
      return [{ sourceCardId, sourceDefinition, credits: utility.cost.amount }];
    });
}

export function canFreeTrashCurrentAccessCard(
  host: RunnerAccessActionHost,
  run: ActiveRun,
  definition: CardDefinition,
): boolean {
  if (run.accessedCardId && runnerTrashBlockedInFort(host.state, run.accessedCardId)) return false;
  return (
    runnerMayTrashAccessedCorpCards(host.state) &&
    (currentCyberpunkBreachTrash(host.state) !== undefined ||
      currentStoredAccessTrashOffer(host.state) !== undefined ||
      freeTrashAccessSourceForCurrentAccessCard(host, run, definition).enabled)
  );
}

export function freeTrashAccessSourceForCurrentAccessCard(
  host: RunnerAccessActionHost,
  run: ActiveRun,
  definition: CardDefinition,
): AccessTrashCounterSource {
  return freeTrashAccessSourceForContext(host.state, definition, {
    zone:
      run.breach?.queue[run.breach.currentIndex]?.zone ??
      accessQueueZone(run.accessServerOverride ?? run.attackedServerId),
    serverId:
      run.breach?.serverId ?? run.accessServerOverride ?? run.attackedServerId,
    allowedZones: run.freeTrashAccessZones ?? [],
  });
}

// Only immutable CardImplementation rules are selected once. The live
// context, current counters and lazy uniqueness/contract checks remain below.
const accessTrashCounterRules = CARD_IMPLEMENTATIONS.flatMap(
  ({ cardDefinitionId, virusCounter }) => {
    const accessTrash = virusCounter?.accessTrash;
    if (
      !virusCounter ||
      accessTrash?.kind !== "free_trash_accessed_card_at_counter_threshold"
    )
      return [];
    return [{
      sourceDefinitionId: cardDefinitionId,
      counterKind: virusCounter.counterKind,
      accessTrash,
    }];
  },
);

export function freeTrashAccessSourceForContext(
  state: GameState,
  definition: CardDefinition,
  context: {
    zone: AccessQueueZone;
    serverId: Exclude<ServerId, "new_remote">;
    allowedZones: readonly string[];
  },
): AccessTrashCounterSource {
  if (!runnerMayTrashAccessedCorpCards(state)) return { enabled: false };
  const { zone: currentZone, serverId: accessServerId, allowedZones } = context;
  if (
    (currentZone === "rd" || currentZone === "hq") &&
    allowedZones.includes(currentZone)
  )
    return { enabled: true };
  const corpCounters = state.purgeableRunnerVirusCounters?.corp;
  const zoneMatchesAccessTrashCounter =
    currentZone === accessServerId ||
    (currentZone === "remote_root" &&
      definition.type === "upgrade" &&
      (accessServerId === "hq" || accessServerId === "rd"));
  if (!zoneMatchesAccessTrashCounter) return { enabled: false };
  if (accessServerId !== "hq" && accessServerId !== "rd")
    return { enabled: false };
  const owners = accessTrashCounterRules.filter(
    (rule) => rule.accessTrash.server === accessServerId,
  );
  if (owners.length === 0) return { enabled: false };
  if (owners.length !== 1)
    throw new Error(
      `Expected exactly one virus access-trash owner for ${accessServerId}; received ${owners.length}.`,
    );
  const owner = owners[0]!;
  const { accessTrash } = owner;
  if (accessTrash.includeNormallyUntrashable !== true)
    throw new Error(
      "Virus access-trash must explicitly include untrashable cards.",
    );
  const counterType = owner.counterKind as AccessTrashCounterType;
  if (
    Math.max(0, Math.floor(corpCounters?.[counterType] ?? 0)) >=
    accessTrash.threshold
  )
    return {
      enabled: true,
      counterType,
      sourceDefinitionId: owner.sourceDefinitionId,
      counterRemoval: accessTrash.counterRemoval,
    };
  return { enabled: false };
}

export function effectiveAccessTrashCost(
  host: RunnerAccessActionHost,
  cardId: CardInstanceId,
): {
  baseCost: number;
  modifier: number;
  totalCost: number;
  sourceDefinitionIds: CardDefinitionId[];
  sourceTitles: string[];
} {
  const definition = host.cards.definitionFor(cardId);
  const baseCost = definition.trashCost ?? 0;
  const zone = host.cards.cardInstanceFor(cardId).zone;
  if (
    zone.side === "corp" &&
    (definition.type === "asset" || definition.type === "upgrade")
  ) {
    const quote = quoteAccessTrashCost(
      host.state,
      cardId,
      definition,
      baseCost,
    );
    return {
      ...quote,
      sourceDefinitionIds: quote.modifiers.map(
        (modifier) => modifier.sourceDefinitionId,
      ),
      sourceTitles: quote.modifiers.map((modifier) => modifier.sourceTitle),
    };
  }
  return {
    baseCost,
    modifier: 0,
    totalCost: baseCost,
    sourceDefinitionIds: [],
    sourceTitles: [],
  };
}

/** Minimal facts used by the same live/conditional access-payment owner. */
export type RunnerAccessTrashPaymentHost = {
  state: GameState;
  cards: Pick<RunnerAccessActionHost["cards"], "definitionFor">;
  payment: Pick<
    RunnerAccessActionHost["payment"],
    "restrictedHostedCreditSourceIds" | "hostedPaymentCredits"
  >;
};

export function runnerAccessTrashRecurringCreditSourceIds(
  host: RunnerAccessTrashPaymentHost,
  accessedCardId: CardInstanceId,
): CardInstanceId[] {
  return [
    ...upgradeTrashRecurringCreditSourceIds(host, accessedCardId),
    ...poltergeistRecurringCreditSourceIds(host, accessedCardId),
  ].sort();
}

export function runnerAccessTrashRecurringCredits(
  host: RunnerAccessTrashPaymentHost,
  accessedCardId: CardInstanceId,
): number {
  return runnerAccessTrashRecurringCreditSourceIds(host, accessedCardId).reduce(
    (sum, cardId) => sum + host.payment.hostedPaymentCredits(cardId),
    0,
  );
}

export function availableRunnerAccessTrashCredits(
  host: RunnerAccessTrashPaymentHost,
  accessedCardId: CardInstanceId,
): number {
  return (
    host.state.runner.credits +
    runnerAccessTrashRecurringCredits(host, accessedCardId)
  );
}

function hasPendingAccessCandidate(
  host: RunnerAccessActionHost,
  run: ActiveRun,
): boolean {
  if (run.breach)
    return run.breach.queue[run.breach.currentIndex]?.status === "pending";
  const server = host.servers.mustServer(run.attackedServerId);
  if (server.id === "rd") return host.state.corp.rd.length > 0;
  if (server.id === "hq") return host.state.corp.hq.length > 0;
  if (server.id === "archives") return host.state.corp.archives.length > 0;
  return server.root.length > 0;
}

function isBetweenBreachAccesses(run: ActiveRun): boolean {
  if (run.accessedCardId || !run.breach) return false;
  const { currentIndex, queue } = run.breach;
  if (queue[currentIndex]?.status !== "pending") return false;
  return queue
    .slice(0, currentIndex)
    .some((entry) => entry.status !== "pending");
}

function isCurrentAccessFromArchives(
  host: RunnerAccessActionHost,
  run: ActiveRun,
): boolean {
  const cardId = run.accessedCardId;
  if (!cardId) return false;
  // An access effect can move its own source to Archives while the queue entry
  // still names the zone it was accessed from.
  const zone = host.cards.cardInstanceFor(cardId).zone;
  if (zone.side === "corp" && zone.zone === "archives") return true;
  const currentEntry = run.breach?.queue[run.breach.currentIndex];
  return (
    currentEntry?.cardInstanceId === cardId && currentEntry.zone === "archives"
  );
}

function upgradeTrashRecurringCreditSourceIds(
  host: RunnerAccessTrashPaymentHost,
  accessedCardId: CardInstanceId,
): CardInstanceId[] {
  const accessedDefinition = host.cards.definitionFor(accessedCardId);
  if (accessedDefinition.type !== "upgrade") return [];
  return [
    ...host.payment.restrictedHostedCreditSourceIds("trash_upgrades", {
      accessedCardId,
    }),
  ].sort();
}

function poltergeistRecurringCreditSourceIds(
  host: RunnerAccessTrashPaymentHost,
  accessedCardId: CardInstanceId,
): CardInstanceId[] {
  const accessedDefinition = host.cards.definitionFor(accessedCardId);
  if (accessedDefinition.type !== "asset") return [];
  return [
    ...host.payment.restrictedHostedCreditSourceIds("trash_nodes", {
      accessedCardId,
    }),
  ].sort();
}
