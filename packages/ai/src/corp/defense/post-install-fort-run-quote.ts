import { isRemoteServerId } from "@netgrid/shared";
import type {
  LegalAction,
  CorpIceInstallChoiceQuote,
  VisibleCard,
  VisibleCorpIcePostInstallFortRunQuote,
  VisibleCorpIcePostInstallRezQuoteDomain,
} from "@netgrid/shared";

type CompleteFortQuote = Extract<
  VisibleCorpIcePostInstallFortRunQuote,
  { complete: true }
>;
export type IceIdentity = Pick<
  VisibleCard,
  "instanceId" | "definitionId" | "known" | "rezzed"
>;

export type PostInstallQuoteBindingInput = {
  action: LegalAction;
  choiceInstall?: CorpIceInstallChoiceQuote;
  source: Pick<VisibleCard, "instanceId" | "definitionId">;
  currentIce: readonly IceIdentity[];
  targetServerId: string;
  stateVersion: number;
};

export type PostInstallFortQuoteFailureReason =
  | "post_install_fort_quote_missing"
  | "post_install_fort_quote_incomplete"
  | "post_install_fort_quote_drift"
  | "post_install_rez_composition_not_certified"
  | PostInstallRezQuoteDomainFailureReason;

export type PostInstallRezQuoteDomainFailureReason =
  | "post_install_rez_quote_domain_missing"
  | "post_install_rez_quote_domain_drift"
  | "post_install_rez_quote_domain_mismatch";

export function readPostInstallRezQuoteDomain(
  action: LegalAction,
  currentIce: readonly IceIdentity[],
  choiceInstall?: CorpIceInstallChoiceQuote,
):
  | { status: "known"; domain: VisibleCorpIcePostInstallRezQuoteDomain }
  | { status: "unknown"; reason: PostInstallRezQuoteDomainFailureReason } {
  const domain = (choiceInstall ? choiceInstall.projection : action.payload)
    ?.postInstallRezQuoteDomain;
  if (domain === undefined)
    return {
      status: "unknown",
      reason: "post_install_rez_quote_domain_missing",
    };
  if (
    (domain !== "single_source_rez" && domain !== "joint_rez_composition") ||
    domain !==
      (currentIce.every((ice) => ice.rezzed === true)
        ? "single_source_rez"
        : "joint_rez_composition")
  )
    return { status: "unknown", reason: "post_install_rez_quote_domain_drift" };
  return { status: "known", domain };
}

export type PostInstallFortQuoteRead =
  | { status: "known"; quote: CompleteFortQuote }
  | {
      status: "unknown";
      reason: PostInstallFortQuoteFailureReason;
      engineReason?: string;
    };

/** A complete install snapshot alone does not certify joint virtual rez states. */
export function readPostInstallFortForRezPlanning(
  params: Parameters<typeof readPostInstallFortRunQuote>[0],
): PostInstallFortQuoteRead {
  const domain = readPostInstallRezQuoteDomain(
    params.action,
    params.currentIce,
    params.choiceInstall,
  );
  if (domain.status === "unknown") return domain;
  if (domain.domain !== "joint_rez_composition")
    return {
      status: "unknown",
      reason: "post_install_rez_quote_domain_mismatch",
    };
  const result = readPostInstallFortRunQuote(params);
  if (result.status === "unknown") return result;
  const composition = result.quote.rezComposition;
  if (composition.status !== "independent_fixed_branches")
    return {
      status: "unknown",
      reason: "post_install_rez_composition_not_certified",
      engineReason: composition.reason,
    };
  return result;
}

