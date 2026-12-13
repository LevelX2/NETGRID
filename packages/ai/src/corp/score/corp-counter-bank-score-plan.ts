import {
  currentCorpPlaybook,
  shortScoreRequirement,
  termBudget,
} from "../../corp-deck-playbook";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { readCorpAgendaInstallScoreHorizon } from "../../actions/corp-agenda-install-score-horizon";
import { isRemoteServerId } from "@netgrid/shared";
import {
  type AiDecisionInput,
  type VisibleCard,
  type VisibleCorpCounterBankPreparationQuote,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpAmbushSignal } from "../../plans/corp-tactical-plan-contracts";
import { corpSameTurnScoreConversionPaths } from "../../plans/tactical-plan-corp-score-conversion";
import { readCorpActionRiskProjection } from "../defense/corp-action-risk-projection";
import { corpRemoteContestabilityAssessment } from "../defense/corp-remote-contestability";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { finiteNonNegativeIntegerOrResolutionFailure } from "../../runtime/exact-action-cost-facts";
import { corpFundedCentralProtectionReserve } from "../defense/corp-server-protection-reserve";
import { corpSpendConsumesKnownCentralRezReserve } from "../defense/corp-defense-domain-signals";

import { readCorpCounterBankPreparationQuote } from "../../plans/corp-counter-bank-preparation-quote";

export { readCorpCounterBankPreparationQuote } from "../../plans/corp-counter-bank-preparation-quote";

type InstalledCounterBank = {
  card: VisibleCard;
  quote: VisibleCorpCounterBankPreparationQuote;
  serverId: string;
};

/**
 * Builds narrow score-plan projects for Engine-certified counter banks. The
 * source quote proves only the card capability. Every resulting head remains
 * an exact current LegalAction and is revalidated by the normal planner.
 */
export function corpCounterBankScoreProjects(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  currentAmbushes: readonly CorpAmbushSignal[],
): CorpScoreProjectSignal[] {
  if (!isCorpMainActionWindow(input)) return [];

  const installed = installedCounterBanks(input);
  return [
    ...counterBankHandoffProjects(input, candidates, installed),
    ...counterBankLiquidationProjects(
      input,
      candidates,
      installed,
      currentAmbushes,
    ),
    ...counterBankAdvanceProjects(input, candidates, installed),
    ...counterBankInstallProjects(input, candidates, installed),
  ];
}

/**
 * A counter-bank quote means this card must never be treated as an arbitrary
 * one-click HQ-overflow conversion. Its mechanical build and transfer route
 * belongs to the score plan; a separately qualified bluff/decoy proposal may
 * offer the same exact install to the conductor without duplicating those
 * mechanics.
 */
export function isQuotedCorpCounterBankInHq(
  input: AiDecisionInput,
  card: VisibleCard | undefined,
): boolean {
  return (
    card !== undefined &&
    readCorpCounterBankPreparationQuote(input, card, "corp_hq") !== undefined
  );
}

function counterBankInstallProjects(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  installed: readonly InstalledCounterBank[],
): CorpScoreProjectSignal[] {
  if (installed.length > 0) return [];
  const counterTarget = counterBankTargetFromKnownDeck(input);
  if (counterTarget === undefined) return [];
  return input.playerView.own.gripOrHq.flatMap((card) => {
    const quote = readCorpCounterBankPreparationQuote(input, card, "corp_hq");
    if (!quote || !card.definitionId) return [];
    const targets = candidates.flatMap((candidate) => {
      const serverId = exactRootInstallTarget(
        input,
        candidate,
        card.instanceId,
      );
      return serverId
        ? [
            {
              candidate,
              serverId,
              secure: counterBankRemoteIsSecure(input, serverId),
            },
          ]
        : [];
    });
    const hasSecure = targets.some((t) => t.secure);
    return targets.flatMap(({ candidate, serverId, secure }) => {
      if (hasSecure && !secure) return [];
      const target = secure
        ? counterTarget
        : exposedInstallTarget(input, candidate, serverId, card);
      if (target === undefined) return [];
      return [
        counterBankProject({
          projectId: `counter-bank:install:${card.instanceId}:${serverId}`,
          sourceCard: card,
          sourceServerId: serverId,
          quote,
          counterTarget: target,
          actionIds: [candidate.actionId],
          phase: "install_counter_bank",
          evidenceCode: `${secure ? "engine_certified_counter_bank_install_in_secure_remote" : "bounded_exposed_counter_setup"}:${card.instanceId}:${serverId}:target_${target}`,
        }),
      ];
    });
  });
}

