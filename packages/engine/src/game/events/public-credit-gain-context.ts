import { CHRONICLE_START_SLOTS, readCompleteChoiceBindings } from "@netgrid/shared";
import type {
  GameState,
  LegalAction,
  PublicChroniclePart,
  PublicCreditGainWindow,
  PublicEventPayload,
} from "@netgrid/shared";

type PendingGain = NonNullable<GameState["pendingCorpCreditGainReplacement"]>;

/** Only the gain's publicly known source is published, never the ICE predicate. */
function windowFacts(
  state: GameState,
  pending: PendingGain,
  choiceId: string,
): PublicCreditGainWindow {
  const card = pending.sourceCardId
    ? state.cardInstances[pending.sourceCardId]
    : undefined;
  return {
    choiceId,
    requestedCredits: pending.requestedAmount,
    ...(pending.sourceReason === "unsuccessful_run"
      ? { reason: pending.sourceReason }
      : {}),
    ...(pending.serverId ? { serverId: pending.serverId } : {}),
    ...(pending.serverLabel ? { serverLabel: pending.serverLabel } : {}),
    ...(card && (card.faceup || card.rezzed)
      ? {
          sourceCardInstanceId: card.instanceId,
          sourceDefinitionId: card.definitionId,
        }
      : {}),
  };
}

function gainWindow(state: GameState, pending: PendingGain, step: 0 | 1) {
  const choice = state.pendingChoice;
  const origin = readCompleteChoiceBindings(
    choice?.source,
    "investment_firm.credit_gain",
  );
  if (
    !choice ||
    choice.side !== "corp" ||
    choice.visibility !== "public" ||
    !choice.choiceId ||
    !origin ||
    origin.stateVersion !== state.stateVersion ||
    origin.stateVersion <= 0
  )
    throw Error("public_credit_gain_origin_binding_invalid");
  const window = windowFacts(state, pending, choice.choiceId);
  const part: PublicChroniclePart = {
    originStateVersion: origin.stateVersion,
    // At most one new allocation can be pending at the end of an action.
    startId: CHRONICLE_START_SLOTS.choice,
    step,
    owner: choice.side,
    ...(window.sourceDefinitionId !== undefined
      ? { sourceDefinitionId: window.sourceDefinitionId }
      : {}),
    status: step === 0 ? "open" : "completed",
    receipt:
      step === 0
        ? { kind: "creditGainOpened" }
        : { kind: "creditGainResolved" },
  };
  return { window, part };
}

export function publicCreditGainContext(
  before: GameState,
  state: GameState,
  action: LegalAction,
): Pick<PublicEventPayload, "creditGainReplacement" | "chronicleParts"> {
  const previous = before.pendingCorpCreditGainReplacement;
  const next = state.pendingCorpCreditGainReplacement;
  if (!previous && !next) return {};
  const chronicleParts: PublicChroniclePart[] = [];
  const result: NonNullable<PublicEventPayload["creditGainReplacement"]> = {};
  if (action.type === "resolve_choice" && previous) {
    const { window: opened, part } = gainWindow(before, previous, 1);
    chronicleParts.push(part);
    const redirected = action.payload?.investmentFirmRedirectedAmount;
    const hosted = action.payload?.investmentFirmCreditsAddedTotal;
    const intercepted = action.payload?.creditGainInterceptedAmount;
    if (
      typeof redirected !== "number" ||
      typeof hosted !== "number" ||
      typeof intercepted !== "number" ||
      ![redirected, hosted, intercepted].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ) ||
      redirected + intercepted > previous.requestedAmount
    )
      throw Error("public_credit_gain_result_binding_invalid");
    const targetId = action.payload?.investmentFirmSelectedSourceCardId;
    const target =
      typeof targetId === "string"
        ? Object.values(state.cardInstances).find(
            (card) => card.instanceId === targetId,
          )
        : undefined;
    if (redirected > 0 && (!target?.rezzed || !target.faceup))
      throw Error("public_credit_gain_target_binding_invalid");
    result.resolved = {
      ...(opened.sourceDefinitionId !== undefined
        ? opened
        : windowFacts(state, previous, opened.choiceId)),
      poolCredits: previous.requestedAmount - redirected - intercepted,
      redirectedCredits: redirected,
      hostedCredits: hosted,
      interceptedCredits: intercepted,
      ...(target
        ? {
            targetCardInstanceId: target.instanceId,
            targetDefinitionId: target.definitionId,
          }
        : {}),
    };
  }
  if (next && (!previous || result.resolved)) {
    const { window, part } = gainWindow(state, next, 0);
    result.opened = window;
    chronicleParts.push(part);
  }
  return chronicleParts.length
    ? { creditGainReplacement: result, chronicleParts }
    : {};
}
