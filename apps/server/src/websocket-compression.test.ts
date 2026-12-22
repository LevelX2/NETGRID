import { once } from "node:events";
import type { Socket } from "node:net";
import { describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import {
  createNetgridHttpServer,
  WEBSOCKET_COMPRESSION_THRESHOLD_BYTES,
} from "./http-server";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";

async function joinedView(
  url: string,
  join: string,
  perMessageDeflate: boolean,
) {
  const socket = new WebSocket(url, { perMessageDeflate });
  let transport: Socket | undefined;
  socket.once("upgrade", (response) => {
    transport = response.socket;
  });
  const received = new Promise<{ json: string; view: unknown }>(
    (resolve, reject) => {
      socket.once("error", reject);
      socket.on("message", (raw) => {
        const json = String(raw);
        const message = JSON.parse(json) as { type: string; payload: unknown };
        if (message.type === "state_update")
          resolve({ json, view: message.payload });
      });
    },
  );
  await once(socket, "open");
  const before = transport!.bytesRead;
  socket.send(join);
  const { json, view } = await received;
  const wireBytes = transport!.bytesRead - before;
  const extensions = socket.extensions;
  socket.terminate();
  return { json, view, wireBytes, extensions };
}

describe("WebSocket compression", () => {
  it("compresses game views and still serves clients without the extension", async () => {
    const service = new MultiplayerService(new InMemoryMatchStorage(), {
      tokenSalt: "websocket-compression-test",
    });
    const handle = createNetgridHttpServer(service);
    handle.server.listen(0, "127.0.0.1");
    await once(handle.server, "listening");
    try {
      const address = handle.server.address();
      if (!address || typeof address === "string")
        throw new Error("Missing test listener");
      const url = `ws://127.0.0.1:${address.port}/ws`;
      const host = await service.createMatch({ hostSide: "corp" });
      const token = new URL(host.joinUrl!).searchParams.get("joinToken")!;
      const guest = await service.joinMatch(host.matchId, { token });
      if ("error" in guest) throw new Error("Missing test opponent");
      const join = JSON.stringify({
        type: "join_match",
        payload: {
          matchId: host.matchId,
          side: "corp",
          sessionToken: host.hostSessionToken,
        },
      });

      const plain = await joinedView(url, join, false);
      const compressed = await joinedView(url, join, true);

      expect(plain.extensions).toBe("");
      expect(compressed.extensions).toContain("permessage-deflate");
      expect(compressed.view).toMatchObject({
        matchId: host.matchId,
        side: "corp",
      });
      const viewBytes = Buffer.byteLength(compressed.json);
      expect(viewBytes).toBeGreaterThan(WEBSOCKET_COMPRESSION_THRESHOLD_BYTES);
      expect(plain.wireBytes).toBeGreaterThanOrEqual(
        Buffer.byteLength(plain.json),
      );
      expect(compressed.wireBytes).toBeLessThan(viewBytes / 2);
    } finally {
      await handle.close();
    }
  });
});
