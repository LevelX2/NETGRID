import { expect, it } from "vitest";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { createGameAfterSetup } from "../create-game";
import {
  getPlayerView,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../index";
import { icebreakerStrengthModifier } from "../../ability-engine/icebreaker-strength-modifiers";
import {
  apply,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../state/zone-mutation";

function publicStrength(state: GameState, id: string) {
  const before = hashState(state),
    rng = state.randomCounter;
  const runner = getPlayerView(state, "runner");
  const corp = getPlayerView(state, "corp");
  const owned = runner.own.rig!.find((c) => c.instanceId === id)!;
  const opponent = corp.opponent.rig!.find(
    (c) => c.instanceId === state.cardInstances[id]!.publicInstallation,
  )!;
  expect(owned.known).toBe(true);
  expect(opponent.known).toBe(true);
  expect(owned.strength).toBe(opponent.strength);
  expect(owned.strengthAfterEncounter).toBe(opponent.strengthAfterEncounter);
  expect(owned.conditionalEncounterStrength).toBe(
    opponent.conditionalEncounterStrength,
  );
  expect(hashState(state)).toBe(before);
  expect(state.randomCounter).toBe(rng);
  return owned;
}

it.each([1, 2])(
  "keeps the public hosted breaker projection in both scopes and fresh sibling states with %i sources",
  (copies) => {
    // Controlled ordinary board; host, breaker and public strength sources are
    // installed by real offered actions, not by inserting protected choices.
    const runnerDeck = {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 213, quantity: 1 },
        { id: 710, quantity: 1 },
        { id: 713, quantity: 2 },
      ],
    };
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: `u26-hosted-${copies}`,
        runnerDeck,
        corpDeck: DEMO_DECKS.demo_corp_001,
      }),
    );
    state.runner.credits = 40;
    state.runner.clicks = 12;
    const host = moveRunnerCardCopyToGrip(state, 213);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === host,
    );
    const target = moveRunnerCardCopyToGrip(state, 710);
    state = apply(
      state,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.source === target &&
        a.payload?.hostOnCardId === host,
    );
    expect(state.cardInstances[target]!.hostedOn).toBe(host);
    for (let n = 0; n < copies; n++) {
      const source = moveRunnerCardCopyToGrip(state, 713);
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === source,
      );
    }
    const ice = putCorpIceOnServer(state, "hq", 589);
    Object.assign(state.cardInstances[ice]!, {
      faceup: true,
      rezzed: true,
      counters: { strain: 1 },
    });
    const anchored = structuredClone(state);
    const initial = publicStrength(state, target);
    expect(icebreakerStrengthModifier(state, target)).toBe(0);
    expect(initial.conditionalEncounterStrength ?? 0).toBe(0);
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    for (
      let n = 0;
      n < 4 &&
      (state.run?.phase !== "encounter_ice" || state.activeSide !== "runner");
      n++
    )
      state = apply(
        state,
        state.activeSide,
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      );
    expect(state.run?.phase).toBe("encounter_ice");
    expect(state.activeSide).toBe("runner");
    const live = publicStrength(state, target);
    expect(live.strength).toBe(initial.strength! + 2 * copies);
    expect(live.conditionalEncounterStrength).toBe(2 * copies);
    expect(live.strengthAfterEncounter).toBe(initial.strength);
    const sibling = structuredClone(state);
    sibling.cardInstances[ice]!.counters = { strain: 0 };
    expect(sibling.stateVersion).toBe(state.stateVersion);
    expect(publicStrength(sibling, target).strength).toBe(initial.strength);
    // Controlled public card-departure branch only; not a played transition.
    const departed = structuredClone(state);
    const source = departed.runner.rig.programs.find(
      (id) => departed.cardInstances[id]!.definitionId === 713,
    )!;
    removeFromAllZones(departed, source);
    departed.runner.heap.push(source);
    Object.assign(departed.cardInstances[source]!, {
      zone: { side: "runner", zone: "heap" },
      faceup: true,
    });
    expect(publicStrength(departed, target).strength).toBe(live.strength! - 2);
    for (const strength of [0, -1]) {
      const changed = structuredClone(state);
      const card = changed.cardInstances[target]!;
      card.counters = {
        ...(card.counters ?? {}),
        breaker_strength_penalty: live.strength! - strength,
      };
      expect(publicStrength(changed, target).strength).toBe(strength);
    }
    const offer = getLegalActions(state, "runner").find(
      (a) => a.type === "pump_breaker" && a.source === target,
    )!;
    expect(offer).toBeDefined();
    const credits = state.runner.credits;
    state = apply(state, "runner", (a) => a.actionId === offer.actionId);
    const pumped = publicStrength(state, target);
    const paid = state.eventLog.at(-1)!.publicPayload;
    expect(credits - state.runner.credits).toBe(paid.pumpBreakerCreditCost);
    expect(pumped.strength).toBe(paid.breakerStrengthAfter);
    expect(pumped.strength).toBe(
      live.strength! + Number(paid.pumpStrengthAmount),
    );
    for (let n = 0; n < 5 && state.run?.phase === "encounter_ice"; n++) {
      const side = state.activeSide;
      const next =
        getLegalActions(state, side).find((a) => a.type === "jack_out") ??
        getLegalActions(state, side).find((a) => a.type === "continue_run");
      if (!next) break;
      state = apply(state, side, (a) => a.actionId === next.actionId);
    }
    expect(state.run?.phase).not.toBe("encounter_ice");
    expect(publicStrength(state, target).strength).toBe(initial.strength);
    const replay = replayEvents(
      anchored,
      state.eventLog.slice(anchored.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) {
      expect(hashState(replay.state)).toBe(hashState(state));
      expect(replay.state.randomCounter).toBe(state.randomCounter);
    }
  },
);
