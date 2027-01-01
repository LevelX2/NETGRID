import type { CardInstanceId, GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { effectiveSubtypesForCard } from "../../ability-engine/card-implementation-modifiers";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { installedCorpPosition } from "../../mechanics/installed-corp-position";
import {
  appendPublicCounterMutation,
  publicCounterMutation,
} from "../../mechanics/public-counter-mutations";
import { selectedChoiceIds } from "../choices/choice-validation";
import { requireCorpRezSubtype } from "../rez/corp-rez-subtype";
import { definitionFor } from "../state/card-server-lookup";
import { cardCounter, spendCardCounter } from "../state/turn-flags-counters";

export const CORP_START_SUBTYPE_STRAIN_REPAIR = "corp_start.subtype_strain_repair";

function quote(state: GameState, sourceId: CardInstanceId) {
  const source = state.cardInstances[sourceId];
  if (!source?.rezzed || source.maintenance || source.controller !== "corp" || source.zone.side !== "corp" || source.zone.zone !== "serverRoot") return;
  const rule = cardImplementationForDefinitionId(source.definitionId)?.lifecycle?.on_corp_start_optional_strain_repair;
  if (!rule) return;
  const fort = state.corp.servers.find((candidate) => candidate.root.includes(sourceId));
  if (!fort || rule.amount !== 1) throw Error("corp_start_subtype_strain_repair_rule_invalid");
  const subtype = requireCorpRezSubtype(state, sourceId);
  const targets = fort.ice.flatMap((id) => {
    const ice = state.cardInstances[id];
    const definition = definitionFor(state, id);
    const counters = cardCounter(state, id, "strain");
    return ice?.controller === "corp" && counters >= rule.amount &&
      effectiveSubtypesForCard(state, id, definition).includes(subtype)
      ? [{ id, counters, definition }] : [];
  });
  return { source, fort, targets, rule };
}

export function dueCorpStartSubtypeStrainRepair(state: GameState, sourceId: CardInstanceId): boolean {
  return Boolean(quote(state, sourceId)?.targets.length);
}

export function openCorpStartSubtypeStrainRepair(state: GameState, sourceId: CardInstanceId): boolean {
  const q = quote(state, sourceId);
  if (!q?.targets.length) return false;
  const version = state.stateVersion + 1;
  state.pendingChoice = {
    choiceId: `${CORP_START_SUBTYPE_STRAIN_REPAIR}:${sourceId}:${version}`,
    source: CORP_START_SUBTYPE_STRAIN_REPAIR,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: q.source.definitionId,
    side: "corp",
    kind: "select_option",
    presentationKey: "corp_start_subtype_strain_repair",
    prompt: "Entferne 1 Verschleißmarker von einem passenden ICE an diesem Fort oder verzichte.",
    options: [
      { id: "decline", label: "Verzichten", value: "decline" },
      ...q.targets.map((target) => ({
        id: `repair:${target.id}`,
        label: target.definition.title,
        value: target.id,
        metadata: { targetCardInstanceId: target.id, targetServerId: q.fort.id, amount: q.rule.amount },
      })),
    ],
    minSelections: 1,
    maxSelections: 1,
    visibility: q.rule.visibility,
    stateVersion: version,
  };
  return true;
}

export function resolveCorpStartSubtypeStrainRepair(state: GameState, action: LegalAction, player: PlayerAction): void {
  const choice = state.pendingChoice;
  const sourceId = choice?.sourceCardInstanceId;
  const q = sourceId ? quote(state, sourceId) : undefined;
  const ids = selectedChoiceIds(player.selectedChoices);
  const selected = choice?.options.find((option) => option.id === ids[0] && option.selectable !== false);
  if (!q || !sourceId || !choice || choice.source !== CORP_START_SUBTYPE_STRAIN_REPAIR ||
    choice.side !== "corp" || player.side !== "corp" || action.side !== "corp" ||
    choice.sourceCardDefinitionId !== q.source.definitionId ||
    choice.stateVersion !== state.stateVersion || action.payload?.choiceId !== choice.choiceId ||
    choice.choiceId !== `${CORP_START_SUBTYPE_STRAIN_REPAIR}:${sourceId}:${state.stateVersion}` ||
    !state.corpTurnFlags?.corpStartOfTurnResolvedSourceIds?.includes(sourceId) ||
    ids.length !== 1 || !selected
  ) throw Error("corp_start_subtype_strain_repair_choice_unbound");
  if (selected.id !== "decline") {
    const target = q.targets.find((candidate) => selected.value === candidate.id && selected.id === `repair:${candidate.id}`);
    const scope = target && installedCorpPosition(state, target.id);
    if (!target || !scope || selected.metadata?.targetCardInstanceId !== target.id ||
      selected.metadata?.targetServerId !== q.fort.id || selected.metadata?.amount !== q.rule.amount)
      throw Error("corp_start_subtype_strain_repair_target_unbound");
    spendCardCounter(state, target.id, "strain", q.rule.amount);
    appendPublicCounterMutation(action, publicCounterMutation({
      operation: "remove", scope, counterType: "strain", before: target.counters,
      after: target.counters - q.rule.amount,
    }));
  }
  delete state.pendingChoice;
}
