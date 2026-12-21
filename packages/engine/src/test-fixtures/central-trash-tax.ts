import type { GameState } from "@netgrid/shared";
import { createGameAfterSetup, getLegalActions } from "../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  applyChoice,
  moveCorpCardToHq,
  removeEverywhere,
  toRunnerTurnFromCorpMain,
} from "./mechanic-smoke-fixtures";

export { apply, applyChoice, toRunnerTurnFromCorpMain };
export const SOURCE = 1015;
export const TARGET = 637; // South Ring Exchange; printed costs come from its CardSpec.
export function prepareCentralTax(
  server: "hq" | "rd" = "hq",
  options: {
    copies?: number;
    rezzed?: boolean;
    seed?: string;
    extraCards?: number[];
    runnerCards?: number[];
  } = {},
) {
  let state = createGameAfterSetup({
    seed: options.seed ?? `central-tax-${server}`,
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [
        ...ONR_V1_1_2K_RUNNER_DECK.cards.filter(
          (c) => !options.runnerCards?.includes(c.id),
        ),
        ...(options.runnerCards ?? []).map((id) => ({ id, quantity: 1 })),
      ],
    },
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (c) =>
            ![SOURCE, TARGET, ...(options.extraCards ?? [])].includes(c.id),
        ),
        { id: SOURCE, quantity: options.copies ?? 1 },
        { id: TARGET, quantity: 1 },
        ...(options.extraCards ?? []).map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 30;
  state.corp.clicks = 12;
  state.runner.credits = 30;
  const target = moveCorpCardToHq(state, TARGET);
  const sources = Object.keys(state.cardInstances).filter(
    (id) => state.cardInstances[id]!.definitionId === SOURCE,
  );
  for (const id of sources) {
    removeEverywhere(state, id);
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  // Make the central access deterministic without looking ahead in the Engine.
  for (const id of [...state.corp.hq]) {
    if (sources.includes(id) || (server === "hq" && id === target)) continue;
    removeEverywhere(state, id);
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  if (server === "rd") {
    removeEverywhere(state, target);
    state.corp.rd.unshift(target);
    state.cardInstances[target]!.zone = { side: "corp", zone: "rd" };
  }
  const initial = structuredClone(state);
  for (const source of sources) {
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === server,
    );
    if (options.rezzed !== false)
      state = apply(
        state,
        "corp",
        (a) => a.type === "rez_card" && a.source === source,
      );
  }
  return { initial, state, sources, target, server };
}
export function approachAccess(state: GameState, server: "hq" | "rd") {
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === server,
  );
  for (let i = 0; i < 12 && state.timingPoint !== "access.resolve_card"; i++) {
    if (getLegalActions(state, "corp").some((a) => a.type === "decline_rez"))
      state = apply(state, "corp", (a) => a.type === "decline_rez");
    else state = apply(state, "runner", (a) => a.type === "continue_run");
  }
  return state;
}
export function accessNext(state: GameState, preferred?: string) {
  if (state.pendingChoice) {
    const options = state.pendingChoice.options;
    const option =
      options.find((o) => o.id === preferred || o.value === preferred) ??
      options[0];
    if (!option) throw Error("missing access-order option");
    state = applyChoice(state, state.pendingChoice.side, option.id);
  }
  return apply(state, "runner", (a) => a.type === "access_card");
}