// This only justifies looking for a consumer. The actual investment still
// needs the drawn agenda, its horizon and the post-install projection.
export function hasFundedTransferSetup(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  central: number,
) {
  const { own } = input.playerView;
  const book = currentCorpPlaybook(input);
  if (
    !book?.reuseFinancedFort ||
    !book.exposedBankLimit ||
    own.agendaPoints <= 0
  )
    return false;
  const limit = book.exposedBankLimit;
  const funds = termBudget(input, own.credits);
  if (
    !funds.covered ||
    !funds.contracts ||
    funds.creditsAfter < central + limit + 1 ||
    (own.corpFutureFlexibleClicks?.[0] ?? 0) < limit + 1 ||
    counterBankTargetFromKnownDeck(input) !== limit + 1 ||
    installedCounterBanks(input).length
  )
    return false;
  return own.gripOrHq.some((card) => {
    const quote = readCorpCounterBankPreparationQuote(input, card, "corp_hq");
    if (
      !quote ||
      card.rezCost !== 0 ||
      quote.advancementCounters !== 0 ||
      (own.corpFutureFlexibleClicks?.[1] ?? 0) < 2 + quote.transfer.actionCost
    )
      return false;
    return candidates.some((candidate) => {
      if (
        candidate.sourceCardInstanceId !== card.instanceId ||
        exactRootInstallTarget(input, candidate, card.instanceId) !==
          "new_remote"
      )
        return false;
      const action = exactCurrentLegalAction(input, candidate.actionId);
      return (
        !!action &&
        actionMatchesCurrentDecision(input, action) &&
        !action.choiceRequirements?.length &&
        !action.targetRequirements.length &&
        candidate.costProfile.costKnownStatus === "known" &&
        !candidate.costProfile.additionalCosts.length &&
        actionCreditCost(action) === 0 &&
        actionClickCost(action) === 1
      );
    });
  });
}

// Check the actual consumer before asking for a setup projection. With no
// agenda the Engine has no reason to produce an agenda risk projection.
// A future offer is never inferred from this one; the handoff is requoted.
function hasTransferConsumer(input: AiDecisionInput, limit: number) {
  return input.playerView.own.gripOrHq.some(
    (card) =>
      isKnownAgenda(card) &&
      card.advancementRequirement === limit + 1 &&
      canPlanMixedTransfer(input, card.advancementRequirement) &&
      input.legalActions.some((a) => {
        if (
          a.type !== "install_card" ||
          a.source !== card.instanceId ||
          a.payload?.serverId !== "new_remote" ||
          a.payload.cardId !== card.instanceId ||
          a.choiceRequirements?.length ||
          a.targetRequirements.length ||
          a.costs.some((cost) =>
            Object.keys(cost).some((k) => k !== "credits" && k !== "clicks"),
          ) ||
          actionClickCost(a) !== 1 ||
          actionCreditCost(a) !== 0
        )
          return false;
        const horizon = readCorpAgendaInstallScoreHorizon(input, a);
        return (
          horizon?.advancementRequirement === limit + 1 &&
          horizon.nextCorpTurnFlexibleClicks >= limit + 1
        );
      }),
  );
}

