import type { VisibleCorpIcePostInstallSourceRezBranchesQuote } from "@netgrid/shared";
import {
  matchesPostInstallQuoteBinding,
  expectedPostInstallIce,
  postInstallProjectionPayload,
  nonnegativeInteger,
  object,
  readPostInstallRezQuoteDomain,
  validRunQuote,
  type PostInstallQuoteBindingInput,
  type PostInstallRezQuoteDomainFailureReason,
} from "./post-install-fort-run-quote";

export type CompleteSourceRezBranchesQuote = Extract<
  VisibleCorpIcePostInstallSourceRezBranchesQuote,
  { complete: true }
>;
export type SourceRezBranchesFailureReason =
  | "post_install_source_rez_branches_missing"
  | "post_install_source_rez_branches_incomplete"
  | "post_install_source_rez_branches_drift"
  | PostInstallRezQuoteDomainFailureReason;
export type SourceRezBranchesRead =
  | { status: "known"; quote: CompleteSourceRezBranchesQuote }
  | {
      status: "unknown";
      reason: SourceRezBranchesFailureReason;
      engineReason?: string;
    };

/** Exact Engine branches. An explicit source-only subset keeps every sibling
 * in its observed rez state; it never certifies a joint future rez sequence. */
export function readPostInstallSourceRezBranches(
  params: PostInstallQuoteBindingInput & {
    availableCreditsAfterInstall: number;
  },
): SourceRezBranchesRead {
  const domain = readPostInstallRezQuoteDomain(
    params.action,
    params.currentIce,
    params.choiceInstall,
  );
  if (domain.status === "unknown") return domain;
  const drift: SourceRezBranchesRead = {
    status: "unknown",
    reason: "post_install_source_rez_branches_drift",
  };
  const json =
    postInstallProjectionPayload(params)?.postInstallSourceRezBranchesQuoteJson;
  if (typeof json !== "string")
    return {
      status: "unknown",
      reason: "post_install_source_rez_branches_missing",
    };
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return drift;
  }
  if (
    !object(parsed) ||
    !matchesPostInstallQuoteBinding(
      parsed,
      params,
      "post_install_source_rez_branches",
    )
  )
    return drift;
  const expected = expectedPostInstallIce(params);
  if (!expected) return drift;
  if (
    domain.domain === "joint_rez_composition" &&
    parsed.sourceOnlyScope !== "preserve_unrezzed_siblings"
  )
    return {
      status: "unknown",
      reason: "post_install_rez_quote_domain_mismatch",
    };
  if (parsed.complete === false) {
    if (
      "branches" in parsed ||
      "installedIce" in parsed ||
      typeof parsed.reason !== "string" ||
      !INCOMPLETE_REASONS.has(parsed.reason) ||
      (parsed.unavailableIceId !== null &&
        !expected.some((ice) => ice.instanceId === parsed.unavailableIceId))
    )
      return drift;
    return {
      status: "unknown",
      reason: "post_install_source_rez_branches_incomplete",
      engineReason: parsed.reason,
    };
  }
  if (
    parsed.complete !== true ||
    !Array.isArray(parsed.installedIce) ||
    parsed.installedIce.length !== expected.length ||
    !Array.isArray(parsed.branches) ||
    !nonnegativeInteger(params.availableCreditsAfterInstall) ||
    "reason" in parsed ||
    "unavailableIceId" in parsed
  )
    return drift;
  const sourceOnly = parsed.sourceOnlyScope === "preserve_unrezzed_siblings";
  if (parsed.sourceOnlyScope !== undefined && !sourceOnly) return drift;
  if (domain.domain === "joint_rez_composition" && !sourceOnly)
    return {
      status: "unknown",
      reason: "post_install_rez_quote_domain_mismatch",
    };
  if (!validLayers(parsed.installedIce, expected, undefined)) return drift;
  const payload = postInstallProjectionPayload(params)!;
  const requiredAgendaPoints =
    payload.postInstallRezQuoteMandatoryAgendaPointCost;
  if (
    payload.postInstallRezQuoteComplete !== true ||
    payload.postInstallRezQuoteCardId !== params.source.instanceId ||
    payload.postInstallRezQuoteTargetServerId !== params.targetServerId ||
    payload.postInstallRezQuoteExpiresAtStateVersion !== params.stateVersion ||
    !nonnegativeInteger(payload.postInstallRezQuoteBaseCredits) ||
    !nonnegativeInteger(payload.postInstallRezQuoteFinalCredits) ||
    !nonnegativeInteger(requiredAgendaPoints) ||
    payload.postInstallRezQuoteMandatoryAdditionalCostKind !==
      (requiredAgendaPoints > 0 ? "agenda_point" : undefined)
  )
    return drift;
  const expectedChoices = minimumChoices(payload);
  if (!expectedChoices || parsed.branches.length !== expectedChoices.size)
    return drift;
  const remaining = new Set(expectedChoices.keys());
  for (const branch of parsed.branches) {
    if (
      !object(branch) ||
      !object(branch.sourceRez) ||
      !object(branch.funding) ||
      !Array.isArray(branch.ice) ||
      !validLayers(branch.ice, expected, params.source.instanceId)
    )
      return drift;
    const receipt = branch.sourceRez;
    for (const key of [
      "actionId",
      "cardId",
      "iceDefinitionId",
      "targetServerId",
      "projectedServerId",
      "expiresAtStateVersion",
    ])
      if (receipt[key] !== parsed[key]) return drift;
    if (
      !nonnegativeInteger(receipt.credits) ||
      !object(receipt.mandatoryAdditionalCosts) ||
      receipt.mandatoryAdditionalCosts.agendaPoints !== requiredAgendaPoints ||
      Object.keys(receipt.mandatoryAdditionalCosts).length !== 1
    )
      return drift;
    const choice = canonicalChoice(receipt.variableRezChoice);
    if (
      !choice ||
      !remaining.delete(choice) ||
      receipt.credits !== expectedChoices.get(choice)
    )
      return drift;
    const funding = branch.funding;
    if (
      funding.kind !== "minimum_credit_precondition" ||
      Object.keys(funding).length !== 6 ||
      ![
        funding.availableCreditsAfterInstall,
        funding.requiredAdditionalCredits,
        funding.creditsBeforeSourceRez,
        funding.creditsAfterSourceRez,
        funding.creditGainOnSourceRez,
      ].every(nonnegativeInteger) ||
      funding.availableCreditsAfterInstall !==
        params.availableCreditsAfterInstall ||
      funding.requiredAdditionalCredits !==
        Math.max(0, receipt.credits - params.availableCreditsAfterInstall) ||
      funding.creditsBeforeSourceRez !==
        params.availableCreditsAfterInstall +
          (funding.requiredAdditionalCredits as number) ||
      funding.creditsAfterSourceRez !==
        (funding.creditsBeforeSourceRez as number) -
          receipt.credits +
          (funding.creditGainOnSourceRez as number)
    )
      return drift;
  }
  return { status: "known", quote: parsed as CompleteSourceRezBranchesQuote };
}

