import type { LegalAction } from "@netgrid/shared";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";

import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  buildCanonicalLegalActionInvocation,
  type CanonicalLegalActionInvocation,
  type PlanningStateIdentity,
} from "../../plans/turn-planning-contracts";

export type ProspectivePlanningStatus =
  | "available_by_spec"
  | "feasible_in_projection"
  | "blocked"
  | "requires_engine_quote"
  | "unknown";

export type RunnerCreditBankProspectivePlan = {
  sourceDefinitionId: number;
  sourceCardInstanceId: string;
  owner: "runner.credit_bank";
  install: {
    availability: ProspectivePlanningStatus;
    projection: ProspectivePlanningStatus;
    creditCost: number;
    actionCost: number;
    remainingActions: number;
    installChoices: ProspectivePlanningStatus;
  };
  build:
    | {
        kind: "activated";
        availability: ProspectivePlanningStatus;
        projection: ProspectivePlanningStatus;
        resolution: ProspectivePlanningStatus;
        capabilityKey: string;
        canonicalCapabilityId: number;
        actionCost: number;
        hostedCreditsAdded: number;
        sharedLimit?: {
          kind: "once_per_turn_per_source";
          scope: "any_ability_on_source";
        };
        futureInvocation: CanonicalLegalActionInvocation;
      }
    | {
        kind: "install_lifecycle";
        availability: "available_by_spec";
        projection: "feasible_in_projection" | "blocked";
        resolution: "feasible_in_projection" | "blocked";
        actionCost: 0;
        hostedCreditsAdded: number;
      };
  cashOut:
    | {
        kind: "activated";
        availability: ProspectivePlanningStatus;
        projection: ProspectivePlanningStatus;
        resolution: ProspectivePlanningStatus;
        capabilityKey: string;
        canonicalCapabilityId: number;
        actionCost: number | undefined;
      }
    | {
        kind: "automatic_lifecycle";
        phase: "start_of_runner_turn";
        creditsPerTrigger: number;
        resolution: "feasible_in_projection";
      };
  evidenceCodes: string[];
};

/**
 * Compiles the bank capabilities in an explicit installation context. It does
 * not make a future action legal: the build step remains quote-bound until the
 * Engine rematerializes the exact current LegalAction after installation.
 */
