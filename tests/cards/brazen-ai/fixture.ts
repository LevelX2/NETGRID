import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import {
  apply,
  applyChoices,
  installRunnerHardwareForTest,
  moveCorpCardToHq,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { admission, installAdmission } from "../admission-of-guilt/fixture";

export const brazen = 1103;
const herrings = 578;
const interfaceId = 351;
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: interfaceId, quantity: 1 },
  ],
};
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: brazen, quantity: 1 },
    { id: admission, quantity: 1 },
    { id: herrings, quantity: 1 },
  ],
};

export function brazenAccess(
  options: {
    rd?: boolean;
    tax?: boolean;
    runnerCredits?: number;
    matchPoint?: boolean;
  } = {},
) {
  let state = apply(
    createGameAfterSetup({ seed: "rip-brazen-ai", corpDeck, runnerDeck }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  const id = moveCorpCardToHq(state, brazen);
  let server = "rd";
  if (options.rd) {
    for (const d of [admission, brazen]) {
      const cardId = moveCorpCardToHq(state, d);
      removeFromAllZones(state, cardId);
      state.corp.rd.unshift(cardId);
      state.cardInstances[cardId]!.zone = { side: "corp", zone: "rd" };
    }
    installRunnerHardwareForTest(state, interfaceId);
    state.corp.badPublicity = 3;
  } else {
    state = installAdmission(state, id);
    server = state.corp.servers.find((s) => s.root.includes(id))!.id;
    if (options.tax) {
      const tax = moveCorpCardToHq(state, herrings);
      state = apply(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === tax &&
          a.payload?.serverId === server,
      );
      state = apply(
        state,
        "corp",
        (a) => a.type === "rez_card" && a.source === tax,
      );
    }
  }
  const beforeTurn = state;
  state = apply(state, "corp", (a) => a.type === "end_turn");
  const choice = state.pendingChoice;
  if (choice?.source === "discard_phase")
    state = applyChoices(
      state,
      "corp",
      choice.options.slice(0, choice.minSelections).map((o) => o.id),
    );
  state.runner.credits = options.runnerCredits ?? 0;
  if (options.matchPoint) state.agendaPointsToWin = 2;
  const beforeRun = state;
  const beforeAccess = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === server,
  );
  const access = apply(beforeAccess, "runner", (a) => a.type === "access_card");
  return { id, beforeTurn, beforeRun, beforeAccess, access };
}
