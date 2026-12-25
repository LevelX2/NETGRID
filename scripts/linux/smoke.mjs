import assert from "node:assert/strict";
import { Worker } from "node:worker_threads";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  statSync,
  rmSync,
} from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { checkPlatform, checkTree } from "./runtime.mjs";
import {
  readLinuxGameBinding,
  verifySealedLinuxGameSelection,
} from "./update-game-assets.mjs";
import { accessInputs } from "./build-access.mjs";

checkPlatform();
const root = realpathSync(process.argv[2]);
checkTree(root);
for (const [name, bytes] of Object.entries(accessInputs()))
  assert.ok(readFileSync(path.join(root, name)).equals(bytes), name);
const info = JSON.parse(readFileSync(path.join(root, "build.json"), "utf8"));
const sharp = createRequire(path.join(root, "server.mjs"))("sharp");
const worker = new Worker(path.join(root, "server.mjs"), {
  workerData: "netgrid-ai-decision",
  env: { NETGRID_RUNTIME_PROFILE: "release" },
});
try {
  const [message] = await once(worker, "message", {
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(message, "netgrid-ai-decision-ready");
} finally {
  await worker.terminate();
}
const WebSocket = createRequire(
  new URL("../../apps/server/package.json", import.meta.url),
)("ws");
const origin = "https://netgrid.example";
const foreign = "https://other.example";
const host = "127.0.0.1";
const children = [];
const data = mkdtempSync(path.join(tmpdir(), "netgrid-linux-smoke-"));
const salt = randomBytes(32).toString("hex");

async function freePort() {
  const listener = createServer();
  listener.listen(0, host);
  await once(listener, "listening");
  const { port } = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  assert.ok(![3100, 8787].includes(port));
  return port;
}

function start(role, port) {
  const child = spawn(process.execPath, ["runtime.mjs", role], {
    cwd: root,
    stdio: "inherit",
    env: {
      PATH: process.env.PATH,
      HOME: data,
      NETGRID_INITIAL_CLEANUP_RETENTION_DAYS: "5",
      NETGRID_INITIAL_CLEANUP_VACUUM: "true",
      NETGRID_WEB_BASE_URL: origin,
      NETGRID_DATA_ROOT: data,
      ...(role === "web"
        ? { PORT: String(port) }
        : { NETGRID_SERVER_PORT: String(port), NETGRID_TOKEN_SALT: salt }),
    },
  });
  children.push(child);
  return { url: "http://" + host + ":" + port, child };
}
async function ready(url) {
  for (let attempt = 0; attempt < 360; attempt++) {
    assert.ok(
      children.every(
        (child) => child.exitCode === null && child.signalCode === null,
      ),
      "linux_child_exited",
    );
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
      assert.equal(response.status, 200, url);
      return response;
    } catch (e) {
      if (e.cause?.code !== "ECONNREFUSED") throw e;
      await delay(250);
    }
  }
  throw Error("linux_start_timeout:" + url);
}
async function handshake(server, from) {
  const socket = new WebSocket(server.replace("http:", "ws:") + "/ws", {
    origin: from,
    handshakeTimeout: 5000,
  });
  return new Promise((resolve, reject) => {
    socket.once("error", reject);
    socket.once("open", () => {
      socket.close();
      resolve(101);
    });
    socket.once("unexpected-response", (_, response) => {
      response.resume();
      resolve(response.statusCode);
      socket.terminate();
    });
  });
}
async function verifyPrivateSessions(server, password) {
  const post = (route, body, auth) =>
    fetch(server + "/api/account/" + route, {
      method: "POST",
      headers: {
        origin,
        "content-type": "application/json",
        ...(auth
          ? { cookie: auth.cookie, "x-netgrid-csrf": auth.csrfToken }
          : {}),
      },
      body: JSON.stringify(body),
    });
  const session = async (response) => {
    assert.equal(response.status, 200);
    const cookie = response.headers.get("set-cookie")?.split(";")[0];
    const { csrfToken, account } = await response.json();
    assert.ok(cookie && csrfToken);
    return { cookie, csrfToken, role: account.role };
  };
  const status = async ({ cookie }) =>
    (await fetch(server + "/api/account/session", { headers: { cookie } }))
      .status;
  const sockets = [];
  const open = async ({ cookie }) => {
    const socket = new WebSocket(server.replace("http:", "ws:") + "/ws", {
      origin,
      headers: { cookie },
      handshakeTimeout: 5000,
    });
    sockets.push(socket);
    await once(socket, "open");
    return socket;
  };
  const closed = async (socket) => {
    const [code] = await once(socket, "close", {
      signal: AbortSignal.timeout(10000),
    });
    assert.equal(code, 4001);
  };
  try {
    const login = (password) =>
      post("login", { loginName: "testadmin", password });
    const admin = await session(await login(password));
    const a = await open(admin);
    const b = await open(admin);
    assert.equal((await login(password + "x")).status, 401);
    assert.equal(await status(admin), 200);
    const players = [];
    for (let i = 1; i <= 5; i++) {
      const invite = await post("admin/invites", {}, admin);
      assert.equal(invite.status, 201);
      const { inviteToken } = await invite.json();
      const accept = () =>
        post("invites/" + inviteToken + "/accept", {
          loginName: "tester" + i,
          password: randomBytes(24).toString("hex"),
        });
      const player = await session(await accept());
      assert.equal(player.role, "user");
      assert.equal((await accept()).status, 404);
      players.push({ auth: player, socket: await open(player) });
    }
    const list = (auth) =>
      fetch(server + "/api/account/admin/invites", {
        headers: { cookie: auth.cookie, origin },
      });
    const inventory = async () => {
      const res = await list(admin);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("cache-control"), "no-store");
      const data = await res.json();
      assert.ok(!JSON.stringify(data).includes("inviteToken"));
      return data.invitations;
    };
    assert.equal((await list(players[0].auth)).status, 403);
    const fresh = await post(
      "admin/invites",
      { note: "Synthetic admin note" },
      admin,
    );
    const { inviteId, inviteToken, invite } = await fresh.json();
    assert.equal(invite.expiresAt, null);
    const manage = (
      action,
      expectedStatus,
      confirmDelete = false,
      who = admin,
    ) =>
      post(
        "admin/invites/" + inviteId + "/" + action,
        { expectedStatus, confirmDelete },
        who,
      );
    const enroll = () =>
      post("invites/" + inviteToken + "/accept", {
        loginName: "Nebula",
        password,
      });
    const rows = await inventory();
    assert.equal(rows[0].note, "Synthetic admin note");
    assert.ok(!JSON.stringify(rows).includes(inviteToken));
    assert.equal(
      (await manage("block", "open", false, players[0].auth)).status,
      403,
    );
    assert.equal(
      (await manage("block", "open", false, { ...admin, csrfToken: "invalid" }))
        .status,
      403,
    );
    assert.equal((await manage("block", "open")).status, 200);
    assert.equal((await enroll()).status, 404);
    assert.equal((await manage("unblock", "blocked")).status, 200);
    const registered = await session(await enroll());
    const live = await open(registered);
    assert.equal((await inventory())[0].loginName, "Nebula");
    assert.equal((await manage("delete", "open", true)).status, 409);
    assert.equal((await manage("delete", "registered")).status, 400);
    const [, blocked] = await Promise.all([
      closed(live),
      manage("block", "registered"),
    ]);
    assert.equal(blocked.status, 200);
    assert.equal(await status(registered), 401);
    const playerLogin = () => post("login", { loginName: "Nebula", password });
    assert.equal((await playerLogin()).status, 401);
    assert.equal((await manage("unblock", "suspended")).status, 200);
    assert.equal((await enroll()).status, 404);
    const restored = await session(await playerLogin());
    const again = await open(restored);
    const [, removed] = await Promise.all([
      closed(again),
      manage("delete", "registered", true),
    ]);
    assert.equal(removed.status, 200);
    assert.equal(await status(restored), 401);
    assert.equal((await playerLogin()).status, 401);
    assert.equal((await inventory()).length, 5);
    const backend = (path, who, body) =>
      fetch(server + "/api/storage/maintenance/" + path, {
        method: body === undefined ? "GET" : "POST",
        headers: {
          origin,
          "x-forwarded-proto": "https",
          "content-type": "application/json",
          ...(who
            ? { cookie: who.cookie, "x-netgrid-csrf": who.csrfToken }
            : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    const checkAdmin = (who) =>
      fetch(server + "/api/account/admin/maintenance", {
        headers: { origin, "x-forwarded-proto": "https", cookie: who.cookie },
      });
    assert.equal((await backend("summary")).status, 401);
    assert.equal(
      (await backend("auth/login", undefined, { password })).status,
      401,
    );
    assert.equal((await checkAdmin(players[0].auth)).status, 403);
    assert.equal((await backend("summary", players[0].auth)).status, 403);
    assert.equal((await checkAdmin(admin)).status, 200);
    const auth = await (await backend("auth/session", admin)).json();
    assert.equal(auth.accountAdmin, true);
    assert.equal(auth.csrfToken, admin.csrfToken);
    for (const path of [
      "summary",
      "accounts/access-policy",
      "matches",
      "ai-decision-traces/matches",
    ])
      assert.equal((await backend(path, admin)).status, 200, path);
    const policy = async () => (await backend("cleanup/policy", admin)).json();
    const before = await policy();
    assert.equal(before.olderThanDays, 5);
    assert.equal(before.vacuumAfter, true);
    assert.equal(before.lastRun.skippedReason, "no_matches");
    const edit = { ...before, olderThanDays: 12 };
    assert.equal((await backend("cleanup/policy", admin, edit)).status, 403);
    assert.equal(
      (
        await backend(
          "auth/reauthenticate",
          { ...admin, csrfToken: "invalid" },
          { password },
        )
      ).status,
      403,
    );
    assert.equal(
      (await backend("auth/reauthenticate", admin, { password: "wrong" }))
        .status,
      403,
    );
    assert.equal(
      (await backend("auth/reauthenticate", admin, { password })).status,
      200,
    );
    assert.equal((await backend("cleanup/policy", admin, edit)).status, 200);
    assert.equal((await policy()).olderThanDays, 12);
    assert.equal((await backend("cleanup/policy", admin, before)).status, 403);
    assert.equal(
      (await backend("auth/reauthenticate", admin, { password })).status,
      200,
    );
    assert.equal((await backend("cleanup/policy", admin, before)).status, 200);
    assert.equal((await policy()).olderThanDays, 5);
    assert.equal(
      (await backend("auth/reauthenticate", admin, { password })).status,
      200,
    );
    console.log("ACCOUNT_MAINTENANCE_OK");
    console.log("INVITE_ADMIN_OK");
    assert.equal(a.readyState, WebSocket.OPEN);
    assert.equal(b.readyState, WebSocket.OPEN);
    const next = await session(await login(password));
    assert.ok(next.cookie !== admin.cookie);
    const current = await open(next);
    assert.equal(await status(admin), 200);
    assert.equal(a.readyState, WebSocket.OPEN);
    assert.equal(b.readyState, WebSocket.OPEN);
    assert.equal((await backend("cleanup/policy", next, edit)).status, 403);
    const [, , firstLogout] = await Promise.all([
      closed(a),
      closed(b),
      post("logout", {}, admin),
    ]);
    assert.equal(firstLogout.status, 200);
    assert.equal(await status(admin), 401);
    assert.equal(await status(next), 200);
    assert.equal((await backend("summary", admin)).status, 401);
    assert.equal((await backend("summary", next)).status, 200);
    assert.equal(current.readyState, WebSocket.OPEN);
    const [, logout] = await Promise.all([
      closed(current),
      post("logout", {}, next),
    ]);
    assert.equal(logout.status, 200);
    assert.equal(await status(next), 401);
    for (const { auth, socket } of players) {
      assert.equal(await status(auth), 200);
      assert.equal(socket.readyState, WebSocket.OPEN);
    }
    console.log(
      "PRIVATE_SESSIONS_OK 5 invites, 2 tabs, 2 devices, isolated logout",
    );
    const player = players[0].auth;
    const seat = await post(
      "beta",
      { action: "join", connectionId: "linux-smoke-player" },
      player,
    );
    assert.equal(seat.status, 200);
    assert.equal((await seat.json()).state, "seated");
    return player;
  } finally {
    for (const socket of sockets) socket.terminate();
  }
}
try {
  // The actual package consumer is prepared explicitly before smoke. No
  // mock WebP or legacy folder may substitute for an indexed product face.
  const binding = readLinuxGameBinding(root);
  const imageRoot = verifySealedLinuxGameSelection({
    releaseDir: root,
    binding,
  });
  const sample = binding.bindings.find(
    (row) =>
      row.language === "en" &&
      binding.bindings.some(
        (other) =>
          other.printingId === row.printingId && other.language === "de",
      ) &&
      binding.bindings.some(
        (other) =>
          other.printingId === row.printingId && other.language === "fr",
      ),
  );
  assert.ok(sample);
  const cases = [
    ...binding.bindings.filter((row) => row.printingId === sample.printingId),
    binding.bindings.find((row) =>
      row.logicalPath.startsWith("de/rendered/full/"),
    ),
    ...binding.bindings.filter((row) => row.language === "identity"),
  ];
  assert.equal(cases.length, 6);
  for (const row of cases) assert.ok(row);
  const imageUrl = (row, variant) =>
    "/api/card-images/" +
    row.catalogCardId +
    "?skin=" +
    (row.language === "identity" ? "en" : row.language) +
    "&v=" +
    row.sha256 +
    "&variant=" +
    variant;
  const serverPort = await freePort();
  const webPort = await freePort();
  assert.notEqual(serverPort, webPort);
  const storage = (dir, ...args) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        ["runtime.mjs", "storage-admin", ...args],
        {
          cwd: root,
          env: {
            PATH: process.env.PATH,
            HOME: data,
            NETGRID_WEB_BASE_URL: origin,
            NETGRID_DATA_ROOT: dir,
            NETGRID_SERVER_PORT: String(serverPort),
            NETGRID_TOKEN_SALT: salt,
          },
          encoding: "utf8",
          timeout: 30000,
        },
      ),
    );
  const password = randomBytes(24).toString("hex");
  execFileSync(
    process.execPath,
    ["runtime.mjs", "account-auth", "bootstrap", "testadmin", "TestAdmin"],
    {
      cwd: root,
      env: {
        PATH: process.env.PATH,
        HOME: data,
        NETGRID_WEB_BASE_URL: origin,
        NETGRID_DATA_ROOT: data,
        NETGRID_SERVER_PORT: String(serverPort),
        NETGRID_TOKEN_SALT: salt,
        NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD: password,
      },
      timeout: 30000,
    },
  );
  const { url: server } = start("server", serverPort);
  const { url: web, child: webChild } = start("web", webPort);
  const health = await (await ready(server + "/health")).json();
  assert.equal(health.ok, true);
  assert.equal(health.profile, "private_internet");
  assert.equal(health.storage.ok, true);
  assert.equal(health.storage.kind, "sqlite");
  assert.equal(health.build.commit, info.commit);
  assert.equal(health.build.buildNumber, info.buildNumber);
  const html = await (await ready(web)).text();
  assert.ok(html.includes('data-netgrid-server-origin="' + origin + '"'));
  assert.ok(
    html.includes(
      'data-netgrid-build="' +
        health.build.productVersion +
        "/" +
        info.buildNumber +
        "/" +
        info.commit +
        '"',
    ),
  );
  assert.ok(html.includes('data-netgrid-account-required="true"'));
  assert.ok(!html.includes(salt));
  for (const section of ["status", "accounts"]) {
    const page = await (await ready(web + "/maintenance/" + section)).text();
    assert.ok(page.includes('data-netgrid-server-origin="' + origin + '"'));
  }
  const catalog = await (await ready(web + "/api/cards/catalog")).json();
  assert.ok(
    catalog.cards.length > 0 &&
      !catalog.cards.some((card) => card.setId === "testset"),
  );
  for (const row of cases) {
    const full = await ready(web + imageUrl(row, "full"));
    assert.equal(full.headers.get("content-type"), "image/webp");
    const bytes = Buffer.from(await full.arrayBuffer());
    assert.equal(bytes.length, row.byteSize);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), row.sha256);
  }
  const thumb = await ready(web + imageUrl(sample, "thumb"));
  assert.equal(thumb.headers.get("content-type"), "image/webp");
  const metadata = await sharp(
    Buffer.from(await thumb.arrayBuffer()),
  ).metadata();
  const original = await sharp(
    path.join(imageRoot, sample.logicalPath),
  ).metadata();
  assert.equal(metadata.format, "webp");
  assert.ok(
    metadata.width < original.width && metadata.height < original.height,
  );
  const { snapshots } = await (
    await ready(web + "/api/decks/snapshots")
  ).json();
  assert.ok(!snapshots.some((deck) => deck.deckSnapshotId.startsWith("demo_")));
  assert.equal((await fetch(web + "/tutorial")).status, 404);
  assert.equal(
    (
      await fetch(server + "/api/storage/maintenance/auth/session", {
        headers: { origin },
      })
    ).status,
    403,
  );
  assert.equal(await handshake(server, foreign), 403);
  assert.equal(await handshake(server, origin), 401);
  const player = await verifyPrivateSessions(server, password);
  const post = (route, body, from, auth) =>
    fetch(server + "/api/" + route, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: from,
        ...(auth
          ? { cookie: auth.cookie, "x-netgrid-csrf": auth.csrfToken }
          : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60000),
    });
  assert.equal(
    (await post("simulations/ai-vs-ai", { maxActions: 1 }, origin, player))
      .status,
    404,
  );
  const { catalog: standards } = await (
    await ready(server + "/api/decks/standards")
  ).json();
  const standard = (id) => {
    const deck = standards.snapshots.find((deck) => deck.sourceDeckId === id);
    assert.ok(deck, id);
    return deck.deckSnapshotId;
  };
  const decks = {
    runnerDeckSnapshotId: standard("standard_runner_bit_denial_lock"),
    corpDeckSnapshotId: standard("standard_corp_cheap_bag_tricks"),
  };
  const game = {
    hostSide: "runner",
    mode: "ai_vs_ai",
    isPublic: false,
    aiPacingMode: "manual",
    seed: "release-product-smoke",
    participantADecks: decks,
    participantBDecks: decks,
  };
  assert.equal((await post("matches", game, foreign, player)).status, 403);
  assert.equal((await post("matches", game, origin)).status, 401);
  const created = await post("matches", game, origin, player);
  assert.equal(created.status, 201);
  const { matchId, hostSessionToken } = await created.json();
  let matchVersion = 0;
  let stateVersion = 0;
  for (let step = 0; step < 6; step++) {
    const response = await post(
      "matches/" + matchId + "/ai-advance",
      { side: "runner", sessionToken: hostSessionToken, mode: "single_step" },
      origin,
      player,
    );
    assert.equal(response.status, 200);
    const { ok, requesterPayload } = await response.json();
    assert.equal(ok, true);
    assert.ok(requesterPayload.matchVersion > matchVersion);
    matchVersion = requesterPayload.matchVersion;
    assert.ok(requesterPayload.playerView.stateVersion > stateVersion);
    stateVersion = requesterPayload.playerView.stateVersion;
  }
  assert.ok(
    statSync(path.join(data, "runtime/multiplayer/netgrid.sqlite")).size > 0,
  );
  const backup = storage(data, "backup");
  assert.equal(backup.ok, true);
  const restored = path.join(data, "restored");
  mkdirSync(restored);
  assert.equal(storage(restored, "restore", backup.backupDir).ok, true);
  assert.equal(storage(restored, "inspect").ok, true);
  assert.equal(info.updateProtocol, 2);
  const probe = storage(restored, "update-probe");
  const restoredMatch = probe.matches.find((match) => match.id === matchId);
  assert.ok(restoredMatch);
  assert.equal(restoredMatch.mode, "ai_vs_ai");
  assert.equal(restoredMatch.version, stateVersion);
  assert.equal(restoredMatch.matchVersion, matchVersion);
  assert.ok(probe.matches.every((match) => match.compatible));
  const pause = Date.now();
  assert.equal(
    storage(restored, "update-resume-live", String(pause - 1)).ok,
    true,
  );
  assert.equal(storage(restored, "update-resume", String(pause)).ok, true);
  assert.equal(storage(restored, "update-probe").players, probe.players);
  const webExit = once(webChild, "exit");
  assert.ok(webChild.kill("SIGTERM"), "linux_web_stop_failed");
  assert.deepEqual(await webExit, [0, null], "linux_web_exit_failed");
  console.log(
    "LINUX_SMOKE_OK",
    info.commit,
    serverPort,
    webPort,
    catalog.cards.length,
    matchVersion,
  );
} finally {
  for (const child of children.reverse()) {
    if (child.exitCode !== null || child.signalCode !== null) continue;
    const exited = once(child, "exit");
    child.kill("SIGTERM");
    await exited;
  }
  rmSync(data, { recursive: true });
}