function validLayers(
  layers: unknown[],
  expected: PostInstallQuoteBindingInput["currentIce"],
  rezzedSourceId: string | undefined,
): boolean {
  if (layers.length !== expected.length) return false;
  return layers.every((ice, index) => {
    const identity = expected[index]!;
    const rezzed =
      identity.rezzed === true || identity.instanceId === rezzedSourceId;
    if (
      !object(ice) ||
      identity.known !== true ||
      ice.known !== true ||
      ice.type !== "ice" ||
      ice.owner !== "corp" ||
      ice.instanceId !== identity.instanceId ||
      ice.definitionId !== identity.definitionId ||
      (rezzed
        ? !Number.isSafeInteger(ice.strength)
        : ice.strength !== undefined && !Number.isSafeInteger(ice.strength)) ||
      !Array.isArray(ice.subtypes) ||
      ice.subtypes.some(
        (subtype) => typeof subtype !== "string" || subtype.length === 0,
      )
    )
      return false;
    if (ice.rezzed !== rezzed) return false;
    return (
      !rezzed ||
      (validRunQuote(ice.effectiveRunQuote, ice) &&
        (ice.effectiveRunQuote as Record<string, unknown>).effectiveStrength ===
          ice.strength)
    );
  });
}

function minimumChoices(
  payload: Record<string, unknown>,
): Map<string, number> | undefined {
  if (payload.postInstallRezQuoteCostKind === "fixed") {
    const price = payload.postInstallRezQuoteFinalCredits;
    return nonnegativeInteger(price) &&
      !Object.keys(payload).some(
        (key) =>
          key.startsWith("postInstallRezQuoteVariable") &&
          payload[key] !== undefined,
      )
      ? new Map([["fixed", price]])
      : undefined;
  }
  if (payload.postInstallRezQuoteCostKind !== "variable") return undefined;
  if (payload.postInstallRezQuoteVariableRezKind === "x_strength") {
    const value = payload.postInstallRezQuoteVariableMinValue;
    const price = payload.postInstallRezQuoteVariableMinValueFinalCredits;
    return nonnegativeInteger(value) && nonnegativeInteger(price)
      ? new Map([[JSON.stringify({ kind: "x_strength", value }), price]])
      : undefined;
  }
  if (
    payload.postInstallRezQuoteVariableRezKind ===
    "paid_end_the_run_subroutines"
  ) {
    const count =
      payload.postInstallRezQuoteVariableFirstEndTheRunSubroutineCount;
    const price = payload.postInstallRezQuoteVariableFirstEndTheRunFinalCredits;
    return nonnegativeInteger(count) && count > 0 && nonnegativeInteger(price)
      ? new Map([
          [
            JSON.stringify({
              kind: "paid_end_the_run_subroutines",
              subroutineCount: count,
            }),
            price,
          ],
        ])
      : undefined;
  }
  if (payload.postInstallRezQuoteVariableRezKind === "alternate_subtype") {
    const forms = [
      payload.postInstallRezQuoteVariableBaseSubtypes,
      payload.postInstallRezQuoteVariableAlternateSubtypes,
    ];
    if (forms.some((form) => typeof form !== "string" || form.length === 0))
      return undefined;
    const keys = forms.map((form) =>
      canonicalChoice({
        kind: "alternate_subtype",
        selectedSubtypes: (form as string).split(","),
      }),
    );
    const prices = [
      payload.postInstallRezQuoteVariableBaseSubtypesFinalCredits,
      payload.postInstallRezQuoteVariableAlternateSubtypesFinalCredits,
    ];
    return keys.every((key): key is string => key !== undefined) &&
      new Set(keys).size === 2 &&
      prices.every(nonnegativeInteger)
      ? new Map(keys.map((key, index) => [key, prices[index] as number]))
      : undefined;
  }
  return undefined;
}

