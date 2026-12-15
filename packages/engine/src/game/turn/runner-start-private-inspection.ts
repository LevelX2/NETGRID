import { ensureRunnerTurnFlags } from "../state/turn-flags-counters";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";

const SELECT = "runner_start.private_inspection_hq_select";
const VIEW = "runner_start.private_inspection_view";
const STACK_VIEW = "runner_start.private_inspection_stack_view";
export const isRunnerStartInspectionChoice = (source?: string) =>
  source === SELECT || source === VIEW || source === STACK_VIEW;

function inspection(state: GameState, id: CardInstanceId) {
  const card = state.cardInstances[id];
  if (
    !card?.faceup ||
    card.controller !== "runner" ||
    !state.runner.rig.resources.includes(id)
  )
    return;
  const rule = cardImplementationForDefinitionId(
    card.definitionId,
  )?.runnerStartPrivateInspection;
  if (!rule) return;
  const copies = state.runner.rig.resources
    .filter((copy) => {
      const other = state.cardInstances[copy];
      return (
        other?.faceup &&
        other.controller === "runner" &&
        other.definitionId === card.definitionId
      );
    })
    .sort();
  return { copies, rule, definitionId: card.definitionId };
}
export function runnerStartInspectionRepresentative(
  state: GameState,
  id: CardInstanceId,
) {
  return inspection(state, id)?.copies[0] === id;
}
export function startRunnerPrivateInspection(
  state: GameState,
  sourceId: CardInstanceId,
): boolean {
  const data = inspection(state, sourceId);
  if (!data || data.copies[0] !== sourceId) return false;
  if (data.rule.kind === "look_runner_stack_per_source") {
    const ids = state.runner.stack.slice(
      0,
      data.copies.length * data.rule.cardsPerSource,
    );
    if (!ids.length) return false;
    state.pendingChoice = {
      source: STACK_VIEW,
      choiceId: `runner_stack_inspection_${state.stateVersion + 1}`,
      side: "runner",
      kind: "select_cards",
      sourceCardInstanceId: sourceId,
      sourceCardDefinitionId: data.definitionId,
      prompt: "Oberste Stackkarten in Stapelreihenfolge ansehen",
      options: [
        ...ids.map((id) => ({
          id: `card_${id}`,
          value: id,
          label: definitionFor(state, id).title,
          selectable: false,
          publicLabel: "Verdeckte Stackkarte",
        })),
        { id: "done", value: "done", label: "Fertig", publicLabel: "Fertig" },
      ],
      minSelections: 1,
      maxSelections: 1,
      visibility: "hidden_info_barrier",
      stateVersion: state.stateVersion + 1,
    };
    return true;
  }
  const count = Math.min(
    state.corp.hq.length,
    data.copies.length * data.rule.cardsPerSource,
  );
  if (!count) return false;
  state.pendingChoice = {
    source: SELECT,
    choiceId: `runner_hq_inspection_${state.stateVersion + 1}`,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: data.definitionId,
    side: "corp",
    kind: "select_cards",
    prompt: "HQ-Karten wählen, die der Runner sehen darf",
    options: state.corp.hq.map((id) => ({
      id: `card_${id}`,
      value: id,
      label: definitionFor(state, id).title,
    })),
    minSelections: count,
    maxSelections: count,
    visibility: "hidden_info_barrier",
    stateVersion: state.stateVersion + 1,
  };
  return true;
}
export function resolveRunnerStartInspection(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): boolean {
  const c = state.pendingChoice;
  const source = c?.sourceCardInstanceId;
  const data = source && inspection(state, source);
  if (
    !c ||
    !source ||
    !data ||
    data.definitionId !== c.sourceCardDefinitionId ||
    !isRunnerStartInspectionChoice(c.source) ||
    (c.source === STACK_VIEW) !==
      (data.rule.kind === "look_runner_stack_per_source") ||
    data.copies[0] !== source ||
    c.stateVersion !== state.stateVersion ||
    c.side !== action.side ||
    player.side !== c.side ||
    player.selectedChoices?.choiceId !== c.choiceId ||
    state.activeSide !== "runner"
  )
    throw Error("stale_runner_start_private_inspection");
  const keys = selectedChoiceIds(player.selectedChoices);
  let count: number;
  if (c.source === SELECT) {
    const ids = keys.flatMap((key) => {
      const opt = c.options.find((o) => o.id === key);
      return typeof opt?.value === "string" ? [opt.value] : [];
    });
    count = Math.min(
      state.corp.hq.length,
      data.copies.length * data.rule.cardsPerSource,
    );
    if (
      ids.length !== count ||
      new Set(ids).size !== count ||
      count !== c.maxSelections ||
      ids.some(
        (id) =>
          !state.corp.hq.includes(id) ||
          state.cardInstances[id]?.zone.zone !== "hq",
      )
    )
      throw Error("runner_start_private_inspection_hq_invalid");
    state.pendingChoice = {
      ...c,
      source: VIEW,
      choiceId: `runner_private_inspection_${state.stateVersion + 1}`,
      side: "runner",
      prompt: "Gezeigte HQ-Karten ansehen",
      options: [
        ...ids.map((id) => ({
          id: `card_${id}`,
          value: id,
          label: definitionFor(state, id).title,
          selectable: false,
          publicLabel: "Verdeckte HQ-Karte",
        })),
        { id: "done", value: "done", label: "Fertig", publicLabel: "Fertig" },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
    };
  } else {
    if (keys.length !== 1 || keys[0] !== "done")
      throw Error("runner_start_private_inspection_confirm_invalid");
    const inspected = c.options.filter((o) => o.selectable === false);
    count = inspected.length;
    if (c.source === STACK_VIEW) {
      const prefix = state.runner.stack.slice(
        0,
        data.copies.length * data.rule.cardsPerSource,
      );
      if (
        prefix.length !== inspected.length ||
        inspected.some((o, i) => o.value !== prefix[i])
      )
        throw Error("runner_start_stack_inspection_order_stale");
      const flags = ensureRunnerTurnFlags(state);
      flags.privateStackPreview = {
        cardIds: prefix,
        stateVersion: state.stateVersion + 1,
        actionOrdinal: flags.runnerActionOrdinal ?? 0,
        rngCursor: state.randomCounter,
      };
    }
    delete state.pendingChoice;
  }
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "runner_start_private_inspection",
    sourceDefinitionId: data.definitionId,
    runnerInspectionCount: count,
    runnerInspectionStatus: c.source === SELECT ? "shown" : "done",
    ...(c.source === STACK_VIEW ? { runnerInspectionZone: "stack" } : {}),
  };
  return c.source === VIEW || c.source === STACK_VIEW;
}
