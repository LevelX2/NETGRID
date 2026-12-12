import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { isInstalledCorpRoot } from "../../mechanics/maintenance-state";
import { selectedChoiceIds } from "../choices/choice-validation";
import { successfulRunServerId } from "./run-server-identities";

export const storedAccessLimitSource =
  "successful_run.corp_stored_access_limit";

export function storedAccessLimitRule(definitionId: number) {
  const rules = cardImplementationForDefinitionId(
    definitionId,
  )?.successfulRunFollowups?.filter(
    (r) => r.kind === "corp_stored_access_limit",
  );
  if (!rules?.length) return;
  const rule = rules[0]!;
  if (
    rules.length !== 1 ||
    rule.timing !== "after_successful_run_before_first_access" ||
    rule.target !== "stored_cards_in_source_fort" ||
    !Number.isSafeInteger(rule.maximum) ||
    rule.maximum < 1 ||
    rule.cost.kind !== "trash_source" ||
    rule.visibility !== "public"
  )
    throw Error("stored_access_limit_rule_invalid");
  return rule;
}

export function currentStoredAccessLimitSource(
  state: GameState,
  sourceId: string,
) {
  const run = state.run;
  const card = state.cardInstances[sourceId];
  const rule = card && storedAccessLimitRule(card.definitionId);
  if (
    !run?.successfulRunCounterTriggersApplied ||
    run.breach ||
    run.accessedCardId ||
    state.winner ||
    !card ||
    !rule ||
    !isInstalledCorpRoot(state, sourceId) ||
    card.controller !== "corp" ||
    card.owner !== "corp" ||
    !card.rezzed ||
    card.maintenance
  )
    return;
  const serverId = successfulRunServerId(run);
  if (serverId !== "hq" && serverId !== "rd") return;
  if (card.zone.zone !== "serverRoot" || card.zone.serverId !== serverId)
    return;
  return { run, card, rule, serverId };
}

function choiceId(
  q: NonNullable<ReturnType<typeof currentStoredAccessLimitSource>>,
) {
  return `${storedAccessLimitSource}:${q.run.runId}:${q.serverId}:${q.card.instanceId}`;
}

export function openCorpStoredAccessLimit(state: GameState): boolean {
  if (!state.run || state.pendingChoice) return false;
  const server = state.corp.servers.find(
    (s) => s.id === successfulRunServerId(state.run!),
  );
  for (const id of server?.root.slice().sort() ?? []) {
    if (state.run.corpStoredAccessLimitDecidedSourceIds?.includes(id)) continue;
    const q = currentStoredAccessLimitSource(state, id);
    if (!q) continue;
    (q.run.corpStoredAccessLimitDecidedSourceIds ??= []).push(id);
    q.run.successful = true;
    q.run.phase = "access";
    state.pendingChoice = {
      choiceId: choiceId(q),
      source: storedAccessLimitSource,
      sourceCardInstanceId: id,
      sourceCardDefinitionId: q.card.definitionId,
      side: "corp",
      kind: "select_option",
      presentationKey: "corp_stored_access_limit",
      prompt:
        "Quelle trashen und gespeicherte Zugriffe begrenzen oder verzichten",
      options: ["use", "decline"].map((value) => ({
        id: value,
        value,
        label: value,
        metadata: {
          optionKind: value,
          amount: q.rule.maximum,
          targetServerId: q.serverId,
        },
      })),
      minSelections: 1,
      maxSelections: 1,
      visibility: "public",
      stateVersion: state.stateVersion + 1,
    };
    state.activeSide = "corp";
    return true;
  }
  return false;
}

type Trash = (id: string, action: LegalAction) => void;

/** Execution and private quotes share this paid transition. The effect captures
 * its fort and source before the ordinary trash/leave-play owner runs. */
export function payStoredAccessLimit(
  state: GameState,
  id: string,
  action: LegalAction,
  trash: Trash,
): void {
  const q = currentStoredAccessLimitSource(state, id);
  if (!q) throw Error("stored_access_limit_source_unavailable");
  const limit = {
    runId: q.run.runId,
    sourceCardInstanceId: id,
    sourceDefinitionId: q.card.definitionId,
    serverId: q.serverId,
    maximum: q.rule.maximum,
  };
  trash(id, action);
  if (state.cardInstances[id]?.zone.zone !== "archives")
    throw Error("stored_access_limit_trash_cost_unpaid");
  if (state.run?.runId === limit.runId)
    (state.run.storedAccessLimits ??= []).push(limit);
}

export function resolveCorpStoredAccessLimit(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  trash: Trash,
  resume: () => void,
): void {
  const choice = state.pendingChoice;
  const id = choice?.sourceCardInstanceId;
  const q = id ? currentStoredAccessLimitSource(state, id) : undefined;
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    !q ||
    !id ||
    !choice ||
    choice.source !== storedAccessLimitSource ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    action.payload?.choiceId !== choice.choiceId ||
    choice.choiceId !== choiceId(q) ||
    choice.stateVersion !== state.stateVersion ||
    choice.sourceCardDefinitionId !== q.card.definitionId ||
    !q.run.corpStoredAccessLimitDecidedSourceIds?.includes(id) ||
    selected.length !== 1 ||
    !["use", "decline"].includes(selected[0]!) ||
    !choice.options.some(
      (o) =>
        o.id === selected[0] &&
        o.value === selected[0] &&
        o.metadata?.amount === q.rule.maximum &&
        o.metadata.targetServerId === q.serverId,
    )
  )
    throw Error("stored_access_limit_choice_binding_invalid");
  const used = selected[0] === "use";
  delete state.pendingChoice;
  if (used) payStoredAccessLimit(state, id, action, trash);
  action.payload = {
    ...action.payload,
    storedAccessLimitSourceDefinitionId: q.card.definitionId,
    storedAccessLimitUsed: used,
    storedAccessLimitServerId: q.serverId,
    storedAccessLimitMaximum: q.rule.maximum,
  };
  if (state.pendingChoice)
    throw Error("stored_access_limit_cost_continuation_unsupported");
  if (!state.winner) resume();
}
