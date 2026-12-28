import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { createAiHintsByCard, RUNTIME_CARDS } from "../ai-hints";
import {
  getStructuredRemoteRoleForCard,
  remoteRoleIsNonScoringProtectionKind,
  remoteRoleIsScoringProtectionKind,
} from "../remote-role-ontology-consumer";
import { cardRolesForId } from "../runtime/card-role-lookup";
import { rolesMatch } from "../role-match";
import { projectRemoteRootValue } from "../access/remote-root-value-projection";

export type RemoteTrashRole =
  | "economy"
  | "score_acceleration"
  | "scoring_protection"
  | "run_tax"
  | "remote_capacity"
  | "tag_punish"
  | "ambush"
  | "low_value"
  | "unknown";

const REMOTE_TRASH_ROLE_AI_HINTS = createAiHintsByCard();
const BBS_WHISPERING_CAMPAIGN_DEFINITION_ID =
  521;

export function remoteTrashRoleForVisibleCard(
  card: VisibleCard,
): RemoteTrashRole {
  if (!card.known) return "unknown";
  const structuredRole = getStructuredRemoteRoleForCard(card.definitionId);
  if (structuredRole) {
    if (structuredRole.kind === "remote_capacity") return "remote_capacity";
    if (structuredRole.kind === "score_acceleration")
      return "score_acceleration";
    if (structuredRole.kind === "asset_economy") return "economy";
    if (structuredRole.kind === "tag_punish_asset") return "tag_punish";
    if (structuredRole.kind === "bait" || structuredRole.kind === "ambush")
      return "ambush";
    if (
      structuredRole.kind === "run_tax" ||
      structuredRole.kind === "tax_fort" ||
      structuredRole.kind === "ice_modifier"
    )
      return "run_tax";
    if (
      remoteRoleIsScoringProtectionKind(structuredRole.kind) &&
      !remoteRoleIsNonScoringProtectionKind(structuredRole.kind)
    )
      return "scoring_protection";
  }
  const hint = card.definitionId
    ? REMOTE_TRASH_ROLE_AI_HINTS.get(card.definitionId)
    : undefined;
  const structuredValue = remoteVisibleRootValue(card, hint);
  if (
    structuredValue?.kind === "finite_economy_pool" ||
    structuredValue?.kind === "recurring_economy"
  ) {
    return "economy";
  }
  const roles = cardRolesForId(card.definitionId, REMOTE_TRASH_ROLE_AI_HINTS);
  const runtimeDefinition = card.definitionId
    ? RUNTIME_CARDS[card.definitionId]
    : undefined;
  const demoDefinition = card.definitionId
    ? planningCardFactsByDefinitionId(card.definitionId)
    : undefined;
  const mechanics = [
    ...("mechanics" in (runtimeDefinition ?? {})
      ? ((runtimeDefinition as { mechanics?: string[] } | undefined)
          ?.mechanics ?? [])
      : []),
    ...(demoDefinition?.mechanics ?? []),
  ];
  const subtypes = [
    ...(runtimeDefinition?.subtypes ?? []),
    ...(demoDefinition?.subtypes ?? []),
  ];
  if (
    rolesMatch(roles, [
      "agenda_steal_tax",
      "access_tax",
      "remote_agenda_protection",
      "scoring",
      "protect_remote",
      "remote_upgrade_tax",
    ])
  )
    return "scoring_protection";
  if (
    rolesMatch(roles, ["run_tax", "ice_tax", "access_tax", "server_tax"]) ||
    rolesMatch(mechanics, [
      "break_subroutine_cost",
      "trash_cost_modifier",
      "trace_bid_credit_source",
      "run_flow",
    ]) ||
    subtypes.some((subtype) => subtype.toLowerCase() === "region")
  )
    return "run_tax";
  if (
    rolesMatch(roles, ["remote_capacity"]) ||
    rolesMatch(mechanics, ["remote_capacity"])
  )
    return "remote_capacity";
  if (rolesMatch(roles, ["economy"])) return "economy";
  if (rolesMatch(roles, ["tag", "trace", "punish", "damage"]))
    return "tag_punish";
  if (rolesMatch(roles, ["ambush", "trap"])) return "ambush";
  if (hint?.valueHints?.remoteRootValue === 1) return "low_value";
  if (rolesMatch(roles, ["low_value"])) return "low_value";
  return "unknown";
}

