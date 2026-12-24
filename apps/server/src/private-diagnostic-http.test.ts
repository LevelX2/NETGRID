import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { get as httpsGet } from "node:https";
import { createServer as createTcpServer, type Server } from "node:net";
import { getCACertificates, setDefaultCACertificates } from "node:tls";
import { once } from "node:events";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getLegalActions, hashState } from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  AccountAuthService,
  TEST_ACCOUNT_PASSWORD_KDF,
} from "./account-password";
import { InMemoryAccountStorage } from "./account-session";
import { AccountMatchStatisticsService } from "./account-statistics";
import { createNetgridHttpServer } from "./http-server";
import { loadDeploymentConfig } from "./internet-hardening";
import { IssueReporter } from "./issue-reporter";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import { configuredPrivateDiagnostics } from "./private-diagnostic-config";
import { validatePrivateDiagnostic } from "./private-diagnostic-local-import";
import {
  createPrivateDiagnosticReceiver,
  supportsPrivateDiagnosticStorage,
} from "./private-diagnostic-receiver";
import { SERVER_BUILD_INFO } from "./server-build-info";

const sha = (value: string) => createHash("sha256").update(value).digest("hex");

type DeferredCleanup = () => void | Promise<void>;
type TestResources = {
  defer: (cleanup: DeferredCleanup) => void;
  directory: (parent: string, prefix: string) => Promise<string>;
};

async function withTestResources<T>(
  use: (r: TestResources) => Promise<T>,
): Promise<T> {
  const cleanups: DeferredCleanup[] = [];
  const resources: TestResources = {
    defer: (cleanup) => {
      cleanups.push(cleanup);
    },
    directory: async (parent, prefix) => {
      const storage = await mkdtemp(join(parent, prefix));
      resources.defer(() => rm(storage, { force: true, recursive: true }));
      return storage;
    },
  };
  let failed = false;
  let primary: unknown;
  try {
    return await use(resources);
  } catch (error) {
    failed = true;
    primary = error;
    throw error;
  } finally {
    const errors: unknown[] = [];
    for (const cleanup of cleanups.reverse()) {
      try {
        await cleanup();
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length)
      throw new AggregateError(
        failed ? [primary, ...errors] : errors,
        "test fixture cleanup failed",
      );
  }
}

function closeListener(server: Server) {
  return new Promise<void>((resolve, reject) => {
    server.close((error?: NodeJS.ErrnoException) => {
      if (error && error.code !== "ERR_SERVER_NOT_RUNNING") reject(error);
      else resolve();
    });
  });
}

async function isolatedReceiver(
  resources: TestResources,
  parent: string,
  setup: {
    port?: number;
    beforeListen?: (directory: string) => Promise<void>;
    afterListen?: (server: Server) => void;
  } = {},
) {
  const directory = await resources.directory(parent, "intake-");
  const keyFile = join(directory, "test.key");
  const certFile = join(directory, "test.crt");
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      "1",
      "-subj",
      "/CN=localhost",
      "-addext",
      "subjectAltName=IP:127.0.0.1",
      "-keyout",
      keyFile,
      "-out",
      certFile,
    ],
    { stdio: "ignore" },
  );
  const cert = await readFile(certFile);
  const writerFile = join(directory, "fixture-writer");
  const writer = "fictional-writer-" + "w".repeat(32);
  const analyst = "fictional-analyst-" + "a".repeat(32);
  await writeFile(writerFile, writer, { mode: 0o600 });
  const server = await createPrivateDiagnosticReceiver({
    storageDir: join(directory, "intake"),
    recipient: "fixture-analysis",
    tls: { key: await readFile(keyFile), cert },
    writerTokenSha256: sha(writer),
    analystTokenSha256: sha(analyst),
  });
  resources.defer(() => {
    server.closeAllConnections();
    return closeListener(server);
  });
  await setup.beforeListen?.(directory);
  const ready = once(server, "listening");
  server.listen(setup.port ?? 0, "127.0.0.1");
  await ready;
  const address = server.address();
  if (!address || typeof address === "string")
    throw Error("isolated TLS listener");
  const endpoint = `https://127.0.0.1:${address.port}/v1/diagnostics`;
  const defaultCerts = getCACertificates("default");
  resources.defer(() => setDefaultCACertificates(defaultCerts));
  setDefaultCACertificates([...defaultCerts, cert.toString()]);
  setup.afterListen?.(server);
  const download = (path: string, credential: string) =>
    new Promise<{ status?: number; digest: unknown; content: string }>(
      (resolve, reject) => {
        httpsGet(
          `${endpoint}/${path}`,
          {
            ca: cert,
            agent: false,
            headers: { authorization: `Bearer ${credential}` },
          },
          (res) => {
            let content = "";
            res.setEncoding("utf8");
            res.on("data", (chunk: string) => {
              content += chunk;
            });
            res.on("error", reject);
            res.on("end", () =>
              resolve({
                ...(res.statusCode === undefined
                  ? {}
                  : { status: res.statusCode }),
                digest: res.headers["x-netgrid-sha256"],
                content,
              }),
            );
          },
        ).on("error", reject);
      },
    );
  return {
    endpoint,
    writerFile,
    analyst,
    writer,
    download,
  };
}

