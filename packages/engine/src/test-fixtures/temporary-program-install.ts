import type { CardInstanceId, GameState } from "@netgrid/shared";
import { createGameAfterSetup } from "../index";
import {
  apply,
  applyChoice,
  findCard,
  MECHANIC_SMOKE_DECKS,
  moveRunnerCardToGrip,
  removeEverywhere,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";

export function temporaryProgramInstall(
  origin: "stack" | "heap",
  program: 213 | 597 = 213,
) {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  const before = toRunnerTurn(createGameAfterSetup({
    seed: `temporary-install-${origin}-${program}`,
    runnerDeck: {
      ...runner,
      cards: [
        { id: 322, quantity: 1 },
        { id: 213, quantity: 2 },
        { id: 343, quantity: 1 },
        ...runner.cards,
      ],
    },
    corpDeck: corp,
  }));
  before.runner.credits = 20;
  for (const id of before.runner.grip.splice(0)) {
    before.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    before.runner.stack.push(id);
  }
  const preview = moveRunnerCardToGrip(before, 322);
  const guest = moveRunnerCardToGrip(before, 591);
  const target = findCard(before, program);
  removeEverywhere(before, target);
  before.runner[origin].push(target);
  before.cardInstances[target]!.zone = { side: "runner", zone: origin };
  before.cardInstances[target]!.faceup = origin === "heap";
  const secondHost = before.runner.stack.find(
    (id) => id !== target && before.cardInstances[id]!.definitionId === 213,
  )!;
  removeEverywhere(before, secondHost);
  before.runner.grip.push(secondHost);
  before.cardInstances[secondHost]!.zone = { side: "runner", zone: "grip" };

  const played = apply(before, "runner", (a) =>
    a.type === "play_event" && a.payload?.cardId === preview,
  );
  const chosen = applyChoice(played, "runner", `source_${origin}`);
  const installed = applyChoice(chosen, "runner", `card_${target}`);
  return { before, target, guest, secondHost, installed };
}

export function installOnHost(
  state: GameState,
  card: CardInstanceId,
  host: CardInstanceId,
) {
  return apply(state, "runner", (a) =>
    a.type === "install_card" && a.payload?.cardId === card &&
    a.payload.hostOnCardId === host,
  );
}

export function endTemporaryTurn(state: GameState) {
  return apply(state, "runner", (a) => a.type === "end_turn");
}
