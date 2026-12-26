import { once } from "node:events";
import { describe, expect, it } from "vitest";
import { WebSocket, type RawData } from "ws";
import { applyMatchChronicleDelta, applyMatchViewDeltaV1, type ApiServerWireMessage } from "@netgrid/shared";
import { createNetgridHttpServer } from "./http-server";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import { loadDeploymentConfig } from "./internet-hardening";
import {
  InMemoryMaintenanceCredentialStore,
  MaintenanceAuthService,
} from "./maintenance-auth";

async function fixture(viewDelta = false) {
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
    hostSide: "runner",
    mode: "human_runner_vs_corp_ai",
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
          matchId: created.matchId, side: "runner", sessionToken,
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

describe("authenticated WebSocket match contract", () => {
  it("denies history and sending from an authenticated human versus AI socket", async () => {
    const f = await fixture();
    try {
      const ack = f.next("match_joined");
      f.join();
      await ack;
      expect(f.offer().matchChatAvailable).toBeUndefined();
      for (const type of ["sync_match_chat", "send_match_chat"]) {
        const answer = f.next("match_chat");
        const matchId = f.created.matchId;
        const payload =
          type === "sync_match_chat"
            ? { matchId }
            : { matchId, text: "AI", clientId: "ai" };
        f.socket.send(JSON.stringify({ type, payload }));
        expect(await answer).toEqual({
          type: "match_chat",
          payload: { matchId, side: "runner", kind: "error", operation: type },
        });
      }
    } finally {
      await f.close();
    }
  });

  it("diagnoses an incomplete stored rejection without sending an invalid receipt", async () => {
    const f = await fixture();
    try {
      const acknowledgement = f.next("match_joined");
      f.join();
      await acknowledgement;
      const request = {
        type: "submit_action",
        payload: {
          matchId: f.created.matchId,
          side: "runner",
          actionId: f.offer().playerView.legalActions[0]!.actionId,
          clientKnownMatchVersion: f.created.matchVersion,
          clientKnownStateVersion: f.created.playerView.stateVersion + 1,
          idempotencyKey: "malformed-ws-rejection",
        },
      };
      const first = f.next("error");
      f.socket.send(JSON.stringify(request));
      await first;
      const record = await f.storage.load(f.created.matchId);
      if (!record?.actionReceipts[0])
        throw new Error("Missing rejection fixture");
      delete record.actionReceipts[0].errorCode;
      await f.storage.save(record);
      const retry = f.next("error");
      f.socket.send(JSON.stringify(request));
      expect(await retry).toMatchObject({
        type: "error",
        actionIdempotencyKey: request.payload.idempotencyKey,
        payload: { code: "invalid_action_receipt" },
      });
      expect(
        f.frames.filter((frame) => frame.type === "action_receipt"),
      ).toHaveLength(1);
    } finally {
      await f.close();
    }
  });
  it("acknowledges the exact match and side only after its bootstrap", async () => {
    const f = await fixture();
    try {
      const acknowledgement = f.next("match_joined");
      f.join();
      expect(await acknowledgement).toEqual({
        type: "match_joined",
        payload: { matchId: f.created.matchId, side: "runner" },
      });
      expect(
        f.frames.findIndex((frame) => frame.type === "state_update"),
      ).toBeLessThan(
        f.frames.findIndex((frame) => frame.type === "match_joined"),
      );
      expect(f.frames.map((frame) => frame.type)).toEqual([
        "state_update",
        "match_joined",
      ]);
      expect(f.frames[0]).toMatchObject({
        type: "state_update",
        payload: {
          playerView: {
            legalActions: expect.arrayContaining([
              expect.objectContaining({ type: "resolve_choice" }),
            ]),
            pendingChoice: expect.objectContaining({ side: "runner" }),
          },
        },
      });
    } finally {
      await f.close();
    }
  });
  it("never acknowledges a rejected session", async () => {
    const f = await fixture();
    try {
      const rejection = f.next("error");
      f.join("invalid-synthetic-session");
      expect(await rejection).toMatchObject({
        type: "error",
        payload: { code: "unauthorized" },
      });
      expect(f.frames.map((frame) => frame.type)).toEqual(["error"]);
      const resync = f.next("error");
      f.socket.send(JSON.stringify({ type: "request_state_update", payload: {} }));
      expect(await resync).toMatchObject({ payload: { code: "not_joined" } });
    } finally {
      await f.close();
    }
  });
  it.each([false, true])("binds numeric HTTP and socket offers and resynchronizes the side after a multi-step and a single-step update (view delta %s)", async (viewDelta) => {
    const f = await fixture(viewDelta);
    try {
      const acknowledgement = f.next("match_joined");
      f.join();
      await acknowledgement;
      const state = f.offer();
      const response = await fetch(
        `${f.baseUrl}/api/matches/${f.created.matchId}/bootstrap?side=runner`,
        { headers: { authorization: `Bearer ${f.created.hostSessionToken}` } },
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        playerView: {
          legalActions: state.playerView.legalActions,
          pendingChoice: state.playerView.pendingChoice,
        },
      });
      const choice = state.playerView.pendingChoice!;
      const action = state.playerView.legalActions.find((action) => action.type === "resolve_choice")!;
      const keep = choice.options.find((option) => option.presentation === "keep")!;
      expect(typeof action.actionId).toBe("number");
      expect(typeof choice.choiceId).toBe("number");
      expect(typeof keep.id).toBe("number");
      const payload = {
        matchId: f.created.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: state.playerView.stateVersion,
        clientKnownMatchVersion: state.matchVersion,
        idempotencyKey: "numeric-ws-choice",
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: [keep.id],
        },
      };
      const stringAction = f.next("error");
      f.socket.send(JSON.stringify({
        type: "submit_action",
        payload: { ...payload, actionId: String(action.actionId) },
      }));
      expect(await stringAction).toMatchObject({
        type: "error",
        actionIdempotencyKey: payload.idempotencyKey,
        payload: { code: "bad_message" },
      });
      expect((await f.service.loadForTest(f.created.matchId))?.actionReceipts).toEqual([]);
      const unexpectedAmounts = f.next("action_receipt");
      // A rejection also resends the unchanged view. Larger messages may
      // arrive in a later tick than the receipt.
      const unchangedState = f.next("state_update");
      f.socket.send(JSON.stringify({
        type: "submit_action",
        payload: {
          ...payload,
          idempotencyKey: "unexpected-ws-choice-amounts",
          selectedChoices: { ...payload.selectedChoices, selectedOptionAmounts: [1] },
        },
      }));
      expect(await unexpectedAmounts).toMatchObject({
        type: "action_receipt",
        payload: { accepted: false, errorCode: "ERR_INVALID_CHOICE" },
      });
      expect(await unchangedState).toMatchObject({
        payload: {
          playerView: { stateVersion: state.playerView.stateVersion },
        },
      });
      const accepted = f.next("action_receipt");
      const afterSetup = f.next("state_update");
      f.socket.send(JSON.stringify({ type: "submit_action", payload }));
      expect(await accepted).toMatchObject({
        type: "action_receipt",
        payload: {
          accepted: true,
          matchId: payload.matchId,
          side: payload.side,
          idempotencyKey: payload.idempotencyKey,
          stateVersionBefore: state.playerView.stateVersion,
          stateVersionAfter: state.playerView.stateVersion + 1,
        },
      });
      const base = await afterSetup;
      if (base.type !== "state_update")
        throw new Error("Missing full update after both mulligans");
      expect(base.payload.playerView.stateVersion).toBeGreaterThan(
        state.playerView.stateVersion + 1,
      );
      const update = f.next("state_update_delta", "state_update_view_delta_v1", "state_update");
      f.socket.send(
        JSON.stringify({
          type: "advance_ai",
          payload: {
            mode: "single_step",
            knownStateVersion: base.payload.playerView.stateVersion,
            knownMatchVersion: base.payload.matchVersion,
          },
        }),
      );
      const delta = await update;
      if (delta.type !== "state_update_delta" && delta.type !== "state_update_view_delta_v1")
        throw new Error("Missing chronicle delta");
      expect(delta.type).toBe(viewDelta ? "state_update_view_delta_v1" : "state_update_delta");
      if (delta.type === "state_update_delta")
        expect(delta.payload.playerView).not.toHaveProperty("publicEvents");
      const wrongSide = f.next("error");
      f.socket.send(
        JSON.stringify({
          type: "request_state_update",
          payload: { side: "corp" },
        }),
      );
      expect(await wrongSide).toMatchObject({
        payload: { code: "bad_message" },
      });
      const snapshot = f.next("state_update");
      f.socket.send(
        JSON.stringify({ type: "request_state_update", payload: {} }),
      );
      const full = await snapshot;
      if (full.type !== "state_update") throw new Error("Missing full resync");
      const reconstructed = delta.type === "state_update_delta"
        ? applyMatchChronicleDelta(base.payload, delta)
        : applyMatchViewDeltaV1(base.payload, delta);
      expect(reconstructed).toEqual(full.payload);
      const replacement = new WebSocket(f.socket.url, {
        origin: f.origin,
      });
      try {
        await once(replacement, "open");
        const closedPrevious = once(f.socket, "close");
        const openingFrames = new Promise<ApiServerWireMessage[]>((resolve) => {
          const frames: ApiServerWireMessage[] = [];
          const receive = (raw: RawData) => {
            frames.push(JSON.parse(raw.toString()) as ApiServerWireMessage);
            if (frames.length === 2) {
              replacement.off("message", receive);
              resolve(frames);
            }
          };
          replacement.on("message", receive);
        });
        replacement.send(
          JSON.stringify({
            type: "join_match",
            payload: {
              matchId: f.created.matchId,
              side: "runner",
              sessionToken: f.created.hostSessionToken,
            },
          }),
        );
        const [rejoined, joined] = await openingFrames;
        expect(rejoined).toMatchObject({
          type: "state_update",
          payload: {
            matchId: full.payload.matchId,
            side: "runner",
            playerView: full.payload.playerView,
          },
        });
        expect(joined).toMatchObject({
          type: "match_joined",
          payload: { matchId: full.payload.matchId, side: full.payload.side },
        });
        const [code, reason] = await closedPrevious;
        expect(code).toBe(4000);
        expect(reason.toString()).toBe("reconnected");
      } finally {
        replacement.terminate();
      }
    } finally {
      await f.close();
    }
  });
  it("sends the same rejected receipt and error for a repeated stale action", async () => {
    const f = await fixture();
    try {
      const acknowledgement = f.next("match_joined");
      f.join();
      await acknowledgement;
      const request = {
        type: "submit_action",
        payload: {
          matchId: f.created.matchId,
          side: "runner",
          actionId: f.offer().playerView.legalActions[0]!.actionId,
          clientKnownMatchVersion: f.created.matchVersion,
          clientKnownStateVersion: f.created.playerView.stateVersion + 1,
          idempotencyKey: "repeated-ws-rejection",
        },
      };
      for (let index = 0; index < 2; index++) {
        const rejection = f.next("error");
        f.socket.send(JSON.stringify(request));
        expect(await rejection).toMatchObject({
          type: "error",
          payload: { code: "stale_state" },
        });
      }
      const receipts = f.frames.filter(
        (
          frame,
        ): frame is Extract<ApiServerWireMessage, { type: "action_receipt" }> =>
          frame.type === "action_receipt",
      );
      expect(receipts).toHaveLength(2);
      expect(receipts[0]).toEqual(receipts[1]);
      expect(receipts[0]?.payload.accepted).toBe(false);
      expect(
        (await f.service.loadForTest(f.created.matchId))?.actionReceipts,
      ).toHaveLength(1);
    } finally {
      await f.close();
    }
  });
});
