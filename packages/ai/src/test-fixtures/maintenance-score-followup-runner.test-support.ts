import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { beginCorpDevelopmentTurn } from "../../../engine/src/mechanics/corp-development";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import {
  apply,
  installRunnerHardwareForTest,
  installRunnerProgramCopyForTest,
  installRunnerResourceForTest,
  moveRunnerCardCopyToGrip,
  putCorpCardOnTopOfRd,
  scoreCorpAgendaForTest,
  scoreRunnerAgendaForTest,
  toRunnerTurn,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

type Ice = readonly [definitionId: number, rezzed: boolean, strain?: number];
type Root = readonly [definitionId: number, advancement?: number];

/** Controlled current-rules positions derived from the verified G15 D301 and
 * G31 D351 boards. The archived command logs remain historical evidence;
 * card-price changes in their 300/350-action prefixes are not setup actions. */
export function createMaintenanceScoreFollowupRunnerState(
  config: NonNullable<Parameters<typeof createGameAfterSetup>[0]>,
  id: "g15-d301" | "g31-d351",
): GameState {
  const first = id === "g15-d301";
  let state = toRunnerTurn(createGameAfterSetup(config));
  // Keep the completed-turn Run condition native: G15 had an R&D success;
  // G31 had a completed Runner turn without a successful Run.
  if (first) {
    putCorpCardOnTopOfRd(state, 706);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    for (let step = 0; step < 12 && state.run; step++)
      state = apply(state, state.activeSide, (action) =>
        [
          "continue_run",
          "decline_rez",
          "access_card",
          "decline_trash",
        ].includes(action.type),
      );
    if (state.run) throw Error("Fixture R&D Run did not complete");
  }
  state = apply(state, "runner", (action) => action.type === "end_turn");
  state = toRunnerTurn(state);
  const builder = RealEngineFixtureBuilder.forState(state);
  builder.withRunnerGripSize(0).withCorpHqSize(0);
  state.turnSerial = first ? 43 : 45;

  if (!first) {
    scoreRunnerAgendaForTest(state, 702);
    scoreRunnerAgendaForTest(state, 638);
  }
  for (const agenda of first ? [656, 702] : [638, 702])
    scoreCorpAgendaForTest(state, agenda);

  const take = (definitionId: number) => {
    const card = Object.values(state.cardInstances).find(
      (card) =>
        card.definitionId === definitionId &&
        ["hq", "rd", "archives"].includes(card.zone.zone),
    );
    if (!card)
      throw Error(`Missing uninstalled Corp fixture card ${definitionId}`);
    removeFromAllZones(state, card.instanceId);
    return card;
  };
  const fort = (
    serverId: "hq" | "rd" | "r1" | "r2" | "r3",
    ice: readonly Ice[],
    roots: readonly Root[] = [],
  ) => {
    builder.ensureServer(serverId);
    const server = state.corp.servers.find((server) => server.id === serverId)!;
    for (const [definition, rezzed, strain] of ice) {
      const card = take(definition);
      card.zone = { side: "corp", zone: "serverIce", serverId };
      card.rezzed = rezzed;
      card.faceup = rezzed;
      if (strain) card.counters = { strain };
      server.ice.push(card.instanceId);
    }
    for (const [definition, advancement = 0] of roots) {
      const card = take(definition);
      card.zone = { side: "corp", zone: "serverRoot", serverId };
      card.rezzed = false;
      card.faceup = false;
      card.advancementCounters = advancement;
      server.root.push(card.instanceId);
    }
  };
  if (first) {
    fort(
      "hq",
      [
        [691, true, 5],
        [704, false],
      ],
      [[624], [700], [709]],
    );
    fort("rd", [
      [703, true, 2],
      [635, false],
    ]);
    fort(
      "r1",
      [
        [642, true, 2],
        [703, true, 2],
        [705, false],
      ],
      [[638, 2]],
    );
    fort("r2", [[699, false]]);
    fort("r3", [[642, false]]);
  } else {
    fort(
      "hq",
      [
        [705, true],
        [635, true],
      ],
      [[700], [709], [672]],
    );
    fort("rd", [
      [703, true],
      [642, true],
      [704, false],
    ]);
    fort(
      "r1",
      [
        [703, true],
        [691, false],
      ],
      [[638, 2]],
    );
    fort("r2", [[691, false]]);
  }
  // Preserve the five-card HQ as a competing central-access opportunity.
  for (const definition of first
    ? [638, 702, 697, 656, 691]
    : [684, 699, 654, 696, 704]) {
    const card = take(definition);
    card.zone = { side: "corp", zone: "hq" };
    card.faceup = false;
    card.rezzed = false;
    state.corp.hq.push(card.instanceId);
  }
  installRunnerHardwareForTest(state, 668);
  if (first) {
    const wallet = installRunnerHardwareForTest(state, 715);
    state.cardInstances[wallet]!.counters = { bit: 3 };
  }
  for (const definition of first ? [647, 694] : [651]) {
    const source = installRunnerResourceForTest(state, definition);
    if (!first) state.cardInstances[source]!.maintenance = true;
  }
  for (const definition of first
    ? [712, 714, 714, 711, 710]
    : [712, 711, 710, 701, 710]) {
    const source = installRunnerProgramCopyForTest(state, definition);
    if (definition === 710 || definition === 701)
      state.cardInstances[source]!.maintenance = true;
  }
  for (const definition of first
    ? [716, 651, 661, 692, 717]
    : [717, 647, 711, 692, 713])
    moveRunnerCardCopyToGrip(state, definition);
  builder
    .withRunnerCredits(first ? 15 : 22)
    .withCorpCredits(first ? 24 : 18)
    .withRunnerClicks(4);
  beginCorpDevelopmentTurn(state);
  const validation = validateGameState(state);
  if (!validation.ok) throw Error(JSON.stringify(validation));
  return state;
}
