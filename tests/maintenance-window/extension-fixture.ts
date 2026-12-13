import { iceReserveFixture } from "../../packages/engine/src/test-fixtures/ice-reserve-fixture";
export function corpBoard() {
  const { state } = iceReserveFixture();
  const server = {
    id: "r1" as const,
    kind: "remote" as const,
    label: "R1",
    ice: ["atlas", "gate", "second"],
    root: ["reserve"],
  };
  state.corp.servers.push(server);
  for (const [id, definitionId] of [
    ["reserve", 1252],
    ["atlas", 699],
    ["gate", 1254],
    ["second", 1254],
  ] as const)
    state.cardInstances[id] = {
      instanceId: id,
      definitionId,
      controller: "corp",
      owner: "corp",
      zone: {
        side: "corp",
        zone: id === "reserve" ? "serverRoot" : "serverIce",
        serverId: "r1",
      },
      faceup: true,
      rezzed: true,
      advancementCounters: id === "reserve" ? 2 : 0,
      strengthModifier: 0,
    };
  state.cardInstances.atlas!.maintenance = true;
  state.cardInstances.gate!.counters = { strain: 2 };
  state.corp.credits = 1;
  return state;
}