// Use the new fort's actual identity and remaining resources. A bank is
// the only exposed card. The agenda never leaves HQ in this preparation.
function exposedInstallTarget(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  serverId: string,
  card: VisibleCard,
) {
  const limit = currentCorpPlaybook(input)?.exposedBankLimit;
  if (
    !limit ||
    serverId !== "new_remote" ||
    input.playerView.own.clicks <= limit ||
    !hasTransferConsumer(input, limit)
  )
    return;
  const action = exactCurrentLegalAction(input, candidate.actionId);
  if (
    !action ||
    candidate.costProfile.costKnownStatus !== "known" ||
    candidate.costProfile.additionalCosts.length ||
    actionClickCost(action) !== 1 ||
    actionCreditCost(action) !== 0
  )
    return;
  const result = readCorpActionRiskProjection(input, action);
  if (!result.complete) return;
  const view = result.projectedView;
  const server = view.servers.find(
    (s) =>
      isRemoteServerId(s.id) &&
      s.root.length === 1 &&
      s.root[0]?.instanceId === card.instanceId,
  );
  const source = server?.root[0];
  if (
    !server ||
    !source ||
    source.definitionId !== card.definitionId ||
    view.own.gripOrHq.length > view.own.maxHandSize
  )
    return;
  const quote = readCorpCounterBankPreparationQuote(
    { playerView: view },
    source,
    "installed_root",
    server.id,
  );
  if (!quote || quote.advancementCounters !== 0) return;
  return exposedBankTarget(
    input,
    { card: source, quote, serverId: server.id },
    view,
  );
}

// A reviewed strategy may invest a bounded number of exposed counters.
// Reserve all remaining deposits, the next upkeep and the final basic advance.
function exposedBankTarget(
  input: AiDecisionInput,
  bank: InstalledCounterBank,
  view: Pick<
    AiDecisionInput["playerView"],
    "own" | "servers"
  > = input.playerView,
) {
  const limit = currentCorpPlaybook(input)?.exposedBankLimit;
  const { own, servers } = view;
  if (
    !limit ||
    !isRemoteServerId(bank.serverId) ||
    !bank.quote.advanceableBeforeRez ||
    (!bank.card.rezzed && bank.card.rezCost !== 0) ||
    (own.corpFutureFlexibleClicks?.[0] ?? 0) <
      2 + bank.quote.transfer.actionCost ||
    own.stackOrRdCount <= 1 ||
    !own.gripOrHq.some(
      (c) =>
        isKnownAgenda(c) &&
        c.advancementRequirement === limit + 1 &&
        canPlanMixedTransfer(input, c.advancementRequirement),
    ) ||
    servers.some(
      (s) =>
        s.id !== bank.serverId &&
        s.root.some(
          (c) => c.counterBankPreparationQuote && c.advancementCounters,
        ),
    )
  )
    return;
  const stillNeeded = Math.max(0, limit - bank.quote.advancementCounters);
  const available = own.credits - stillNeeded;
  if (available < 0 || own.clicks < stillNeeded) return;
  const budget = termBudget(input, available);
  if (
    budget.covered &&
    budget.creditsAfter >= 1 + corpFundedCentralProtectionReserve(input)
  )
    return limit;
}

function counterBankAdvanceProjects(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  installed: readonly InstalledCounterBank[],
): CorpScoreProjectSignal[] {
  const counterTarget = counterBankTargetFromKnownDeck(input);
  if (counterTarget === undefined) return [];
  return installed.flatMap((bank) => {
    const { card, quote, serverId } = bank;
    const secure = counterBankRemoteIsSecure(input, serverId);
    const target = secure ? counterTarget : exposedBankTarget(input, bank);
    if (target === undefined || quote.advancementCounters >= target) {
      return [];
    }
    if (!secure && !hasTransferConsumer(input, target)) return [];
    const advance = candidates.find(
      (candidate) =>
        candidate.semanticActionType === "score.advance_card" &&
        candidate.actionType === "advance_card" &&
        candidate.sourceCardInstanceId === card.instanceId &&
        candidate.sourceDefinitionId === card.definitionId,
    );
    if (!advance) return [];
    const action = exactCurrentLegalAction(input, advance.actionId);
    if (action?.type !== "advance_card" || action.source !== card.instanceId)
      return [];
    const advanceCredits = finiteNonNegativeIntegerOrResolutionFailure(
      input,
      advance.costProfile.creditCost,
      `Bind counter-bank preparation ${advance.actionId} to its current credit cost.`,
    );
    const advanceClicks = finiteNonNegativeIntegerOrResolutionFailure(
      input,
      advance.costProfile.clickCost,
      `Bind counter-bank preparation ${advance.actionId} to its current click cost.`,
    );
    const creditsAfterAdvance = input.playerView.own.credits - advanceCredits;
    // Defense may liquidate a counter to fund current protection. This future
    // investment must not spend that funded reserve buying the counter back.
    // Exact current agenda conversions retain their separate admission proof.
    if (
      creditsAfterAdvance < corpFundedCentralProtectionReserve(input) ||
      corpSpendConsumesKnownCentralRezReserve(
        input,
        undefined,
        creditsAfterAdvance,
        input.playerView.own.clicks - advanceClicks,
        { kind: "funded_terminal_score_admission" },
      )
    )
      return [];
    return [
      counterBankProject({
        projectId: `counter-bank:build:${card.instanceId}:${serverId}`,
        sourceCard: card,
        sourceServerId: serverId,
        quote,
        counterTarget: target,
        actionIds: [advance.actionId],
        phase: "advance_counter_bank",
        evidenceCode: `${secure ? "engine_certified_counter_bank_build_in_secure_remote" : "bounded_exposed_counter_investment"}:${card.instanceId}:${serverId}:${quote.advancementCounters}/${target}`,
      }),
    ];
  });
}