it
  .runIf(supportsPrivateDiagnosticStorage())
  .each(["manual", "remote"] as const)(
  "matches a later report to a native failure and verifies its %s delivery offline",
  async (mode) => {
    await withTestResources(async (resources) => {
      const directory = await resources.directory(
        tmpdir(),
        "netgrid-private-diagnostic-http-",
      );
      const receiver =
        mode === "remote"
          ? await isolatedReceiver(resources, tmpdir())
          : undefined;
      const origin = "https://synthetic-foreign.example";
      const config = loadDeploymentConfig({
        NETGRID_DEPLOYMENT_PROFILE: "private_internet",
        NETGRID_WEB_BASE_URL: origin,
        NETGRID_SERVER_BASE_URL: "https://synthetic-api.example",
        NETGRID_ALLOWED_ORIGINS: origin,
        NETGRID_TOKEN_SALT: "diagnostic-synthetic-only",
      });
      let ownedByHttp = false;
      const auth = new AccountAuthService(new InMemoryAccountStorage(), {
        tokenSalt: "diagnostic-synthetic-only",
        passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
      });
      resources.defer(() => {
        if (!ownedByHttp) auth.close();
      });
      const stats = new AccountMatchStatisticsService();
      resources.defer(() => {
        if (!ownedByHttp) stats.close();
      });
      const storage = new InMemoryMatchStorage();
      const service = new MultiplayerService(storage, {
        chooseAiAction: () => {
          throw Object.assign(Error("PRIVATE_RAW_ERROR_DO_NOT_EXPORT"), {
            code: "fixture_missing_plan",
          });
        },
      });
      resources.defer(() => {
        if (!ownedByHttp) service.closeStorage();
      });
      const diagnostics = configuredPrivateDiagnostics(service, stats, {
        NETGRID_PRIVATE_DIAGNOSTICS: "enabled",
        NETGRID_DIAGNOSTIC_RECIPIENT_ID: "fixture-analysis",
        NETGRID_DIAGNOSTIC_RECIPIENT_LABEL: "Fixture Analysis",
        NETGRID_DIAGNOSTIC_OUTBOX: directory,
        ...(receiver
          ? {
              NETGRID_DIAGNOSTIC_ENDPOINT: receiver.endpoint,
              NETGRID_DIAGNOSTIC_WRITER_FILE: receiver.writerFile,
            }
          : {}),
      })!;
      resources.defer(() => {
        if (!ownedByHttp) diagnostics.close();
      });
      const tickets: Array<{ title: string; body: string }> = [];
      let ticketTime = Date.now();
      const reporter = new IssueReporter(
        ":memory:",
        "12505",
        async (draft) => {
          tickets.push(draft);
          return tickets.length;
        },
        () => ticketTime,
      );
      resources.defer(() => {
        if (!ownedByHttp) reporter.close();
      });
      const handle = createNetgridHttpServer(service, {
        accountAuth: auth,
        accountStatistics: stats,
        deploymentConfig: config,
        privateDiagnostics: diagnostics,
        issueReporter: reporter,
        betaMetrics: () => null,
      });
      ownedByHttp = true;
      resources.defer(async () => {
        handle.server.closeAllConnections();
        await handle.close().catch((error: NodeJS.ErrnoException) => {
          if (error.code !== "ERR_SERVER_NOT_RUNNING") throw error;
        });
      });
      const privateDisplayName = "PrivRunner42";
      const player = await auth.createAccountWithPassword({
        loginName: "fixture-player",
        displayName: privateDisplayName,
        password: "Fixture authentication only 2026!",
      });
      const outsider = await auth.createAccountWithPassword({
        loginName: "fixture-outsider",
        displayName: "Outsider7",
        password: "Fixture authentication only 2026!",
      });
      expect(player.account.displayName).toBe(privateDisplayName);
      const created = await service.createMatch({
        mode: "human_runner_vs_corp_ai",
        hostSide: "runner",
        seed: "PRIVATE_HIDDEN_SEED",
        aiPacingMode: "paced",
      });
      await stats.bindAuthenticatedParticipant({
        accountId: player.account.accountId,
        matchId: created.matchId,
        participantSlot: "player_a",
        bindingSource: "authenticated_create",
      });
      const initial = (await storage.load(created.matchId))!;
      const choice = getLegalActions(initial.gameState, "runner").find(
        (x) => x.type === "resolve_choice",
      )!;
      expect(
        (
          await service.submitAction({
            matchId: created.matchId,
            side: "runner",
            sessionToken: created.hostSessionToken,
            clientKnownStateVersion: initial.gameState.stateVersion,
            clientKnownMatchVersion: initial.match.matchVersion,
            idempotencyKey: "PRIVATE_IDEMPOTENCY_MARKER",
            actionId: choice.actionId,
            selectedChoices: {
              choiceId: initial.gameState.pendingChoice!.choiceId,
              selectedOptionIds: ["keep"],
            },
          })
        ).ok,
      ).toBe(true);
      const before = (await storage.load(created.matchId))!;
      handle.server.listen(0, "127.0.0.1");
      await once(handle.server, "listening");
      await handle.accountStatisticsReady;
      const loc = handle.server.address();
      if (!loc || typeof loc === "string") throw Error("isolated listener");
      const source = `http://127.0.0.1:${loc.port}`;
      const issuePath = `${source}/api/account/issues`;
      const playerHeaders = {
        origin,
        "content-type": "application/json",
        cookie: `ng_account_session=${player.session.sessionToken}`,
        "x-netgrid-csrf": player.session.csrfToken,
      };
      const betaJoin = await fetch(`${source}/api/account/beta`, {
        method: "POST",
        headers: playerHeaders,
        body: JSON.stringify({
          action: "join",
          connectionId: "fixture-foreign-browser",
        }),
      });
      expect(betaJoin.status).toBe(200);
      await betaJoin.body?.cancel();
      const failed = await fetch(
        `${source}/api/matches/${created.matchId}/ai-advance`,
        {
          method: "POST",
          headers: {
            ...playerHeaders,
            authorization: `Bearer ${created.hostSessionToken}`,
          },
          body: JSON.stringify({
            side: "runner",
            knownStateVersion: before.gameState.stateVersion,
            knownMatchVersion: before.match.matchVersion,
            mode: "single_step",
          }),
        },
      );
      expect(failed.status).toBe(409);
      const failure = (await failed.json()) as {
        error: { diagnosticCode: string };
      };
      const failureBody = JSON.stringify(failure);
      expect(failureBody).not.toMatch(
        /PRIVATE_HIDDEN_SEED|PRIVATE_RAW_ERROR_DO_NOT_EXPORT|PRIVATE_IDEMPOTENCY_MARKER/,
      );
      expect(failureBody).not.toContain(privateDisplayName);
      expect(failureBody).not.toContain(created.hostSessionToken);
      const automatic = service.privateDiagnosticFailureContext(
        created.matchId,
        failure.error.diagnosticCode,
      )!;
      expect(automatic.facts.errorClass).toBe("ai_decision_failed");
      await expect.poll(() => tickets.length).toBe(1);
      expect(tickets[0]!.body).toContain(automatic.reference);
      expect(tickets[0]!.body).toContain("Partie: " + created.matchId);
      expect(tickets[0]!.body).not.toContain(created.hostSessionToken);
      expect(tickets[0]!.body).not.toMatch(/PRIVATE_|fixture-player/);
      expect(tickets[0]!.body).not.toContain(privateDisplayName);
      const endpoint = issuePath + "/diagnostics";
      const call = (who: typeof player, input: object, csrf = true) =>
        fetch(endpoint, {
          method: "POST",
          headers: {
            origin,
            "content-type": "application/json",
            cookie: `ng_account_session=${who.session.sessionToken}`,
            "x-netgrid-diagnostic-seat": created.hostSessionToken,
            ...(csrf ? { "x-netgrid-csrf": who.session.csrfToken } : {}),
          },
          body: JSON.stringify(input),
        });
      const open = {
        action: "open",
        matchId: created.matchId,
        side: "runner",
        stateVersion: before.gameState.stateVersion,
        matchVersion: before.match.matchVersion,
        area: "game",
      };
      const denied = await call(outsider, open),
        noCsrf = await call(player, open, false);
      expect(denied.status).toBe(409);
      expect(noCsrf.status).toBe(403);
      await denied.body?.cancel();
      await noCsrf.body?.cancel();
      expect(await readdir(directory)).toEqual([]);
      const p = (await (await call(player, open)).json()) as {
        reference: string;
        policy: { recipientId: string; policyVersion: string };
      };
      expect(p.reference).toBe(automatic.reference);
      expect(JSON.stringify(p)).not.toContain("PRIVATE_HIDDEN_SEED");
      expect(JSON.stringify(p)).not.toContain(privateDisplayName);
      const submit = await call(player, {
        action: "submit",
        reference: p.reference,
        recipientId: p.policy.recipientId,
        policyVersion: p.policy.policyVersion,
        scopes: receiver ? ["technical", "full"] : ["full"],
      });
      expect(submit.status).toBe(200);
      const reply = await submit.json();
      expect(reply).toMatchObject({
        reference: automatic.reference,
        status: receiver ? "stored" : "queued",
      });
      expect(JSON.stringify(reply)).not.toContain("PRIVATE_HIDDEN_SEED");
      expect(JSON.stringify(reply)).not.toContain(privateDisplayName);
      // Fake publisher exercises the original public path without contacting
      // GitHub. Its independent rate limiter is honored, not bypassed.
      ticketTime += 61_000;
      const manualTicket = await fetch(issuePath, {
        method: "POST",
        headers: {
          origin,
          "content-type": "application/json",
          cookie: `ng_account_session=${player.session.sessionToken}`,
          "x-netgrid-csrf": player.session.csrfToken,
        },
        body: JSON.stringify({
          area: "game",
          text: "Synthetische Spielermeldung zum KI-Abbruch.",
          confirmed: true,
          matchId: created.matchId,
          diagnosticReference: p.reference,
        }),
      });
      expect(await manualTicket.json()).toMatchObject({
        status: "published",
        number: 2,
      });
      const ticketReference = tickets[1]?.body.match(
        /Öffentliche Referenz: ([0-9a-f-]+)/,
      )?.[1];
      expect(ticketReference).toBe(automatic.reference);
      expect(tickets[1]!.body).not.toMatch(
        /PRIVATE_|fixture-player|https?:\/\//,
      );
      expect(tickets[1]!.body).not.toContain(privateDisplayName);
      expect(tickets[1]!.body).not.toContain(created.hostSessionToken);
      expect(tickets[1]!.body).toContain("Partie: " + created.matchId);
      let content: string;
      if (receiver) {
        // Analysis starts with ONLY the opaque incident reference printed in the
        // ticket, along with its own analyst credentials. No source-spool lookup.
        const byReference = `by-reference/${ticketReference}`;
        expect(
          (await receiver.download(byReference, receiver.writer)).status,
        ).toBe(401);
        const discovered = await receiver.download(
          byReference,
          receiver.analyst,
        );
        expect(discovered.status).toBe(200);
        const index = JSON.parse(discovered.content) as {
          reference: string;
          deliveries: Array<{ deliveryId: string; scopes: string[] }>;
        };
        expect(index.reference).toBe(automatic.reference);
        expect(index.deliveries).toHaveLength(2);
        expect(JSON.stringify(index)).not.toMatch(
          /PRIVATE_|fixture-analysis|sender/i,
        );
        expect(JSON.stringify(index)).not.toContain(privateDisplayName);
        const byScope = new Map<string, string>();
        for (const entry of index.deliveries) {
          expect(entry.scopes).toHaveLength(1);
          expect(
            (await receiver.download(entry.deliveryId, receiver.writer)).status,
          ).toBe(401);
          const downloaded = await receiver.download(
            entry.deliveryId,
            receiver.analyst,
          );
          expect(downloaded).toMatchObject({
            status: 200,
            digest: sha(downloaded.content),
          });
          expect(JSON.parse(downloaded.content)).toMatchObject({
            reference: automatic.reference,
            deliveryId: entry.deliveryId,
            scopes: entry.scopes,
          });
          byScope.set(entry.scopes[0]!, downloaded.content);
        }
        const technicalBytes = byScope.get("technical")!;
        expect(technicalBytes).not.toContain(privateDisplayName);
        expect(technicalBytes).not.toMatch(
          /PRIVATE_|expectedStateHash|failedAttempt/,
        );
        expect(
          validatePrivateDiagnostic(
            JSON.parse(technicalBytes),
            "fixture-analysis",
            SERVER_BUILD_INFO,
          ),
        ).toMatchObject({ status: "technical-only" });
        content = byScope.get("full")!;
      } else {
        const files = (await readdir(directory)).filter(
          (x) => !x.startsWith("relay-"),
        );
        expect(files).toHaveLength(1);
        content = await readFile(join(directory, files[0]!), "utf8");
      }
      const diagnostic = JSON.parse(content);
      expect(diagnostic).toMatchObject({
        reference: automatic.reference,
        scopes: ["full"],
        game: {
          expectedStateHash: hashState(before.gameState),
          failedAttempt: { source: "stored", value: { phase: "choose" } },
        },
      });
      expect(content).toContain("PRIVATE_HIDDEN_SEED");
      expect(content).not.toMatch(/PRIVATE_(RAW_ERROR|PLAYER|IDEMPOTENCY)/);
      expect(content).not.toContain(privateDisplayName);
      expect(content).not.toContain(created.hostSessionToken);
      expect(
        validatePrivateDiagnostic(
          diagnostic,
          "fixture-analysis",
          SERVER_BUILD_INFO,
        ),
      ).toMatchObject({
        status: "verified",
        failedAttemptExecuted: false,
        failedAttempt: { phaseRecorded: true },
      });
      expect(
        (await storage.load(created.matchId))?.gameState.eventLog,
      ).toStrictEqual(before.gameState.eventLog);
    });
  },
);

