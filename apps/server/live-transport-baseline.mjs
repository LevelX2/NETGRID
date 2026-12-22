import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { setImmediate } from "node:timers/promises";
import { WebSocket } from "ws";
import {
  applyMatchChronicleDelta,
  applyMatchViewDeltaV1,
  buildMatchChronicleDelta,
  matchChronicleCursor,
} from "@netgrid/shared";
import { hashState } from "@netgrid/engine";
import { createNetgridHttpServer } from "./src/http-server.ts";
import { InMemoryMatchStorage, MultiplayerService } from "./src/multiplayer.ts";

// Opt in via --view-delta and/or --compression. No networking beyond loopback. Logs aggregates only.
const delta = process.argv.includes("--view-delta");
const compression = process.argv.includes("--compression");
const sides = ["corp", "runner"];
function seat(url, negotiate = compression) {
  const ws = new WebSocket(url, { perMessageDeflate: negotiate });
  const messages = [];
  let view, fail;
  const opened = once(ws, "open");
  ws.on("error", (e) => {
    fail = e;
  });
  ws.on("message", (raw, binary) => {
    try {
      assert(!binary && Buffer.isBuffer(raw));
      const data = JSON.parse(raw.toString("utf8"));
      messages.push({ data, bytes: raw.length, at: performance.now() });
      if (data.type === "state_update") view = data.payload;
      else if (
        data.type === "state_update_delta" ||
        data.type === "state_update_view_delta_v1"
      ) {
        assert(view);
        view = (
          data.type === "state_update_delta"
            ? applyMatchChronicleDelta
            : applyMatchViewDeltaV1
        )(view, data);
        assert(view);
      }
    } catch (e) {
      fail = e;
    }
  });
  const mark = () => ({
    n: messages.length,
    in: ws._socket.bytesRead,
    out: ws._socket.bytesWritten,
  });
  async function wait(n, predicate) {
    const end = performance.now() + 10_000;
    while (performance.now() < end) {
      if (fail) throw fail;
      const entry = messages.slice(n).find((e) => predicate(e.data));
      if (entry) return entry;
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
    throw Error("synthetic loopback wait expired");
  }
  return {
    ws,
    opened,
    messages,
    mark,
    wait,
    get view() {
      return view;
    },
  };
}
async function match(service, url, allocated) {
  const c = await service.createMatch({
    hostSide: "corp",
    displayName: "SynthCorp",
  });
  assert(c.joinUrl);
  const token = new URL(c.joinUrl).searchParams.get("joinToken");
  assert(token);
  const r = await service.joinMatch(c.matchId, {
    token,
    displayName: "SynthRunner",
  });
  assert(!("error" in r));
  const corp = seat(url),
    runner = seat(url);
  allocated.push(corp.ws, runner.ws);
  await Promise.all([corp.opened, runner.opened]);
  const tokens = { corp: c.hostSessionToken, runner: r.sessionToken };
  for (const [client, side] of [
    [corp, "corp"],
    [runner, "runner"],
  ]) {
    client.ws.send(
      JSON.stringify({
        type: "join_match",
        payload: {
          matchId: c.matchId,
          side,
          sessionToken: tokens[side],
          ...(delta && { stateDeltaVersion: 1 }),
        },
      }),
    );
    await client.wait(0, (d) => d.type === "match_joined");
    await client.wait(0, (d) => d.type === "state_update");
  }
  await corp.wait(
    0,
    (d) =>
      d.type === "state_update" &&
      d.payload.matchVersion === runner.view.matchVersion,
  );
  assert(
    corp.view &&
      runner.view &&
      corp.view.matchVersion === runner.view.matchVersion,
  );
  return { matchId: c.matchId, corp, runner, tokens };
}
async function move(service, m, side, type, measured) {
  const actor = m[side],
    v = actor.view;
  const action = v.playerView.legalActions.find((a) => a.type === type);
  assert(
    action,
    `Missing ${side} ${type}: ${v.playerView.legalActions.map((x) => x.type)}`,
  );
  const marks = Object.fromEntries(sides.map((s) => [s, m[s].mark()]));
  const before = Object.fromEntries(sides.map((s) => [s, m[s].view]));
  const idempotencyKey = randomUUID(),
    choice = v.playerView.pendingChoice;
  const req = JSON.stringify({
    type: "submit_action",
    payload: {
      matchId: m.matchId,
      side,
      idempotencyKey,
      actionId: action.actionId,
      clientKnownMatchVersion: v.matchVersion,
      clientKnownStateVersion: v.playerView.stateVersion,
      ...(type === "resolve_choice" && choice
        ? {
            selectedChoices: {
              choiceId: choice.choiceId,
              selectedOptionIds: choice.options
                .slice(0, choice.minSelections)
                .map((o) => o.id),
            },
          }
        : {}),
    },
  });
  const t = performance.now();
  actor.ws.send(req);
  const isState = (d) =>
    /^(state_update|state_update_delta|state_update_view_delta_v1)$/.test(
      d.type,
    ) && d.payload.matchVersion === v.matchVersion + 1;
  const [rec, corp, runner] = await Promise.all([
    actor.wait(
      marks[side].n,
      (d) =>
        d.type === "action_receipt" &&
        d.payload.idempotencyKey === idempotencyKey,
    ),
    m.corp.wait(marks.corp.n, isState),
    m.runner.wait(marks.runner.n, isState),
  ]);
  assert(rec.data.payload.accepted);
  let pairedLegacyJson = rec.bytes;
  for (const [s, e] of [
    ["corp", corp],
    ["runner", runner],
  ]) {
    assert.equal(e.data.payload.side, s);
    assert.equal(e.data.payload.matchId, m.matchId);
    assert.equal(
      m[s].view.playerView.stateVersion,
      rec.data.payload.stateVersionAfter,
    );
    const cursor = matchChronicleCursor(before[s]);
    const legacy = cursor && buildMatchChronicleDelta(cursor, m[s].view);
    pairedLegacyJson += Buffer.byteLength(
      JSON.stringify(legacy ?? { type: "state_update", payload: m[s].view }),
    );
  }
  await setImmediate();
  if (!measured) return;
  const tcp = { in: 0, out: 0 },
    otherWs = {};
  for (const s of sides) {
    const z = m[s].mark();
    tcp.in += z.in - marks[s].in;
    tcp.out += z.out - marks[s].out;
    for (const e of m[s].messages.slice(marks[s].n))
      if (![rec, corp, runner].includes(e))
        otherWs[e.data.type] = (otherWs[e.data.type] ?? 0) + e.bytes;
  }
  const state = await service.loadForTest(m.matchId);
  assert(state?.gameState);
  assert.equal(rec.data.payload.stateHashAfter, hashState(state.gameState));
  const outboundJson = rec.bytes + corp.bytes + runner.bytes,
    requestJson = Buffer.byteLength(req);
  if (!compression)
    assert(
      tcp.in >=
        outboundJson + Object.values(otherWs).reduce((a, b) => a + b, 0),
    );
  assert(tcp.out >= requestJson);
  // Compare reconstructed view to a fresh full *wire* projection for the
  // same authorized socket, after recording the measured action window.
  for (const s of sides) {
    const current = m[s].view;
    const mark = m[s].mark();
    m[s].ws.send(JSON.stringify({ type: "request_state_update", payload: {} }));
    const response = await m[s].wait(mark.n, (d) => d.type === "state_update");
    assert.deepEqual(current, response.data.payload);
  }
  return {
    action: type,
    latencyMs: +(Math.max(rec.at, corp.at, runner.at) - t).toFixed(2),
    requestJson,
    receiptJson: rec.bytes,
    corp: { type: corp.data.type, bytes: corp.bytes },
    runner: { type: runner.data.type, bytes: runner.bytes },
    outboundJson,
    pairedLegacyJson,
    otherWs,
    tcpClientRead: tcp.in,
    tcpClientWritten: tcp.out,
  };
}
for (const count of [1, 10]) {
  const service = new MultiplayerService(new InMemoryMatchStorage(), {
      now: () => "2026-12-21T12:00:00.000Z",
    }),
    h = createNetgridHttpServer(service, {
      websocketViewCompression: compression,
    }),
    allocated = [];
  try {
    await new Promise((resolve) => h.server.listen(0, "127.0.0.1", resolve));
    const url = `ws://127.0.0.1:${h.server.address().port}/ws`,
      matches = [];
    for (let i = 0; i < count; i++)
      matches.push(await match(service, url, allocated));
    assert(
      matches.every((m) =>
        sides.every(
          (side) =>
            m[side].ws.extensions === (compression ? "permessage-deflate" : ""),
        ),
      ),
    );
    const snapshots = matches.flatMap((m) =>
      sides.map((side) => ({
        json: m[side].messages.find((x) => x.data.type === "state_update")
          .bytes,
        tcp: m[side].mark().in,
      })),
    );
    let peakRss = process.memoryUsage().rss;
    const sampleRss = () => {
      peakRss = Math.max(peakRss, process.memoryUsage().rss);
    };
    const started = process.cpuUsage();
    const startedAt = performance.now();
    await Promise.all(
      matches.map(async (m) => {
        await move(service, m, "runner", "resolve_choice", false);
        await move(service, m, "corp", "resolve_choice", false);
        await move(service, m, "corp", "mandatory_draw", false);
      }),
    );
    for (const type of [
      "gain_credit",
      "draw_card",
      "install_card",
      "end_turn",
      "start_run",
    ]) {
      const results = await Promise.all(
        matches.map(async (m) => {
          if (type === "start_run" && m.corp.view.playerView.pendingChoice)
            await move(service, m, "corp", "resolve_choice", false);
          return move(
            service,
            m,
            type === "start_run" ? "runner" : "corp",
            type,
            true,
          );
        }),
      );
      sampleRss();
      console.log(
        JSON.stringify({
          compression,
          protocol: delta ? "view_v1" : "chronicle_v0",
          count,
          type,
          results,
        }),
      );
    }
    console.log(
      JSON.stringify({
        compression,
        count,
        snapshots,
        cpu: process.cpuUsage(started),
        elapsedMs: performance.now() - startedAt,
        sampledPeakRssBytes: peakRss,
      }),
    );
    if (compression && count === 1) {
      async function snapshot(client) {
        const before = client.mark();
        client.ws.send(
          JSON.stringify({ type: "request_state_update", payload: {} }),
        );
        const entry = await client.wait(
          before.n,
          (d) => d.type === "state_update",
        );
        return {
          payload: entry.data.payload,
          jsonBytes: entry.bytes,
          wireBytes: client.mark().in - before.in,
        };
      }
      const m = matches[0];
      for (const side of sides) {
        const compressed = await snapshot(m[side]);
        const replacement = seat(url, false);
        allocated.push(replacement.ws);
        await replacement.opened;
        replacement.ws.send(
          JSON.stringify({
            type: "join_match",
            payload: { matchId: m.matchId, side, sessionToken: m.tokens[side] },
          }),
        );
        await replacement.wait(0, (d) => d.type === "match_joined");
        await replacement.wait(0, (d) => d.type === "state_update");
        assert.equal(replacement.ws.extensions, "");
        const { matchVersion: priorVersion, ...priorView } = compressed.payload;
        const { matchVersion: nextVersion, ...nextView } = replacement.view;
        assert(nextVersion > priorVersion);
        assert.deepEqual(nextView, priorView);
        const plain = await snapshot(replacement);
        assert.deepEqual(plain.payload, replacement.view);
        assert.equal(plain.jsonBytes, compressed.jsonBytes);
        console.log(
          JSON.stringify({
            pairedSnapshot: side,
            jsonBytes: plain.jsonBytes,
            plainWireBytes: plain.wireBytes,
            compressedWireBytes: compressed.wireBytes,
          }),
        );
        m[side] = replacement;
        const other = m[side === "corp" ? "runner" : "corp"];
        await other.wait(
          0,
          (d) =>
            /^state_update(?:_delta|_view_delta_v1)?$/.test(d.type) &&
            d.payload.matchVersion === nextVersion,
        );
      }
    }
    if (count === 1 && process.argv.includes("--ai-sample")) {
      const fixture = await service.createMatch({
        mode: "human_runner_vs_corp_ai",
        hostSide: "runner",
        seed: "offline-view-delta-12606",
      });
      const runner = seat(url);
      allocated.push(runner.ws);
      await runner.opened;
      runner.ws.send(
        JSON.stringify({
          type: "join_match",
          payload: {
            matchId: fixture.matchId,
            side: "runner",
            sessionToken: fixture.hostSessionToken,
            ...(delta && { stateDeltaVersion: 1 }),
          },
        }),
      );
      await runner.wait(0, (d) => d.type === "match_joined");
      const aiRows = [];
      for (let attempt = 0; attempt < 8; attempt++) {
        const previous = runner.view;
        const choice = previous.playerView.pendingChoice;
        const step = previous.playerView.legalActions.find(
          (a) => a.type === "resolve_choice",
        );
        const human = Boolean(choice && step);
        if (!human && previous.playerView.activeSide === "runner") break;
        const mark = runner.mark();
        const kind = human ? "submit_action" : "advance_ai";
        const request = JSON.stringify(
          human
            ? {
                type: kind,
                payload: {
                  matchId: fixture.matchId,
                  side: "runner",
                  actionId: step.actionId,
                  idempotencyKey: randomUUID(),
                  clientKnownMatchVersion: previous.matchVersion,
                  clientKnownStateVersion: previous.playerView.stateVersion,
                  selectedChoices: {
                    choiceId: choice.choiceId,
                    selectedOptionIds: choice.options
                      .slice(0, choice.minSelections)
                      .map((o) => o.id),
                  },
                },
              }
            : {
                type: kind,
                payload: {
                  knownStateVersion: previous.playerView.stateVersion,
                  knownMatchVersion: previous.matchVersion,
                  mode: attempt < 2 ? "single_step" : "until_human",
                },
              },
        );
        const started = performance.now();
        runner.ws.send(request);
        const frame = await runner.wait(
          mark.n,
          (d) =>
            d.type === "error" ||
            (d.type.startsWith("state_update") &&
              d.payload.matchVersion > previous.matchVersion),
        );
        if (frame.data.type === "error") throw Error(frame.data.payload.code);
        const tcp = runner.mark();
        const view = runner.view;
        runner.ws.send(
          JSON.stringify({ type: "request_state_update", payload: {} }),
        );
        const audit = await runner.wait(
          tcp.n,
          (d) => d.type === "state_update",
        );
        assert.deepEqual(view, audit.data.payload);
        if (!human)
          aiRows.push({
            stateVersionDelta:
              view.playerView.stateVersion - previous.playerView.stateVersion,
            frames: tcp.n - mark.n,
            type: frame.data.type,
            requestJson: Buffer.byteLength(request),
            viewJson: frame.bytes,
            tcpRead: tcp.in - mark.in,
            tcpWritten: tcp.out - mark.out,
            latencyMs: +(frame.at - started).toFixed(2),
          });
      }
      assert(aiRows.length > 0);
      assert((await service.replayMatch(fixture.matchId)).ok);
      console.log(JSON.stringify({ aiHumanSingleSocket: aiRows }));
    }
    if (count === 1 && process.argv.includes("--extended")) {
      const late = await match(service, url, allocated);
      // Advance with ordinary actions, resolving only engine-offered choices.
      for (
        let i = 0;
        i < 210 && late.corp.view.playerView.stateVersion < 92;
        i++
      ) {
        const owner = sides.find(
          (side) => late[side].view.playerView.pendingChoice,
        );
        if (owner) {
          await move(service, late, owner, "resolve_choice", false);
          continue;
        }
        const side = late.corp.view.playerView.activeSide;
        const offered = late[side].view.playerView.legalActions;
        const type = offered.some((a) => a.type === "mandatory_draw")
          ? "mandatory_draw"
          : offered.some((a) => a.type === "gain_credit")
            ? "gain_credit"
            : "end_turn";
        await move(service, late, side, type, false);
      }
      assert(late.corp.view.playerView.stateVersion >= 92);
      for (let i = 0; i < 12; i++) {
        const side = late.corp.view.playerView.activeSide;
        const actual = late[side].view;
        const owner = sides.find((s) => late[s].view.playerView.pendingChoice);
        if (owner) {
          await move(service, late, owner, "resolve_choice", false);
          continue;
        }
        if (
          actual.playerView.legalActions.some((a) => a.type === "gain_credit")
        ) {
          const result = await move(service, late, side, "gain_credit", true);
          console.log(
            JSON.stringify({
              oneLateMatch: true,
              stateVersion: actual.playerView.stateVersion,
              result,
            }),
          );
          break;
        }
        const type = actual.playerView.legalActions.some(
          (a) => a.type === "mandatory_draw",
        )
          ? "mandatory_draw"
          : "end_turn";
        await move(service, late, side, type, false);
      }
      assert((await service.replayMatch(late.matchId)).ok);
    }
    for (const m of matches) {
      const replay = await service.replayMatch(m.matchId);
      assert(replay.ok && replay.errors.length === 0);
    }
  } finally {
    for (const ws of allocated) ws.terminate();
    await h.close();
  }
}
