import {
  createGameAfterSetup,
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import { quoteCorpRezCost } from "../../../packages/engine/src/game/payment/corp-rez-cost";
import { requireCorpRezSubtype } from "../../../packages/engine/src/game/rez/corp-rez-subtype";
import { derezInstalledCorpIce } from "../../../packages/engine/src/mechanics/corp-ice-derez";
import {
  moveCorpCardToHq,
  putCorpIceOnServer,
  removeEverywhere,
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type {
  GameState,
  LegalAction,
  PlayerAction,
} from "../../../packages/shared/src/index";

export const ice = CARD_DEFINITIONS.find(
  (d) => d.type === "ice" && d.rezCost === 6 && d.subtypes.includes("wall"),
)!;
export const cheap = CARD_DEFINITIONS.find(
  (d) => d.type === "ice" && d.rezCost === 1 && d.subtypes.includes("wall"),
)!;
export const hybrid = CARD_DEFINITIONS.find(
  (d) => d.title === "Mobile Barricade",
)!;
export function offered(s: GameState, predicate: (a: LegalAction) => boolean) {
  const a = getLegalActions(s, "corp").find(predicate);
  if (!a)
    throw Error(
      "Missing current Corp action: " +
        JSON.stringify(
          getLegalActions(s, "corp").map((a) => ({
            type: a.type,
            payload: a.payload,
          })),
        ),
    );
  return a;
}
export function act(
  s: GameState,
  a: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const r = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(r.error.message);
  return r.state;
}
export function fixture() {
  const extras = [
    ...new Set([672, ice.id, cheap.id, hybrid.id, 649, 572, 575, 409, 646]),
  ];
  const corpDeck = {
    ...ONR_V1_1_2K_CORP_DECK,
    cards: [
      ...ONR_V1_1_2K_CORP_DECK.cards.filter((c) => !extras.includes(c.id)),
      ...extras.map((id) => ({ id, quantity: id === 672 ? 3 : 1 })),
    ],
  };
  let s = createGameAfterSetup({
    seed: "calibration-station-native",
    corpDeck,
    runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
  });
  s = act(
    s,
    offered(s, (a) => a.type === "mandatory_draw"),
  );
  s.corp.credits = 100;
  s.corp.clicks = 12;
  const target = putCorpIceOnServer(s, "hq", ice.id);
  const low = putCorpIceOnServer(s, "hq", cheap.id);
  const multi = putCorpIceOnServer(s, "hq", hybrid.id);
  for (const card of Object.values(s.cardInstances).filter(
    (c) => c.definitionId === 672,
  )) {
    removeEverywhere(s, card.instanceId);
    s.corp.hq.push(card.instanceId);
    card.zone = { side: "corp", zone: "hq" };
    card.faceup = false;
    card.rezzed = false;
  }
  return { s, target, low, multi, corpDeck };
}
export function install(s: GameState, serverId = "hq") {
  const source = s.corp.hq.find(
    (id) => s.cardInstances[id]!.definitionId === 672,
  )!;
  s = act(
    s,
    offered(
      s,
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === serverId,
    ),
  );
  return { s, source };
}
export function select(s: GameState, subtype: string) {
  return act(
    s,
    offered(s, (a) => a.type === "resolve_choice"),
    { choiceId: s.pendingChoice!.choiceId, selectedOptionIds: [subtype] },
  );
}
export function rez(s: GameState, source: string) {
  return act(
    s,
    offered(s, (a) => a.type === "rez_card" && a.source === source),
  );
}
