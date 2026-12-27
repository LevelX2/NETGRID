import { RUNNER_BAD_PUBLICITY_RESPONSE } from "@netgrid/shared";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  CardDefinitionId,
  GameState,
  ServerId,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import { isInstalledCorpRoot } from "./maintenance-state";

function definitionFor(state: GameState, cardId: CardInstanceId) {
  const instance = state.cardInstances[cardId];
  const definition = instance && CARD_DEFINITIONS_BY_ID[instance.definitionId];
  if (!definition) throw Error("bad_publicity_response_definition_missing");
  return definition;
}

type DefenseRule = NonNullable<
  NonNullable<
    ReturnType<typeof engineCardByDefinitionId>
  >["engine"]["corpBadPublicityDefense"]
>;
export function runnerBadPublicityResponseCandidates(state: GameState) {
  const roots = state.corp.servers.flatMap((server) =>
    server.root.map((id) => ({ id, fort: server.id })),
  );
  const sysops = roots.filter(({ id }) => {
    const card = state.cardInstances[id];
    return (
      card?.rezzed === true &&
      card.controller === "corp" &&
      card.owner === "corp" &&
      card.maintenance !== true &&
      definitionFor(state, id).subtypes.includes("sysop")
    );
  });
  return roots.flatMap<{
    optionId: string;
    kind: "rez" | "prevent";
    id: CardInstanceId;
    fort: Exclude<ServerId, "new_remote">;
    rule: DefenseRule;
    definition: ReturnType<typeof definitionFor>;
    creditCost: number;
    sysopId: CardInstanceId | undefined;
    sysopDefinition: ReturnType<typeof definitionFor> | undefined;
    sysopFort: string | undefined;
  }>(({ id, fort }) => {
    const card = state.cardInstances[id];
    const rule =
      card &&
      engineCardByDefinitionId(card.definitionId)?.engine
        .corpBadPublicityDefense;
    if (
      !card ||
      !rule ||
      !isInstalledCorpRoot(state, id) ||
      card.controller !== "corp" ||
      card.owner !== "corp" ||
      card.maintenance === true
    )
      return [];
    const definition = definitionFor(state, id);
    if (!card.rezzed) {
      return state.corp.credits >= rule.responseRezCredits
        ? [
            {
              optionId: "rez:" + id,
              kind: "rez" as const,
              id,
              fort,
              rule,
              definition,
              creditCost: rule.responseRezCredits,
              sysopId: undefined,
              sysopDefinition: undefined,
              sysopFort: undefined,
            },
          ]
        : [];
    }
    if (state.corp.credits < rule.preventionCredits) return [];
    return sysops.map((sysop) => ({
      optionId: "prevent:" + id + ":" + sysop.id,
      kind: "prevent" as const,
      id,
      fort,
      rule,
      definition,
      creditCost: rule.preventionCredits,
      sysopId: sysop.id,
      sysopDefinition: definitionFor(state, sysop.id),
      sysopFort: sysop.fort,
    }));
  });
}

/** Gains originating in a Corp card or game rule never pass through this owner. */
export function addRunnerCausedBadPublicity(
  state: GameState,
  amount: number,
  publicSourceDefinitionId?: CardDefinitionId,
): number {
  if (!Number.isSafeInteger(amount) || amount <= 0)
    throw Error("runner_bad_publicity_amount_invalid");
  if (
    !state.runnerBadPublicityAttempts &&
    !state.reinforcedWindowHold?.corp &&
    !runnerBadPublicityResponseCandidates(state).length
  ) {
    state.corp.badPublicity += amount;
    return amount;
  }
  (state.runnerBadPublicityAttempts ??= { attempts: [] }).attempts.push({
    amount,
    remaining: amount,
    ...(publicSourceDefinitionId !== undefined
      ? { sourceDefinitionId: publicSourceDefinitionId }
      : {}),
  });
  return 0;
}

// Snapshot the ordered obligations after each transition, including partial
// prevention. The previous event is independent of the mutable queue.
export function publicityProgress(state: GameState) {
  const queue = state.runnerBadPublicityAttempts;
  if (!queue) return;
  return JSON.stringify([
    queue.attempts.map((a) => [a.amount, a.remaining, a.sourceDefinitionId]),
    state.pendingRunnerOnPlay,
    queue.response?.resumeSide,
    queue.response?.choiceId,
    state.pendingChoice?.source,
    state.pendingChoice?.choiceId,
    state.pendingChoice?.stateVersion,
    state.pendingChoice?.side,
  ]);
}

export function publicityBindingError(state: GameState) {
  const q = state.runnerBadPublicityAttempts;
  const last = state.eventLog.at(-1);
  const choice = state.pendingChoice;
  const responding = choice?.source === RUNNER_BAD_PUBLICITY_RESPONSE;
  if (!q && !responding && last?.publicityProgress === undefined) return;
  if (
    !q ||
    !last ||
    last.stateVersionAfter !== state.stateVersion ||
    state.winner ||
    !Array.isArray(q.attempts) ||
    !q.attempts.length ||
    q.attempts.some(
      (a) =>
        !a ||
        !Number.isSafeInteger(a.amount) ||
        a.amount <= 0 ||
        !Number.isSafeInteger(a.remaining) ||
        a.remaining < 0 ||
        a.remaining > a.amount ||
        a.sourceDefinitionId === null,
    ) ||
    responding !== !!q.response ||
    (responding &&
      (q.response?.choiceId !== choice.choiceId ||
        choice.side !== "corp" ||
        state.activeSide !== "corp" ||
        choice.stateVersion !== state.stateVersion)) ||
    last.publicityProgress !== publicityProgress(state)
  )
    return "runner_bad_publicity_progress_invalid";
}