function counterBankHandoffProjects(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  installed: readonly InstalledCounterBank[],
): CorpScoreProjectSignal[] {
  return [
    ...installed.flatMap((bank) =>
      counterBankAgendaInstallProjects(input, candidates, bank),
    ),
    ...installed.flatMap((bank) =>
      counterBankHandoffRezProjects(input, candidates, bank),
    ),
  ];
}

// A mixed transfer is the short-agenda route in the fast-advance
// strategy. Keep the existing complete-transfer and cashout plans intact.
function canPlanMixedTransfer(
  input: AiDecisionInput,
  requirement: number | undefined,
) {
  return (
    shortScoreRequirement(requirement) &&
    currentCorpPlaybook(input)?.banking === true
  );
}

function counterBankAgendaInstallProjects(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  bank: InstalledCounterBank,
): CorpScoreProjectSignal[] {
  // This handoff finishes before another Runner window. Bank safety is an
  // investment prerequisite, not a prerequisite for consuming funded counters.
  const existingTargets = counterBankInstalledScoreTargets(input, bank);
  return input.playerView.own.gripOrHq.flatMap((agenda) => {
    const requirement = agendaAdvancementRequirement(agenda);
    if (
      !isKnownAgenda(agenda) ||
      requirement === undefined ||
      (bank.quote.advancementCounters < requirement &&
        !canPlanMixedTransfer(input, requirement)) ||
      bank.quote.advancementCounters <
        Math.max(bank.quote.transfer.minimumSourceCounters, requirement - 1)
    ) {
      return [];
    }
    const agendaPoints = agenda.agendaPoints ?? 0;
    const terminalScore =
      input.playerView.own.agendaPoints + agendaPoints >=
      input.playerView.agendaPointsToWin;
    // Finish an exposed consumer before admitting another claim on the same
    // bank. A new immediate game win may dominate a nonterminal continuation.
    if (
      existingTargets.length > 0 &&
      (!terminalScore || existingTargets.some((target) => target.terminalScore))
    )
      return [];
    return candidates.flatMap((candidate) => {
      const targetServerId = exactRootInstallTarget(
        input,
        candidate,
        agenda.instanceId,
      );
      if (
        !targetServerId ||
        targetServerId === bank.serverId ||
        rootInstallReplacesCounterBank(input, candidate, bank)
      ) {
        return [];
      }
      const installAction = exactCurrentLegalAction(input, candidate.actionId);
      if (!installAction) return [];
      const rezAction = bank.card.rezzed
        ? undefined
        : exactCounterBankRezAction(input, bank.card.instanceId);
      if (!bank.card.rezzed && !rezAction) return [];
      const remainingAdvance = Math.max(
        0,
        requirement - bank.quote.advancementCounters,
      );
      if (remainingAdvance > 0) {
        const horizon = readCorpAgendaInstallScoreHorizon(input, installAction);
        if (
          !horizon ||
          horizon.advancementRequirement !== requirement ||
          horizon.maximumCurrentTurnAdvances < remainingAdvance
        )
          return [];
      }
      const requiredCredits =
        remainingAdvance +
        legalActionCost(installAction, "credits") +
        (rezAction ? legalActionCost(rezAction, "credits") : 0);
      const requiredClicks =
        remainingAdvance +
        legalActionCost(installAction, "clicks") +
        (rezAction ? actionClickCost(rezAction) : 0) +
        bank.quote.transfer.actionCost;
      if (
        input.playerView.own.credits < requiredCredits ||
        input.playerView.own.clicks < requiredClicks
      ) {
        return [];
      }
      return [
        {
          ...counterBankProject({
            projectId: `counter-bank:handoff:${bank.card.instanceId}:${agenda.instanceId}:${bank.serverId}:${targetServerId}`,
            sourceCard: bank.card,
            sourceServerId: bank.serverId,
            quote: bank.quote,
            counterTarget: requirement,
            actionIds: [candidate.actionId],
            phase: "install_agenda_from_counter_bank",
            evidenceCode: `engine_certified_counter_bank_cross_remote_handoff:${bank.card.instanceId}:${agenda.instanceId}:${bank.serverId}:${targetServerId}`,
          }),
          agendaDefinitionId: agenda.definitionId,
          agendaPoints,
          agendaInstanceId: agenda.instanceId,
          serverId: targetServerId,
          sameTurnCloseout: true,
          terminalScore,
        },
      ];
    });
  });
}

