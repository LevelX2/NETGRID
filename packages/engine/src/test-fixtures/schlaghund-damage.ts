import { createGameAfterSetup } from "../index";
import {
  MECHANIC_SMOKE_DECKS,
  putCorpRootInRemote,
  apply,
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  installRunnerHardwareForTest,
} from "./mechanic-smoke-fixtures";
import { setGripCount } from "./first-damage-reward-fixture";

export function schlaghundHit({
  grip = 3,
  tags = 6,
  replacement = true,
  extraRunnerCards = [] as number[],
  pharmacy = false,
  response = false,
  fridge = false,
  poppy = false,
  archiveService = false,
} = {}) {
  const { corp, runner } = MECHANIC_SMOKE_DECKS.globalModifiers;
  const state = apply(
    createGameAfterSetup({
      seed: "lion-schlaghund",
      runnerDeck: {
        ...runner,
        cards: [
          ...runner.cards,
          ...extraRunnerCards.map((id) => ({ id, quantity: 1 })),
          ...(poppy ? [{ id: 1269, quantity: 1 }] : []),
          ...(pharmacy ? [{ id: 732, quantity: 1 }] : []),
          ...(response ? [{ id: 199, quantity: 1 }] : []),
          ...(fridge ? [{ id: 333, quantity: 1 }] : []),
        ],
      },
      corpDeck: { ...corp, cards: [...corp.cards, { id: 551, quantity: 1 }] },
      agendaPointsToWin: 7,
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  state.runner.tags = tags;
  if (archiveService)
    state.archiveService = {
      sourceDefinitionId: 1056,
      markers: 1,
      rule: {
        counterAmount: 1,
        runnerTagAmount: 1,
        runnerCreditsPerCorpTrash: 1,
        corpRemovalClicks: 1,
        corpRemovalCredits: 1,
      },
    };
  state.corp.credits = 20;
  if (replacement) installRunnerProgramForTest(state, 234);
  if (poppy) installRunnerResourceForTest(state, 1269);
  if (pharmacy) installRunnerResourceForTest(state, 732);
  if (fridge) {
    const armor = installRunnerHardwareForTest(state, 333);
    state.cardInstances[armor]!.counters = { ablative: 7 };
  }
  if (response) {
    const resource = installRunnerResourceForTest(state, 199);
    Object.assign(state.cardInstances[resource]!, {
      faceup: false,
      rezzed: false,
    });
  }
  setGripCount(state, grip);
  const id = putCorpRootInRemote(state, 551);
  Object.assign(state.cardInstances[id]!, { faceup: true, rezzed: true });
  const opened = apply(
    state,
    "corp",
    (a) => a.payload?.v1921AssetAbility === "schlaghund_tag_damage",
  );
  return { initial: state, id, opened };
}
