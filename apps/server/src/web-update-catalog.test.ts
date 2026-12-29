import { once } from "node:events";
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  sign,
} from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import * as github from "./web-update-github";
import { afterEach, expect, it, vi } from "vitest";
import {
  AccountAuthService,
  TEST_ACCOUNT_PASSWORD_KDF,
} from "./account-password";
import { InMemoryAccountStorage } from "./account-session";
import { AccountMatchStatisticsService } from "./account-statistics";
import { createNetgridHttpServer } from "./http-server";
import { loadDeploymentConfig } from "./internet-hardening";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import { WebUpdateCatalog } from "./web-update-catalog";
import { NetgridGitHub } from "./web-update-github";
import { WebUpdatePreparation } from "./web-update-preparation";

const temp: string[] = [];
afterEach(async () => {
  for (const path of temp.splice(0))
    await rm(path, { recursive: true, force: true });
});
// RFC 8032 test vector 1, for synthetic fixtures only.
const privateKey = createPrivateKey({
  key: Buffer.from(
    "302e020100300506032b6570042204209d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60",
    "hex",
  ),
  format: "der",
  type: "pkcs8",
});
const publicKey = Buffer.from(
  createPublicKey(privateKey).export({ format: "pem", type: "spki" }),
);
const commit = "a".repeat(40);
const time = Date.parse("2026-12-21T08:00:00Z");
const pkg = Buffer.from("synthetic package, not installed");
const sha256 = createHash("sha256").update(pkg).digest("hex");
const prefix = "/repos/LevelX2/NETGRID/";
const bin = (value: Uint8Array) => new Response(Uint8Array.from(value));
function synthetic(
  bad?:
    | "missing"
    | "signature"
    | "download"
    | "forbidden"
    | "beta"
    | "wrongTag"
    | "wrongCommit"
    | "development",
  mode: "linux" | "full" = "full",
) {
  const packages = [
    {
      id: "linux-x64-tar.gz",
      filename: "game.tar.gz",
      platform: "linux",
      runtime: "node24-glibc",
    },
    {
      id: "windows-x64-exe",
      filename: "game.exe",
      platform: "windows",
      runtime: "windows",
    },
    {
      id: "windows-x64-msi",
      filename: "game.msi",
      platform: "windows",
      runtime: "windows",
    },
  ]
    .filter((p) => mode === "full" || p.platform === "linux")
    .map((p) => ({ ...p, arch: "x64", size: pkg.length, sha256 }));
  const manifest = Buffer.from(
    JSON.stringify({
      schemaVersion: 1,
      repository: "LevelX2/NETGRID",
      channel:
        bad === "development"
          ? "development"
          : bad === "beta"
            ? "beta"
            : "stable",
      version: "1.0.12506",
      build: 12506,
      commit,
      createdAt: new Date(time).toISOString(),
      changes: "Synthetic only",
      updateProtocol: 1,
      packages,
    }),
  );
  const signature = sign(null, manifest, privateKey);
  const assets = [
    "update-manifest.json",
    "update-manifest.sig",
    ...packages.map((x) => x.filename),
  ]
    .filter((x) => bad !== "missing" || x !== "game.msi")
    .map((name, i) => ({
      name,
      id: 5 + i,
      size: pkg.length,
      state: "uploaded",
    }));
  const get = vi.fn(async (input: URL | RequestInfo) => {
    const url = new URL(String(input));
    if (url.pathname === prefix + "releases")
      return bad === "forbidden"
        ? new Response("", { status: 403 })
        : Response.json([
            {
              tag_name: bad === "wrongTag" ? "v1.0.12507" : "v1.0.12506",
              draft: false,
              prerelease: bad === "beta",
              published_at: new Date(time).toISOString(),
              assets,
            },
            {
              tag_name: "v1.0.12508",
              draft: true,
              prerelease: false,
              published_at: new Date(time).toISOString(),
              assets,
            },
          ]);
    if (
      url.pathname === prefix + "git/ref/tags/v1.0.12506" ||
      url.pathname === prefix + "git/ref/tags/v1.0.12507"
    )
      return Response.json({
        object: {
          sha: bad === "wrongCommit" ? "b".repeat(40) : commit,
          type: "commit",
        },
      });
    if (url.pathname === prefix + "releases/assets/5") return bin(manifest);
    if (url.pathname === prefix + "releases/assets/6")
      return bin(bad === "signature" ? Buffer.alloc(64) : signature);
    if (url.pathname === prefix + "releases/assets/7")
      return bin(bad === "download" ? Buffer.alloc(pkg.length) : pkg);
    return new Response("", { status: 404 });
  });
  return get;
}
async function fixture(
  bad?: Parameters<typeof synthetic>[0],
  { glibc = true, installedBuild = 12505 } = {},
) {
  const incoming = await mkdtemp(join(tmpdir(), "netgrid-update-test-"));
  temp.push(incoming);
  const get = synthetic(bad);
  let now = time;
  const catalog = new WebUpdateCatalog({
    publicKey: async () => publicKey,
    incoming,
    glibc,
    installedBuild,
    get,
    now: () => now,
  });
  return { catalog, incoming, get, advance: (ms: number) => (now += ms) };
}
it("binds the published tag to a signed complete package and writes only the resolved ID", async () => {
  const { catalog, incoming, get, advance } = await fixture();
  const t = await catalog.refresh("stable");
  expect(t).toMatchObject({
    status: "ready",
    releases: [
      {
        id: `stable:${commit}:${sha256}`,
        build: 12506,
        commit,
        compatible: true,
      },
    ],
  });
  expect(get.mock.calls.map((x) => String(x[0]))).not.toContain(
    expect.stringContaining("12508"),
  );
  const selected = catalog.resolve("stable", t.releases[0]!.id);
  await catalog.prepare(selected, () => {});
  expect(await readFile(join(incoming, sha256, "package.tar.gz"))).toEqual(pkg);
  advance(6 * 3600 * 1000);
  expect(() => catalog.resolve("stable", selected.row.id)).toThrow(
    "update_package_stale",
  );
});
it("offers numeric prerelease tags only to opted-in users", async () => {
  const { catalog } = await fixture("beta");
  expect((await catalog.refresh("stable")).releases).toHaveLength(0);
  const beta = await catalog.refresh("beta");
  expect(beta.releases).toMatchObject([
    { id: `beta:${commit}:${sha256}`, build: 12506, compatible: true },
  ]);
  const id = beta.releases[0]!.id;
  expect(() => catalog.resolve("stable", id)).toThrow("update_package_stale");
  expect(catalog.resolve("beta", id).row.id).toBe(id);
});
it.each([
  {
    glibc: false,
    installedBuild: 12505,
    reason: "update_platform_incompatible",
  },
  { glibc: true, installedBuild: 12506, reason: "update_not_newer" },
])(
  "cannot select a verified package when $reason",
  async ({ reason, ...options }) => {
    const { catalog, get } = await fixture(undefined, options);
    const listing = await catalog.refresh("stable");
    const id = `stable:${commit}:${sha256}`;
    expect(listing).toMatchObject({
      status: "ready",
      releases: [{ id, compatible: false, reason }],
    });
    expect(() => catalog.resolve("stable", id)).toThrow("update_package_stale");
    expect(
      get.mock.calls.map(([url]) => new URL(String(url)).pathname),
    ).not.toContain(prefix + "releases/assets/7");
  },
);
it.each([
  "missing",
  "signature",
  "forbidden",
  "wrongTag",
  "wrongCommit",
] as const)("fails closed for %s", async (bad) => {
  const { catalog } = await fixture(bad);
  const r = await catalog.refresh("stable");
  expect(r).toMatchObject({
    status: "failed",
    releases: [],
    reason:
      bad === "forbidden"
        ? "update_source_forbidden"
        : "update_no_verified_packages",
  });
});
it("does not leave a usable candidate for a wrong downloaded digest", async () => {
  const { catalog, incoming } = await fixture("download");
  const t = await catalog.refresh("stable");
  await expect(
    catalog.prepare(catalog.resolve("stable", t.releases[0]!.id), () => {}),
  ).rejects.toThrow("update_package_integrity");
  await expect(
    readFile(join(incoming, sha256, "package.tar.gz")),
  ).rejects.toMatchObject({ code: "ENOENT" });
});
it("requests the Actions archive redirect as JSON and reads the ZIP without credentials", async () => {
  const get = vi.fn<typeof fetch>();
  const cdn = "https://productionresultssa5.blob.core.windows.net/archive";
  get.mockImplementationOnce(async (_url, init) => {
    if (
      new Headers(init?.headers).get("accept") !== "application/vnd.github+json"
    )
      return new Response(null, { status: 415 });
    return new Response(null, { status: 302, headers: { location: cdn } });
  });
  get.mockResolvedValueOnce(bin(pkg));
  const stream = await new NetgridGitHub("fixture-token", get).download(
    "actions/artifacts/7/zip",
  );
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks)).toEqual(pkg);
  expect(get.mock.calls[0]![1]?.headers).toHaveProperty(
    "authorization",
    "Bearer fixture-token",
  );
  expect(String(get.mock.calls[1]![0])).toBe(cdn);
  expect(get.mock.calls[1]![1]?.headers).not.toHaveProperty("authorization");
});
it("does not forward internal authorization to package CDN or unapproved hosts", async () => {
  const get = vi.fn<typeof fetch>();
  get.mockResolvedValueOnce(
    new Response(null, {
      status: 302,
      headers: {
        location: "https://release-assets.githubusercontent.com/bound",
      },
    }),
  );
  get.mockResolvedValueOnce(bin(pkg));
  const api = new NetgridGitHub("fixture-token", get);
  const stream = await api.download("releases/assets/7");
  expect(get.mock.calls[0]![1]?.headers).toHaveProperty(
    "accept",
    "application/octet-stream",
  );
  for await (const _chunk of stream) {
    /* consume */
  }
  expect(get.mock.calls[0]![1]?.headers).toHaveProperty(
    "authorization",
    "Bearer fixture-token",
  );
  expect(get.mock.calls[1]![1]?.headers).not.toHaveProperty("authorization");
  get.mockResolvedValueOnce(
    new Response(null, {
      status: 302,
      headers: { location: "https://test.invalid/unapproved" },
    }),
  );
  await expect(api.download("releases/assets/7")).rejects.toThrow(
    "unsafe_update_redirect",
  );
  expect(get).toHaveBeenCalledTimes(3);
});
it.each([false, true])(
  "keeps the approved package pin from preparation through scheduling (%s)",
  async (schedule) => {
    const { catalog } = await fixture();
    const t = await catalog.refresh("stable");
    const pin = {
      id: "linux-x64-tar.gz",
      version: "1.0.12506",
      build: "12506",
      commit,
      sha256,
    };
    const query = vi.fn(async (command: Record<string, unknown>) => {
      if (command.action === "stage")
        return {
          phase: "prepared",
          revision: 9,
          commit: commit.slice(0, 9),
          targetPin: pin,
        };
      if (command.action === "schedule") return { phase: "checking" };
      return { phase: "idle", revision: 7, current: "12505" };
    });
    const control = new WebUpdatePreparation(
      catalog,
      { query },
      () => time,
      async () => undefined,
    );
    await control.begin({
      action: schedule ? "prepareAndSchedule" : "prepare",
      channel: "stable",
      packageId: t.releases[0]!.id,
      revision: 7,
      ...(schedule ? { minutes: 15 } : {}),
    });
    await vi.waitFor(async () =>
      expect(await control.manual({ action: "status" })).toMatchObject({
        download: { phase: "ready" },
      }),
    );
    expect(query).toHaveBeenCalledWith({
      action: "stage",
      revision: 7,
      target: pin,
    });
    if (schedule)
      expect(query).toHaveBeenCalledWith({
        action: "schedule",
        revision: 9,
        commit: commit.slice(0, 9),
        target: pin,
        minutes: 15,
      });
    else
      expect(query.mock.calls.some(([x]) => x.action === "schedule")).toBe(
        false,
      );
  },
);