function counterBankHandoffRezProjects(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  bank: InstalledCounterBank,
): CorpScoreProjectSignal[] {
  if (bank.card.rezzed) return [];
  const rezAction = exactCounterBankRezAction(input, bank.card.instanceId);
  if (!rezAction) return [];
  const rez = candidates.find(
    (candidate) =>
      candidate.actionId === rezAction.actionId &&
      candidate.semanticActionType === "corp_window.rez" &&
      candidate.sourceCardInstanceId === bank.card.instanceId &&
      candidate.sourceDefinitionId === bank.card.definitionId,
  );
  if (!rez || input.playerView.own.clicks < bank.quote.transfer.actionCost)
    return [];
  return counterBankInstalledScoreTargets(input, bank).map(
    ({ agenda, serverId: targetServerId, remaining, terminalScore }) => ({
      ...counterBankProject({
        projectId: `counter-bank:rez-handoff:${bank.card.instanceId}:${agenda.instanceId}:${bank.serverId}:${targetServerId}`,
        sourceCard: bank.card,
        sourceServerId: bank.serverId,
        quote: bank.quote,
        counterTarget: remaining,
        actionIds: [rez.actionId],
        phase: "rez_counter_bank_for_handoff",
        evidenceCode: `engine_certified_counter_bank_rez_for_cross_remote_handoff:${bank.card.instanceId}:${agenda.instanceId}:${bank.serverId}:${targetServerId}`,
      }),
      agendaDefinitionId: agenda.definitionId,
      agendaPoints: agenda.agendaPoints ?? 0,
      agendaInstanceId: agenda.instanceId,
      serverId: targetServerId,
      sameTurnCloseout: true,
      terminalScore,
    }),
  );
}

function canCompleteWithOneAdvance(
  input: AiDecisionInput,
  bank: InstalledCounterBank,
  card: VisibleCard,
) {
  if (
    bank.quote.advancementCounters < bank.quote.transfer.minimumSourceCounters
  )
    return false;
  const rez = bank.card.rezzed
    ? undefined
    : exactCounterBankRezAction(input, bank.card.instanceId);
  if (!bank.card.rezzed && !rez) return false;
  const advance = input.legalActions.find(
    (a) =>
      a.type === "advance_card" &&
      a.source === card.instanceId &&
      actionMatchesCurrentDecision(input, a),
  );
  if (!advance) return false;
  return (
    input.playerView.own.clicks >=
      bank.quote.transfer.actionCost +
        actionClickCost(advance) +
        (rez ? actionClickCost(rez) : 0) &&
    input.playerView.own.credits >=
      actionCreditCost(advance) + (rez ? actionCreditCost(rez) : 0)
  );
}

