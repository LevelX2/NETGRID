import { once } from "node:events";
import type { Socket } from "node:net";
import { describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { getPlayerView } from "@netgrid/engine";
import { createNetgridHttpServer } from "./http-server";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";

async function receivedView(url: string, join: string, offer: boolean) {
  const socket = new WebSocket(url, { perMessageDeflate: offer });
  let transport: Socket | undefined;
  let frames = Buffer.alloc(0);
  socket.once("upgrade", (response) => {
    transport = response.socket;
    transport.on("data", (chunk: Buffer) => {
      frames = Buffer.concat([frames, chunk]);
    });
  });
  const result = new Promise<{ json: string; view: unknown }>(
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
  try {
    await once(socket, "open");
    const start = transport!.bytesRead;
    socket.send(join);
    const { json, view } = await result;
    return {
      json,
      view,
      wireBytes: transport!.bytesRead - start,
      extensions: socket.extensions,
      compressed: (frames[0]! & 0x40) !== 0,
    };
  } finally {
    socket.terminate();
  }
}

async function matchToken(service: MultiplayerService) {
  const host = await service.createMatch({ hostSide: "corp" });
  const token = new URL(host.joinUrl!).searchParams.get("joinToken")!;
  const guest = await service.joinMatch(host.matchId, { token });
  if ("error" in guest) throw new Error("Missing test opponent");
  return { host, guest };
}

describe("WebSocket view compression", () => {
  it.each([undefined, true])(
    "negotiates only with opt-in (%s) and keeps both player views identical",
    async (enabled) => {
      const options = {
        tokenSalt: "websocket-compression-test",
        now: () => "2026-12-21T12:00:00.000Z",
      };
      const service = new MultiplayerService(
        new InMemoryMatchStorage(),
        options,
      );
      const { host, guest } = await matchToken(service);
      const record = (await service.loadForTest(host.matchId))!;
      for (const [side, token, hiddenToken] of [
        ["corp", host.hostSessionToken, guest.sessionToken],
        ["runner", guest.sessionToken, host.hostSessionToken],
      ] as const) {
        const sockets = await Promise.all(
          [false, true].map(async (offer) => {
            const storage = new InMemoryMatchStorage();
            await storage.save(structuredClone(record));
            const handle = createNetgridHttpServer(
              new MultiplayerService(storage, options),
              {
                ...(enabled && { websocketViewCompression: enabled }),
              },
            );
            handle.server.listen(0, "127.0.0.1");
            try {
              await once(handle.server, "listening");
              const address = handle.server.address();
              if (!address || typeof address === "string")
                throw new Error("Missing test listener");
              return await receivedView(
                `ws://127.0.0.1:${address.port}/ws`,
                JSON.stringify({
                  type: "join_match",
                  payload: { matchId: host.matchId, side, sessionToken: token },
                }),
                offer,
              );
            } finally {
              await handle.close();
            }
          }),
        );
        const [plain, negotiated] = sockets as [
          (typeof sockets)[number],
          (typeof sockets)[number],
        ];
        expect(plain.extensions).toBe("");
        expect(plain.compressed).toBe(false);
        expect(negotiated.extensions).toBe(enabled ? "permessage-deflate" : "");
        expect(negotiated.compressed).toBe(Boolean(enabled));
        expect(negotiated.json).toEqual(plain.json);
        const current = getPlayerView(record.gameState!, side, {
          publicEventLimit: 0,
        });
        expect(negotiated.view).toMatchObject({
          matchId: host.matchId,
          side,
          playerView: {
            side,
            stateVersion: current.stateVersion,
            own: {
              gripOrHq: JSON.parse(JSON.stringify(current.own.gripOrHq)),
              credits: current.own.credits,
              clicks: current.own.clicks,
              stackOrRdCount: current.own.stackOrRdCount,
            },
            opponent: {
              handCount: current.opponent.handCount,
              deckCount: current.opponent.deckCount,
            },
          },
        });
        expect(negotiated.json).not.toContain(hiddenToken);
        if (enabled) expect(negotiated.wireBytes).toBeLessThan(plain.wireBytes);
      }
    },
  );
});
