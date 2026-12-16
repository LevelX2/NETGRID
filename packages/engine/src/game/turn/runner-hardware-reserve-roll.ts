import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { selectedChoiceIds } from "../choices/choice-validation";
import { cardCounter, setCardCounter } from "../state/turn-flags-counters";
import { rollDeterministicDie } from "../state/draw-random";

export const RUNNER_HARDWARE_RESERVE_ROLL_SOURCE =
  "runner_start.hardware_reserve_roll";

function reserveRuleForInstalledProgram(state: GameState, id: CardInstanceId) {
  const instance = state.cardInstances[id];
  if (
    !instance ||
    instance.controller !== "runner" ||
    !state.runner.rig.programs.includes(id)
  )
    return undefined;
  const implementation = cardImplementationForDefinitionId(
    instance.definitionId,
  );
  const rule = implementation?.runnerUtilityLongtail;
  if (rule?.kind !== "optional_start_turn_hardware_credit_roll")
    return undefined;
  const source = implementation?.restrictedHostedCreditSource;
  if (
    rule.dieFaces !== 6 ||
    rule.expiry !== "end_of_runner_turn" ||
    rule.visibility !== "public" ||
    rule.amountByRoll.join(",") !== "1,1,1,2,2,3" ||
    source?.counterType !== "bit" ||
    source?.availability !== "runner_installed" ||
    source?.onEmpty !== "retain" ||
    source.usableFor.length !== 1 ||
    source.usableFor[0] !== "install_hardware"
  )
    throw Error("runner_hardware_reserve_rule_invalid");
  return { rule, instance };
}

export function runnerHardwareReserveRollRule(
  state: GameState,
  id: CardInstanceId,
) {
  const r = reserveRuleForInstalledProgram(state, id);
  return r?.instance.faceup && !r.instance.maintenance ? r : undefined;
}

export function openRunnerHardwareReserveRoll(
  state: GameState,
  id: CardInstanceId,
) {
  const bound = runnerHardwareReserveRollRule(state, id);
  if (!bound) return false;
  if (
    state.pendingChoice ||
    state.activeSide !== "runner" ||
    cardCounter(state, id, "bit") !== 0
  )
    throw Error("runner_hardware_reserve_window_invalid");
  state.pendingChoice = {
    choiceId: `${RUNNER_HARDWARE_RESERVE_ROLL_SOURCE}:${id}:${state.stateVersion + 1}`,
    source: RUNNER_HARDWARE_RESERVE_ROLL_SOURCE,
    sourceCardInstanceId: id,
    sourceCardDefinitionId: bound.instance.definitionId,
    side: "runner",
    kind: "select_option",
    presentationKey: "runner_hardware_reserve_roll",
    prompt: "Für Hardware-Credits würfeln?",
    options: [
      { id: "roll", value: "roll", label: "Würfeln" },
      { id: "decline", value: "decline", label: "Nicht würfeln" },
    ],
    minSelections: 1,
    maxSelections: 1,
    visibility: "public",
    stateVersion: state.stateVersion + 1,
  };
  return true;
}

export function resolveRunnerHardwareReserveRoll(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
) {
  const choice = state.pendingChoice,
    id = choice?.sourceCardInstanceId;
  const bound = id && runnerHardwareReserveRollRule(state, id);
  const picked = selectedChoiceIds(player.selectedChoices);
  if (
    !id ||
    !bound ||
    choice?.source !== RUNNER_HARDWARE_RESERVE_ROLL_SOURCE ||
    choice.sourceCardDefinitionId !== bound.instance.definitionId ||
    choice.stateVersion !== state.stateVersion ||
    action.side !== "runner" ||
    player.side !== "runner" ||
    player.selectedChoices?.choiceId !== choice.choiceId ||
    !state.runnerTurnFlags?.runnerStartOfTurnResolvedSourceIds?.includes(id) ||
    cardCounter(state, id, "bit") !== 0 ||
    picked.length !== 1 ||
    !choice.options.some((o) => o.id === picked[0])
  )
    throw Error("runner_hardware_reserve_choice_invalid");
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    runnerHardwareReserveRollSourceDefinitionId: bound.instance.definitionId,
    runnerHardwareReserveRollDeclined: picked[0] === "decline",
  };
  if (picked[0] === "decline") return;
  const dieRoll = rollDeterministicDie(state, [
    27,
    bound.instance.definitionId,
    state.stateVersion,
    id,
  ]);
  const credits = bound.rule.amountByRoll[dieRoll - 1]!;
  setCardCounter(state, id, "bit", credits);
  action.payload = {
    ...action.payload,
    runnerHardwareReserveRollDie: dieRoll,
    runnerHardwareReserveCreditsLoaded: credits,
  };
}

export function expireRunnerHardwareReserve(
  state: GameState,
  action: LegalAction,
) {
  const expired: { definitionId: number; amount: number }[] = [];
  for (const id of state.runner.rig.programs) {
    const bound = reserveRuleForInstalledProgram(state, id);
    if (!bound) continue;
    const amount = cardCounter(state, id, "bit");
    if (amount <= 0) continue;
    setCardCounter(state, id, "bit", 0);
    expired.push({ definitionId: bound.instance.definitionId, amount });
  }
  if (expired.length)
    action.payload = {
      ...action.payload,
      runnerHardwareReserveCreditsExpiredJson: JSON.stringify(expired),
    };
}
