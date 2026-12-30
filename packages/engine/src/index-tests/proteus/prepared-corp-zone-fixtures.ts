import type {
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  CorpServer,
  GameState,
  ServerId,
} from "@netgrid/shared";

type InstalledFortId = Exclude<ServerId, "new_remote">;

/** These synthetic fixtures insert only after the caller's own removal step. */
function corpCard(
  definitionId: CardDefinitionId,
  cardId: CardInstanceId,
  zone: CardInstance["zone"],
  rezzed: boolean,
): CardInstance {
  return {
    instanceId: cardId,
    definitionId,
    owner: "corp",
    controller: "corp",
    zone,
    faceup: rezzed,
    rezzed,
    advancementCounters: 0,
    strengthModifier: 0,
  };
}

export function insertPreparedCorpHq(
  state: GameState,
  definitionId: CardDefinitionId,
  cardId: CardInstanceId,
): CardInstanceId {
  state.corp.hq.unshift(cardId);
  state.cardInstances[cardId] = corpCard(
    definitionId,
    cardId,
    { side: "corp", zone: "hq" },
    false,
  );
  return cardId;
}

export function insertPreparedCorpRd(
  state: GameState,
  definitionId: CardDefinitionId,
  cardId: CardInstanceId,
): CardInstanceId {
  state.corp.rd.unshift(cardId);
  state.cardInstances[cardId] = corpCard(
    definitionId,
    cardId,
    { side: "corp", zone: "rd" },
    false,
  );
  return cardId;
}

function fortForFixture(
  state: GameState,
  serverId: InstalledFortId,
  newRemoteLabel: string,
): CorpServer {
  let server = state.corp.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) {
    server = {
      id: serverId,
      kind: "remote",
      label: newRemoteLabel,
      ice: [],
      root: [],
    };
    state.corp.servers.push(server);
  }
  return server;
}

export function insertPreparedCorpRoot(
  state: GameState,
  definitionId: CardDefinitionId,
  cardId: CardInstanceId,
  serverId: InstalledFortId,
  rezzed: boolean,
  newRemoteLabel: string,
): CardInstanceId {
  const server = fortForFixture(state, serverId, newRemoteLabel);
  server.root.push(cardId);
  state.cardInstances[cardId] = corpCard(
    definitionId,
    cardId,
    { side: "corp", zone: "serverRoot", serverId },
    rezzed,
  );
  return cardId;
}

export function insertPreparedCorpIce(
  state: GameState,
  definitionId: CardDefinitionId,
  cardId: CardInstanceId,
  serverId: InstalledFortId,
  rezzed: boolean,
  newRemoteLabel: string,
): CardInstanceId {
  const server = fortForFixture(state, serverId, newRemoteLabel);
  server.ice.push(cardId);
  state.cardInstances[cardId] = corpCard(
    definitionId,
    cardId,
    { side: "corp", zone: "serverIce", serverId },
    rezzed,
  );
  return cardId;
}
