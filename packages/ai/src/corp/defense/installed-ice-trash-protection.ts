import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
} from "../../runtime/plan-bound-choice-contract";

const ATTEMPT = "corp.installed_ice_trash_protection";
const RECOVERY = "corp.installed_archives_recovery:";

function currentUtility(definitionId: number | undefined) {
  if (definitionId === undefined) return;
  const utility = planningCardByDefinitionId(definitionId)?.engine.corpUtility;
  return utility?.kind === "corp_archives_to_hq" ? utility : undefined;
}

function sourceBoardRow(input: AiDecisionInput, id: string | undefined) {
  for (const server of input.playerView.servers) {
    const source = (
      server.id === "archives"
        ? (server.archivesInstalledRoot ?? [])
        : server.root
    ).find((c) => c.instanceId === id && c.known && c.maintenance !== true);
    if (source) return { source, server };
  }
}

function reactionChoice(
  input: AiDecisionInput,
  choice: PendingChoice,
  action: LegalAction,
) {
  const view = input.playerView;
  const options = choice.options.filter((o) => o.selectable !== false);
  const decline = options.find(
    (o) => o.id === "decline" && o.value === "decline",
  );
  const bound = options
    .filter((o) => o !== decline)
    .map((o) => {
      const q = o.metadata;
      const sourceId = q?.sourceCardInstanceId;
      const source = sourceBoardRow(input, sourceId)?.source;
      const server = view.servers.find((s) => s.id === q?.targetServerId);
      const target =
        q?.targetIcePosition === 0
          ? view.run?.encounteredIce
          : server?.ice[(q?.targetIcePosition ?? 0) - 1];
      const utility = currentUtility(
        source?.definitionId,
      )?.installedIceTrashProtection;
      const rez = q?.optionKind === "rez_installed_ice_protector";
      if (
        !q ||
        !source ||
        !sourceId ||
        !server ||
        !target ||
        !utility ||
        (!rez && q.optionKind !== "prevent_installed_ice_trash") ||
        o.id !== `${rez ? "rez" : "prevent"}:${sourceId}` ||
        o.value !== o.id ||
        source.definitionId !== q.sourceDefinitionId ||
        target.instanceId !== q.targetCardInstanceId ||
        target.definitionId !== q.targetDefinitionId ||
        rez === source.rezzed ||
        typeof q.amount !== "number" ||
        typeof q.creditAmount !== "number" ||
        q.secondaryAmount !== utility.credits ||
        (!rez && q.amount !== utility.credits)
      )
        throw unresolvedChoiceFailure(
          input,
          action,
          "Bind ICE protection to the current priced Corp source and exact installed target slot.",
        );
      const edges = server.ice.length;
      const protectsAgenda =
        (server.id === "hq" &&
          view.own.gripOrHq.some((c) => c.type === "agenda")) ||
        server.root.some((c) => c.known && c.type === "agenda");
      const critical =
        (protectsAgenda || server.id === "rd" || server.id === "hq") &&
        edges <= 1;
      const value =
        (target.rezCost ?? 0) + (critical ? 2 : 0) + (target.rezzed ? 1 : 0);
      const total = rez ? q.amount + q.secondaryAmount : q.amount;
      return {
        option: o,
        source,
        server,
        total,
        value,
        funded: q.targetIcePosition !== 0 && q.creditAmount >= total,
      };
    });
  if (!decline || !bound.length)
    throw unresolvedChoiceFailure(
      input,
      action,
      "Require a pass and an actionable installed-ICE response.",
    );
  const preferred = bound
    .filter((o) => o.funded && o.value > o.total)
    .sort(
      (a, b) =>
        a.total - b.total ||
        b.value - a.value ||
        a.option.id.localeCompare(b.option.id),
    )[0];
  return {
    selected: preferred?.option ?? decline,
    serverId: bound[0]!.server.id,
    sourceDefinitionId: preferred?.source.definitionId,
  };
}

function recoverySource(input: AiDecisionInput, choice: PendingChoice) {
  if (!choice.source.startsWith(RECOVERY)) return;
  const [id, version] = choice.source.slice(RECOVERY.length).split(":");
  if (Number(version) !== input.playerView.stateVersion) return;
  const row = sourceBoardRow(input, id);
  const utility = currentUtility(row?.source.definitionId);
  return row && utility?.activatedRecovery && utility.filter
    ? { ...row, filter: utility.filter.cardType }
    : undefined;
}

function defenseCardValue(
  card: VisibleCard,
  type: "ice" | "upgrade",
  remainingCredits: number,
) {
  if (
    !card.known ||
    card.type !== type ||
    typeof card.rezCost !== "number" ||
    card.rezCost > remainingCredits
  )
    return -1;
  const engine =
    card.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(card.definitionId)?.engine;
  if (!engine) return -1;
  if (type === "ice")
    return 2 + Math.min(card.rezCost, 5) + Number((card.strength ?? 0) >= 3);
  const enablesDefense = !!(
    engine.modifiers?.length ||
    engine.runEncounterInterventions?.length ||
    engine.corpIceReserve ||
    engine.maintenance?.accessProtection ||
    engine.corpUtility?.kind === "run_start_tax"
  );
  return enablesDefense ? 4 : 1;
}

export function corpIceProtectionAndRecoverySignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal[] {
  if (input.side !== "corp") return [];
  const view = input.playerView;
  const choice = view.pendingChoice;
  if (choice) {
    const action = exactCurrentChoiceAction(input, choice);
    if (
      !action ||
      !candidates.some(
        (c) =>
          c.actionId === action.actionId &&
          c.semanticActionType === "choice.resolve",
      )
    )
      return [];
    const recovery = recoverySource(input, choice);
    if (choice.source !== ATTEMPT && !recovery) return [];
    const result = recovery
      ? (() => {
          const options = choice.options
            .filter((o) => o.selectable !== false)
            .map((o) => {
              const card = view.own.heapOrArchives.find(
                (c) =>
                  c.instanceId === o.value &&
                  c.known &&
                  c.type === recovery.filter,
              );
              if (!card)
                throw unresolvedChoiceFailure(
                  input,
                  action,
                  "Bind every recovery candidate to an eligible own Archive card.",
                );
              return {
                option: o,
                score: defenseCardValue(
                  card,
                  recovery.filter,
                  view.own.credits,
                ),
              };
            })
            .sort(
              (a, b) =>
                b.score - a.score || a.option.id.localeCompare(b.option.id),
            );
          return {
            selected: options[0]?.option,
            serverId: recovery.server.id,
            sourceDefinitionId: recovery.source.definitionId,
          };
        })()
      : reactionChoice(input, choice, action);
    if (!result.selected)
      throw unresolvedChoiceFailure(
        input,
        action,
        "Expected a legal current defense option.",
      );
    return [
      {
        kind: "generic",
        phase: "resolve_ice_protection_or_recovery",
        defenseId: `ice-protection-or-recovery:${choice.choiceId}`,
        serverId: result.serverId,
        sourceDefinitionIds:
          result.sourceDefinitionId === undefined
            ? []
            : [result.sourceDefinitionId],
        actionIds: [action.actionId],
        value: 1000,
        urgent: true,
        evidenceCode: `corp_ice_protection_or_recovery:${result.selected.id === "decline" ? "decline" : recovery ? "recover" : result.selected.metadata?.optionKind}`,
        choiceResolution: {
          kind: "ice_protection_or_recovery",
          choiceId: choice.choiceId,
          sourceStateVersion: view.stateVersion,
          selectedOptionId: result.selected.id,
        },
      },
    ];
  }
  if (view.timingPoint !== "corp_action.main" || (view.own.clicks ?? 0) < 2)
    return [];
  return input.legalActions.flatMap((action) => {
    if (
      action.payload?.installedArchivesRecovery !== true ||
      !candidates.some((c) => c.actionId === action.actionId)
    )
      return [];
    const row = sourceBoardRow(input, action.source);
    const utility = currentUtility(row?.source.definitionId);
    const rule = utility?.activatedRecovery;
    if (
      !row ||
      row.source.definitionId === undefined ||
      !row.source.rezzed ||
      !rule ||
      !utility?.filter ||
      action.payload.installedArchivesRecoveryTargetType !==
        utility.filter.cardType ||
      action.expiresAtStateVersion !== view.stateVersion ||
      action.costs.length !== 1 ||
      action.costs[0]?.credits !== rule.credits ||
      action.costs[0]?.clicks !== rule.actions
    )
      return [];
    const type = utility.filter.cardType;
    if (
      view.own.gripOrHq.some(
        (c) => defenseCardValue(c, type, view.own.credits) > 0,
      )
    )
      return [];
    const target =
      view.servers.find((s) => s.id === "hq" && s.ice.length === 0) ??
      view.servers.find(
        (s) =>
          s.root.some((c) => c.known && c.type === "agenda") &&
          s.ice.length <= 1,
      );
    if (
      !target ||
      (type === "upgrade" &&
        target.id === "hq" &&
        !view.own.gripOrHq.some((c) => c.type === "agenda"))
    )
      return [];
    const value = Math.max(
      0,
      ...view.own.heapOrArchives.map((c) =>
        defenseCardValue(c, type, view.own.credits - rule.credits),
      ),
    );
    if (value < 2 || (view.own.clicks ?? 0) <= rule.actions) return [];
    return [
      {
        kind: "generic",
        phase: "recover_defense_card_from_archives",
        defenseId: `defense-recovery:${action.actionId}`,
        serverId: target.id,
        sourceDefinitionIds: [row.source.definitionId],
        actionIds: [action.actionId],
        value: 40 + value,
        urgent: true,
        evidenceCode: `corp_archives_recovery_funded_${type}`,
      },
    ];
  });
}

export function isCorpIceProtectionOrRecoveryChoice(
  input: AiDecisionInput,
  choice: PendingChoice,
) {
  return (
    input.side === "corp" &&
    (choice.source === ATTEMPT || recoverySource(input, choice) !== undefined)
  );
}

export function boundCorpIceProtectionOrRecoveryOption(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  portfolio: ResidentPlanPortfolio | undefined,
) {
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.defend_servers" &&
      i.executionState === "executor",
  );
  const moduleState = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const signal =
    moduleState?.kind === "defense" &&
    moduleState.signals?.find(
      (s) =>
        s.kind === "generic" &&
        s.phase === "resolve_ice_protection_or_recovery" &&
        s.actionIds?.length === 1 &&
        s.actionIds[0] === action.actionId,
    );
  const bound = signal && signal.choiceResolution;
  if (
    !bound ||
    bound.kind !== "ice_protection_or_recovery" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    bound.sourceStateVersion !== portfolio.stateVersion ||
    bound.choiceId !== choice.choiceId ||
    exactCurrentChoiceAction(input, choice) !== action ||
    !choice.options.some(
      (o) => o.id === bound.selectedOptionId && o.selectable !== false,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Transfer the exact installed ICE defense choice from the current Defense executor.",
    );
  return [bound.selectedOptionId];
}
