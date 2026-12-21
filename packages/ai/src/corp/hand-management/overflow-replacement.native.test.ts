import { getLegalActions, validateGameState } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { expect, it } from "vitest";
import { createMechanicFixtureGameAfterSetup } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  nativeInput,
  offered,
  apply,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { candidates } from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { corpHqOverflowCandidateIsExactCurrentConversion } from "./hand-overflow";

it.each([134, 116])("does not claim the replacement of asset %i merely to shrink HQ", (id) => {
  const opening = createMechanicFixtureGameAfterSetup({
    seed: "overflow-asset-" + id,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        { id, quantity: 9 },
        { id: 96, quantity: 8 },
        { id: 411, quantity: 6 },
        { id: 493, quantity: 5 },
        { id: id === 134 ? 116 : 134, quantity: 6 },
        { id: 512, quantity: 3 },
        { id: 108, quantity: 8 },
      ],
    },
  });
  const state = apply(
    opening,
    offered(opening, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", id)
    .withCorpRemoteRoot("r3", id === 134 ? 116 : 134)
    .withCorpIceOnServer("r2", 96);
  const copy = state.corp.rd.find((key) => state.cardInstances[key]!.definitionId === id)!;
  const hand = [
    copy,
    ...state.corp.rd.filter((key) => state.cardInstances[key]!.definitionId !== id).slice(0, 5),
  ];
  state.corp.rd = state.corp.rd.filter((key) => !hand.includes(key));
  state.corp.hq.push(...hand);
  for (const key of hand) state.cardInstances[key]!.zone = { side: "corp", zone: "hq" };
  expect(validateGameState(state).ok).toBe(true);
  const input = nativeInput(state, "corp");
  const offers = candidates(input);
  const install = (server: string) => {
    const legal = getLegalActions(state, "corp").find(
      (a) => a.source === copy && a.type === "install_card" && a.payload?.serverId === server,
    )!;
    const offer = offers.find((c) => c.actionId === legal.actionId)!;
    return corpHqOverflowCandidateIsExactCurrentConversion(input, offer);
  };
  expect(install("r2")).toBe(true);
  expect(install("r1")).toBe(false);
  expect(install("r3")).toBe(false);
});
