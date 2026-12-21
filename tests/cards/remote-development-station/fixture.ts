import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import {
  apply,
  moveCorpCardToHq,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { discardHandCard } from "../../../packages/engine/src/game/state/zone-mutation";
import { finishTurn } from "../employee-owned-franchise/fixture";

export const station = 1166;
export const replacement = 594;
export const stationCorpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: station, quantity: 1 }],
};
export const stationRunnerDeck = DEMO_DECKS.demo_runner_001;

export function stationInstalled({
  markers = 2,
  rez = true,
  trim = false,
}: { markers?: number; rez?: boolean; trim?: boolean } = {}) {
  let s = apply(
    createGameAfterSetup({
      seed: `rip-station-${markers}-${rez}-${trim}`,
      corpDeck: stationCorpDeck,
      runnerDeck: stationRunnerDeck,
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  const id = moveCorpCardToHq(s, station),
    replacementId = moveCorpCardToHq(s, replacement);
  const initial = s;
  s = apply(
    s,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.serverId === "new_remote",
  );
  const server = s.corp.servers.find((x) => x.root.includes(id))!.id;
  s.corp.credits = 10;
  s.corp.clicks = 5;
  if (markers > 0)
    s = apply(s, "corp", (a) => a.type === "advance_card" && a.source === id);
  const beforeRez = s;
  if (rez)
    s = apply(s, "corp", (a) => a.type === "rez_card" && a.source === id);
  for (let i = 1; i < markers; i++)
    s = apply(s, "corp", (a) => a.type === "advance_card" && a.source === id);
  if (trim)
    for (const id of s.corp.hq.slice())
      if (id !== replacementId) discardHandCard(s, "corp", id);
  return { state: s, initial, beforeRez, id, replacementId, server };
}

export function stationRunnerAccess(markers = 2, rez = true, trim = false) {
  const f = stationInstalled({ markers, rez, trim });
  let s = finishTurn(f.state);
  s = apply(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === f.server,
  );
  for (let i = 0; i < 8; i++) {
    if (getLegalActions(s, "runner").some((a) => a.type === "access_card"))
      break;
    const side = s.activeSide;
    s = apply(
      s,
      side,
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
  }
  return { ...f, access: apply(s, "runner", (a) => a.type === "access_card") };
}
