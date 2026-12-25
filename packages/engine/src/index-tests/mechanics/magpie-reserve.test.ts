import { definitionFor } from "../../game/state/card-server-lookup";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
  moveRunnerCardToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { programReserveFixture } from "../../test-fixtures/program-reserve-fixture";
import { firestormEncounter } from "../../../../../tests/cards/virtual-firestorm/fixture";
import { removeFromAllZones } from "../../game/state/zone-mutation";

it("can keep one truly trashed program, or decline, preserving original replay", () => {
  const f = firestormEncounter({ amount: 1, utilityDefinitionId: 1324 });
  const opening = apply(
    f.encounter,
    "runner",
    (a) => a.type === "continue_run",
  );
  const trashed = applyChoice(opening, "corp", "card_" + f.breaker);
  expect(trashed.runner.heap).toContain(f.breaker);
  expect(trashed.pendingChoice?.source).toBe("runner.trashed_program_reserve");
  const choice = getLegalActions(trashed, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  expect(
    applyAction(trashed, {
      matchId: trashed.matchId,
      side: "runner",
      actionId: choice.actionId,
      clientKnownStateVersion: trashed.stateVersion,
      selectedChoices: {
        choiceId: trashed.pendingChoice!.choiceId,
        selectedOptionIds: ["store:" + f.nonBreaker],
      },
    }).ok,
  ).toBe(false);
  const declined = applyChoice(trashed, "runner", "decline");
  expect(declined.runner.heap).toContain(f.breaker);
  expect(declined.trashedProgramReserveUsed).toBeUndefined();
  const kept = applyChoice(trashed, "runner", "store:" + f.breaker);
  expect(kept.runner.heap).not.toContain(f.breaker);
  expect(kept.runner.rig.programs).not.toContain(f.breaker);
  expect(kept.trashedProgramReserveUsed?.[f.nonBreaker]).toBe(kept.turnSerial);
  const reservePosition = kept.specialZones!.setAside.indexOf(f.breaker);
  expect(reservePosition).toBeGreaterThanOrEqual(0);
  const sourceRef = kept.cardInstances[f.nonBreaker]!.publicInstallation;
  expect(sourceRef).toMatch(/^installed-position-v2:\d+$/);
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(kept, side);
    const shown = view.specialZones?.setAside.find(
      (c) =>
        c.instanceId ===
        (side === "corp" ? `hs${reservePosition.toString(36)}` : f.breaker),
    );
    expect(shown).toMatchObject({
      known: true,
      definitionId: definitionFor(kept, f.breaker).id,
      programReserve: {
        sourceCardId: side === "corp" ? sourceRef : f.nonBreaker,
      },
    });
    if (side === "corp")
      expect(JSON.stringify(view)).not.toContain(JSON.stringify(f.breaker));
  }
  const replay = replayEvents(
    f.before,
    kept.eventLog.slice(f.before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(kept));
});

it("offers the affordable reserve variants for every due part and installs one without a click", () => {
  const f = programReserveFixture(227, [
    { id: 1324, quantity: 1 },
    { id: 226, quantity: 1 },
  ]);
  const magpie = moveRunnerCardToGrip(f.state, 1324);
  const target2 = moveRunnerCardToGrip(f.state, 226);
  let state = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.payload?.cardId === magpie,
  );
  // Controlled start with two public spare parts captured earlier.
  for (const id of [f.target, target2]) {
    const card = state.cardInstances[id]!;
    removeFromAllZones(state, id);
    state.specialZones!.setAside.push(id);
    card.zone = { side: "special", zone: "set_aside", visibility: "public" };
    card.faceup = true;
    card.rezzed = false;
    card.programReserve = {
      sourceCardId: magpie,
      preparedTurnSerial: state.turnSerial!,
    };
  }
  expect(validateGameState(state).ok).toBe(true);
  const before = structuredClone(state);
  state = apply(state, "runner", (a) => a.type === "end_turn");
  for (
    let i = 0;
    i < 10 && state.pendingChoice?.source !== "runner_start.reserve_trade";
    ++i
  ) {
    const choice = state.pendingChoice;
    state = choice
      ? applyChoice(state, choice.side, choice.options[0]!.id)
      : apply(
          state,
          "corp",
          (a) => a.type === "mandatory_draw" || a.type === "end_turn",
        );
  }
  expect(state.pendingChoice?.source).toBe("runner_start.reserve_trade");
  expect(
    getPlayerView(state, "runner")
      .pendingChoice?.options.filter((o) => o.id.startsWith("install:"))
      .map((o) => o.value),
  ).toEqual(expect.arrayContaining([f.target, target2]));
  const install = state.pendingChoice!.options.find(
    (o) =>
      o.id.startsWith("install:") &&
      o.value === target2 &&
      o.runnerInstallAction?.payload?.runnerProgramTrashBeforeInstall !== true,
  )!;
  const credits = state.runner.credits;
  const expected = Math.max(
    0,
    (definitionFor(state, target2).installCost ?? 0) - 3,
  );
  const clicks = state.runner.clicks;
  state = applyChoice(state, "runner", install.id);
  expect(state.runner.rig.programs).toContain(target2);
  expect(state.cardInstances[target2]!.programReserve).toBeUndefined();
  expect(state.specialZones!.setAside).not.toContain(target2);
  expect(state.cardInstances[f.target]!.programReserve?.sourceCardId).toBe(
    magpie,
  );
  expect(state.runner.credits).toBe(credits - expected);
  expect(state.runner.clicks).toBe(clicks);
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(state));
});

