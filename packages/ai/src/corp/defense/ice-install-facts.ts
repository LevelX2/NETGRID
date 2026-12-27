import type { KnownCorpFundedIceInstallRouteProjection } from "../../runtime/corp-funded-score-protection";
import { isRemoteServerId } from "@netgrid/shared";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
  VisibleCorpRezCostQuote,
  VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { exactCostDimension } from "../../runtime/action-cost";
import {
  actionMatchesCurrentDecision,
  currentLegalActionsById,
} from "../../actions/current-legal-action";
import { readPostInstallEffectiveRunQuote } from "../../runtime/post-install-ice-run-quote";
import {
  corpIceEffectsOnlyReachFutureEncounters,
  visibleCorpIceDefenseProfile,
} from "../../runtime/semantic-runtime-corp-effective-defense";

/** The Engine projection has already summed exactly the selected layers. */
export function knownExactInstallRouteCreditCost(
  projection: KnownCorpFundedIceInstallRouteProjection,
): number {
  return projection.installCredits + projection.after.totalSelectedRezCost;
}

export function validPostInstallProjectedServerBinding(
  targetServerId: string,
  projectedServerId: unknown,
): boolean {
  return targetServerId === "new_remote"
    ? isRemoteServerId(projectedServerId)
    : projectedServerId === targetServerId;
}

export function corpIceInstallHasCurrentCompleteRezQuote(
  input: AiDecisionInput,
  action: LegalAction,
  sourceCardInstanceId: string,
  targetServerId: string,
): action is LegalAction & {
  payload: { postInstallRezQuoteFinalCredits: number };
} {
  const payload = action.payload;
  return (
    payload?.postInstallRezQuoteComplete === true &&
    payload.postInstallRezQuoteCardId === sourceCardInstanceId &&
    payload.postInstallRezQuoteTargetServerId === targetServerId &&
    validPostInstallProjectedServerBinding(
      targetServerId,
      payload.postInstallRezQuoteProjectedServerId,
    ) &&
    payload.postInstallRezQuoteExpiresAtStateVersion ===
      input.playerView.stateVersion &&
    typeof payload.postInstallRezQuoteFinalCredits === "number" &&
    Number.isSafeInteger(payload.postInstallRezQuoteFinalCredits) &&
    payload.postInstallRezQuoteFinalCredits >= 0
  );
}

/** A payable install and its bound future rez cost are separate promises. */
export function currentCorpIceStagingQuote(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  serverId: string,
) {
  const action = currentLegalActionsById(input).get(candidate.actionId);
  const source = candidate.sourceCardInstanceId;
  if (
    !source ||
    action?.type !== "install_card" ||
    action.side !== "corp" ||
    action.source !== source ||
    action.payload?.placement !== "ice" ||
    action.payload.serverId !== serverId ||
    action.targetRequirements.length > 0 ||
    (action.choiceRequirements?.length ?? 0) > 0 ||
    !corpIceInstallHasCurrentCompleteRezQuote(input, action, source, serverId)
  )
    return undefined;
  const clicks = exactCostDimension(action, "clicks");
  const credits = exactCostDimension(action, "credits");
  const points = action.payload.postInstallRezQuoteMandatoryAgendaPointCost;
  const rezCredits = action.payload.postInstallRezQuoteFinalCredits;
  if (
    clicks.status !== "known" ||
    clicks.value !== 1 ||
    credits.status !== "known" ||
    credits.value > input.playerView.own.credits ||
    candidate.costProfile.clickCost !== clicks.value ||
    candidate.costProfile.creditCost !== credits.value ||
    candidate.costProfile.additionalCosts.length > 0 ||
    !Number.isSafeInteger(credits.value + rezCredits) ||
    typeof points !== "number" ||
    !Number.isSafeInteger(points) ||
    points < 0 ||
    action.payload.postInstallRezQuoteMandatoryAdditionalCostKind !==
      (points > 0 ? "agenda_point" : undefined)
  )
    return undefined;
  return {
    action,
    installCredits: credits.value,
    installClicks: clicks.value,
    rezCredits,
    mandatoryAgendaPoints: points,
    totalCredits: credits.value + rezCredits,
  };
}

type IceInstallFacts =
  | Readonly<{
      position: "unknown" | "untargeted_future_only";
      profile?: never;
    }>
  | Readonly<{
      position: "not_excluded_by_position";
      rezCredits: number;
      quote: VisibleEffectiveIceRunQuote;
      profile: ReturnType<typeof visibleCorpIceDefenseProfile>;
    }>;

/** One bound Engine quote supplies position, rez cost and encounter effects.
 * A conditional stop is potential only. The caller still evaluates funding
 * and whether this installation can protect the site.
 */
export function readCorpIceInstallFacts(
  input: AiDecisionInput,
  action: LegalAction | undefined,
  sourceCard: VisibleCard | undefined,
  serverId: string,
): IceInstallFacts {
  const server = input.playerView.servers.find(
    (entry) => entry.id === serverId,
  );
  if (
    !sourceCard?.definitionId ||
    sourceCard.type !== "ice" ||
    sourceCard.known === false ||
    !actionMatchesCurrentDecision(input, action) ||
    action.side !== "corp" ||
    action.type !== "install_card" ||
    action.source !== sourceCard.instanceId ||
    action.payload?.placement !== "ice" ||
    action.payload.serverId !== serverId ||
    (serverId !== "new_remote" && !server) ||
    !isInstallQuoteTarget(serverId) ||
    !corpIceInstallHasCurrentCompleteRezQuote(
      input,
      action,
      sourceCard.instanceId,
      serverId,
    )
  )
    return { position: "unknown" };
  const result = readPostInstallEffectiveRunQuote(
    action,
    sourceCard.instanceId,
    sourceCard.definitionId,
    serverId,
    input.playerView.stateVersion,
  );
  if (result?.status !== "known") return { position: "unknown" };
  const { quote } = result;
  const conditional = quote.conditionalEncounterEffects;
  if (conditional !== undefined && !Array.isArray(conditional))
    return { position: "unknown" };
  if (
    conditional?.some(
      (effect) =>
        !effect ||
        typeof effect !== "object" ||
        (effect.kind === "corp_paid_add_end_the_run_subroutine" &&
          (!Number.isSafeInteger(effect.creditCost) || effect.creditCost < 0)),
    )
  )
    return { position: "unknown" };
  const hasQuotedCurrentPaidStop =
    conditional?.some(
      (effect) => effect.kind === "corp_paid_add_end_the_run_subroutine",
    ) === true;
  if (
    (server?.ice.length ?? 0) === 0 &&
    !hasQuotedCurrentPaidStop &&
    corpIceEffectsOnlyReachFutureEncounters(
      quote.subroutines.map((subroutine) => subroutine.type),
    )
  )
    return { position: "untargeted_future_only" };
  const profile = visibleCorpIceDefenseProfile(sourceCard, quote.subroutines);
  return {
    position: "not_excluded_by_position",
    rezCredits: action.payload.postInstallRezQuoteFinalCredits,
    quote,
    profile: {
      ...profile,
      hasImmediateStop:
        profile.hasImmediateStop ||
        quote.conditionalEncounterEffects?.some(
          (effect) =>
            effect.kind === "corp_paid_add_end_the_run_subroutine" ||
            effect.kind === "random_encounter_run_end",
        ) === true,
    },
  };
}

function isInstallQuoteTarget(
  value: string,
): value is VisibleCorpRezCostQuote["targetServerId"] {
  return (
    value === "hq" ||
    value === "rd" ||
    value === "archives" ||
    value === "new_remote" ||
    /^r[0-9]+$/.test(value)
  );
}
