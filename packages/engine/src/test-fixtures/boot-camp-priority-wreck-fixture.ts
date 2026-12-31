import { hiddenTwin } from "./hidden-information-twin";
import { isChoiceSourceOf, type CardInstanceId } from "@netgrid/shared";
import { getLegalActions } from "../index";
import {
  apply,
  MECHANIC_SMOKE_GAMES,
  moveRunnerCardToGrip,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";
import {
  insertPreparedCorpRoot,
  insertPreparedCorpIce,
} from "../index-tests/proteus/prepared-corp-zone-fixtures";

/** Synthetic starting arrangement; subsequent steps use native current offers. */
export function prepareBootCampWreck(
  options: {
    recovery?: boolean;
    partialSpend?: boolean;
    swapHidden?: [CardInstanceId, CardInstanceId];
  } = {},
) {
  let state = toRunnerTurn(MECHANIC_SMOKE_GAMES.runAccess("p28-boot-wreck"));
  state.runner.credits = 8;
  state.corp.credits = 3;
  const wreck = moveRunnerCardToGrip(state, 317);
  const boot = insertPreparedCorpRoot(state, 116, "p28boot", "r1", true, "Remote 1");
  // Hunting Pack (no outside ICE) gives a genuine one-credit rez without ending the run.
  const wall = insertPreparedCorpIce(
    state,
    options.partialSpend ? 84 : 491,
    "p28wall",
    "hq",
    false,
    "HQ",
  );
  const recovery = options.recovery
    ? insertPreparedCorpRoot(state, 1016, "p28recovery", "hq", true, "HQ")
    : undefined;
  if (recovery) state.cardInstances[recovery]!.counters = { bit: 2 };
  if (options.swapHidden) state = hiddenTwin(state, ...options.swapHidden);
  const initial = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "play_event" && a.payload?.cardId === wreck,
  );
  state = apply(
    state,
    "corp",
    (a) => a.type === "activated_card_ability" && a.source === boot,
  );
  const grant = state;
  state = apply(state, "corp", (a) =>
    options.partialSpend
      ? a.type === "rez_ice" && a.source === wall
      : a.type === "decline_rez",
  );
  const afterRez = state;
  for (let i = 0; i < 20 && !state.pendingChoice; i++) {
    const pass = getLegalActions(state, "corp").find((a) => a.type === "decline_rez");
    if (pass) state = apply(state, "corp", (a) => a.actionId === pass.actionId);
    else state = apply(state, "runner", (a) => a.type === "continue_run");
  }
  if (!isChoiceSourceOf(state.pendingChoice?.source, "successful_run.credit_loss_spend"))
    throw Error("No native Wreck choice");
  return { initial, grant, afterRez, choice: state, recovery, wreck, wall };
}
