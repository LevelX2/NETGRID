import { expect } from "vitest";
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

const SECURITY_ZONE = 626;
const GALVESTON = 574;
const BANDWIDTH_EXCHANGE = 637;

export function prepareSecurityZone(
  seed: string,
  options: {
    sources?: number;
    rezSource?: boolean;
    rezTarget?: boolean;
    targetDefinitionId?: number;
    extraGrid?: boolean;
    sourceServer?: "r1" | "hq" | "rd";
  } = {},
) {
  const targetDefinitionId = options.targetDefinitionId ?? BANDWIDTH_EXCHANGE;
  let state = createGameAfterSetup({
    seed,
    runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (c) => ![SECURITY_ZONE, GALVESTON, targetDefinitionId].includes(c.id),
        ),
        { id: SECURITY_ZONE, quantity: options.sources ?? 1 },
        { id: targetDefinitionId, quantity: 1 },
        ...(options.extraGrid ? [{ id: GALVESTON, quantity: 1 }] : []),
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 50;
  state.corp.clicks = 12;
  state.runner.credits = 30;
  const target = moveCorpCardToHq(state, targetDefinitionId);
  const sources = Object.keys(state.cardInstances).filter(
    (id) => state.cardInstances[id]!.definitionId === SECURITY_ZONE,
  );
  expect(sources).toHaveLength(options.sources ?? 1);
  for (const id of sources) {
    removeEverywhere(state, id);
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  const grid = options.extraGrid
    ? moveCorpCardToHq(state, GALVESTON)
    : undefined;
  const initial = structuredClone(state);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === target &&
      a.payload?.serverId === "new_remote",
  );
  if (options.rezTarget)
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === target,
    );
  const beforeProtection = state.corp.credits;
  for (const source of sources) {
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === (options.sourceServer ?? "r1"),
    );
    if (options.rezSource !== false) {
      const cash = state.corp.credits;
      state = apply(
        state,
        "corp",
        (a) => a.type === "rez_card" && a.source === source,
      );
      expect(cash - state.corp.credits).toBe(5);
    }
  }
  if (grid)
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === grid &&
        a.payload?.serverId === "r1",
    );
  const protectionRezCost = beforeProtection - state.corp.credits;
  state = toRunnerTurnFromCorpMain(state);
  return { state, sources, target, grid, initial, protectionRezCost };
}

export function accessSecurityZoneTarget(state: GameState, target: string) {
  if (!state.run)
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    );
  for (let n = 0; state.timingPoint !== "access.resolve_card" && n < 8; n++) {
    if (getLegalActions(state, "corp").some((a) => a.type === "decline_rez"))
      state = apply(state, "corp", (a) => a.type === "decline_rez");
    else state = apply(state, "runner", (a) => a.type === "continue_run");
  }
  // Follow the Engine's ordinary access order, declining earlier cards.
  for (let n = 0; n < 8; n++) {
    if (state.pendingChoice) {
      const choice = state.pendingChoice;
      const option = choice.options.find(
        (o) => o.value === target || o.id === target,
      );
      if (!option) throw Error("missing target in the Engine access choice");
      state = applyChoice(state, choice.side, option.id);
    }
    state = apply(state, "runner", (a) => a.type === "access_card");
    if (state.run?.accessedCardId === target) return state;
    state = apply(state, "runner", (a) => a.type === "decline_trash");
  }
  throw Error("target not reached in the Engine access order");
}
