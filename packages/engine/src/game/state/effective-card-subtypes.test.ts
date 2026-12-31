import type { CardDefinition, CardInstance, GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { projectEffectiveCardSubtypes } from "./effective-card-subtypes";

it("keeps the explicit definition projection, normalized alternatives and independent returned lists", () => {
  // Synthetic projection contract; native rez/break coverage remains separate.
  const definition = {
    id: 111,
    type: "ice",
    subtypes: ["Code Gate", "WALL", "wall"],
  } as CardDefinition;
  const state = { cardInstances: {} } as GameState;
  const read = (instance?: CardInstance) => {
    if (instance) state.cardInstances.ice = instance;
    else delete state.cardInstances.ice;
    return projectEffectiveCardSubtypes(state, "ice", definition);
  };
  expect(read()).toEqual(["code_gate", "wall"]);
  const alternate = {
    rezzed: true,
    variableIceState: { selectedSubtypes: ["wall"] },
  } as CardInstance;
  expect(read(alternate)).toEqual(["wall"]);
  alternate.installedIceSubtypeConversions = ["wall"];
  expect(read(alternate)).toEqual(["code_gate"]);
  alternate.rezzed = false;
  // Conversion still recognizes the exact lower-case printed keyword before
  // normalization, so the separate uppercase WALL remains present.
  expect(read(alternate)).toEqual(["code_gate", "wall"]);
  const a = read();
  a.push("mutated");
  expect(read()).toEqual(["code_gate", "wall"]);
  expect(definition.subtypes).toEqual(["Code Gate", "WALL", "wall"]);
});

it("uses the bound encounter copy verbatim, but never returns its old list reference", () => {
  const definition = {
    id: 111,
    type: "ice",
    subtypes: ["wall"],
  } as CardDefinition;
  const subtypes = ["Wall", "Sentry", "Wall"];
  // Deliberately incomplete synthetic state: an active copy must not
  // consult the instance record at all (the ordinary path below restores it).
  const state = {
    run: {
      encounteredIceId: "ice",
      encounterIceProfileCopy: { sourceIceId: "ice", subtypes },
    },
  } as unknown as GameState;
  const read = () => projectEffectiveCardSubtypes(state, "ice", definition);
  const a = read();
  expect(a).toEqual(subtypes);
  expect(a).not.toBe(subtypes);
  a.reverse();
  a.push("mutated");
  expect(read()).toEqual(["Wall", "Sentry", "Wall"]);
  state.cardInstances = {};
  state.run!.encounteredIceId = "other";
  expect(read()).toEqual(["wall"]);
  state.run!.encounteredIceId = "ice";
  state.run!.encounterIceProfileCopy!.sourceIceId = "other";
  expect(read()).toEqual(["wall"]);
});
