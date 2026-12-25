// Synthetic board positions for drag-and-drop tests only. Never change a live
// match or its random stream. Publish one new fixture in the isolated E2E DB.
import { basename, join } from "node:path";
import { hashState } from "../../../packages/engine/src/index.ts";
import {
  InMemoryMatchStorage,
  MultiplayerService,
} from "../../../apps/server/src/multiplayer.ts";
import { SqliteMatchStorage } from "../../../apps/server/src/storage-sqlite.ts";
import { projectEngineEventToServerRecord } from "../../../apps/server/src/event-projection.ts";

const directory = process.env.NETGRID_E2E_RUNTIME_DIR;
const dbPath = process.env.NETGRID_E2E_RUNTIME_PATH;
if (
  !directory ||
  !/^e2e-runtime-[\w-]+$/.test(basename(directory)) ||
  dbPath !== join(directory, "netgrid.sqlite") ||
  dbPath !== process.env.NETGRID_SQLITE_STORAGE_PATH ||
  process.env.NETGRID_E2E_SERVER_URL !== process.env.NETGRID_SERVER_BASE_URL
)
  throw Error("isolated_e2e_runtime_required");

const positions = {
  resources: { grip: [377, 366, 309, 298, 307], hq: [575, 464, 419, 537, 432] },
  overflow: {
    grip: [377, 366, 309, 298, 307, 351, 280, 292, 347],
    hq: [575, 464, 419, 537, 432],
  },
  duplicates: {
    grip: [351, 280, 280, 292, 347],
    hq: [454, 440, 472, 450, 450],
  },
};
const position = positions[process.argv[2]];
const memory = new InMemoryMatchStorage();
const service = new MultiplayerService(memory);
const host = await service.createMatch({ hostSide: "runner", isPublic: false });
const guest = await service.joinMatch(host.matchId, {
  token: new URL(host.joinUrl).searchParams.get("joinToken"),
});
if ("error" in guest) throw Error(guest.error.code);
const record = await memory.load(host.matchId);
const state = record.gameState;
function arrange(hand, pile, definitions) {
  const available = [...hand, ...pile];
  const handZone = state.cardInstances[hand[0]].zone;
  const pileZone = state.cardInstances[pile[0]].zone;
  for (const [index, definition] of definitions.entries()) {
    const found = available.findIndex(
      (id) => state.cardInstances[id].definitionId === definition,
    );
    if (found < 0) throw Error("missing_fixture_card_" + definition);
    const [id] = available.splice(found, 1);
    hand[index] = id;
    state.cardInstances[id].zone = { ...handZone };
  }
  pile.splice(0, pile.length, ...available);
  for (const id of pile) state.cardInstances[id].zone = { ...pileZone };
}
arrange(state.runner.grip, state.runner.stack, position.grip);
arrange(state.corp.hq, state.corp.rd, position.hq);
const snapshot = record.stateSnapshots[0];
snapshot.stateHash = hashState(state);
snapshot.gameState = structuredClone({ ...state, eventLog: [] });
state.eventLog[0].stateHashAfter = snapshot.stateHash;
record.eventLog[0] = projectEngineEventToServerRecord(
  host.matchId,
  state.eventLog[0],
  false,
);

const storage = new SqliteMatchStorage({
  dbPath,
  backupDir: join(directory, "backups"),
});
try {
  if (await storage.load(host.matchId)) throw Error("fixture_match_exists");
  await storage.save(record);
} finally {
  storage.close();
}
process.stdout.write(
  JSON.stringify([
    JSON.stringify({
      matchId: host.matchId,
      side: host.hostSide,
      sessionToken: host.hostSessionToken,
      reconnectToken: host.hostReconnectToken,
      webSocketUrl: host.webSocketUrl,
      displayName: "Runner",
    }),
    JSON.stringify({
      matchId: guest.matchId,
      side: guest.side,
      sessionToken: guest.sessionToken,
      reconnectToken: guest.reconnectToken,
      webSocketUrl: guest.webSocketUrl,
      displayName: "Korp",
    }),
  ]),
);