export function runnerCreditBankProspectivePlan(params: {
  sourceDefinitionId: number;
  sourceCardInstanceId: string;
  currentCredits: number;
  currentActions: number;
  stateIdentity: PlanningStateIdentity;
  installation:
    | { kind: "specification" }
    | { kind: "installed" }
    | { kind: "current"; action: LegalAction };
}): RunnerCreditBankProspectivePlan | undefined {
  const card = planningCardByDefinitionId(params.sourceDefinitionId);
  if (card?.side !== "runner") return undefined;

  const buildCapabilities = card.prospectiveCapabilities.capabilities.filter(
    (capability) =>
      capability.identity.kind === "keyed" &&
      capability.planningAnnotations?.some(
        (annotation) =>
          annotation.kind === "plan_owner" &&
          annotation.owner === "runner.credit_bank" &&
          annotation.route === "build",
      ),
  );
  const cashOutCapabilities = card.prospectiveCapabilities.capabilities.filter(
    (capability) =>
      capability.identity.kind === "keyed" &&
      capability.planningAnnotations?.some(
        (annotation) =>
          annotation.kind === "plan_owner" &&
          annotation.owner === "runner.credit_bank" &&
          annotation.route === "cash_out",
      ),
  );
  if (buildCapabilities.length > 1 || cashOutCapabilities.length > 1)
    return undefined;
  const [build] = buildCapabilities;
  const [cashOut] = cashOutCapabilities;
  const automaticPayout = automaticRunnerTurnPayout(card);
  if (cashOut?.identity.kind !== "keyed" && !automaticPayout) return undefined;

  const installLifecycleLoad = card.engine.lifecycle?.on_install?.find(
    (effect) =>
      effect.kind === "add_hosted_credits" && effect.target === "source",
  );
  if (build?.identity.kind !== "keyed" && !installLifecycleLoad)
    return undefined;

  const activatedBuild =
    build?.identity.kind === "keyed"
      ? activatedBuildProjection(build)
      : undefined;
  if (!activatedBuild && !installLifecycleLoad) return undefined;

  const printedInstallCost = card.engine.characteristics.numeric.installCost;
  if (
    typeof printedInstallCost !== "number" ||
    !Number.isSafeInteger(printedInstallCost) ||
    printedInstallCost < 0 ||
    !Number.isSafeInteger(params.currentActions) ||
    params.currentActions < 0 ||
    !Number.isSafeInteger(params.currentCredits) ||
    params.currentCredits < 0
  )
    return undefined;
  let installCost = printedInstallCost;
  let installActionCost = 1;
  if (params.installation.kind === "installed") {
    installCost = 0;
    installActionCost = 0;
  } else if (params.installation.kind === "current") {
    const action = params.installation.action;
    installCost = action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
    installActionCost = action.costs.reduce(
      (sum, c) => sum + (c.clicks ?? 0),
      0,
    );
    if (
      !Number.isSafeInteger(installCost) ||
      !Number.isSafeInteger(installActionCost) ||
      action.side !== "runner" ||
      action.type !== "install_card" ||
      action.source !== params.sourceCardInstanceId ||
      action.payload?.cardId !== params.sourceCardInstanceId ||
      action.expiresAtStateVersion !== params.stateIdentity.stateVersion ||
      action.timingPoint !== "runner_action.main" ||
      action.costs.some((c) => (c.credits ?? 0) < 0 || (c.clicks ?? 0) < 0)
    )
      throw new PlanResolutionFailure("invalid_player_view_card_projection", {
        side: "runner",
        stateVersion: params.stateIdentity.stateVersion,
        timingPoint: action.timingPoint,
        legalActionTypes: [action.type],
        owner: "rules_contract",
        removalCondition:
          "Bind the bank's initial installation to its exact current native source, costs and state version.",
      });
  }
  const remainingActions = Math.max(
    0,
    params.currentActions - installActionCost,
  );
  // A current Engine offer already includes its native payment support.
  // Hosted or response-window funding is not liquid cash in the AI view.
  const installProjection =
    params.currentActions >= installActionCost &&
    (params.installation.kind !== "specification" ||
      params.currentCredits >= installCost)
      ? "feasible_in_projection"
      : "blocked";
  const buildProjection = activatedBuild
    ? installProjection === "feasible_in_projection" &&
      remainingActions >= activatedBuild.actionCost
      ? "feasible_in_projection"
      : "blocked"
    : installProjection;
  const installChoices = card.prospectiveCapabilities.capabilities.some(
    (capability) => capability.installChoices.length > 0,
  )
    ? "requires_engine_quote"
    : "feasible_in_projection";
  const projectedBuild: RunnerCreditBankProspectivePlan["build"] =
    activatedBuild && build?.identity.kind === "keyed"
      ? {
          kind: "activated",
          availability: "available_by_spec",
          projection: buildProjection,
          resolution: "requires_engine_quote",
          capabilityKey: build.identity.capabilityKey,
          canonicalCapabilityId: build.identity.canonicalCapabilityId,
          actionCost: activatedBuild.actionCost,
          hostedCreditsAdded: activatedBuild.hostedCreditsAdded,
          ...(activatedBuild.sharedLimit
            ? { sharedLimit: activatedBuild.sharedLimit }
            : {}),
          futureInvocation: buildCanonicalLegalActionInvocation({
            stateIdentity: params.stateIdentity,
            semanticActionType: "card_ability.trigger",
            sourceCardInstanceId: params.sourceCardInstanceId,
            sourceAbilityBinding: {
              kind: "card_spec_capability_key",
              sourceAbilityId: build.identity.canonicalCapabilityId,
            },
          }),
        }
      : {
          kind: "install_lifecycle",
          availability: "available_by_spec",
          projection: buildProjection,
          resolution: buildProjection,
          actionCost: 0,
          hostedCreditsAdded: installLifecycleLoad!.amount,
        };

  return {
    sourceDefinitionId: params.sourceDefinitionId,
    sourceCardInstanceId: params.sourceCardInstanceId,
    owner: "runner.credit_bank",
    install: {
      availability: "available_by_spec",
      projection: installProjection,
      creditCost: installCost,
      actionCost: installActionCost,
      remainingActions,
      installChoices,
    },
    build: projectedBuild,
    cashOut:
      cashOut?.identity.kind === "keyed"
        ? {
            kind: "activated",
            availability: "available_by_spec",
            projection:
              cashOut.initialConditionEvaluation.state ===
              "condition_unsatisfied"
                ? "blocked"
                : "unknown",
            resolution: "requires_engine_quote",
            capabilityKey: cashOut.identity.capabilityKey,
            canonicalCapabilityId: cashOut.identity.canonicalCapabilityId,
            actionCost: cashOutActionCost(cashOut),
          }
        : {
            kind: "automatic_lifecycle",
            phase: "start_of_runner_turn",
            creditsPerTrigger: automaticPayout!,
            resolution: "feasible_in_projection",
          },
    evidenceCodes: [
      "runner_credit_bank_prospective_card_spec",
      ...(params.installation.kind === "current"
        ? ["runner_credit_bank_current_install_quote"]
        : []),
      ...(params.installation.kind === "installed"
        ? ["runner_credit_bank_already_installed"]
        : []),
      ...(projectedBuild.kind === "activated"
        ? [
            `runner_credit_bank_prospective_build:${projectedBuild.capabilityKey}`,
            buildProjection === "feasible_in_projection"
              ? "runner_credit_bank_same_turn_build_feasible"
              : "runner_credit_bank_build_requires_later_rematerialization",
          ]
        : ["runner_credit_bank_loaded_by_install_lifecycle"]),
      ...(automaticPayout
        ? ["runner_credit_bank_automatic_lifecycle_payout"]
        : []),
    ],
  };
}

