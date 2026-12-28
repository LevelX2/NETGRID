import type {
  GameState,
  LegalAction,
  PublicChroniclePart,
  PublicEventPayload,
} from "@netgrid/shared";
import { CHRONICLE_START_SLOTS } from "@netgrid/shared";
import { publicCompletionDrawContext } from "./public-completion-draw-context";
import { publicRunnerDrawInstallContext } from "./public-runner-draw-install-context";
import { HOSTED_CREDIT_WITHDRAWAL } from "../../ability-engine/hosted-credit-withdrawal";
import { publicCreditGainContext } from "./public-credit-gain-context";
import { publicRunnerDrawReplacementContext } from "./public-runner-draw-replacement-context";

function withdrawalWindow(state: GameState) {
  const choice = state.pendingChoice;
  const source = choice?.sourceCardInstanceId
    ? state.cardInstances[choice.sourceCardInstanceId]
    : undefined;
  const maximum = choice?.options.at(-1)?.value;
  const storedCredits = source?.counters?.bit;
  if (
    !choice ||
    choice.side !== "corp" ||
    choice.visibility !== "public" ||
    choice.stateVersion !== state.stateVersion ||
    !source?.rezzed ||
    !source.faceup ||
    source.definitionId !== choice.sourceCardDefinitionId ||
    typeof maximum !== "number" ||
    typeof storedCredits !== "number" ||
    maximum < 1 ||
    maximum > storedCredits
  )
    throw Error("public_hosted_withdrawal_source_missing");
  return { sourceDefinitionId: source.definitionId, maximum, storedCredits };
}

function publicHostedCreditWithdrawalContext(
  before: GameState,
  state: GameState,
  action: LegalAction,
): Pick<PublicEventPayload, "hostedCreditWithdrawal" | "chronicleParts"> {
  const result: NonNullable<PublicEventPayload["hostedCreditWithdrawal"]> = {};
  const prior = before.pendingChoice,
    next = state.pendingChoice;
  const chronicleParts: PublicChroniclePart[] = [];
  if (
    prior?.source === HOSTED_CREDIT_WITHDRAWAL &&
    action.type === "resolve_choice"
  ) {
    // The source may have left play. Bind the exact effect reserved before
    // further turn-start effects were appended and before visibility filtering.
    const window = withdrawalWindow(before);
    const effectId = action.payload?.hostedCreditWithdrawalEffectId;
    if (typeof effectId !== "number")
      throw Error("public_hosted_withdrawal_effect_missing");
    const effect = action.resolvedEffects?.[effectId];
    if (
      effect?.kind !== "take_hosted_credits" ||
      effect.sourceDefinitionId !== window.sourceDefinitionId ||
      effect.amount === undefined ||
      effect.remainingCounters === undefined ||
      effect.amount + effect.remainingCounters !== window.storedCredits
    )
      throw Error("public_hosted_withdrawal_result_missing");
    result.resolved = {
      ...window,
      effectId,
      amount: effect.amount,
      storedCredits: effect.remainingCounters,
      poolCredits: state.corp.credits,
    };
    chronicleParts.push({
      originStateVersion: prior.stateVersion,
      startId: CHRONICLE_START_SLOTS.choice,
      step: 1,
      owner: "corp",
      sourceDefinitionId: window.sourceDefinitionId,
      status: effect.amount === 0 ? "declined" : "completed",
      receipt: { kind: "withdrawalResolved" },
    });
  }
  if (
    next?.source === HOSTED_CREDIT_WITHDRAWAL &&
    next.choiceId !== prior?.choiceId
  ) {
    result.opened = withdrawalWindow(state);
    chronicleParts.push({
      originStateVersion: next.stateVersion,
      startId: CHRONICLE_START_SLOTS.choice,
      step: 0,
      owner: "corp",
      sourceDefinitionId: result.opened.sourceDefinitionId,
      status: "open",
      receipt: { kind: "withdrawalOpened" },
    });
  }
  return chronicleParts.length
    ? { hostedCreditWithdrawal: result, chronicleParts }
    : {};
}

// One draw/install parent can report alongside the single pending choice.
// Their source owners reserve distinct public start slots.
export function publicChoiceContext(
  before: GameState,
  state: GameState,
  action: LegalAction,
) {
  const install = publicRunnerDrawInstallContext(before, state, action);
  const completion = publicCompletionDrawContext(before, state, action);
  const gain = publicCreditGainContext(before, state, action);
  const withdrawal = publicHostedCreditWithdrawalContext(before, state, action);
  const replacement = publicRunnerDrawReplacementContext(before, state, action);
  const parts = [install, completion, gain, withdrawal, replacement].flatMap(context => context.chronicleParts ?? []);
  return {
    ...gain, ...withdrawal, ...replacement,
    ...(parts.length && {
      // Only one pending choice is owned before and after the action.
      // Keep producer order for equal origins.
      chronicleParts: parts.sort((left, right) => left.originStateVersion - right.originStateVersion),
    }),
  };
}