function counterBankInstalledScoreTargets(
  input: AiDecisionInput,
  bank: InstalledCounterBank,
) {
  return input.playerView.servers
    .filter(
      (server) => isRemoteServerId(server.id) && server.id !== bank.serverId,
    )
    .flatMap((server) =>
      server.root.flatMap((card) => {
        const requirement = agendaAdvancementRequirement(card);
        const remaining =
          requirement === undefined
            ? undefined
            : Math.max(0, requirement - (card.advancementCounters ?? 0));
        return isKnownAgenda(card) &&
          remaining !== undefined &&
          remaining > 0 &&
          (bank.quote.advancementCounters >= remaining ||
            (bank.quote.advancementCounters === remaining - 1 &&
              canPlanMixedTransfer(input, requirement) &&
              canCompleteWithOneAdvance(input, bank, card)))
          ? [
              {
                agenda: card,
                serverId: server.id,
                remaining,
                terminalScore:
                  input.playerView.own.agendaPoints +
                    (card.agendaPoints ?? 0) >=
                  input.playerView.agendaPointsToWin,
              },
            ]
          : [];
      }),
    )
    .sort((left, right) => left.serverId.localeCompare(right.serverId));
}

function counterBankLiquidationProjects(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  installed: readonly InstalledCounterBank[],
  currentAmbushes: readonly CorpAmbushSignal[],
): CorpScoreProjectSignal[] {
  return installed.flatMap((bank) => {
    if (
      bank.quote.advancementCounters <
        bank.quote.cashout.advancementCounterCost ||
      counterBankRemoteIsSecure(input, bank.serverId) ||
      exposedBankTarget(input, bank) !== undefined ||
      (bank.card.rezzed !== true &&
        currentAmbushes.some(
          (ambush) =>
            ambush.patternKind === "score_decoy" &&
            ambush.sourceInstanceId === bank.card.instanceId &&
            ambush.serverId === bank.serverId,
        )) ||
      counterBankHasCurrentScoreHandoff(input, bank.card.instanceId)
    ) {
      return [];
    }
    const cashout = candidates.find(
      (candidate) =>
        candidate.semanticActionType === "economy.gain_credit" &&
        candidate.sourceCardInstanceId === bank.card.instanceId &&
        candidate.sourceDefinitionId === bank.card.definitionId &&
        candidate.actionType === "activated_card_ability" &&
        exactCounterBankCashoutAction(
          input,
          candidate.actionId,
          bank.card.instanceId,
        ),
    );
    if (cashout) {
      return [
        counterBankProject({
          projectId: `counter-bank:liquidate:${bank.card.instanceId}:${bank.serverId}`,
          sourceCard: bank.card,
          sourceServerId: bank.serverId,
          quote: bank.quote,
          counterTarget: 0,
          actionIds: [cashout.actionId],
          phase: "liquidate_counter_bank",
          deadlinePressure: true,
          evidenceCode: `engine_certified_counter_bank_liquidation_after_remote_safety_lost:${bank.card.instanceId}:${bank.serverId}`,
        }),
      ];
    }
    if (bank.card.rezzed) return [];
    const rez = candidates.find(
      (candidate) =>
        candidate.semanticActionType === "corp_window.rez" &&
        candidate.sourceCardInstanceId === bank.card.instanceId &&
        candidate.sourceDefinitionId === bank.card.definitionId,
    );
    return rez
      ? [
          counterBankProject({
            projectId: `counter-bank:rez-liquidation:${bank.card.instanceId}:${bank.serverId}`,
            sourceCard: bank.card,
            sourceServerId: bank.serverId,
            quote: bank.quote,
            counterTarget: 0,
            actionIds: [rez.actionId],
            phase: "rez_counter_bank_for_liquidation",
            deadlinePressure: true,
            evidenceCode: `engine_certified_counter_bank_rez_for_liquidation_after_remote_safety_lost:${bank.card.instanceId}:${bank.serverId}`,
          }),
        ]
      : [];
  });
}