/** Neutral Defense facts only. The quoted after-board never reuses old layer quotes. */
export function readPostInstallFortRunQuote(
  params: PostInstallQuoteBindingInput,
): PostInstallFortQuoteRead {
  const { action, source, currentIce, targetServerId, stateVersion } = params;
  const drift: PostInstallFortQuoteRead = {
    status: "unknown",
    reason: "post_install_fort_quote_drift",
  };
  const json =
    postInstallProjectionPayload(params)?.postInstallFortRunQuoteJson;
  if (typeof json !== "string")
    return { status: "unknown", reason: "post_install_fort_quote_missing" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return drift;
  }
  if (!object(parsed)) return drift;
  const identities = expectedPostInstallIce(params);
  if (!identities) return drift;
  const expectedOrder = identities.map((ice) => ice.instanceId);
  if (!matchesPostInstallQuoteBinding(parsed, params, "post_install_fort"))
    return drift;
  if (parsed.complete === false) {
    if (
      "ice" in parsed ||
      "rezComposition" in parsed ||
      typeof parsed.reason !== "string" ||
      !INCOMPLETE_REASONS.has(parsed.reason) ||
      (parsed.unavailableIceId !== null &&
        !expectedOrder.includes(parsed.unavailableIceId as string))
    )
      return drift;
    return {
      status: "unknown",
      reason: "post_install_fort_quote_incomplete",
      engineReason: parsed.reason,
    };
  }
  if (
    parsed.complete !== true ||
    !Array.isArray(parsed.ice) ||
    parsed.ice.length !== expectedOrder.length ||
    !validRezComposition(parsed.rezComposition) ||
    "reason" in parsed ||
    "unavailableIceId" in parsed
  )
    return drift;
  for (let index = 0; index < identities.length; index++) {
    const expected = identities[index]!;
    const ice: unknown = parsed.ice[index];
    if (
      !object(ice) ||
      expected.known !== true ||
      !positiveInteger(expected.definitionId) ||
      ice.instanceId !== expected.instanceId ||
      ice.definitionId !== expected.definitionId ||
      ice.known !== true ||
      ice.type !== "ice" ||
      ice.owner !== "corp" ||
      ice.rezzed !== (expected.rezzed === true) ||
      !Number.isSafeInteger(ice.strength) ||
      !Array.isArray(ice.subtypes) ||
      ice.subtypes.some((subtype) => typeof subtype !== "string")
    )
      return drift;
    if (ice.rezzed === true) {
      if (
        !validRunQuote(ice.effectiveRunQuote, ice) ||
        (ice.effectiveRunQuote as Record<string, unknown>).effectiveStrength !==
          ice.strength
      )
        return drift;
    } else {
      const run = ice.effectivePostRezRunQuote;
      const cost = ice.effectiveRezCostQuote;
      if (
        !object(run) ||
        run.context !== "installed_post_rez" ||
        run.complete !== true ||
        run.cardId !== ice.instanceId ||
        run.iceDefinitionId !== ice.definitionId ||
        run.targetServerId !== parsed.projectedServerId ||
        run.projectedServerId !== parsed.projectedServerId ||
        run.expiresAtStateVersion !== stateVersion ||
        !validRunQuote(run.effectiveRunQuote, ice) ||
        !object(cost) ||
        cost.context !== "installed" ||
        cost.complete !== true ||
        cost.costKind !== "fixed" ||
        cost.cardId !== ice.instanceId ||
        cost.targetServerId !== parsed.projectedServerId ||
        cost.projectedServerId !== parsed.projectedServerId ||
        cost.expiresAtStateVersion !== stateVersion ||
        !nonnegativeInteger(cost.baseCredits) ||
        !nonnegativeInteger(cost.finalCredits) ||
        !object(cost.mandatoryAdditionalCosts) ||
        Object.keys(cost.mandatoryAdditionalCosts).length !== 1 ||
        !nonnegativeInteger(cost.mandatoryAdditionalCosts.agendaPoints)
      )
        return drift;
    }
  }
  return { status: "known", quote: parsed as CompleteFortQuote };
}