export function remoteTrashRoleForAccessedVisibleCard(
  input: AiDecisionInput,
  card: VisibleCard,
): RemoteTrashRole {
  const role = remoteTrashRoleForVisibleCard(card);
  if (!card.known || role !== "unknown") return role;
  if (accessedCardContributesToVisibleRunTaxForMetrics(input, card))
    return "run_tax";
  return role;
}

function accessedCardContributesToVisibleRunTaxForMetrics(
  input: AiDecisionInput,
  accessed: VisibleCard,
): boolean {
  const definitionId = accessed.definitionId;
  if (!definitionId) return false;
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === input.playerView.run?.attackedServerId,
  );
  return (
    server?.ice.some((ice) =>
      ice.effectiveRunQuote?.subroutines.some(
        (subroutine) => subroutine.sourceDefinitionId === definitionId,
      ),
    ) === true ||
    server?.ice.some((ice) =>
      ice.effectiveRunQuote?.breakSubroutineCostSourceDefinitionIds?.some(
        (source, index) =>
          source === definitionId &&
          !ice.effectiveRunQuote?.breakSubroutineRunDurationSourceIndexes?.includes(
            index,
          ),
      ),
    ) === true
  );
}

export function remoteTrashCardIsBbsWhisperingCampaign(
  card: VisibleCard,
): boolean {
  return card.definitionId === BBS_WHISPERING_CAMPAIGN_DEFINITION_ID;
}

export function remoteTrashVisibleCorpValueRemaining(
  card: VisibleCard,
): number {
  return Math.max(
    0,
    card.counters?.bit ?? 0,
    card.counters?.recurring_credit ?? 0,
  );
}

export function remoteTrashCardLooksLikeFinitePoolForMetrics(
  card: VisibleCard,
): boolean {
  if (!card.known) return false;
  if (remoteTrashCardIsBbsWhisperingCampaign(card)) return true;
  const hint = card.definitionId
    ? REMOTE_TRASH_ROLE_AI_HINTS.get(card.definitionId)
    : undefined;
  const rootValue = remoteVisibleRootValue(card, hint);
  if (rootValue?.kind === "finite_economy_pool") return true;
  if (rootValue?.kind === "recurring_economy") return false;
  const runtimeDefinition = card.definitionId
    ? RUNTIME_CARDS[card.definitionId]
    : undefined;
  const demoDefinition = card.definitionId
    ? planningCardFactsByDefinitionId(card.definitionId)
    : undefined;
  const mechanics = [
    ...("mechanics" in (runtimeDefinition ?? {})
      ? ((runtimeDefinition as { mechanics?: string[] } | undefined)
          ?.mechanics ?? [])
      : []),
    ...(demoDefinition?.mechanics ?? []),
  ];
  const runtimeText =
    (runtimeDefinition as { text?: string } | undefined)?.text ?? "";
  const demoText =
    (demoDefinition as { text?: string } | undefined)?.text ?? "";
  const rulesText = `${runtimeText} ${demoText} ${
    card.rulesText ?? ""
  }`.toLowerCase();
  return (
    rolesMatch(mechanics, [
      "finite_economy_pool",
      "hosted_credits",
      "bit_counter",
    ]) || finitePoolRulesTextMatches(rulesText)
  );
}

function remoteVisibleRootValue(
  card: VisibleCard,
  hint: ReturnType<typeof REMOTE_TRASH_ROLE_AI_HINTS.get>,
) {
  return card.definitionId
    ? projectRemoteRootValue({
        definitionId: card.definitionId,
        visibleCard: card,
        ...(hint?.effects ? { effects: hint.effects } : {}),
        ...(hint?.valueHints ? { valueHints: hint.valueHints } : {}),
      })
    : undefined;
}

function finitePoolRulesTextMatches(rulesText: string): boolean {
  const tokens = rulesText.toLocaleLowerCase("en-US").split(/[^a-z0-9]+/).filter(Boolean);
  const tokenSet = new Set(tokens);
  return (
    tokenSet.has("put") &&
    remoteTrashTokensIncludePhrase(tokens, ["from", "the", "bank"]) &&
    tokenSet.has("take") &&
    tokenSet.has("bits")
  );
}

function remoteTrashTokensIncludePhrase(
  tokens: readonly string[],
  phrase: readonly string[],
): boolean {
  return tokens.some((_, index) =>
    phrase.every((token, offset) => tokens[index + offset] === token),
  );
}