function canonicalChoice(choice: unknown): string | undefined {
  if (choice === null) return "fixed";
  if (!object(choice)) return undefined;
  if (
    choice.kind === "x_strength" &&
    nonnegativeInteger(choice.value) &&
    Object.keys(choice).length === 2
  )
    return JSON.stringify({ kind: choice.kind, value: choice.value });
  if (
    choice.kind === "paid_end_the_run_subroutines" &&
    nonnegativeInteger(choice.subroutineCount) &&
    choice.subroutineCount > 0 &&
    Object.keys(choice).length === 2
  )
    return JSON.stringify({
      kind: choice.kind,
      subroutineCount: choice.subroutineCount,
    });
  if (
    choice.kind === "alternate_subtype" &&
    Array.isArray(choice.selectedSubtypes) &&
    choice.selectedSubtypes.length > 0 &&
    choice.selectedSubtypes.every(
      (subtype) => typeof subtype === "string" && subtype.length > 0,
    ) &&
    new Set(choice.selectedSubtypes).size === choice.selectedSubtypes.length &&
    Object.keys(choice).length === 2
  )
    return JSON.stringify({
      kind: choice.kind,
      selectedSubtypes: [...choice.selectedSubtypes].sort(),
    });
  return undefined;
}

const INCOMPLETE_REASONS = new Set([
  "hidden_background_source",
  "ice_identity_unavailable",
  "variable_rez_choice_required",
  "on_rez_lifecycle_projection_required",
  "on_install_lifecycle_projection_required",
  "install_payment_projection_unavailable",
  "install_trigger_projection_required",
  "active_run_context",
  "pending_choice",
  "rez_cost_projection_unavailable",
  "effective_run_projection_unavailable",
  "other_ice_unrezzed",
  "source_variable_rez_required",
  "mandatory_rez_cost_projection_required",
  "unsupported_source_branch",
]);