const prepared = {
  phase: "prepared",
  revision: 9,
  current: "12505",
  target: "12506",
  commit: commit.slice(0, 9),
  targetPin: {
    id: "linux-x64-tar.gz",
    version: "1.0.12506",
    build: "12506",
    commit,
    sha256,
  },
};

async function delayedPreparation(
  poll: (attempt: number) => unknown,
  timing?: { minutes: number } | { at: string },
) {
  const { catalog } = await fixture();
  const packageId = (await catalog.refresh("stable")).releases[0]!.id;
  let now = time;
  let attempts = 0;
  let staging = false;
  const query = vi.fn(async (command: Record<string, unknown>) => {
    if (command.action === "stage") {
      staging = true;
      return { phase: "preparing", preparation: prepared.targetPin };
    }
    if (command.action === "schedule") return { phase: "checking" };
    if (!staging) return { phase: "idle", revision: 7, current: "12505" };
    return poll(++attempts);
  });
  const control = new WebUpdatePreparation(
    catalog,
    { query },
    () => now,
    async (ms) => {
      now += ms;
    },
  );
  await control.begin({
    action: timing ? "prepareAndSchedule" : "prepare",
    channel: "stable",
    packageId,
    revision: 7,
    ...timing,
  });
  await vi.waitFor(async () => {
    const saved = (await catalog.readPreparationStatus()) as { phase: string };
    expect(["ready", "failed", "expired"]).toContain(saved.phase);
  });
  expect(query.mock.calls.filter(([c]) => c.action === "stage")).toHaveLength(
    1,
  );
  return {
    control,
    packageId,
    saved: await catalog.readPreparationStatus(),
    get schedules() {
      return query.mock.calls.filter(([c]) => c.action === "schedule");
    },
  };
}