function cashOutActionCost(
  capability: ProspectiveCapability,
): number | undefined {
  const costs = descriptorArray(capability, ".costs");
  if (costs.length !== 1 || stringField(costs[0], "kind") !== "action")
    return undefined;
  const amount = numberField(costs[0], "amount");
  return amount !== undefined && Number.isSafeInteger(amount) && amount >= 0
    ? amount
    : undefined;
}

function automaticRunnerTurnPayout(card: PlanningCard): number | undefined {
  const lifecycle = card.engine.lifecycle?.start_of_runner_turn ?? [];
  for (const ability of lifecycle) {
    if (ability.condition?.kind !== "source_has_hosted_credits") continue;
    const payout = ability.effects.find(
      (effect) =>
        effect.kind === "take_hosted_credits" &&
        effect.source === "source" &&
        effect.recipient === "controller" &&
        effect.mode === "up_to_amount_if_available",
    );
    if (payout?.kind !== "take_hosted_credits") continue;
    if (
      typeof payout.amount === "number" &&
      Number.isSafeInteger(payout.amount) &&
      payout.amount > 0
    ) {
      return payout.amount;
    }
  }
  return undefined;
}

export function rematerializedRunnerCreditBankBuildCandidate(
  plan: RunnerCreditBankProspectivePlan,
  candidates: readonly ActionSemanticCandidate[],
): ActionSemanticCandidate | undefined {
  if (plan.build.kind !== "activated") return undefined;
  const build = plan.build;
  const matches = candidates.filter(
    (candidate) =>
      candidate.actorSide === "runner" &&
      candidate.sourceDefinitionId === plan.sourceDefinitionId &&
      candidate.sourceCardInstanceId === plan.sourceCardInstanceId &&
      candidate.abilityId === build.canonicalCapabilityId &&
      candidate.abilityBindingMethod === "canonical_capability_id" &&
      candidate.planOwnerBinding?.owner === plan.owner &&
      candidate.planOwnerBinding.route === "build",
  );
  return matches.length === 1 ? matches[0] : undefined;
}

function activatedBuildProjection(build: ProspectiveCapability):
  | {
      actionCost: number;
      hostedCreditsAdded: number;
      sharedLimit?: {
        kind: "once_per_turn_per_source";
        scope: "any_ability_on_source";
      };
    }
  | undefined {
  const costs = descriptorArray(build, ".costs");
  const effects = descriptorArray(build, ".effects");
  const limit = descriptorObject(build, ".limit");
  const actionCost = numberField(
    costs.find((cost) => stringField(cost, "kind") === "action"),
    "amount",
  );
  const hostedCreditsAdded = numberField(
    effects.find(
      (effect) => stringField(effect, "kind") === "add_hosted_credits",
    ),
    "amount",
  );
  if (
    actionCost === undefined ||
    hostedCreditsAdded === undefined ||
    costs.length !== 1 ||
    effects.length !== 1 ||
    stringField(effects[0], "target") !== "source" ||
    !Number.isSafeInteger(actionCost) ||
    actionCost < 1 ||
    !Number.isSafeInteger(hostedCreditsAdded) ||
    hostedCreditsAdded < 1 ||
    (limit !== undefined &&
      (stringField(limit, "kind") !== "once_per_turn_per_source" ||
        stringField(limit, "scope") !== "any_ability_on_source"))
  )
    return undefined;
  return {
    actionCost,
    hostedCreditsAdded,
    ...(limit
      ? {
          sharedLimit: {
            kind: "once_per_turn_per_source" as const,
            scope: "any_ability_on_source" as const,
          },
        }
      : {}),
  };
}

type PlanningCard = NonNullable<ReturnType<typeof planningCardByDefinitionId>>;
type ProspectiveCapability =
  PlanningCard["prospectiveCapabilities"]["capabilities"][number];

function descriptorArray(
  capability: ProspectiveCapability,
  suffix: string,
): Record<string, unknown>[] {
  const value = capability.descriptors.find((descriptor) =>
    descriptor.path.endsWith(suffix),
  )?.value;
  return Array.isArray(value) && value.every(isObject) ? value : [];
}

function descriptorObject(
  capability: ProspectiveCapability,
  suffix: string,
): Record<string, unknown> | undefined {
  const value = capability.descriptors.find((descriptor) =>
    descriptor.path.endsWith(suffix),
  )?.value;
  return isObject(value) ? value : undefined;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function stringField(
  value: Record<string, unknown> | undefined,
  field: string,
): string | undefined {
  const candidate = value?.[field];
  return typeof candidate === "string" ? candidate : undefined;
}

function numberField(
  value: Record<string, unknown> | undefined,
  field: string,
): number | undefined {
  const candidate = value?.[field];
  return typeof candidate === "number" && Number.isFinite(candidate)
    ? candidate
    : undefined;
}
