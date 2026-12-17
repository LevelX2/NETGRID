import { getLegalActions } from "../../../packages/engine/src/index";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { cyberpunkBreachFixture, hitOnHqId } from "../cyberpunk-breach/fixture";
import { addRunnerHandCard } from "../electronic-interference/fixture";

export const poppyId = 1269;
export const dataMasons = 529;
export const redHerrings = 578;
export const nonPayingOperation = 493;

export function poppyFixture({
  seed = "poppy-trash-income",
  copies = 1,
  solos = 1,
  card = dataMasons,
  credits = 0,
  cops = 0,
  targets = [card],
}: {
  seed?: string;
  copies?: number;
  solos?: number;
  card?: number;
  credits?: number;
  cops?: number;
  targets?: number[];
} = {}) {
  const f = cyberpunkBreachFixture({
    seed,
    cops,
    solos,
    cardId: hitOnHqId,
    targetCards: targets,
    blockOtherCentrals: true,
  });
  f.before.runner.clicks = copies + 2;
  f.before.runner.credits = copies + credits;
  const ids = Array.from({ length: copies }, (_, i) => `poppy-${i + 1}`);
  for (const id of ids) addRunnerHandCard(f.before, id, poppyId);
  let state = f.before;
  for (const id of ids)
    state = apply(
      state,
      "runner",
      (a) => a.source === id && a.type === "install_card",
    );
  return { ...f, state, ids, targetId: f.targetIds[0]! };
}
export function reachCurrentHqAccess(
  state: ReturnType<typeof poppyFixture>["state"],
) {
  for (let i = 0; i < 12 && !state.run?.accessedCardId; ++i) {
    const offer = getLegalActions(state, state.activeSide).find(
      (a) =>
        a.type === "continue_run" ||
        a.type === "decline_rez" ||
        a.type === "access_card",
    );
    if (!offer) throw Error("current Hq access route unbound");
    state = apply(
      state,
      state.activeSide,
      (a) => a.actionId === offer.actionId,
    );
  }
  if (!state.run?.accessedCardId) throw Error("Hq access not reached");
  return state;
}