it("keeps polling after a socket timeout and a long image preparation, then schedules the exact package once", async () => {
  const { saved, schedules } = await delayedPreparation(
    (attempt) => {
      if (attempt === 1)
        throw Object.assign(Error("aborted"), { name: "AbortError" });
      return attempt < 300
        ? { phase: "preparing", preparation: prepared.targetPin }
        : prepared;
    },
    { minutes: 15 },
  );
  expect(saved).toMatchObject({ phase: "ready" });
  expect(schedules).toEqual([
    [
      {
        action: "schedule",
        revision: 9,
        commit: prepared.commit,
        target: prepared.targetPin,
        minutes: 15,
      },
    ],
  ]);
});

it.each([
  [
    { phase: "failed", failure: "update_archive_insufficient_space" },
    "update_no_space",
  ],
  [
    {
      ...prepared,
      targetPin: { ...prepared.targetPin, sha256: "0".repeat(64) },
    },
    "update_prepare_rejected",
  ],
  [
    { phase: "failed", failure: "linux_game_asset_digest" },
    "update_prepare_rejected",
  ],
] as const)(
  "never schedules an unsuccessful or different result %o",
  async (result, reason) => {
    const { saved, schedules } = await delayedPreparation(
      (attempt) => {
        if (attempt === 1) throw new DOMException("timeout", "TimeoutError");
        return result;
      },
      { minutes: 0 },
    );
    expect(saved).toMatchObject({ phase: "failed", reason });
    expect(schedules).toEqual([]);
  },
);

