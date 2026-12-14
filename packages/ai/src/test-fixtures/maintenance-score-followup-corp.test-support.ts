import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import {
  apply,
  installRunnerHardwareForTest,
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  moveRunnerCardCopyToGrip,
  putCorpCardOnTopOfRd,
  putCorpIceCopyOnServer,
  scoreRunnerAgendaForTest,
  toRunnerTurn,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

/** Controlled current position for g29-d399, not a legacy-state migration.
 *
 * The original 398-action capture was independently reconstructed with its
 * source Engine (0b0f49) and matched fnv1a:06847d8b. Its preconditions are five
 * HQ agendas plus competing income, a prepared r2 with reusable friction, and
 * a fully equipped Runner who can still fund access. The current Engine owns
 * setup, turn records, mandatory draw, and all quotes used by the tests.
 */
export function createMaintenanceScoreFollowupCorpState(
  config: NonNullable<Parameters<typeof createGameAfterSetup>[0]>,
): GameState {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: `${config.seed}:corp-score-followup-current`,
      ...(config.corpDeck ? { corpDeck: config.corpDeck } : {}),
      ...(config.runnerDeck ? { runnerDeck: config.runnerDeck } : {}),
      ...(config.traceRulesProfile
        ? { traceRulesProfile: config.traceRulesProfile }
        : {}),
      agendaPointsToWin: 7,
    }),
  );
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withRunnerGripSize(0)
    .withRunnerCredits(109);

  // Preserve the actual public rig, including the conditional source 713 and
  // hardware that supplies memory for the five installed programs.
  for (const id of [711, 712, 713, 714, 710])
    installRunnerProgramForTest(state, id);
  installRunnerHardwareForTest(state, 668);
  for (const id of [647, 651, 694]) installRunnerResourceForTest(state, id);
  for (const id of [668, 716, 692, 661, 717])
    moveRunnerCardCopyToGrip(state, id);
  scoreRunnerAgendaForTest(state, 702);

  builder
    .withRezzedCorpIceOnServer("hq", 635)
    .withCorpIceOnServer("hq", 642)
    .withCorpRemoteRoot("hq", 700)
    .withCorpRemoteRoot("hq", 672)
    .withRezzedCorpIceOnServer("rd", 704)
    .withRezzedCorpIceOnServer("rd", 703)
    .withRezzedCorpIceOnServer("r1", 691)
    .withCorpRemoteRoot("r1", 671, 0, { rezzed: true, faceup: true })
    .withRezzedCorpIceOnServer("r2", 699);
  // The second 703 is a separate unrezzed layer. The first retains its real
  // strain counters for the conditional post-rez source-binding regressions.
  putCorpIceCopyOnServer(state, "rd", 703);
  for (const [serverId, definitionId, strain] of [
    ["rd", 703, 2],
    ["r1", 691, 1],
    ["r2", 699, 2],
  ] as const) {
    const id = state.corp.servers
      .find((server) => server.id === serverId)!
      .ice.find(
        (id) =>
          state.cardInstances[id]!.definitionId === definitionId &&
          state.cardInstances[id]!.rezzed,
      )!;
    state.cardInstances[id]!.counters = { strain };
  }

  // Choose distinct physical copies: 702 is also in the Runner score area,
  // and both 656 copies belong in HQ. Other copies retain their setup zones.
  for (const definitionId of [702, 656, 697, 656, 638]) {
    const card = Object.values(state.cardInstances).find(
      (candidate) =>
        candidate.definitionId === definitionId &&
        candidate.zone.zone !== "scoreArea" &&
        !state.corp.hq.includes(candidate.instanceId),
    );
    if (!card) throw Error(`Missing unscored HQ copy ${definitionId}`);
    removeFromAllZones(state, card.instanceId);
    state.corp.hq.push(card.instanceId);
    card.zone = { side: "corp", zone: "hq" };
    card.faceup = false;
    card.rezzed = false;
  }
  putCorpCardOnTopOfRd(state, 706);

  // Enter the tested Corp turn natively so continuous-installation and turn
  // records include the prepared board. Its mandatory draw adds competing
  // income 706 to the five-agenda hand, matching the original HQ capacity.
  state = apply(state, "runner", (action) => action.type === "end_turn");
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  RealEngineFixtureBuilder.forState(state).withCorpCredits(131);

  const validation = validateGameState(state);
  if (!validation.ok)
    throw Error(
      `Invalid current Corp score fixture: ${validation.errors.join(", ")}`,
    );
  return state;
}
