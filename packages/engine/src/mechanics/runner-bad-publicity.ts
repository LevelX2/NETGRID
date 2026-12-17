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
