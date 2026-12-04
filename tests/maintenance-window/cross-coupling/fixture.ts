import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { toRunnerTurnFromCorpMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "../../../packages/shared/src/index";
import {
  corpDeck as baseCorpDeck,
  runnerDeck,
  apply,
  offer,
  install,
  choose,
  finishStoppedRun,
} from "../switchyard/fixture";

export { apply, offer, install, choose, finishStoppedRun };
export const corpDeck = {
  ...baseCorpDeck,
  id: "cross-coupling-native-corp",
  cards: [...baseCorpDeck.cards, { id: 709, quantity: 3 }],
};

export function main(
  options: {
    copies?: number;
    local?: number[];
    other?: number[];
    herman?: boolean;
  } = {},
) {
  let state = createGameAfterSetup({
    seed: "cross-coupling",
    corpDeck,
    runnerDeck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 100;
  state.corp.clicks = 30;
  let targetId = "new_remote";
  const sourceIds: string[] = [];
  for (let i = 0; i < (options.copies ?? 1); i++) {
    const source = install(state, 709, targetId);
    state = source.state;
    targetId = source.serverId;
    sourceIds.push(source.id);
    // Ordinary upgrade installation does not rez or replace other copies.
    if (state.cardInstances[source.id]!.rezzed)
      throw Error("Unexpected automatic rez");
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) => a.type === "rez_card" && a.source === source.id,
      ),
    );
  }
  let hermanId: string | undefined;
  if (options.herman) {
    const h = install(state, 118, targetId);
    state = apply(
      h.state,
      offer(h.state, "corp", (a) => a.type === "rez_card" && a.source === h.id),
    );
    hermanId = h.id;
  }
  const localIds: string[] = [],
    otherIds: string[] = [];
  let originId = "new_remote";
  for (const [definitions, ids, local] of [
    [options.local ?? [622], localIds, true],
    [options.other ?? [491], otherIds, false],
  ] as const) {
    for (const definition of definitions) {
      const installed = install(state, definition, local ? targetId : originId);
      state = installed.state;
      if (!local) originId = installed.serverId;
      ids.push(installed.id);
      // Controlled pre-existing ICE rez; no extra run-start rez is claimed.
      Object.assign(state.cardInstances[installed.id]!, {
        rezzed: true,
        faceup: true,
      });
    }
  }
  return { state, targetId, originId, sourceIds, localIds, otherIds, hermanId };
}
export function start(f: ReturnType<typeof main>) {
  const initial = toRunnerTurnFromCorpMain(f.state);
  const state = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === f.targetId,
    ),
  );
  return { ...f, initial, state };
}
export function swap(
  state: GameState,
  sourceId?: string,
  incoming?: string,
  outgoing?: string,
) {
  const option = state.pendingChoice?.options.find(
    (o) =>
      o.metadata?.optionKind === "swap_rezzed_ice_between_forts_at_run_start" &&
      (!sourceId || o.metadata.sourceCardInstanceId === sourceId) &&
      (!incoming || o.metadata.targetCardInstanceId === incoming) &&
      (!outgoing || o.metadata.exchangedCardInstanceId === outgoing),
  );
  if (!option) throw Error("No bound ICE pair");
  return option;
}
export function fort(state: GameState, id: string) {
  const server = state.corp.servers.find((s) => s.id === id);
  if (!server) throw Error("Missing fixture fort");
  return server;
}
