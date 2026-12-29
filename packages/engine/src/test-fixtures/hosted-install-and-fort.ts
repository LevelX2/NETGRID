import { DEMO_DECKS } from "@netgrid/shared";
import { createGameAfterSetup } from "../index";
import {
  apply,
  keepOnlyCorpHqCards,
  moveCorpCardToHq,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";

export function daemonInstall(ice = true) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "daemon-bound-install",
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: 457, quantity: 1 },
          { id: 449, quantity: 1 },
        ],
      },
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [
          ...DEMO_DECKS.demo_runner_001.cards,
          ...[213, 138, 150, 224, 226, 227, 1201].map((id) => ({
            id,
            quantity: 1,
          })),
        ],
      },
    }),
  );
  state.runner.credits = 60;
  const host = moveRunnerCardCopyToGrip(state, 213);
  const widow = moveRunnerCardCopyToGrip(state, 138);
  const morph = moveRunnerCardCopyToGrip(state, 150);
  const targets = ice
    ? [
        putCorpIceOnServer(state, "rd", 457),
        putCorpIceOnServer(state, "rd", 449),
      ]
    : [];
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === host,
  );
  return { state, host, widow, morph, targets };
}

export function pavitRun(protectedFort = false) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "pavit-unprotected",
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          ...[127, 594, 606, 457].map((id) => ({ id, quantity: 1 })),
        ],
      },
    }),
  );
  const pavit = putCorpRootInRemote(state, 127);
  const asset = moveCorpCardToHq(state, 594);
  const upgrade = moveCorpCardToHq(state, 606);
  keepOnlyCorpHqCards(state, [asset, upgrade]);
  const ice = protectedFort ? putCorpIceOnServer(state, "r1", 457) : undefined;
  state.corp.credits = 2;
  const declared = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  return { declared, pavit, asset, upgrade, ice };
}
