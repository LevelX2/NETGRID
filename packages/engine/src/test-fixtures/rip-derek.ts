import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { createGameAfterSetup, validateGameState } from "../index";
import {
  apply,
  keepOnlyCorpHqCard,
  moveCorpCardToArchives,
  moveCorpCardToHq,
  moveRunnerCardCopyToGrip,
  putCorpCardOnTopOfRd,
  toRunnerTurnFromCorpMain,
} from "./mechanic-smoke-fixtures";

export function derekAction(
  state: GameState,
  side: Side,
  select: (action: LegalAction) => boolean,
) {
  const next = apply(state, side, select);
  const valid = validateGameState(next);
  if (!valid.ok) throw Error(JSON.stringify(valid.errors));
  return next;
}

/** Native Corp placement; the returned boundary precedes every Derek install. */
export function derekFixture(
  options: {
    copies?: number;
    targetDefinitionId?: number;
    location?: "remote" | "hq" | "rd" | "archives";
    galveston?: boolean;
    protection?: boolean;
  } = {},
) {
  const targetDefinitionId = options.targetDefinitionId ?? 30;
  const location = options.location ?? "remote";
  let state = createGameAfterSetup({
    seed: `rip-derek-${targetDefinitionId}-${location}`,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: targetDefinitionId, quantity: 1 },
        { id: 574, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 1258, quantity: options.copies ?? 1 },
        ...(options.protection ? [{ id: 211, quantity: 1 }] : []),
      ],
    },
  });
  state = derekAction(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 30;
  let targetId = Object.entries(state.cardInstances).find(
    ([, card]) => card.definitionId === targetDefinitionId,
  )![0];
  let serverId = location === "remote" ? "" : location;
  if (location === "remote") {
    targetId = moveCorpCardToHq(state, targetDefinitionId);
    state = derekAction(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === targetId &&
        a.payload?.serverId === "new_remote",
    );
    const installedZone = state.cardInstances[targetId]!.zone;
    if (installedZone.zone !== "serverRoot")
      throw Error("Derek fixture target was not installed in a root");
    serverId = installedZone.serverId;
  }
  let regionId: string | undefined;
  if (options.galveston) {
    regionId = moveCorpCardToHq(state, 574);
    state = derekAction(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === regionId &&
        a.payload?.serverId === serverId,
    );
  }
  state = toRunnerTurnFromCorpMain(state);
  if (location === "hq") {
    targetId = moveCorpCardToHq(state, targetDefinitionId);
    keepOnlyCorpHqCard(state, targetId);
  } else if (location === "rd")
    targetId = putCorpCardOnTopOfRd(state, targetDefinitionId);
  else if (location === "archives")
    targetId = moveCorpCardToArchives(state, targetDefinitionId, false);
  state.runner.credits = 30;
  const sourceIds: string[] = [];
  // Select distinct uninstalled copies before beginning the replay boundary.
  for (const [id, card] of Object.entries(state.cardInstances)) {
    if (card.definitionId !== 1258) continue;
    const remaining = state.runner.stack.indexOf(id);
    if (remaining >= 0) state.runner.stack.splice(remaining, 1);
    if (!state.runner.grip.includes(id)) state.runner.grip.push(id);
    card.zone = { side: "runner", zone: "grip" };
    card.faceup = true;
    card.rezzed = true;
    sourceIds.push(id);
  }
  const protectionId = options.protection
    ? moveRunnerCardCopyToGrip(state, 211)
    : undefined;
  const valid = validateGameState(state);
  if (!valid.ok) throw Error(JSON.stringify(valid.errors));
  return { state, sourceIds, targetId, serverId, regionId, protectionId };
}

export function installDerekSources(state: GameState, sourceIds: string[]) {
  for (const id of sourceIds)
    state = derekAction(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
  return state;
}