export function matchesPostInstallQuoteBinding(
  parsed: Record<string, unknown>,
  params: PostInstallQuoteBindingInput,
  context: "post_install_fort" | "post_install_source_rez_branches",
): boolean {
  const { action, source, currentIce, targetServerId, stateVersion } = params;
  const identities = expectedPostInstallIce(params);
  if (!identities) return false;
  const expectedOrder = identities.map((ice) => ice.instanceId);
  const iceOrder = parsed.iceOrder;
  const choice = params.choiceInstall;
  const payload = postInstallProjectionPayload(params);
  const validOrigin = choice
    ? choice.schemaVersion === 1 &&
      choice.actionId === action.actionId &&
      choice.stateVersion === stateVersion &&
      choice.cardId === source.instanceId &&
      choice.definitionId === source.definitionId &&
      choice.targetServerId === targetServerId &&
      nonnegativeInteger(choice.installCredits) &&
      action.type === "resolve_choice" &&
      action.source === "game_rule" &&
      action.choiceRequirements?.length === 1 &&
      action.choiceRequirements[0]?.choiceId === choice.choiceId &&
      action.choiceRequirements[0].optionIds.includes(choice.optionId)
    : action.type === "install_card" &&
      action.source === source.instanceId &&
      action.payload?.cardId === source.instanceId &&
      action.payload.placement === "ice" &&
      action.payload.serverId === targetServerId;
  return !(
    action.side !== "corp" ||
    !validOrigin ||
    action.expiresAtStateVersion !== stateVersion ||
    parsed.schemaVersion !== 1 ||
    parsed.context !== context ||
    parsed.actionId !== action.actionId ||
    parsed.cardId !== source.instanceId ||
    parsed.iceDefinitionId !== source.definitionId ||
    !positiveInteger(source.definitionId) ||
    parsed.targetServerId !== targetServerId ||
    parsed.expiresAtStateVersion !== stateVersion ||
    payload?.postInstallRezQuoteProjectedServerId !==
      parsed.projectedServerId ||
    typeof parsed.projectedServerId !== "string" ||
    (targetServerId === "new_remote"
      ? !isRemoteServerId(parsed.projectedServerId)
      : parsed.projectedServerId !== targetServerId) ||
    !Array.isArray(iceOrder) ||
    iceOrder.length !== expectedOrder.length ||
    new Set(expectedOrder).size !== expectedOrder.length ||
    expectedOrder.some((id, index) => iceOrder[index] !== id)
  );
}

/** Bind the Engine's placement variant; this does not grant install permission. */
export function expectedPostInstallIce(
  params: PostInstallQuoteBindingInput,
): IceIdentity[] | undefined {
  const { action, choiceInstall, currentIce, source } = params;
  const position = choiceInstall
    ? choiceInstall.iceInstallIndex
    : action.payload?.iceInstallIndex;
  const index = position === undefined ? currentIce.length : position;
  if (
    typeof index !== "number" ||
    !Number.isSafeInteger(index) ||
    index < 0 ||
    index > currentIce.length
  )
    return undefined;
  const ice: IceIdentity[] = [...currentIce];
  ice.splice(index, 0, { ...source, known: true, rezzed: false });
  return ice;
}

export function postInstallProjectionPayload(
  params: Pick<PostInstallQuoteBindingInput, "action" | "choiceInstall">,
) {
  return params.choiceInstall
    ? params.choiceInstall.projection
    : params.action.payload;
}

const INCOMPLETE_REASONS = new Set([
  "hidden_background_source",
  "ice_identity_unavailable",
  "variable_rez_choice_required",
  "on_rez_lifecycle_projection_required",
  "on_install_lifecycle_projection_required",
  "active_run_context",
  "pending_choice",
  "install_payment_projection_unavailable",
  "install_trigger_projection_required",
  "rez_cost_projection_unavailable",
  "effective_run_projection_unavailable",
]);

const REZ_COMPOSITION_REASONS = new Set([
  "relative_ice_dependency",
  "rez_lifecycle_dependency",
  "modifier_dependency",
  "additional_rez_cost_dependency",
  "unmodeled_card_mechanics",
  "unmodeled_state_dependency",
  "hidden_background_source",
  "non_fixed_run_facts",
]);

function validRezComposition(value: unknown): boolean {
  if (!object(value)) return false;
  if (value.status === "independent_fixed_branches")
    return Object.keys(value).length === 1;
  return (
    value.status === "not_certified" &&
    typeof value.reason === "string" &&
    REZ_COMPOSITION_REASONS.has(value.reason) &&
    Object.keys(value).length === 2
  );
}

export function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
export function nonnegativeInteger(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}
function positiveInteger(value: unknown): value is number {
  return nonnegativeInteger(value) && value > 0;
}
export function validRunQuote(
  value: unknown,
  ice: Record<string, unknown>,
): boolean {
  return (
    object(value) &&
    value.iceInstanceId === ice.instanceId &&
    value.iceDefinitionId === ice.definitionId &&
    Number.isSafeInteger(value.effectiveStrength) &&
    Number.isSafeInteger(value.encounterStrength) &&
    Array.isArray(value.subroutines) &&
    value.subroutines.every(
      (subroutine) =>
        object(subroutine) &&
        typeof subroutine.id === "string" &&
        typeof subroutine.type === "string",
    )
  );
}
