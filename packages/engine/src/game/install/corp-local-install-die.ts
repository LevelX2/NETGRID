import { isCorpRootAt } from "../../mechanics/corp-root-zone";
import { RandomPurposeCode, type GameState, type LegalAction, type PlayerAction } from "@netgrid/shared";
import { isInstalledCorpCardAdvanceable } from "../../mechanics/corp-development";
import { isActionQuoteTransition } from "../action-quote-projection";
import { selectedChoiceIds } from "../choices/choice-validation";
import { placeAdvancementCounters } from "../counters/place-advancement-counters";
import { definitionFor } from "../state/card-server-lookup";
import { rollDeterministicDie } from "../state/draw-random";

export const LOCAL_INSTALL_DIE_ADVANCE = "corp.local_install_die_advance";

function exactLocalAdvanceTarget(state: GameState, sequence: NonNullable<GameState["corpHqInstallSequence"]>) {
  const [target] = sequence.installedIds;
  const fort = sequence.localDie?.serverId;
  return target && fort &&
    state.corp.servers.some((s) => s.id === fort && s.root.includes(target)) &&
    isInstalledCorpCardAdvanceable(state, target) ? target : undefined;
}

export function resumeCorpLocalInstallDie(
  state: GameState,
  action: LegalAction,
  trashInstalled: (state: GameState, id: NonNullable<GameState["corpHqInstallSequence"]>["sourceId"], action: LegalAction) => void,
): void {
  const sequence = state.corpHqInstallSequence;
  const local = sequence?.localDie;
  if (!sequence || !local || sequence.remaining !== 0 || state.pendingChoice || state.eventModificationWindow ||
      state.winner || isActionQuoteTransition(state) || local.roll !== undefined) return;
  const [installed] = sequence.installedIds;
  if (!installed || sequence.installedIds.length !== 1) throw Error("local_install_die_target_unbound");
  const source = sequence.sourceId;
  const definition = definitionFor(state, source);
  const roll = rollDeterministicDie(state, [RandomPurposeCode.LocalInstallDie, source, installed, state.stateVersion + 1]);
  const zone = state.cardInstances[source]?.zone;
  const canTrash = roll === 6 && !!zone && isCorpRootAt(zone, local.serverId);
  const target = roll === 1 || roll === 2 ? exactLocalAdvanceTarget(state, sequence) : undefined;
  (action.resolvedEffects ??= []).push({
    effectId: `${definition.id}.effect.${action.resolvedEffects?.length ?? 0}.local_install_die`,
    kind: "counter_change",
    reason: "local_install_then_die_roll",
    visibility: "public",
    side: "corp",
    sourceDefinitionId: definition.id,
    sourceTitle: definition.title,
    dieRoll: roll,
    dieSize: 6,
    randomCounterAfter: state.randomCounter,
    randomPurpose: RandomPurposeCode.LocalInstallDie,
    randomEffectOutcome: target ? "advance_available" : canTrash ? "source_trashed" : roll === 6 ? "source_already_left" : "none",
  });
  if (target && (roll === 1 || roll === 2)) {
    local.roll = roll;
    const version = state.stateVersion + 1;
    state.pendingChoice = {
      choiceId: `${LOCAL_INSTALL_DIE_ADVANCE}:${version}`,
      source: LOCAL_INSTALL_DIE_ADVANCE,
      side: "corp",
      sourceCardDefinitionId: definition.id,
      sourceCardInstanceId: source,
      kind: "select_option",
      presentationKey: "local_install_then_die_advance",
      visibility: "hidden_info_barrier",
      prompt: "Einen Entwicklungsmarker auf die soeben installierte Karte legen?",
      stateVersion: version,
      minSelections: 1,
      maxSelections: 1,
      options: [
        { id: "advance", value: "advance", label: "Entwickeln", metadata: { targetDefinitionId: definitionFor(state, target).id } },
        { id: "decline", value: "decline", label: "Ablehnen" },
      ],
    };
  } else {
    delete state.corpHqInstallSequence;
    if (canTrash) trashInstalled(state, source, action);
  }
}

export function resolveCorpLocalInstallAdvance(state: GameState, action: LegalAction, player: PlayerAction): void {
  const choice = state.pendingChoice;
  const sequence = state.corpHqInstallSequence;
  const local = sequence?.localDie;
  const ids = selectedChoiceIds(player.selectedChoices);
  if (!choice || choice.source !== LOCAL_INSTALL_DIE_ADVANCE || choice.side !== "corp" || action.side !== "corp" ||
      choice.stateVersion !== state.stateVersion || !sequence || !local?.roll || sequence.remaining !== 0 ||
      choice.sourceCardInstanceId !== sequence.sourceId || ids.length !== 1 ||
      !["advance", "decline"].includes(ids[0]!))
    throw Error("local_install_die_advance_choice_stale");
  const source = definitionFor(state, sequence.sourceId);
  const sourceDefinitionId = source.id;
  if (ids[0] === "advance") {
    const installed = exactLocalAdvanceTarget(state, sequence);
    if (!installed) throw Error("local_install_die_advance_target_stale");
    placeAdvancementCounters(state, action, {
      sourceCardId: sequence.sourceId, sourceDefinitionId, sourceServerId: local.serverId,
    }, {
      kind: "distribute_advancement_counters", amount: 1, target: "installed_advanceable_cards",
      distribution: "single_target", sameServerAsSource: true, visibility: "public",
    }, [[installed, 1]]);
  }
  (action.resolvedEffects ??= []).push({
    effectId: `${sourceDefinitionId}.effect.${action.resolvedEffects?.length ?? 0}.local_install_die_advance`,
    kind: "counter_change",
    reason: ids[0] === "advance" ? "local_install_then_die_advanced" : "local_install_then_die_declined",
    visibility: "public",
    side: "corp",
    sourceDefinitionId,
    sourceTitle: source.title,
  });
  delete state.pendingChoice;
  delete state.corpHqInstallSequence;
}
