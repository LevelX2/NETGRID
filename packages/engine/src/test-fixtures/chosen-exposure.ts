import { DEMO_DECKS, type CardInstanceId, type GameState } from "@netgrid/shared";
import { createGameAfterSetup } from "../index";
import { removeFromAllZones } from "../game/state/zone-mutation";
import { apply, applyChoices, toRunnerTurn } from "./mechanic-smoke-fixtures";
import { addRezzedCorpIceForTest, addRezzedCorpRootForTest } from "./index-test-helpers";

/** Synthetic starting state, followed solely by current native actions. */
export function chosenExposureFixture(seed = "chosen-exposure", extraUnselectedDefinition = 578) {
  const state = toRunnerTurn(createGameAfterSetup({
    matchId: seed, seed,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards.filter(card => card.id !== 303), { id: 303, quantity: 2 }],
    },
    corpDeck: DEMO_DECKS.demo_corp_001,
  }));
  const sourceIds = Object.values(state.cardInstances)
    .filter(card => card.definitionId === 303 && card.owner === "runner")
    .map(card => card.instanceId);
  if (sourceIds.length !== 2) throw Error("fixture_exposure_sources");
  for (const id of sourceIds) {
    removeFromAllZones(state, id);
    state.runner.grip.push(id);
    state.cardInstances[id] = {
      ...state.cardInstances[id]!, zone: { side: "runner", zone: "grip" }, faceup: true, rezzed: true,
    };
  }
  state.runner.credits = 10;
  function conceal(cardId: CardInstanceId) {
    state.cardInstances[cardId]!.rezzed = false;
    state.cardInstances[cardId]!.faceup = false;
    return cardId;
  }
  const targetIds = [
    conceal(addRezzedCorpIceForTest(state, 491, "hq", "chosen_hq_ice")),
    conceal(addRezzedCorpRootForTest(state, 117, "r1", "chosen_r1_root")),
    conceal(addRezzedCorpIceForTest(state, 491, "r1", "chosen_r1_ice")),
  ];
  const unselectedId = conceal(addRezzedCorpRootForTest(state, extraUnselectedDefinition, "rd", "unselected"));
  return { state, sourceIds, targetIds, unselectedId };
}

export function playChosenExposure(state: GameState, sourceId: CardInstanceId): GameState {
  return apply(state, "runner", action => action.type === "play_event" && action.source === sourceId);
}

export function resolveChosenExposure(state: GameState, targetIds: readonly CardInstanceId[]): GameState {
  const options = targetIds.map(targetId => {
    const option = state.pendingChoice?.options.find(option => option.value === targetId);
    if (!option) throw Error("fixture_chosen_exposure_target_missing");
    return option.id;
  });
  return applyChoices(state, "runner", options);
}

/** Synthetic fort positions, followed solely by current native actions. */
export function chosenFortExposureFixture(seed = "chosen-fort-exposure", sameFortUnselected = 117, otherFortUnselected = 578) {
  const state = toRunnerTurn(createGameAfterSetup({
    matchId: seed, seed,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards.filter(card => card.id !== 169), { id: 169, quantity: 2 }],
    },
    corpDeck: DEMO_DECKS.demo_corp_001,
  }));
  const sourceIds = Object.values(state.cardInstances).filter(card => card.definitionId === 169 && card.owner === "runner").map(card => card.instanceId);
  if (sourceIds.length !== 2) throw Error("fixture_fort_exposure_sources");
  for (const id of sourceIds) {
    removeFromAllZones(state, id);
    state.runner.grip.push(id);
    state.cardInstances[id] = { ...state.cardInstances[id]!, zone: { side: "runner", zone: "grip" }, faceup: true, rezzed: true };
  }
  state.runner.credits = 10;
  function conceal(cardId: CardInstanceId) {
    state.cardInstances[cardId]!.rezzed = false;
    state.cardInstances[cardId]!.faceup = false;
    return cardId;
  }
  const targetIds = Array.from({length:5}, (_, i) => conceal(addRezzedCorpIceForTest(state, 491, "r1", `fort_ice_${i}`)));
  const unselectedIds = [conceal(addRezzedCorpRootForTest(state, sameFortUnselected, "r1", "fort_unselected")),
    conceal(addRezzedCorpRootForTest(state, otherFortUnselected, "rd", "other_unselected"))];
  return { state, sourceIds, targetIds, unselectedIds };
}
export function chooseExposureFort(state: GameState, serverId: "r1" | "none"): GameState {
  return applyChoices(state, "runner", [`fort_${serverId}`]);
}
