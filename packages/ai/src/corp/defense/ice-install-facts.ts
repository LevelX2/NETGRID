import { isRemoteServerId } from "@netgrid/shared";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
  VisibleCorpRezCostQuote,
  VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { readPostInstallEffectiveRunQuote } from "../../runtime/post-install-ice-run-quote";
import {
  corpIceEffectsOnlyReachFutureEncounters,
  visibleCorpIceDefenseProfile,
} from "../../runtime/semantic-runtime-corp-effective-defense";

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
    payload.postInstallRezQuoteExpiresAtStateVersion ===
      input.playerView.stateVersion &&
    typeof payload.postInstallRezQuoteFinalCredits === "number" &&
    Number.isSafeInteger(payload.postInstallRezQuoteFinalCredits) &&
    payload.postInstallRezQuoteFinalCredits >= 0
  );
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
    ) ||
    (serverId === "new_remote"
      ? typeof action.payload.postInstallRezQuoteProjectedServerId !==
          "string" ||
        !isRemoteServerId(action.payload.postInstallRezQuoteProjectedServerId)
      : action.payload.postInstallRezQuoteProjectedServerId !== serverId)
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
