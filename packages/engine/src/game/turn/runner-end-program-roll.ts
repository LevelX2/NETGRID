import { RandomPurposeCode } from "@netgrid/shared";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";
import { ensureRunnerTurnFlags } from "../state/turn-flags-counters";
import { rollDeterministicDie } from "../state/draw-random";
import { selectedChoiceIds } from "../choices/choice-validation";

export const RUNNER_END_PROGRAM_ROLL_SOURCE = "runner_end.program_return_roll";

function rule(state: GameState, id: CardInstanceId) {
  const instance = state.cardInstances[id];
  if (
    !state.runner.rig.resources.includes(id) ||
    !instance?.faceup ||
    instance.maintenance ||
    instance.controller !== "runner"
  )
    return;
  const def = definitionFor(state, id);
  const effect = cardImplementationForDefinitionId(
    def.id,
  )?.runnerUtilityLongtail;
  if (effect?.kind !== "end_turn_die_return_installed_program") return;
  if (
    effect.dieFaces !== 6 ||
    effect.returnOn !== 1 ||
    effect.visibility !== "public"
  )
    throw Error("runner_end_program_return_rule_invalid");
  return { def, effect };
}

function eligiblePrograms(state: GameState) {
  return state.runner.rig.programs
    .filter((id) => {
      const card = state.cardInstances[id];
      return (
        card?.controller === "runner" &&
        card.zone.zone === "rig" &&
        definitionFor(state, id).type === "program"
      );
    })
    .sort();
}

export function advanceRunnerEndProgramRoll(
  state: GameState,
  action: LegalAction,
): boolean {
  const flags = ensureRunnerTurnFlags(state);
  const resolved = new Set(flags.runnerEndProgramRollResolvedSourceIds ?? []);
  const receipts: {
    sourceDefinitionId: number;
    roll: number;
    choiceOpened: boolean;
  }[] = [];
  for (const id of state.runner.rig.resources.slice().sort()) {
    if (resolved.has(id)) continue;
    const bound = rule(state, id);
    if (!bound) continue;
    if (state.pendingChoice || state.activeSide !== "runner")
      throw Error("runner_end_program_return_window_invalid");
    resolved.add(id);
    flags.runnerEndProgramRollResolvedSourceIds = [...resolved];
    const roll = rollDeterministicDie(state, [
      RandomPurposeCode.RunnerEndProgramReturnDie,
      bound.def.id,
      state.stateVersion,
      id,
    ]);
    const targetIds =
      roll === bound.effect.returnOn ? eligiblePrograms(state) : [];
    receipts.push({
      sourceDefinitionId: bound.def.id,
      roll,
      choiceOpened: targetIds.length > 0,
    });
    if (targetIds.length > 0) {
      state.pendingChoice = {
        choiceId: `${RUNNER_END_PROGRAM_ROLL_SOURCE}:${id}:${state.stateVersion + 1}`,
        source: RUNNER_END_PROGRAM_ROLL_SOURCE,
        sourceCardInstanceId: id,
        sourceCardDefinitionId: bound.def.id,
        side: "runner",
        kind: "select_cards",
        prompt: "Ein installiertes Programm zurücknehmen",
        options: targetIds.map((cardId) => ({
          id: cardId,
          value: cardId,
          label: definitionFor(state, cardId).title,
        })),
        minSelections: 1,
        maxSelections: 1,
        visibility: "private_to_side",
        stateVersion: state.stateVersion + 1,
      };
      break;
    }
  }
  if (receipts.length)
    action.payload = {
      ...action.payload,
      runnerEndProgramRollReceiptsJson: JSON.stringify(receipts),
    };
  if (state.pendingChoice?.source === RUNNER_END_PROGRAM_ROLL_SOURCE)
    return true;
  delete flags.runnerEndProgramRollResolvedSourceIds;
  return false;
}

export function resolveRunnerEndProgramRoll(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  returnInstalledProgramsToGrip: (ids: readonly CardInstanceId[]) => {
    publicPayload: Record<string, string | number | boolean>;
  },
) {
  const choice = state.pendingChoice,
    id = choice?.sourceCardInstanceId;
  const b = id && rule(state, id);
  const picked = selectedChoiceIds(player.selectedChoices);
  const target = picked[0];
  if (
    !id ||
    !b ||
    choice?.source !== RUNNER_END_PROGRAM_ROLL_SOURCE ||
    choice.sourceCardDefinitionId !== b.def.id ||
    choice.stateVersion !== state.stateVersion ||
    action.side !== "runner" ||
    player.side !== "runner" ||
    player.selectedChoices?.choiceId !== choice.choiceId ||
    !state.runnerTurnFlags?.runnerEndProgramRollResolvedSourceIds?.includes(
      id,
    ) ||
    picked.length !== 1 ||
    !target ||
    !choice.options.some((o) => o.id === target && o.value === target) ||
    !eligiblePrograms(state).includes(target)
  )
    throw Error("runner_end_program_return_choice_invalid");
  const card = state.cardInstances[target]!;
  const publicDefinitionId = card.faceup ? card.definitionId : undefined;
  delete state.pendingChoice;
  const moved = returnInstalledProgramsToGrip([target]);
  const returned = state.runner.grip.includes(target);
  action.payload = {
    ...action.payload,
    runnerEndProgramReturnSourceDefinitionId: b.def.id,
    runnerEndProgramReturned: returned,
    runnerEndProgramRemovedInstead: !returned,
    ...(typeof moved.publicPayload.daemonHostedTrashCount === "number" &&
    moved.publicPayload.daemonHostedTrashCount > 0
      ? { daemonHostedTrashCount: moved.publicPayload.daemonHostedTrashCount }
      : {}),
    ...(publicDefinitionId === undefined
      ? {}
      : { runnerEndProgramReturnedDefinitionId: publicDefinitionId }),
  };
}
