import { holdsEmptyWindows } from "../window-hold";
import { returnActingSide } from "../../mechanics/acting-side";
import {
  BAD_PUBLICITY_LOSS_THRESHOLD,
  RUNNER_BAD_PUBLICITY_RESPONSE,
} from "@netgrid/shared";
import { runnerBadPublicityResponseCandidates } from "../../mechanics/runner-bad-publicity";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { selectedChoiceIds } from "./choice-validation";

export { RUNNER_BAD_PUBLICITY_RESPONSE } from "@netgrid/shared";
type Attempt = NonNullable<
  GameState["runnerBadPublicityAttempts"]
>["attempts"][number];

function applyAttempt(state: GameState, action: LegalAction, attempt: Attempt) {
  const before = state.corp.badPublicity;
  state.corp.badPublicity += attempt.remaining;
  action.payload = {
    ...action.payload,
    runnerBadPublicityAttempted:
      Number(action.payload?.runnerBadPublicityAttempted ?? 0) + attempt.amount,
    runnerBadPublicityPreventedTotal:
      Number(action.payload?.runnerBadPublicityPreventedTotal ?? 0) +
      (attempt.amount - attempt.remaining),
    runnerBadPublicityApplied:
      Number(action.payload?.runnerBadPublicityApplied ?? 0) + attempt.remaining,
    corpBadPublicityBefore: action.payload?.corpBadPublicityBefore ?? before,
    corpBadPublicityAfter: state.corp.badPublicity,
  };
  if (attempt.remaining <= 0) return;
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    {
      effectId:
        "runner-bad-publicity:" +
        action.actionId +
        ":" +
        (action.resolvedEffects?.length ?? 0),
      kind: "add_bad_publicity",
      visibility: "public",
      side: "corp",
      amount: attempt.remaining,
      reason: "card_effect",
      ...(attempt.sourceDefinitionId === undefined
        ? {}
        : { sourceDefinitionId: attempt.sourceDefinitionId }),
    },
  ];
}

/** Finish prevention before later instructions of the same paid Prep. */
export function advanceRunnerBadPublicityResponse(
  state: GameState,
  action: LegalAction,
) {
  const queue = state.runnerBadPublicityAttempts;
  if (!queue || queue.response || state.pendingChoice || state.winner) return;
  while (queue.attempts.length > 0) {
    const item = queue.attempts[0]!;
    // All simultaneous awards (e.g. Scaldan dice) have already triggered.
    // Once the loss is certain, finish their receipts without a phantom choice.
    const decided = state.corp.badPublicity >= BAD_PUBLICITY_LOSS_THRESHOLD;
    const responses = decided ? [] : runnerBadPublicityResponseCandidates(state);
    if (
      decided ||
      item.remaining <= 0 ||
      (!responses.length && !holdsEmptyWindows(state, "corp"))
    ) {
      applyAttempt(state, action, item);
      queue.attempts.shift();
      continue;
    }
    const choiceId =
      RUNNER_BAD_PUBLICITY_RESPONSE + ":" + (state.stateVersion + 1);
    queue.response = { resumeSide: state.activeSide, choiceId };
    state.activeSide = "corp";
    state.pendingChoice = {
      choiceId,
      source: RUNNER_BAD_PUBLICITY_RESPONSE,
      side: "corp",
      kind: "select_option",
      prompt: "Auf drohende schlechte Publicity reagieren?",
      presentationKey: "runner_bad_publicity_response",
      options: [
        { id: "decline", label: "Nicht reagieren", value: "decline" },
        ...responses.map((r) => ({
          id: r.optionId,
          label:
            r.kind === "rez"
              ? "Rezzen (" + r.fort + "): " + r.definition.title
              : r.definition.title +
                " (" +
                r.fort +
                "): " +
                r.sysopDefinition?.title +
                " (" +
                r.sysopFort +
                ") trashen",
          value: r.optionId,
          metadata: {
            creditCost: r.creditCost,
            targetServerId: r.fort,
            amount: state.corp.badPublicity + item.remaining,
            secondaryAmount: Math.min(item.remaining, r.rule.preventedPoints),
            preventionPoolCreditCost: r.rule.preventionCredits,
            optionKind:
              r.kind === "rez"
                ? "bad_publicity_response_rez"
                : "bad_publicity_response_prevent",
            targetDefinitionId: r.definition.id,
            ...(r.sysopDefinition
              ? { sourceDefinitionId: r.sysopDefinition.id }
              : {}),
          },
        })),
      ],
      minSelections: 1,
      maxSelections: 1,
      visibility: "hidden_info_barrier",
      stateVersion: state.stateVersion + 1,
    };
    action.payload = {
      ...action.payload,
      runnerBadPublicityResponseOffered: item.remaining,
    };
    return;
  }
  delete state.runnerBadPublicityAttempts;
}

