import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  canPayMaintenanceEntryCost,
  isInstalledCorpRoot,
  payMaintenanceEntryCost,
} from "../../mechanics/maintenance-state";
import { selectedChoiceIds } from "../choices/choice-validation";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { definitionFor } from "../state/card-server-lookup";
import { spendCredits } from "../state/economy-mutation";
import { uninstallCorpInstalledCardToHq } from "../state/zone-mutation";
import { successfulRunServerId } from "./run-server-identities";

const source = "successful_run.corp_root_to_hq";

export function corpRootToHqRule(definitionId: number) {
  const rule = cardImplementationForDefinitionId(
    definitionId,
  )?.successfulRunFollowups?.find((f) => f.kind === "corp_root_to_hq");
  if (!rule) return;
  if (
    rule.timing !== "after_successful_run_before_first_access" ||
    rule.target !== "other_own_agenda_or_node_in_source_root" ||
    rule.amount !== 1 ||
    rule.costs.length !== 2 ||
    rule.costs[0].kind !== "enter_maintenance" ||
    rule.costs[0].amount !== 1 ||
    rule.costs[1].kind !== "credit" ||
    !Number.isSafeInteger(rule.costs[1].amount) ||
    rule.costs[1].amount < 0
  )
    throw Error("corp_root_to_hq_contract_invalid");
  return rule;
}

export function corpRootToHqTargetIds(
  state: GameState,
  sourceId: string,
  serverId: string,
): string[] {
  const server = state.corp.servers.find((s) => s.id === serverId);
  return (server?.root ?? []).filter((id) => {
    const target = state.cardInstances[id];
    const type = definitionFor(state, id).type;
    return (
      id !== sourceId &&
      target?.owner === "corp" &&
      target.controller === "corp" &&
      isInstalledCorpRoot(state, id) &&
      target.zone.zone === "serverRoot" &&
      target.zone.serverId === serverId &&
      (type === "agenda" || type === "asset")
    );
  });
}

function quote(state: GameState, sourceId: string) {
  const run = state.run;
  const card = state.cardInstances[sourceId];
  const rule = card && corpRootToHqRule(card.definitionId);
  if (!rule) return;
  if (
    !run?.successfulRunCounterTriggersApplied ||
    run.breach ||
    state.winner ||
    !card ||
    card.owner !== "corp" ||
    card.controller !== "corp" ||
    !isInstalledCorpRoot(state, sourceId) ||
    !canPayMaintenanceEntryCost(state, sourceId)
  )
    return;
  const server = state.corp.servers.find(
    (s) => s.id === successfulRunServerId(run),
  );
  if (!server?.root.includes(sourceId)) return;
  const credits = rule.costs[1].amount;
  if (corpGeneralCreditAvailability(state) < credits) return;
  const targets = corpRootToHqTargetIds(state, sourceId, server.id);
  return { run, card, server, targets, credits };
}
function choiceId(q: NonNullable<ReturnType<typeof quote>>, id: string) {
  return `${source}:${JSON.stringify(q.run.runId)}:${q.server.id}:${id}`;
}

/** One optional, private target decision per active source before breach creation. */
export function openCorpRootToHq(state: GameState): boolean {
  if (!state.run || state.pendingChoice) return false;
  const server = state.corp.servers.find(
    (s) => s.id === successfulRunServerId(state.run!),
  );
  for (const id of server?.root.slice().sort() ?? []) {
    if (state.run.corpRootToHqDecidedSourceIds?.includes(id)) continue;
    const q = quote(state, id);
    if (!q?.targets.length) continue;
    (q.run.corpRootToHqDecidedSourceIds ??= []).push(id);
    q.run.successful = true;
    q.run.phase = "access";
    state.pendingChoice = {
      choiceId: choiceId(q, id),
      source,
      sourceCardInstanceId: id,
      sourceCardDefinitionId: q.card.definitionId,
      side: "corp",
      kind: "select_cards",
      presentationKey: "corp_root_to_hq",
      prompt:
        "Eine andere eigene Agenda oder Node aus diesem Fort nach HQ zurücknehmen oder verzichten",
      options: q.targets.map((targetId) => ({
        id: targetId,
        value: targetId,
        label: definitionFor(state, targetId).title,
        publicLabel: "Karte",
        metadata: {
          targetCardInstanceId: targetId,
          targetDefinitionId: definitionFor(state, targetId).id,
          creditCost: q.credits,
          targetServerId: q.server.id,
        },
      })),
      minSelections: 0,
      maxSelections: 1,
      visibility: "hidden_info_barrier",
      stateVersion: state.stateVersion + 1,
    };
    state.activeSide = "corp";
    return true;
  }
  return false;
}

/** All bindings and the complete price are rechecked before either cost is paid. */
export function resolveCorpRootToHq(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  resume: () => void,
) {
  const choice = state.pendingChoice;
  const id = choice?.sourceCardInstanceId;
  const q = id ? quote(state, id) : undefined;
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    !q ||
    !id ||
    !choice ||
    choice.source !== source ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    action.payload?.choiceId !== choice.choiceId ||
    choice.choiceId !== choiceId(q, id) ||
    choice.stateVersion !== state.stateVersion ||
    choice.sourceCardDefinitionId !== q.card.definitionId ||
    !q.run.corpRootToHqDecidedSourceIds?.includes(id) ||
    selected.length > 1 ||
    selected.some(
      (targetId) =>
        !q.targets.includes(targetId) ||
        !choice.options.some(
          (o) =>
            o.id === targetId &&
            o.value === targetId &&
            o.metadata?.targetDefinitionId ===
              definitionFor(state, targetId).id &&
            o.metadata?.creditCost === q.credits &&
            o.metadata?.targetServerId === q.server.id,
        ),
    )
  )
    throw Error("corp_root_to_hq_choice_binding_invalid");
  const targetId = selected[0];
  const target = targetId ? state.cardInstances[targetId]! : undefined;
  // Only identities that were already public may enter the public outcome.
  const publicTarget = target?.faceup === true || target?.rezzed === true;
  action.payload = {
    ...action.payload,
    corpRootToHqSourceDefinitionId: q.card.definitionId,
    corpRootToHqReturned: targetId !== undefined,
    corpRootToHqServerId: q.server.id,
    corpRootToHqCreditsPaid: targetId ? q.credits : 0,
    ...(targetId
      ? { corpRootToHqTargetPosition: q.server.root.indexOf(targetId) + 1 }
      : {}),
    ...(publicTarget
      ? { corpRootToHqTargetDefinitionId: target!.definitionId }
      : {}),
  };
  if (targetId) {
    spendCredits(state, "corp", q.credits);
    payMaintenanceEntryCost(state, id);
    uninstallCorpInstalledCardToHq(state, targetId);
  }
  delete state.pendingChoice;
  if (!state.winner) resume();
}