it("does not schedule an expired fixed time after a delayed status", async () => {
  const { saved, schedules } = await delayedPreparation(
    (attempt) => {
      if (attempt === 1) throw new DOMException("timeout", "TimeoutError");
      return prepared;
    },
    { at: new Date(time + 1500).toISOString() },
  );
  expect(saved).toMatchObject({
    phase: "expired",
    reason: "update_schedule_expired",
  });
  expect(schedules).toEqual([]);
});

it("bounds unanswered status polls and recognises late completion without replaying the schedule", async () => {
  let reachable = false;
  const run = await delayedPreparation(
    () => {
      if (!reachable) throw new DOMException("timeout", "TimeoutError");
      return prepared;
    },
    { minutes: 15 },
  );
  expect(run.saved).toMatchObject({
    phase: "failed",
    reason: "update_prepare_timeout",
  });
  reachable = true;
  expect(await run.control.manual({ action: "status" })).toMatchObject({
    download: { phase: "ready", packageId: run.packageId },
  });
  expect(run.schedules).toEqual([]);
});

it("stops immediately on a rejected status request", async () => {
  const poll = vi.fn(() => {
    throw Error("update_request_rejected");
  });
  const { saved, schedules } = await delayedPreparation(poll, { minutes: 15 });
  expect(saved).toMatchObject({
    phase: "failed",
    reason: "update_prepare_rejected",
  });
  expect(poll).toHaveBeenCalledTimes(1);
  expect(schedules).toEqual([]);
});