export function resolveRunnerBadPublicityResponse(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  ports: {
    rez: (id: CardInstanceId, a: LegalAction) => void;
    trashSysop: (id: CardInstanceId, a: LegalAction) => void;
  },
): void {
  const q = state.runnerBadPublicityAttempts;
  const response = q?.response;
  const attempt = q?.attempts[0];
  const choice = state.pendingChoice;
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    !q ||
    !response ||
    !attempt ||
    attempt.remaining <= 0 ||
    state.activeSide !== "corp" ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    choice?.source !== RUNNER_BAD_PUBLICITY_RESPONSE ||
    choice.choiceId !== response.choiceId ||
    choice.stateVersion !== state.stateVersion ||
    player.selectedChoices?.choiceId !== choice.choiceId ||
    selected.length !== 1 ||
    !choice.options.some((option) => option.id === selected[0])
  )
    throw Error("runner_bad_publicity_response_stale");
  const id = selected[0]!;
  const candidate = runnerBadPublicityResponseCandidates(state).find(
    (option) => option.optionId === id,
  );
  const old = choice.options.find((option) => option.id === id);
  if (
    id !== "decline" &&
    (!candidate ||
      old?.metadata?.creditCost !== candidate.creditCost ||
      old.metadata.targetDefinitionId !== candidate.definition.id ||
      old.metadata.sourceDefinitionId !== candidate.sysopDefinition?.id)
  )
    throw Error("runner_bad_publicity_response_terms_changed");
  delete q.response;
  delete state.pendingChoice;
  returnActingSide(state, response.resumeSide);
  if (id === "decline") {
    applyAttempt(state, action, attempt);
    q.attempts.shift();
    if (!q.attempts.length) delete state.runnerBadPublicityAttempts;
    return;
  }
  if (!candidate) throw Error("runner_bad_publicity_response_option_missing");
  state.corp.credits -= candidate.creditCost;
  if (candidate.kind === "rez") {
    ports.rez(candidate.id, action);
    if (state.cardInstances[candidate.id]?.rezzed !== true)
      throw Error("special_bad_publicity_rez_failed");
    action.payload = {
      ...action.payload,
      badPublicityResponseRezDefinitionId: candidate.definition.id,
      badPublicityResponseRezCredits: candidate.creditCost,
    };
    return;
  }
  const sysop = candidate.sysopId;
  if (!sysop || !candidate.sysopDefinition)
    throw Error("bad_publicity_sysop_cost_missing");
  ports.trashSysop(sysop, action);
  if (!state.corp.archives.includes(sysop))
    throw Error("bad_publicity_sysop_cost_unpaid");
  const prevented = Math.min(attempt.remaining, candidate.rule.preventedPoints);
  attempt.remaining -= prevented;
  action.payload = {
    ...action.payload,
    badPublicityPreventionDefinitionId: candidate.definition.id,
    badPublicityPreventionSysopDefinitionId: candidate.sysopDefinition.id,
    badPublicityPreventionCredits: candidate.creditCost,
    badPublicityPreventedByResponse: prevented,
  };
}
