import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  LegalAction,
  RunnerInstallationRewardOption,
  RunnerInstallationRewardQuote,
} from "@netgrid/shared";
import { RUNNER_DRAW_PROJECTION_SCHEMA_VERSION } from "@netgrid/shared";
import type { AiHintStructuredEffect } from "../hint-ontology";
import { actionMatchesCurrentDecision } from "./current-legal-action";

export function onlyRunnerInstallationDraw(
  effects: readonly AiHintStructuredEffect[] | undefined,
) {
  const outputs = effects?.filter(
    (e) =>
      !(
        e.kind === "global_modifier" &&
        e.scope === "runner" &&
        e.target === "resource.connection"
      ),
  );
  return (
    !!outputs?.length &&
    outputs.every(
      (e) =>
        e.kind === "draw" &&
        e.scope === "runner" &&
        e.timing === "after_reinstallation",
    )
  );
}
const count = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;

export function validateRunnerInstallationRewardQuote(
  action: LegalAction,
): RunnerInstallationRewardQuote | undefined {
  const q = action.runnerInstallationRewardQuote;
  if (q === undefined) return;
  if (
    !q ||
    q.schemaVersion !== 1 ||
    q.actionId !== action.actionId ||
    action.side !== "runner" ||
    action.type !== "install_card" ||
    !count(q.stateVersion) ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.sourceCardInstanceId !== action.source ||
    !["install_reward_source", "qualifying_install"].includes(q.mode) ||
    q.assumption !== "other_optional_rewards_declined" ||
    (q.complete !== true &&
      (q.complete !== false ||
        ![
          "installation_response_required",
          "preparation_budget_exhausted",
        ].includes(q.reason)))
  )
    throw Error("runner_installation_reward_quote_binding_invalid");
  const binding = {
    schemaVersion: q.schemaVersion,
    actionId: q.actionId,
    stateVersion: q.stateVersion,
    sourceCardInstanceId: q.sourceCardInstanceId,
    mode: q.mode,
    assumption: q.assumption,
  };
  if (!q.complete) return { ...binding, complete: false, reason: q.reason };
  if (!Array.isArray(q.options))
    throw Error("runner_installation_reward_options_missing");
  const options = q.options.map((o): RunnerInstallationRewardOption => {
    const reward =
      o &&
      planningCardByDefinitionId(o.rewardSourceDefinitionId)?.engine
        .runnerInstallationReward;
    if (
      !o ||
      !reward ||
      reward.effect.amount !== o.amount ||
      typeof o.targetCardId !== "string" ||
      !o.targetCardId ||
      typeof o.rewardSourceCardId !== "string" ||
      !o.rewardSourceCardId ||
      !["heap", "spare_parts"].includes(o.origin) ||
      (q.mode === "install_reward_source"
        ? o.rewardSourceCardId !== action.source
        : o.targetCardId !== action.source) ||
      !o.installCost ||
      !o.draw ||
      o.draw.schemaVersion !== RUNNER_DRAW_PROJECTION_SCHEMA_VERSION ||
      ![
        o.amount,
        o.installCost.clicks,
        o.installCost.credits,
        o.creditsAfterInstall,
        o.clicksAfterInstall,
        o.handCountAfterInstall,
        o.handLimitAfterInstall,
        o.draw.projectedGrossDrawCount,
        o.draw.projectedPostDrawDispositionCount,
        o.draw.projectedNetHandDelta,
        o.draw.visibleDrawTaxSourceCount,
      ].every(count) ||
      o.draw.projectedGrossDrawCount -
        o.draw.projectedPostDrawDispositionCount !==
        o.draw.projectedNetHandDelta
    )
      throw Error("runner_installation_reward_option_invalid");
    return {
      targetCardId: o.targetCardId,
      rewardSourceCardId: o.rewardSourceCardId,
      rewardSourceDefinitionId: o.rewardSourceDefinitionId,
      origin: o.origin,
      amount: o.amount,
      installCost: {
        clicks: o.installCost.clicks,
        credits: o.installCost.credits,
      },
      creditsAfterInstall: o.creditsAfterInstall,
      clicksAfterInstall: o.clicksAfterInstall,
      handCountAfterInstall: o.handCountAfterInstall,
      handLimitAfterInstall: o.handLimitAfterInstall,
      draw: {
        schemaVersion: o.draw.schemaVersion,
        projectedGrossDrawCount: o.draw.projectedGrossDrawCount,
        projectedPostDrawDispositionCount:
          o.draw.projectedPostDrawDispositionCount,
        projectedNetHandDelta: o.draw.projectedNetHandDelta,
        visibleDrawTaxSourceCount: o.draw.visibleDrawTaxSourceCount,
      },
    };
  });
  return { ...binding, complete: true, options };
}

/** Facts only. Development owns the resource/hand-capacity assessment. */
export function currentRunnerInstallationRewardOptions(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (!actionMatchesCurrentDecision(input, action)) return [];
  const q = validateRunnerInstallationRewardQuote(action);
  return q?.complete ? q.options : [];
}