it("reconciles an earlier rejection only with the same prepared candidate after restart", async () => {
  const { catalog } = await fixture();
  const failed = {
    phase: "failed",
    packageId: `development:${commit}:${sha256}`,
    reason: "update_prepare_rejected",
  };
  await catalog.storePreparationStatus(failed);
  let status = prepared;
  const query = vi.fn(async () => status);
  const control = new WebUpdatePreparation(catalog, { query });
  for (const other of [
    { ...prepared, phase: "failed" },
    { ...prepared, current: prepared.target },
    {
      ...prepared,
      targetPin: { ...prepared.targetPin, commit: "b".repeat(40) },
    },
    {
      ...prepared,
      targetPin: { ...prepared.targetPin, sha256: "0".repeat(64) },
    },
  ]) {
    status = other;
    expect(await control.manual({ action: "status" })).toMatchObject({
      download: failed,
    });
  }
  status = prepared;
  expect(await control.manual({ action: "status" })).toMatchObject({
    download: { phase: "ready", packageId: failed.packageId },
  });
  expect(query.mock.calls).toEqual(Array(5).fill([{ action: "status" }]));
});

it("enforces password-admin and CSRF at the real isolated HTTP boundary", async () => {
  const { catalog, get } = await fixture();
  const origin = "https://play.netgrid.example";
  const config = loadDeploymentConfig({
    NETGRID_DEPLOYMENT_PROFILE: "private_internet",
    NETGRID_WEB_BASE_URL: origin,
    NETGRID_SERVER_BASE_URL: "https://api.netgrid.example",
    NETGRID_ALLOWED_ORIGINS: origin,
    NETGRID_TOKEN_SALT: "synthetic-web-update-fixture",
  });
  const auth = new AccountAuthService(new InMemoryAccountStorage(), {
    tokenSalt: "synthetic-web-update-fixture",
    passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
  });
  const admin = await auth.bootstrapAdmin({
    loginName: "updater",
    displayName: "UpdateAdmin",
    password: "Fixture admin password 2026!",
  });
  const player = await auth.createAccountWithPassword({
    loginName: "beta-player",
    displayName: "UpdatePlayer",
    password: "Fixture player password 2026!",
  });
  const notice = {
    now: time,
    commit: "b".repeat(9),
    generation: 0,
    at: null,
    affected: false,
  };
  const query = vi.fn(async () => notice);
  const handle = createNetgridHttpServer(
    new MultiplayerService(new InMemoryMatchStorage()),
    {
      accountAuth: auth,
      accountStatistics: new AccountMatchStatisticsService(),
      deploymentConfig: config,
      webUpdateCatalog: catalog,
      webUpdates: { held: () => false, ready: () => false, query },
      betaMetrics: () => null,
    },
  );
  try {
    handle.server.listen(0, "127.0.0.1");
    await once(handle.server, "listening");
    await handle.accountStatisticsReady;
    const address = handle.server.address();
    if (!address || typeof address === "string")
      throw Error("isolated listener");
    const base = "http://127.0.0.1:" + address.port + "/api/account/";
    const cookie = (user: typeof admin) =>
      `ng_account_session=${user.session.sessionToken}`;
    const path = "admin/web-update/catalog";
    expect(
      (await fetch(base + path, { headers: { cookie: cookie(player) } }))
        .status,
    ).toBe(403);
    const post = (csrf?: string) =>
      fetch(base + path, {
        method: "POST",
        headers: {
          cookie: cookie(admin),
          origin,
          "content-type": "application/json",
          ...(csrf ? { "x-netgrid-csrf": csrf } : {}),
        },
        body: JSON.stringify({ channel: "stable" }),
      });
    expect((await post()).status).toBe(403);
    expect(get).not.toHaveBeenCalled();
    const verified = await post(admin.session.csrfToken);
    expect(verified.status).toBe(200);
    expect(verified.headers.get("cache-control")).toBe("no-store");
    await expect(verified.json()).resolves.toMatchObject({
      status: "ready",
      releases: [{ build: 12506, commit }],
    });
    const publicResponse = await fetch(base + "web-update", {
      headers: { cookie: cookie(player) },
    });
    expect(publicResponse.status).toBe(200);
    await expect(publicResponse.json()).resolves.toEqual(notice);
  } finally {
    handle.server.closeIdleConnections();
    await handle.close();
  }
});