it("offers no further capture this turn after a successful use", () => {
  const f = firestormEncounter({ amount: 1, utilityDefinitionId: 1324 });
  f.encounter.trashedProgramReserveUsed = {
    [f.nonBreaker]: f.encounter.turnSerial!,
  };
  const opening = apply(
    f.encounter,
    "runner",
    (a) => a.type === "continue_run",
  );
  const trashed = applyChoice(opening, "corp", "card_" + f.breaker);
  expect(trashed.pendingChoice?.source).not.toBe(
    "runner.trashed_program_reserve",
  );
  expect(trashed.runner.heap).toContain(f.breaker);
});

it("limits each source to three public spare parts and returns them when that source is trashed", () => {
  const f = firestormEncounter({ amount: 1, utilityDefinitionId: 1324 });
  // Controlled fixture: populate the spare-part slots from prior turns.
  const spares = f.encounter.runner.stack
    .filter((id) => definitionFor(f.encounter, id).type === "program")
    .slice(0, 3);
  expect(spares).toHaveLength(3);
  for (const id of spares) {
    const card = f.encounter.cardInstances[id]!;
    removeFromAllZones(f.encounter, id);
    f.encounter.specialZones!.setAside.push(id);
    card.zone = { side: "special", zone: "set_aside", visibility: "public" };
    card.faceup = true;
    card.rezzed = false;
    card.programReserve = {
      sourceCardId: f.nonBreaker,
      preparedTurnSerial: f.encounter.turnSerial!,
    };
  }
  expect(validateGameState(f.encounter).ok).toBe(true);
  const opening = apply(
    f.encounter,
    "runner",
    (a) => a.type === "continue_run",
  );
  const capped = applyChoice(opening, "corp", "card_" + f.breaker);
  expect(capped.pendingChoice?.source).not.toBe(
    "runner.trashed_program_reserve",
  );
  expect(capped.runner.heap).toContain(f.breaker);
  expect(capped.specialZones!.setAside).toEqual(expect.arrayContaining(spares));
  const departed = applyChoice(opening, "corp", "card_" + f.nonBreaker);
  expect(departed.pendingChoice?.source).not.toBe(
    "runner.trashed_program_reserve",
  );
  expect(departed.runner.heap).toEqual(
    expect.arrayContaining([...spares, f.nonBreaker]),
  );
  expect(
    spares.every((id) => !departed.cardInstances[id]?.programReserve),
  ).toBe(true);
  expect(validateGameState(departed).ok).toBe(true);
  for (const side of ["corp", "runner"] as const) {
    const returned = getPlayerView(departed, side).publicEvents.at(-1)
      ?.publicPayload.programReserveChanges;
    expect(returned?.filter((x) => x.status === "returned")).toHaveLength(3);
  }
});
