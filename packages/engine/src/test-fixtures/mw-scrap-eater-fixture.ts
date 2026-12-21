import { DEMO_DECKS } from "@netgrid/shared";
import { createGameAfterSetup } from "../index";
import { moveCorpCardToArchivesFaceup } from "../game/state/zone-mutation";
import {
  apply,
  moveCorpCardCopyToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "./mechanic-smoke-fixtures";

export function scrapEaterFixture() {
  let state = createGameAfterSetup({
    seed: "native-wartungsfenster-scrap-eater",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 1319, quantity: 1 },
        { id: 1317, quantity: 2 },
        { id: 1318, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 226, quantity: 1 }],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 60;
  const iceIds = Object.values(state.cardInstances)
    .filter((c) => c.definitionId === 1317 || c.definitionId === 1318)
    .map((c) => c.instanceId);
  for (const id of iceIds) moveCorpCardToArchivesFaceup(state, id);
  state.cardInstances[iceIds[0]!]!.faceup = false;
  const hostId = moveCorpCardCopyToHq(state, 1319);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === hostId &&
      a.payload?.serverId === "rd",
  );
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 30;
  const programId = moveRunnerCardToGrip(state, 226);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === programId,
  );
  return { state, hostId, iceIds, programId };
}
