import type { CardInstanceId, GameState } from "@netgrid/shared";
import { createGameAfterSetup } from "../index";
import { passRootRezWindowBeforeAccessIfOpen } from "./index-test-helpers";
import {
  apply,
  applyChoices,
  installRunnerResourceForTest,
  MECHANIC_SMOKE_DECKS,
  putCorpRootInRemote,
  toCorpTurnFromRunnerMain,
  toRunnerTurn,
  toRunnerTurnFromCorpMain,
} from "./mechanic-smoke-fixtures";

function backExitOffer(state: GameState) {
  return passRootRezWindowBeforeAccessIfOpen(
    apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  );
}

function accessUpgrade(state: GameState, trash = false) {
  const accessed = apply(state, "runner", (a) => a.type === "access_card");
  return apply(
    accessed,
    "runner",
    (a) => a.type === (trash ? "trash_accessed_card" : "decline_trash"),
  );
}

export function delayedAgendaInstallation(
  agenda: 415 | 8 = 415,
  upkeep = false,
) {
  const { corp, runner } = MECHANIC_SMOKE_DECKS.globalModifiers;
  const before = toRunnerTurn(
    createGameAfterSetup({
      seed: "delayed-agenda-" + agenda,
      corpDeck: {
        ...corp,
        cards: [
          { id: 563, quantity: 1 },
          { id: 700, quantity: 1 },
          { id: agenda, quantity: 1 },
          ...corp.cards,
        ],
      },
      runnerDeck: {
        ...runner,
        cards: [{ id: 1271, quantity: 1 }, ...runner.cards],
      },
    }),
  );
  before.corp.credits = before.runner.credits = 20;
  if (upkeep) installRunnerResourceForTest(before, 1271);
  const encryption =
    agenda === 415 ? putCorpRootInRemote(before, 563) : undefined;
  const exit = putCorpRootInRemote(before, 700);
  for (const id of [encryption, exit]) {
    if (id)
      Object.assign(before.cardInstances[id]!, { faceup: true, rezzed: true });
  }
  const id = putCorpRootInRemote(before, agenda);
  const offered = backExitOffer(before);
  const declined = applyChoices(offered, "corp", []);
  const upgrades = accessUpgrade(
    encryption ? accessUpgrade(declined) : declined,
  );
  const accessed = apply(upgrades, "runner", (a) => a.type === "access_card");
  const delayed = apply(
    accessed,
    "runner",
    (a) => a.type === (agenda === 415 ? "steal_agenda" : "decline_trash"),
  );
  return { before, offered, declined, delayed, id, encryption, exit };
}

export function returnAndReinstall(delayed: GameState, id: CardInstanceId) {
  const returned = applyChoices(backExitOffer(delayed), "corp", [id]);
  const remaining = returned.corp.servers.find((s) => s.id === "r1")!.root;
  const end = remaining.reduce<GameState>(
    (state) => accessUpgrade(state),
    returned,
  );
  const main = toCorpTurnFromRunnerMain(end);
  const reinstalled = apply(
    main,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.payload?.cardId === id &&
      a.payload.serverId === "r1",
  );
  const next = toRunnerTurnFromCorpMain(reinstalled);
  return { returned, reinstalled, next };
}

export function reaccessEncryptedAgenda(
  state: GameState,
  trashEncryption: boolean,
) {
  const run = backExitOffer(state);
  const breach = run.pendingChoice ? applyChoices(run, "corp", []) : run;
  const upgrades = accessUpgrade(accessUpgrade(breach, trashEncryption));
  const accessed = apply(upgrades, "runner", (a) => a.type === "access_card");
  return apply(accessed, "runner", (a) => a.type === "steal_agenda");
}