it.runIf(supportsPrivateDiagnosticStorage())(
  "removes generated test credentials on an actual receiver listen failure without closing another listener",
  async () => {
    await withTestResources(async (host) => {
      const parent = await host.directory(tmpdir(), "netgrid-r3-listen-fault-");
      const occupied = createTcpServer();
      host.defer(() => closeListener(occupied));
      const listening = once(occupied, "listening");
      occupied.listen(0, "127.0.0.1");
      await listening;
      const address = occupied.address();
      if (!address || typeof address === "string")
        throw Error("test port missing");
      const before = getCACertificates("default");
      let filesBeforeFault: string[] = [];
      await expect(
        withTestResources((owned) =>
          isolatedReceiver(owned, parent, {
            port: address.port,
            beforeListen: async (folder) => {
              filesBeforeFault = await readdir(folder);
            },
          }),
        ),
      ).rejects.toMatchObject({ code: "EADDRINUSE" });
      expect(filesBeforeFault).toEqual(
        expect.arrayContaining(["test.key", "test.crt", "fixture-writer"]),
      );
      expect(await readdir(parent)).toEqual([]);
      expect(getCACertificates("default")).toEqual(before);
      expect(occupied.listening).toBe(true);
    });
  },
);

it.runIf(supportsPrivateDiagnosticStorage())(
  "closes its receiver, restores TLS trust and removes test files on a post-listen startup failure",
  async () => {
    await withTestResources(async (host) => {
      const parent = await host.directory(tmpdir(), "netgrid-r3-trust-fault-");
      const before = getCACertificates("default");
      let ownedListener: Server | undefined;
      await expect(
        withTestResources((owned) =>
          isolatedReceiver(owned, parent, {
            afterListen: (server) => {
              ownedListener = server;
              expect(server.listening).toBe(true);
              expect(getCACertificates("default").length).toBe(
                before.length + 1,
              );
              throw Error("synthetic post-listen fault");
            },
          }),
        ),
      ).rejects.toThrow("synthetic post-listen fault");
      expect(ownedListener?.listening).toBe(false);
      expect(getCACertificates("default")).toEqual(before);
      expect(await readdir(parent)).toEqual([]);
    });
  },
);
