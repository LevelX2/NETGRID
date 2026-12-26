import { once } from "node:events";
import { WebSocket } from "ws";
import type { ApiServerWireMessage, Side } from "@netgrid/shared";
import { createNetgridHttpServer } from "./http-server";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import { loadDeploymentConfig } from "./internet-hardening";
import {
  InMemoryMaintenanceCredentialStore,
  MaintenanceAuthService,
} from "./maintenance-auth";

export async function fixture(viewDelta = false, side: Side = "runner") {
  const measure = process.env.NETGRID_CHRONICLE_MEASURE === "1";
  const origin = measure ? process.env.NETGRID_WEB_BASE_URL! : "http://127.0.0.1:3100";
  const port = measure ? Number(new URL(process.env.NETGRID_SERVER_BASE_URL!).port) : 0;
  if (measure && (!origin || !port || port === 3100 || port === 8787))
    throw new Error("Missing isolated measurement endpoints");
  const storage = new InMemoryMatchStorage();
  const service = new MultiplayerService(storage, {
    tokenSalt: "isolated-join-contract",
    now: () => "2026-10-18T10:00:00.000Z",
  });
  const created = await service.createMatch({
    hostSide: side,
    mode: side === "runner" ? "human_runner_vs_corp_ai" : "human_corp_vs_runner_ai",
    seed: "authenticated-join",
    aiPacingMode: "manual",
  });
  if (!created.playerView) throw new Error("Missing active player view");
  const handle = createNetgridHttpServer(service, {
    deploymentConfig: loadDeploymentConfig({
      ...(measure ? {
        NETGRID_WEB_BASE_URL: origin,
        NETGRID_SERVER_BASE_URL: process.env.NETGRID_SERVER_BASE_URL,
      } : {}),
      NETGRID_ALLOWED_ORIGINS: origin,
    } as NodeJS.ProcessEnv),
    maintenanceAuth: new MaintenanceAuthService(
      new InMemoryMaintenanceCredentialStore(),
    ),
  });
  await new Promise<void>((resolve) =>
    handle.server.listen(port, "127.0.0.1", resolve),
  );
  const address = handle.server.address();
  if (!address || typeof address === "string")
    throw new Error("Missing server address");
  const socket = new WebSocket(`ws://127.0.0.1:${address.port}/ws`, {
    origin,
  });
  const frames: ApiServerWireMessage[] = [];
  socket.on("message", (raw) => {
    const json = raw.toString();
    const frame = JSON.parse(json) as ApiServerWireMessage;
    frames.push(frame);
    if (measure && frame.type.startsWith("state_update")) {
      console.info("CHR_TRANSFER", {
        viewDelta,
        type: frame.type,
        bytes: Buffer.byteLength(json),
        events: frame.type === "state_update"
          ? frame.payload.playerView.publicEvents.length
          : 1,
      });
    }
  });
  await once(socket, "open");
  function next(...types: ApiServerWireMessage["type"][]): Promise<ApiServerWireMessage> {
    return new Promise((resolve) => {
      const listener = (raw: import("ws").RawData) => {
        const message = JSON.parse(raw.toString()) as ApiServerWireMessage;
        if (types.includes(message.type)) {
          socket.off("message", listener);
          resolve(message);
        }
      };
      socket.on("message", listener);
    });
  }
  const join = (sessionToken = created.hostSessionToken) =>
    socket.send(
      JSON.stringify({
        type: "join_match",
        payload: {
          matchId: created.matchId, side, sessionToken,
          ...(viewDelta ? { stateDeltaVersion: 1 } : {}),
        },
      }),
    );
  return {
    service,
    storage,
    origin,
    created: { ...created, playerView: created.playerView },
    socket,
    frames,
    baseUrl: `http://127.0.0.1:${address.port}`,
    offer() {
      const frame = frames.find((frame) => frame.type === "state_update");
      if (!frame || frame.type !== "state_update")
        throw new Error("Missing numeric state update");
      return frame.payload;
    },
    next,
    join,
    async close() {
      socket.terminate();
      await handle.close();
    },
  };
}
