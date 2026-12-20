import {
  createCorpTurnForecast,
  createGameAfterSetup,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { expect } from "vitest";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { knownCorpRdDefinitionCounts } from "../corp/defense/corp-central-defense-facts-adapter";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { compareDrawWindows } from "./corp-draw-comparison";
import { ordinaryDrawSamples } from "./corp-draw-samples";

export const agenda = 65,
  other = 510;
export function setup(
  operation: number,
  copies: number,
  credits: number,
  clicks = 3,
  extra: number[] = [],
  population = 8,
) {
  const started = createGameAfterSetup({
    seed: "corp-native-drawn-income",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        { id: agenda, quantity: 1 },
        { id: operation, quantity: copies },
        { id: other, quantity: population - copies },
        ...extra.map((id) => ({ id, quantity: 1 })),
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  const state = apply(
    started,
    offered(started, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(agenda)
    .withCorpCredits(credits);
  for (const id of extra)
    RealEngineFixtureBuilder.forState(state).withCorpCardInHq(id);
  state.corp.clicks = clicks;
  const source = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === operation,
  )!;
  state.corp.rd = [source, ...state.corp.rd.filter((id) => id !== source)];
  expect(validateGameState(state).ok).toBe(true);
  return { state, source };
}
export function compare(
  state: GameState,
  adjust?: (samples: ReturnType<typeof ordinaryDrawSamples>) => void,
  project: { agenda: string; target: "new_remote" | "r1" } = {
    agenda: state.corp.hq[0]!,
    target: "new_remote",
  },
) {
  const start = hashState(state);
  const input = nativeInput(state, "corp");
  const forecast = createCorpTurnForecast(state, true);
  const offer = offered(state, "corp", (a) => a.type === "draw_card");
  const samples = ordinaryDrawSamples(
    state,
    input,
    offer.actionId,
    knownCorpRdDefinitionCounts(input)!,
    "all",
  );
  adjust?.(samples);
  const result = compareDrawWindows(
    {
      input,
      ...project,
      maximum: { numerator: 0, denominator: 1 },
    },
    forecast,
    samples,
  );
  expect(hashState(state)).toBe(start);
  expect(JSON.stringify(result)).not.toContain("drawsample");
  return result;
}
