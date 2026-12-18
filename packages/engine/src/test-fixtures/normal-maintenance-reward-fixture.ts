import { createGameAfterSetup } from "../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";

export function normalMaintenanceRewardFixture(
  copies = 2,
  pitCrew = false,
  crash = false,
  wearCopies = 0,
) {
  const runnerDeck = {
    ...ONR_V1_1_2K_RUNNER_DECK,
    cards: [
      ...ONR_V1_1_2K_RUNNER_DECK.cards.filter(
        (c) => ![694, 689, 677, 369, 1257, 718].includes(c.id),
      ),
      { id: 694, quantity: 3 },
      { id: 689, quantity: 2 },
      { id: 677, quantity: 1 },
      { id: 369, quantity: 1 },
      { id: 1257, quantity: 3 },
      { id: 718, quantity: 2 },
    ],
  };
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "normal-maintenance-rewards",
      corpDeck: {
        ...ONR_V1_1_2K_CORP_DECK,
        cards: [
          ...ONR_V1_1_2K_CORP_DECK.cards.filter((c) => c.id !== 525),
          { id: 525, quantity: 1 },
          { id: 461, quantity: 1 },
          { id: 663, quantity: 1 },
        ],
      },
      runnerDeck,
    }),
  );
  state.runner.credits = 40;
  state.runner.clicks = 20;
  const install = (definitionId: number) => {
    const id = moveRunnerCardCopyToGrip(state, definitionId);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
    return id;
  };
  const targets = [install(689), install(689)];
  const sources = Array.from({ length: copies }, () => install(694));
  const wear = Array.from({ length: wearCopies }, () => install(1257));
  const pit = pitCrew ? install(677) : undefined;
  const replacement = crash ? install(369) : undefined;
  for (const id of targets) state.cardInstances[id]!.maintenance = true;
  return { state, targets, sources, wear, pit, replacement, runnerDeck };
}
