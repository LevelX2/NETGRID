import { expect, it } from "vitest";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  validateGameState,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  encounter,
  apply,
  actionFor,
  runnerStart,
  nextEncounter,
  nextIce,
} from "./fixture";

const definitions = [
  {
    id: 629,
    ice: 473,
    en: "Lattice",
    de: "Flechtwerk",
    install: 3,
    breakCost: 1,
    pump: 3,
  },
  {
    id: 630,
    ice: 449,
    en: "Wedge",
    de: "Keil",
    install: 2,
    breakCost: 1,
    pump: 2,
  },
  {
    id: 631,
    ice: 461,
    en: "Fencer",
    de: "Fechter",
    install: 3,
    breakCost: 2,
    pump: 3,
  },
];

it.each(definitions)(
  "projects the actual bilingual definition $id",
  ({ id, en, de, install }) => {
    const spec = authoredCardSpecByDefinitionId(id)!;
    expect(spec.identity.title).toBe(en);
    expect(spec.engine.characteristics.numeric).toMatchObject({
      installCost: install,
      memoryCost: 1,
    });
    expect(spec.publication.status).toBe("active"); // Explicit isolated adapter only.
    const view = getPublicCardView(id)!;
    if (!view.localizations)
      throw Error("Missing normal bilingual public projection");
    expect(view.localizations.en.title).toBe(en);
    expect(view.localizations.de.title).toBe(de);
    expect(view.localizations.en.rulesText).toBe(spec.text.rulesText);
    expect(view.localizations.de.rulesText).toBe(
      spec.text.localizations!.de!.rulesText,
    );
  },
);

it.each(definitions)(
  "installs $id through normal legal actions and exact payment",
  ({ id, install }) => {
    const before = runnerStart();
    const action = actionFor(before, "runner", "install_card", id);
    const after = apply(before, action);
    expect(after.runner.credits).toBe(before.runner.credits - install);
    expect(after.runner.clicks).toBe(before.runner.clicks - 1);
    expect(
      after.runner.rig.programs.filter(
        (ref) => after.cardInstances[ref]?.definitionId === id,
      ),
    ).toContain(action.source);
    expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  },
);

it.each(definitions)(
  "pumps and breaks $id with exact costs and deterministic replay",
  ({ id, ice, breakCost, pump }) => {
    let state = encounter(id, ice);
    const before = state;
    const action = actionFor(state, "runner", "pump_breaker", id);
    state = apply(state, action);
    expect(state.runner.credits).toBe(before.runner.credits - 2);
    expect(state.cardInstances[action.source]!.strengthModifier).toBe(pump);
    state = apply(state, actionFor(state, "runner", "break_subroutine", id));
    expect(state.runner.credits).toBe(before.runner.credits - 2 - breakCost);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(hashState(replay.state)).toBe(hashState(state));
  },
);

it.each(definitions)(
  "clears $id's paid strength before the next encounter",
  ({ id, ice }) => {
    let state = encounter(id, ice);
    const source = actionFor(state, "runner", "pump_breaker", id).source;
    state = apply(state, actionFor(state, "runner", "pump_breaker", id));
    state = apply(state, actionFor(state, "runner", "break_subroutine", id));
    state = nextEncounter(state);
    expect(state.cardInstances[source]!.strengthModifier).toBe(0);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  },
);

it.each([
  [629, 449],
  [629, 461],
  [630, 473],
  [630, 461],
  [631, 473],
  [631, 449],
])("does not let %s break the wrong ICE class %s", (id, ice) => {
  const state = encounter(id, ice);
  const source = state.runner.rig.programs.find(
    (ref) => state.cardInstances[ref]?.definitionId === id,
  )!;
  state.cardInstances[source]!.strengthModifier = 20; // Excludes insufficient strength as the reason.
  expect(
    getLegalActions(state, "runner").filter(
      (action) =>
        action.type === "break_subroutine" && action.source === source,
    ),
  ).toEqual([]);
});

it.each(definitions)(
  "clears $id's paid strength at the next ICE within the same run",
  ({ id, ice }) => {
    let state = encounter(id, ice, ice === 449 ? 473 : 449);
    const runId = state.run!.runId;
    const source = actionFor(state, "runner", "pump_breaker", id).source;
    state = apply(state, actionFor(state, "runner", "pump_breaker", id));
    state = apply(state, actionFor(state, "runner", "break_subroutine", id));
    state = nextIce(state);
    expect(state.run!.runId).toBe(runId);
    expect(state.cardInstances[source]!.strengthModifier).toBe(0);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  },
);

it.each(definitions)(
  "revalidates side, state version and current money for $id",
  ({ id, ice }) => {
    const state = encounter(id, ice);
    const action = actionFor(state, "runner", "pump_breaker", id);
    const base = {
      matchId: state.matchId,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    };
    expect(applyAction(state, { ...base, side: "corp" }).ok).toBe(false);
    expect(
      applyAction(state, {
        ...base,
        side: "runner",
        clientKnownStateVersion: state.stateVersion - 1,
      }).ok,
    ).toBe(false);
    const poor = structuredClone(state);
    poor.runner.credits = 1;
    const unchanged = hashState(poor);
    expect(applyAction(poor, { ...base, side: "runner" }).ok).toBe(false);
    expect(hashState(poor)).toBe(unchanged);
  },
);

it("keeps the three prototype identities out of the opponent's hidden grip", () => {
  const serialized = JSON.stringify(getPlayerView(runnerStart(), "corp"));
  for (const { en, de } of definitions) {
    expect(serialized).not.toContain(en);
    expect(serialized).not.toContain(de);
  }
});
