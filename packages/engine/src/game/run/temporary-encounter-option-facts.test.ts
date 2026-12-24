import { expect, it } from "vitest";
import { createGameAfterSetup, getPlayerView, hashState } from "../../index";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { addRezzedCorpRootForTest } from "../../test-fixtures/index-test-helpers";
import type { CardInstanceId, GameState } from "@netgrid/shared";
import { temporaryEncounterOptionFacts } from "./temporary-encounter-option-facts";

function stateWithRun() {
  const state = createGameAfterSetup({ seed: "temporary-encounter-facts" });
  state.run = {
    runId: 735533,
    attackedServerId: "hq",
    phase: "movement",
    position: { kind: "server", serverId: "hq" },
    successful: false,
  } as NonNullable<GameState["run"]>;
  return state;
}

it.each([
  [434, ["set_run_encounter_tax"]],
  [74, ["set_run_future_strength_bonus"]],
  [93, ["end_the_run"]],
  [446, ["do_damage", "set_next_encounter_no_break_subroutines"]],
  [435, ["trash_installed_program", "end_the_run"]],
  [84, []],
  [79, ["do_damage", "end_the_run"]],
] as const)(
  "projects actual temporary effect kinds for %s without changing the state",
  (id, types) => {
    const state = stateWithRun();
    const iceId = "temporary-option" as CardInstanceId;
    const definition = CARD_DEFINITIONS_BY_ID[id]!;
    state.cardInstances[iceId] = {
      ...state.cardInstances[state.corp.hq[0]!]!,
      definitionId: definition.id,
      instanceId: iceId,
      zone: { side: "corp", zone: "hq" },
      faceup: false,
      rezzed: false,
    };
    state.corp.hq.push(iceId);
    const source = addRezzedCorpRootForTest(state, 570, "hq", "dreff");
    const before = hashState(state);
    const facts = temporaryEncounterOptionFacts(state, iceId, definition, source);
    expect(facts).toMatchObject({
      temporaryEncounterSubroutineTypes: types,
      temporaryEncounterHasAdditionalMechanics: id === 93,
    });
    expect(JSON.parse(facts.temporaryEncounterBreakQuoteJson)).toMatchObject({
      cardId: iceId,
      serverId: "hq",
      runId: state.run!.runId,
      stateVersion: state.stateVersion + 1,
    });
    const moved = structuredClone(state);
    moved.corp.hq = moved.corp.hq.filter((id) => id !== iceId);
    moved.corp.archives.push(iceId);
    moved.cardInstances[iceId]!.zone = { side: "corp", zone: "archives" };
    const movedHash = hashState(moved);
    expect(() => temporaryEncounterOptionFacts(moved, iceId, definition, source))
      .toThrow("own HQ ICE");
    expect(hashState(moved)).toBe(movedHash);
    expect(hashState(state)).toBe(before);
  },
);

it("projects pending and active public break restrictions independently to both sides", () => {
  const state = stateWithRun();
  state.run!.nextEncounterNoBreakSubroutines = true;
  for (const side of ["runner", "corp"] as const) {
    expect(getPlayerView(state, side).run).toMatchObject({
      nextEncounterNoBreakSubroutines: true,
    });
    expect(getPlayerView(state, side).run).not.toHaveProperty(
      "noBreakSubroutinesActive",
    );
  }
  state.run!.nextEncounterNoBreakSubroutines = false;
  state.run!.noBreakSubroutinesActive = true;
  for (const side of ["runner", "corp"] as const) {
    expect(getPlayerView(state, side).run).toMatchObject({
      noBreakSubroutinesActive: true,
    });
    expect(getPlayerView(state, side).run).not.toHaveProperty(
      "nextEncounterNoBreakSubroutines",
    );
  }
});

it("keeps unprojected entry payments explicitly outside the temporary break comparison", () => {
  const state = stateWithRun();
  const iceId = "temporary-wall" as CardInstanceId;
  const definition = CARD_DEFINITIONS_BY_ID[491]!;
  state.cardInstances[iceId] = {
    ...state.cardInstances[state.corp.hq[0]!]!,
    definitionId: definition.id,
    instanceId: iceId,
    zone: { side: "corp", zone: "hq" },
    faceup: false,
    rezzed: false,
  };
  state.corp.hq.push(iceId);
  state.run!.encounterTaxForFutureIce = 2;
  const source = addRezzedCorpRootForTest(state, 570, "hq", "dreff");
  const before = hashState(state);
  const facts = temporaryEncounterOptionFacts(state, iceId, definition, source);
  expect(JSON.parse(facts.temporaryEncounterBreakQuoteJson)).toMatchObject({
    status: "unmodeled",
    reason: "non_equivalent_or_conditional_encounter",
    cardId: iceId,
    runId: state.run!.runId,
    stateVersion: state.stateVersion + 1,
  });
  expect(hashState(state)).toBe(before);
});
