import type { GameState, LegalAction, Side } from "@netgrid/shared";
import { canonicalCapabilityId } from "@netgrid/cards/engine";
import { strengthTransferRule } from "../../ability-engine/strength-transfer-rule";
import { buildLegalAction } from "../turn/action-builders";
import { cloneGameStateForAction } from "../apply-action-state";
import { visibleRunnerRunContinuationBoard } from "../view/runner-run-continuation-board";
import { visibleRunnerRigCardForViewer } from "../view/card-view";
import { availableRunnerRunCreditPool } from "./run-duration-payment";
import {
  applyStrengthCounterTransfer,
  changeStrengthCounter,
  eligibleTransferTargets,
  transferActionPayload,
} from "./strength-counter-transfer";

export function strengthCounterTransferActions(
  state: GameState,
  side: Side,
): LegalAction[] {
  const receipt = state.strengthCounterTransfer;
  if (!receipt || side !== state.activeSide) return [];
  const rule = strengthTransferRule(receipt.sourceDefinitionId);
  if (!rule) throw Error("STRENGTH_TRANSFER_RULE_MISSING");
  const targets = eligibleTransferTargets(state, receipt);
  if (
    !targets.length ||
    (receipt.targetId && !targets.includes(receipt.targetId))
  )
    throw Error("STRENGTH_TRANSFER_CAPTURED_TARGET_LOST");
  const choices = receipt.targetId
    ? [
        "accept",
        "forgo",
        ...(availableRunnerRunCreditPool({ state }) >= rule.alternatives.credits
          ? ["pay"]
          : []),
      ].map((decision) => ({ targetId: receipt.targetId!, decision }))
    : targets.map((targetId) => ({ targetId, decision: "target" }));
  return choices.map(({ targetId, decision }) => {
    const price = decision === "pay" ? rule.alternatives.credits : 0;
    const action = buildLegalAction(
      state,
      side,
      "continue_run",
      decision === "target"
        ? "Verwendeten Icebreaker wählen"
        : decision === "pay"
          ? `${price} Credits zahlen`
          : decision === "forgo"
            ? "Auf die nächste Aktion verzichten"
            : "Stärkemarker annehmen",
      receipt.sourceCardInstanceId,
      price ? [{ credits: price }] : [],
      transferActionPayload(state, targetId, decision),
      {
        executionParameters: { decision, targetCardId: targetId },
        abilityRef: {
          sourceCardInstanceId: receipt.sourceCardInstanceId,
          sourceAbilityId: canonicalCapabilityId(
            receipt.sourceDefinitionId,
            rule.capabilityKey,
          ),
        },
      },
    );
    action.visibility = "public";
    if (side === "corp") {
      // Only public Runner cards; no private hand/resource identities.
      const projected = cloneGameStateForAction(state);
      changeStrengthCounter(
        projected,
        receipt,
        targetId,
        rule.transferAmount,
        structuredClone(action),
      );
      const before = visibleRunnerRigCardForViewer(state, targetId, "corp");
      const after = visibleRunnerRigCardForViewer(projected, targetId, "corp");
      action.payload = {
        ...action.payload,
        strengthCounterStrengthBefore: before.strength!,
        strengthCounterStrengthAfter: after.strength!,
      };
      return action;
    }
    const projected = cloneGameStateForAction(state);
    const payment = applyStrengthCounterTransfer(
      projected,
      structuredClone(action),
    )!;
    if (state.run) {
      const binding = {
        schemaVersion: "runner-run-action-quote-v1" as const,
        visibility: "runner_private" as const,
        actionId: action.actionId,
        actionType: action.type,
        stateVersion: state.stateVersion,
        timingPoint: action.timingPoint,
        runId: state.run.runId,
        sourceCardInstanceId: receipt.sourceCardInstanceId,
        sourceDefinitionId: receipt.sourceDefinitionId,
        capabilityKey: rule.capabilityKey,
        capabilityId: canonicalCapabilityId(
          receipt.sourceDefinitionId,
          rule.capabilityKey,
        ),
        price,
        condition:
          "after_current_action_costs_and_effects_before_run_continuation" as const,
        continuation: state.run.forceJackOutAfterEncounterSourceId
          ? ("forced_jack_out" as const)
          : state.run.delayedSuccessfulRun
            ? ("delayed_successful_run" as const)
            : ("movement" as const),
      };
      action.runnerRunActionQuote =
        payment.paid !== true
          ? { ...binding, complete: false, reason: "payment_support_choice" }
          : projected.run?.runCreditSpendCap
            ? { ...binding, complete: false, reason: "run_spend_limit" }
            : {
                ...binding,
                complete: true,
                payment: {
                  normalCreditsSpent: payment.normalCreditsSpent!,
                  hostedCreditsSpent: payment.hostedCreditsSpent!,
                  badPublicityCreditsSpent: payment.badPublicityCreditsSpent!,
                  temporaryRunCreditsSpent: payment.temporaryRunCreditsSpent!,
                },
                after: visibleRunnerRunContinuationBoard(projected),
                runAfter: {
                  badPublicityCredits: projected.run?.badPublicityCredits ?? 0,
                  ...(projected.run?.runnerRunTemporaryCredits
                    ? {
                        runnerRunTemporaryCredits: {
                          ...projected.run.runnerRunTemporaryCredits,
                        },
                      }
                    : {}),
                },
              };
    }
    return action;
  });
}
