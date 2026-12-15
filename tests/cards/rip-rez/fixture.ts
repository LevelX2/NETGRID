import { DEMO_DECKS } from "../../../packages/shared/src/index";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  apply,
  putCorpRootInRemote,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export function ripRezFixture({
  scored,
  region,
  iceId = 1116,
  server = "r1",
}: {
  scored: boolean;
  region: boolean;
  iceId?: number;
  server?: "rd" | "r1";
}) {
  let state = createGameAfterSetup({
    seed: "rip-technology-rez",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...[1109, 1173, iceId].map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 16;
  state.corp.clicks = 8;
  const agenda = putCorpRootInRemote(state, 1109);
  const city = putCorpRootInRemote(state, 1173);
  const ice = putCorpIceOnServer(state, server, iceId);
  if (scored) {
    for (let i = 0; i < 3; i++)
      state = apply(
        state,
        "corp",
        (a) => a.type === "advance_card" && a.payload?.cardId === agenda,
      );
    state = apply(
      state,
      "corp",
      (a) => a.type === "score_agenda" && a.payload?.cardId === agenda,
    );
  }
  if (region)
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === city,
    );
  const initial = toRunnerTurnFromCorpMain(state);
  const approach = apply(
    initial,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === server,
  );
  return { initial, approach, ice };
}