function counterBankProject(params: {
  projectId: string;
  sourceCard: VisibleCard;
  sourceServerId: string;
  quote: VisibleCorpCounterBankPreparationQuote;
  counterTarget: number;
  actionIds: string[];
  phase: CorpScoreProjectSignal["phase"];
  deadlinePressure?: boolean;
  evidenceCode: string;
}): CorpScoreProjectSignal {
  const definitionId = params.sourceCard.definitionId;
  if (!definitionId) throw new Error("Counter-bank source must be known.");
  return {
    projectId: params.projectId,
    agendaPoints: 0,
    actionIds: params.actionIds,
    phase: params.phase,
    sameTurnCloseout: false,
    ...(params.deadlinePressure ? { deadlinePressure: true } : {}),
    counterBank: {
      sourceCardInstanceId: params.sourceCard.instanceId,
      sourceDefinitionId: definitionId,
      serverId: params.sourceServerId,
      advancementCounters: params.quote.advancementCounters,
      counterTarget: params.counterTarget,
      quoteStateVersion: params.quote.expiresAtStateVersion,
    },
    terminalScore: false,
    feasible: true,
    evidenceCode: params.evidenceCode,
  };
}

function installedCounterBanks(input: AiDecisionInput): InstalledCounterBank[] {
  return input.playerView.servers.flatMap((server) =>
    server.root.flatMap((card) => {
      const quote = readCorpCounterBankPreparationQuote(
        input,
        card,
        "installed_root",
        server.id,
      );
      return quote ? [{ card, quote, serverId: server.id }] : [];
    }),
  );
}

/** Keep a prepared bank while its investment still has a funded purpose. */
export function corpCounterBankInvestmentSourceIds(
  input: AiDecisionInput,
): ReadonlySet<string> {
  if (counterBankTargetFromKnownDeck(input) === undefined) return new Set();
  return new Set(
    installedCounterBanks(input)
      .filter(
        (bank) =>
          counterBankRemoteIsSecure(input, bank.serverId) ||
          exposedBankTarget(input, bank) !== undefined,
      )
      .map(({ card }) => card.instanceId),
  );
}

// A search can use an already prepared bank. Budget for every agenda in
// the list, but never promise a future installation before seeing the draw.
export function hasPreparedTransferForSearch(input: AiDecisionInput) {
  const requirements = deckAgendaRequirements(input);
  if (!requirements.length) return false;
  const target = Math.max(...requirements);
  return installedCounterBanks(input).some(({ card, quote, serverId }) => {
    if (
      quote.advancementCounters <
        Math.max(target, quote.transfer.minimumSourceCounters) ||
      input.playerView.own.clicks < 2 + quote.transfer.actionCost ||
      !counterBankRemoteIsSecure(input, serverId)
    )
      return false;
    if (card.rezzed) return true;
    const rez = exactCounterBankRezAction(input, card.instanceId);
    return (
      !!rez &&
      actionCreditCost(rez) === 0 &&
      actionClickCost(rez) === 0 &&
      !rez.choiceRequirements?.length &&
      !rez.targetRequirements.length &&
      rez.costs.every((cost) =>
        Object.keys(cost).every((key) => key === "credits" || key === "clicks"),
      )
    );
  });
}

function deckAgendaRequirements(input: AiDecisionInput) {
  return (
    (input as AiDecisionInputWithDeckCapabilities).ownDeckSnapshot?.cards ?? []
  ).flatMap((entry) => {
    if (entry.quantity <= 0) return [];
    const definition = planningCardFactsByDefinitionId(entry.cardId);
    const requirement = definition?.advancementRequirement;
    return definition?.side === "corp" &&
      definition.type === "agenda" &&
      typeof requirement === "number" &&
      Number.isSafeInteger(requirement) &&
      requirement > 0
      ? [requirement]
      : [];
  });
}

function counterBankTargetFromKnownDeck(
  input: AiDecisionInput,
): number | undefined {
  const visibleHqRequirements = input.playerView.own.gripOrHq
    .map(agendaAdvancementRequirement)
    .filter((value): value is number => value !== undefined);
  const requirements =
    visibleHqRequirements.length > 0
      ? visibleHqRequirements
      : deckAgendaRequirements(input);
  return requirements.length > 0 ? Math.min(...requirements) : undefined;
}

