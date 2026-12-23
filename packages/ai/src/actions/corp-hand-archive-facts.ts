import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import {
  isChoiceSourceOf,
  type AiDecisionInput,
  type LegalAction,
  type VisibleCard,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "./current-legal-action";
import { currentMaintenanceRepairEffectFacts } from "./maintenance-repair-effect-facts";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";

const CORP_HAND_ARCHIVE_MODES = [
  "draw_discard",
  "discard_gain_draw",
  "draw_bottom",
  "rd_reorder_draw",
  "archives_bottom",
  "hq_before_access",
  "access_recovery",
] as const;
export type CorpHandArchiveMode = (typeof CORP_HAND_ARCHIVE_MODES)[number];

export function corpHandArchiveChoiceMode(
  source: string | undefined,
): CorpHandArchiveMode | undefined {
  return CORP_HAND_ARCHIVE_MODES.find((mode) =>
    isChoiceSourceOf(source, `corp_hand_archive.${mode}`),
  );
}

export function isCorpHandArchiveChoiceSource(
  source: string | undefined,
): source is string {
  return corpHandArchiveChoiceMode(source) !== undefined;
}

export function corpHandArchiveFunction(definitionId: number) {
  const abilities = planningCardByDefinitionId(
    definitionId,
  )?.engine.abilities?.filter(
    (a) =>
      a.kind === "activated" &&
      a.timing === "corp_main" &&
      !a.condition &&
      (!a.limit ||
        (a.effects[0]?.kind === "corp_discard_then_gain_draw" &&
          a.limit.kind === "once_per_turn_per_source")) &&
      a.costs.length === 1 &&
      a.costs[0]?.kind === "action" &&
      a.costs[0].amount === 1 &&
      a.effects.length === 1 &&
      [
        "corp_draw_then_discard",
        "corp_discard_then_gain_draw",
        "corp_rd_top_reorder_then_draw",
        "corp_faceup_archives_card_to_rd_bottom",
      ].includes(a.effects[0]!.kind),
  );
  return abilities?.length === 1 ? abilities[0] : undefined;
}
/** An installed HQ safeguard remains a Hand function even if it has no
 * activated main action. Its optional repair can restore the next access window. */
export function corpHqBeforeAccessFunction(definitionId: number) {
  const card = planningCardByDefinitionId(definitionId);
  return card?.side === "corp" && card.engine.maintenance?.repair
    ? card.engine.successfulRunFollowups?.find((followup) =>
        followup.kind === "corp_hq_bottom_then_draw" &&
        followup.timing === "after_successful_run_before_first_access" &&
        followup.server === "hq" && followup.cost.kind === "enter_maintenance",
      )
    : undefined;
}
function corpHandArchiveRepairTarget(definitionId: number) {
  return corpHandArchiveFunction(definitionId) || corpHqBeforeAccessFunction(definitionId);
}
function currentCorpMain(input: AiDecisionInput, action: LegalAction) {
  return (
    input.side === "corp" &&
    input.playerView.activeSide === "corp" &&
    !input.playerView.run &&
    !input.playerView.pendingChoice &&
    input.playerView.timingPoint === "corp_action.main" &&
    actionMatchesCurrentDecision(input, action)
  );
}

/** Current normal rez, with an unconditional installed follow-up function.
 * It quotes no future action ID and grants no draw or archive move itself.
 */
export function currentCorpHandArchiveRez(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (!currentCorpMain(input, action) || action.type !== "rez_card") return;
  const server = input.playerView.servers.find((s) =>
    visibleInstalledRoot(s).some((c) => c.instanceId === action.source),
  );
  const source = visibleInstalledRoot(server).find((c) => c.instanceId === action.source);
  const ability = source?.definitionId
    ? corpHandArchiveFunction(source.definitionId)
    : undefined;
  if (
    !source?.known ||
    !server ||
    !ability ||
    source.rezzed ||
    source.maintenance ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    action.payload?.cardId !== source.instanceId ||
    action.targetRequirements.length ||
    action.choiceRequirements?.length ||
    action.costs.some((cost) =>
      Object.entries(cost).some(
        ([key, value]) =>
          !["credits", "clicks"].includes(key) ||
          !Number.isSafeInteger(value) ||
          Number(value) < 0,
      ),
    )
  )
    return;
  return {
    source,
    serverId: server.id,
    ability,
    cost: {
      credits: action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
      clicks: action.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0),
    },
  };
}
export function currentCorpHandArchiveAbility(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (
    !currentCorpMain(input, action) ||
    action.type !== "activated_card_ability"
  )
    return;
  const source = input.playerView.servers
    .flatMap((s) => visibleInstalledRoot(s))
    .find((c) => c.instanceId === action.source);
  const a = source?.definitionId
    ? corpHandArchiveFunction(source.definitionId)
    : undefined;
  if (
    !source?.known ||
    !source.definitionId ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    !source.rezzed ||
    source.maintenance ||
    !a ||
    action.payload?.cardImplementationAbilityKey !== a.capabilityKey ||
    action.payload.cardImplementationAbilityId !==
      canonicalCapabilityId(source.definitionId, a.capabilityKey) ||
    action.payload.cardImplementationAbilityTiming !== "corp_main" ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== 1 ||
    (action.costs[0].credits ?? 0) !== 0 ||
    Object.keys(action.costs[0]).some((k) => k !== "clicks" && k !== "credits")
  )
    return;
  return {
    source,
    ability: a,
    effect: a.effects[0]!,
    cost: { clicks: 1, credits: 0 },
  };
}
export function currentCorpHandArchiveRestoration(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (!currentCorpMain(input, action)) return;
  const effect = currentMaintenanceRepairEffectFacts(input, action);
  if (effect) {
    const card = effect.targets.find(
      ({ card }) =>
        card.rezzed === true &&
        card.definitionId &&
        corpHandArchiveRepairTarget(card.definitionId),
    )?.card;
    if (!card) return;
    return card.rezzed === true &&
      card.definitionId &&
      corpHandArchiveRepairTarget(card.definitionId)
      ? {
          target: card,
          cost: effect.cost,
          sourceCardInstanceId: effect.sourceCardInstanceId,
          mode: "card_effect" as const,
        }
      : undefined;
  }
  if (
    action.type !== "repair_card" ||
    action.payload?.cardId !== action.source ||
    action.costs.length !== 1 ||
    Object.keys(action.costs[0]!).some((k) => k !== "clicks" && k !== "credits")
  )
    return;
  const server = input.playerView.servers.find((s) =>
      visibleInstalledRoot(s).some((c) => c.instanceId === action.source),
    ),
    target = visibleInstalledRoot(server).find((c) => c.instanceId === action.source),
    repair = target?.definitionId
      ? planningCardByDefinitionId(target.definitionId)?.engine.maintenance
          ?.repair
      : undefined;
  if (
    !target?.known ||
    !target.definitionId ||
    target.owner !== "corp" ||
    target.controller !== "corp" ||
    target.rezzed !== true ||
    target.maintenance !== true ||
    !corpHandArchiveRepairTarget(target.definitionId) ||
    !repair ||
    action.payload.serverId !== server!.id ||
    action.costs[0]!.clicks !== repair.actions ||
    (action.costs[0]!.credits ?? 0) !== repair.credits
  )
    return;
  return {
    target,
    cost: { clicks: repair.actions, credits: repair.credits },
    sourceCardInstanceId: target.instanceId,
    mode: "normal_state_repair" as const,
  };
}
export function corpFaceupNonAgendaArchives(
  input: AiDecisionInput,
): VisibleCard[] {
  return input.playerView.own.heapOrArchives.filter(
    (c) =>
      c.known &&
      c.faceup === true &&
      c.definitionId !== undefined &&
      c.type !== "agenda",
  );
}

export function bindCurrentCorpHandArchiveSemantics(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
) {
  return candidates.map((candidate) => {
    const action = input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    );
    if (!action) return candidate;
    const restoration = currentCorpHandArchiveRestoration(input, action),
      active = currentCorpHandArchiveAbility(input, action);
    if (!restoration && !active) return candidate;
    return {
      ...candidate,
      ...(active
        ? { semanticActionType: "card_ability.trigger" }
        : restoration && action.type === "repair_card"
          ? { semanticActionType: "card_state.repair" }
          : {}),
      primaryProjectionStatus: "projected" as const,
      projectionIssues: [],
      confidence: "high" as const,
      evidence: [
        ...candidate.evidence,
        "Exact current hand/archive function and full Engine payment; strategic need remains hand-owned",
      ],
    };
  });
}