it("reports a download interrupted by restart without sending a stage or schedule command", async () => {
  const { catalog } = await fixture();
  await catalog.storePreparationStatus({
    phase: "downloading",
    packageId: ["stable", commit, sha256].join(":"),
  });
  const query = vi.fn(async (_command: Record<string, unknown>) => ({
    phase: "idle",
    revision: 7,
    current: "12505",
  }));
  const recovered = new WebUpdatePreparation(catalog, { query }, () => time);
  expect(await recovered.manual({ action: "status" })).toMatchObject({
    download: { phase: "failed", reason: "update_interrupted" },
  });
  expect(query.mock.calls).toEqual([[{ action: "status" }]]);
});

it("does not revive a completed or replaced download after restart", async () => {
  const { catalog } = await fixture();
  const packageId = ["stable", commit, sha256].join(":");
  await catalog.storePreparationStatus({ phase: "ready", packageId });
  for (const [current, pinnedCommit, hash, ready] of [
    ["12506", commit, sha256, false],
    ["12505", "b".repeat(40), sha256, false],
    ["12505", commit, "0".repeat(64), false],
    ["12505", commit, sha256, true],
  ] as const) {
    const query = vi.fn(async (_command: Record<string, unknown>) => ({
      current,
      target: "12506",
      targetPin: { commit: pinnedCommit, sha256: hash },
    }));
    const recovered = new WebUpdatePreparation(catalog, { query }, () => time);
    const status = await recovered.manual({ action: "status" });
    if (ready)
      expect(status).toMatchObject({ download: { phase: "ready", packageId } });
    else expect(status).not.toHaveProperty("download");
    expect(query.mock.calls).toEqual([[{ action: "status" }]]);
  }
});
it.each(["workflow_dispatch", "push"] as const)(
  "never loads development artifacts from an unverified %s run or expired package",
  async (event) => {
    const incoming = await mkdtemp(join(tmpdir(), "netgrid-dev-update-test-"));
    temp.push(incoming);
    const baseRun = {
      id: 7,
      status: "completed",
      conclusion: "success",
      head_branch: "main",
      head_sha: commit,
      event,
      path: ".github/workflows/ci.yml@main",
      head_repository: { full_name: "LevelX2/NETGRID" },
    };
    const get = vi.fn<typeof fetch>(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("/runs"))
        return Response.json({
          workflow_runs: [
            { ...baseRun, id: 8, event: "pull_request" },
            { ...baseRun, id: 11, event: "schedule" },
            { ...baseRun, id: 12, path: ".github/workflows/nightly.yml" },
            { ...baseRun, id: 13, head_branch: "topic" },
            { ...baseRun, id: 14, conclusion: "failure" },
            { ...baseRun, id: 15, status: "in_progress" },
            {
              ...baseRun,
              id: 9,
              head_repository: { full_name: "foreign/NETGRID" },
            },
            baseRun,
          ],
        });
      expect(url.pathname).toBe(prefix + "actions/runs/7/artifacts");
      return Response.json({
        artifacts: [
          {
            id: 10,
            name: "netgrid-update-development",
            expired: false,
            expires_at: new Date(time - 1000).toISOString(),
          },
        ],
      });
    });
    const control = new WebUpdateCatalog({
      publicKey: async () => publicKey,
      incoming,
      glibc: true,
      get,
      now: () => time,
    });
    expect(await control.refresh("development")).toMatchObject({
      status: "failed",
      reason: "update_no_verified_packages",
      releases: [],
    });
    expect(get).toHaveBeenCalledTimes(2);
  },
);