function counterBankRemoteIsSecure(
  input: AiDecisionInput,
  serverId: string,
): boolean {
  if (!isRemoteServerId(serverId)) return false;
  const assessment = corpRemoteContestabilityAssessment(input, serverId);
  return (
    assessment !== undefined &&
    assessment.assessedKnownIceCount > 0 &&
    assessment.contestable === false &&
    assessment.canReachAccess === false
  );
}

function counterBankHasCurrentScoreHandoff(
  input: AiDecisionInput,
  sourceCardId: string,
): boolean {
  return corpSameTurnScoreConversionPaths(input).some(
    (path) => (path.reservedAdvancementCounters[sourceCardId] ?? 0) > 0,
  );
}

function exactRootInstallTarget(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  sourceCardId: string,
): string | undefined {
  const action = exactCurrentLegalAction(input, candidate.actionId);
  const serverId = action?.payload?.serverId;
  return candidate.semanticActionType === "install.card" &&
    candidate.sourceCardInstanceId === sourceCardId &&
    action?.type === "install_card" &&
    action.source === sourceCardId &&
    action.payload?.cardId === sourceCardId &&
    action.payload?.placement === "root" &&
    typeof serverId === "string" &&
    (serverId === "new_remote" ||
      input.playerView.servers.some((server) => server.id === serverId))
    ? serverId
    : undefined;
}

function rootInstallReplacesCounterBank(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  bank: InstalledCounterBank,
): boolean {
  const action = exactCurrentLegalAction(input, candidate.actionId);
  return (
    action?.payload?.serverId === bank.serverId &&
    action.payload?.rootReplacement === "asset_to_agenda"
  );
}

function exactCounterBankRezAction(
  input: AiDecisionInput,
  sourceCardId: string,
) {
  return input.legalActions.find(
    (action) =>
      action.side === "corp" &&
      action.type === "rez_card" &&
      action.source === sourceCardId &&
      action.payload?.cardId === sourceCardId &&
      actionMatchesCurrentDecision(input, action),
  );
}

function exactCounterBankCashoutAction(
  input: AiDecisionInput,
  actionId: string,
  sourceCardId: string,
): boolean {
  const action = exactCurrentLegalAction(input, actionId);
  return (
    action?.side === "corp" &&
    action.type === "activated_card_ability" &&
    action.source === sourceCardId &&
    action.payload?.cardId === sourceCardId &&
    action.payload?.cardImplementationAdvancementCounterCost === 1 &&
    action.payload?.gainCreditsAmount === 1
  );
}

function exactCurrentLegalAction(input: AiDecisionInput, actionId: string) {
  return input.legalActions.find(
    (action) =>
      action.actionId === actionId &&
      action.side === "corp" &&
      action.expiresAtStateVersion === input.playerView.stateVersion &&
      action.timingPoint === input.playerView.timingPoint,
  );
}

function legalActionCost(
  action: NonNullable<ReturnType<typeof exactCurrentLegalAction>>,
  resource: "credits" | "clicks",
): number {
  return action.costs.reduce(
    (sum, cost) => sum + Math.max(0, cost[resource] ?? 0),
    0,
  );
}

function isKnownAgenda(
  card: VisibleCard,
): card is VisibleCard & { definitionId: number } {
  return (
    card.known === true &&
    card.type === "agenda" &&
    typeof card.definitionId === "number" &&
    card.definitionId > 0
  );
}

function agendaAdvancementRequirement(card: VisibleCard): number | undefined {
  if (!isKnownAgenda(card)) return undefined;
  const requirement =
    card.advancementRequirement ??
    (card.definitionId
      ? planningCardFactsByDefinitionId(card.definitionId)
          ?.advancementRequirement
      : undefined);
  return typeof requirement === "number" &&
    Number.isSafeInteger(requirement) &&
    requirement > 0
    ? requirement
    : undefined;
}

function isCorpMainActionWindow(input: AiDecisionInput): boolean {
  return (
    input.side === "corp" &&
    input.playerView.activeSide === "corp" &&
    input.playerView.timingPoint === "corp_action.main"
  );
}