it.each([
  ["workflow_dispatch", "linux"],
  ["workflow_dispatch", "full"],
  ["push", "full"],
] as const)(
  "verifies and downloads a signed development package from a %s run (%s)",
  async (event, mode) => {
    const incoming = await mkdtemp(join(tmpdir(), "netgrid-dev-update-test-"));
    temp.push(incoming);
    const files = synthetic("development", mode);
    const manifest = Buffer.from(
      await (
        await files(
          new URL("https://api.github.com" + prefix + "releases/assets/5"),
        )
      ).arrayBuffer(),
    );
    const signature = sign(null, manifest, privateKey);
    const members: Record<string, Buffer> = {
      "update-manifest.json": manifest,
      "update-manifest.sig": signature,
      "game.tar.gz": pkg,
    };
    // This test covers run discovery, trust binding and download integrity.
    // The existing archive reader keeps its independent extraction checks.
    const reader = vi
      .spyOn(github, "artifactEntry")
      .mockImplementation((_file, name) => ({
        stream: Readable.from([members[name]!]),
        disposition: Promise.resolve(),
        stop: () => false,
      }));
    const get = vi.fn<typeof fetch>(async (input) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("/ci.yml/runs")) {
        expect(url.searchParams.get("branch")).toBe("main");
        expect(url.searchParams.get("status")).toBe("success");
        expect(url.searchParams.has("event")).toBe(false);
        return Response.json({
          workflow_runs: [
            {
              id: 7,
              event,
              head_branch: "main",
              head_sha: commit,
              head_repository: { full_name: "LevelX2/NETGRID" },
              path: ".github/workflows/ci.yml",
              status: "completed",
              conclusion: "success",
            },
          ],
        });
      }
      if (url.pathname === prefix + "actions/runs/7/artifacts") {
        return Response.json({
          artifacts: [
            "development",
            "linux-x64-tar.gz",
            ...(mode === "full" ? ["windows-x64-exe", "windows-x64-msi"] : []),
          ].map((name, i) => ({
            id: 20 + i,
            name: "netgrid-update-" + name,
            expired: false,
            expires_at: new Date(time + 86400000).toISOString(),
          })),
        });
      }
      expect([
        prefix + "actions/artifacts/20/zip",
        prefix + "actions/artifacts/21/zip",
      ]).toContain(url.pathname);
      return bin(Buffer.from("synthetic archive reader input"));
    });
    try {
      const control = new WebUpdateCatalog({
        publicKey: async () => publicKey,
        incoming,
        glibc: true,
        get,
        now: () => time,
      });
      const reply = await control.refresh("development");
      expect(reply).toMatchObject({
        status: "ready",
        releases: [{ build: 12506, commit, compatible: true }],
      });
      const item = control.resolve("development", reply.releases[0]!.id);
      const progress = vi.fn<(bytes: number) => void>();
      await control.prepare(item, progress);
      // Reported for the transferred archive, never beyond the package size.
      expect(progress.mock.calls).toEqual([
        [
          Math.min(
            Buffer.byteLength("synthetic archive reader input"),
            pkg.length,
          ),
        ],
      ]);
      expect(await readFile(join(incoming, sha256, "package.tar.gz"))).toEqual(
        pkg,
      );

      for (const bad of ["signature", "commit", "missing"] as const) {
        if (bad === "signature")
          members["update-manifest.sig"] = Buffer.alloc(64);
        else {
          members["update-manifest.sig"] = signature;
          const changed = JSON.parse(manifest.toString());
          if (bad === "commit") changed.commit = "b".repeat(40);
          else changed.packages.pop();
          members["update-manifest.json"] = Buffer.from(
            JSON.stringify(changed),
          );
          members["update-manifest.sig"] = sign(
            null,
            members["update-manifest.json"],
            privateKey,
          );
        }
        expect(await control.refresh("development", true)).toMatchObject({
          status: "failed",
          reason: "update_no_verified_packages",
          releases: [],
        });
      }
    } finally {
      reader.mockRestore();
    }
  },
);
