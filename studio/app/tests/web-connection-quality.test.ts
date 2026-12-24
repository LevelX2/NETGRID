import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
import { firefox, expect, type Browser } from "@playwright/test";
import type { AgentAdapter } from "../src/adapter.ts";
import type { Command, Role, Task } from "../src/contracts.ts";
import { StudioController } from "../src/controller.ts";
import { createStudioServer } from "../src/server.ts";
import { hash, type SourceBundle } from "../src/sources.ts";
import { StudioStore } from "../src/store.ts";
import { cardPreviewCatalog } from "../src/card-preview-assets.ts";
import { cardPreviewFixture } from "./card-preview-fixture.ts";

const repository = fileURLToPath(new URL("../../..", import.meta.url));

async function fixture(t: TestContext, basicDesign = false) {
  const directory = mkdtempSync(
    path.join(os.tmpdir(), "netgrid-studio-connection-"),
  );
  const database = path.join(directory, "studio.sqlite");
  const artDirectory = path.join(directory, "art");
  mkdirSync(artDirectory);
  writeFileSync(
    path.join(artDirectory, "manifest.json"),
    JSON.stringify({
      schemaVersion: "netgrid.set-design-art-assets.v1",
      setId: "maintenance-window",
      assets: [],
    }),
  );
  const evidenceFile = path.join(directory, "evidence.json");
  writeFileSync(
    evidenceFile,
    JSON.stringify({
      schemaVersion: "netgrid.set-design-external-evidence.v2",
      records: [],
    }),
  );
  const source: SourceBundle = {
    repository,
    cards: [],
    titles: [],
    authoringSources: [],
    manifest: [],
    framework: "Nur isolierter Verbindungstest, keine reale Agentenarbeit.",
    setBrief: {
      title: "Verbindungsfixture",
      body: "Isolierter Browserregressionstest.",
      hash: hash("connection-brief"),
      sourcePath: "fixture.md",
    },
  };
  const roles: Role[] = [
    {
      id: "designer-systems",
      name: "Testdesigner",
      description: "Explizite Testfixture",
      instructions: "Keine echte Agentenausführung.",
      skillPath: "fixture",
      revision: hash("connection-role"),
      executable: true,
    },
  ];
  if (basicDesign)
    for (const id of ["designer-experience", "designer-world", "coordinator"])
      roles.push({ ...roles[0]!, id, name: id, revision: hash(id) });
  const adapter: AgentAdapter = {
    async execute() {
      throw new Error("Dieser Browsertest darf keine Agenten ausführen.");
    },
  };
  const probe = http.createServer();
  await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const port = (probe.address() as AddressInfo).port;
  assert.ok(![3100, 8787, 4891].includes(port));
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  let store: StudioStore;
  let server: ReturnType<typeof createStudioServer> | null = null;
  let commandRequests = 0;
  let sessionRequests = 0;
  let streamRequests = 0;
  let rejectSessions = false;
  let dropCommandReply = false;
  let holdSessionReply = false;
  let heldSessionReply: (() => void) | null = null;
  let heldPostMode: "network" | "session" | "csrf" | null = null;
  const heldPostReplies: (() => void)[] = [];
  const command = (
    name: Command["command"],
    payload: Record<string, unknown> = {},
  ) =>
    store.command({
      command: name,
      payload,
      idempotencyKey: randomUUID(),
      expectedRevision: store.snapshot().revision,
    });
  const start = async (initialize = false) => {
    store = new StudioStore(
      database,
      source,
      roles,
      basicDesign
        ? {
            designDefaults: {
              body: "Nur Grunddesign",
              hash: hash("defaults"),
              sourcePath: "defaults.md",
            },
          }
        : {},
    );
    if (initialize) {
      if (basicDesign) {
        command("start_basic_design", {
          newSet: {
            title: "Neue Ideen",
            brief: "32 reine Vorschläge",
            seeds: Array.from(
              { length: 32 },
              (_, i) => `Neue Kartenidee ${i + 1}`,
            ),
          },
          directives: "Nur Grunddesign",
        });
      } else {
        command("create_run", {
          name: "Browserfixture",
          limits: {
            concurrency: 3,
            maxTasks: 12,
            maxMinutes: 10,
            tokenBudget: null,
          },
        });
        for (let i = 0; i < 3; i++)
          command("enqueue", {
            roleId: "designer-systems",
            cardId: null,
            objective: `Nur Testzustand ${i}.`,
            dependsOn: [],
          });
      }
    }
    const controller = new StudioController(store, adapter, repository);
    server = createStudioServer(
      controller,
      path.join(repository, "studio/app/web"),
      port,
      { artDirectory, evidenceFile },
    );
    // Fault injection is limited to transport. Sessions, CSRF, state and SSE
    // are handled by the actual server, with its real per-instance session map.
    server.server.prependListener("request", (request, response) => {
      if (request.url === "/api/session") {
        sessionRequests++;
        if (holdSessionReply) {
          holdSessionReply = false;
          const end = response.end.bind(response);
          response.end = ((chunk: string) => {
            heldSessionReply = () => {
              end(chunk);
            };
            return response;
          }) as typeof response.end;
        }
        if (rejectSessions) {
          const writeHead = response.writeHead.bind(response);
          const end = response.end.bind(response);
          response.writeHead = (() =>
            writeHead(503, {
              "content-type": "application/json",
            })) as typeof response.writeHead;
          response.end = (() =>
            end(
              JSON.stringify({
                error: {
                  code: "TEST_OFFLINE",
                  message: "Explizite Transportfixture.",
                },
              }),
            )) as typeof response.end;
        }
      }
      if (request.url === "/api/events") streamRequests++;
      if (request.url === "/api/commands" && request.method === "POST") {
        commandRequests++;
        if (heldPostMode) {
          const mode = heldPostMode;
          // Auth failures come from the real server gates, before mutation.
          // Only their eventual transport response is delayed across reauth.
          if (mode === "session") delete request.headers.cookie;
          if (mode === "csrf") {
            const token = String(request.headers["x-csrf-token"]);
            request.headers["x-csrf-token"] =
              (token[0] === "0" ? "1" : "0") + token.slice(1);
          }
          const end = response.end.bind(response);
          response.end = ((chunk: string) => {
            heldPostReplies.push(
              mode === "network"
                ? () => response.destroy()
                : () => {
                    end(chunk);
                  },
            );
            return response;
          }) as typeof response.end;
        }
        if (dropCommandReply) {
          dropCommandReply = false;
          response.end = (() => {
            response.destroy();
            return response;
          }) as typeof response.end;
        }
      }
    });
    await new Promise<void>((resolve, reject) => {
      server!.server.once("error", reject);
      server!.server.listen(port, "127.0.0.1", resolve);
    });
  };
  const stop = async () => {
    if (server) {
      const current = server;
      server = null;
      current.closeClients();
      current.server.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        current.server.close((error) => (error ? reject(error) : resolve())),
      );
    }
    if (store && !store.closed) store.close();
  };
  let browser: Browser | null = null;
  // The isolated fixture does not start SDK scheduling, but its real
  // controller owner must keep its lease while Firefox is running.
  const leaseHeartbeat = setInterval(() => {
    if (store && !store.closed) store.heartbeat();
  }, 1000);
  t.after(async () => {
    clearInterval(leaseHeartbeat);
    await browser?.close();
    await stop();
    assert.equal(
      path.dirname(path.resolve(directory)),
      path.resolve(os.tmpdir()),
    );
    rmSync(directory, { recursive: true });
  });
  await start(true);
  browser = await firefox.launch({
    headless: true,
    firefoxUserPrefs: {
      "media.volume_scale": "0.0",
      "media.autoplay.default": 5,
    },
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  return {
    page,
    pageErrors,
    url: `http://127.0.0.1:${port}`,
    start,
    stop,
    command,
    snapshot: () => store.snapshot(),
    notify: () => server!.changed(),
    stats: () => ({ commandRequests, sessionRequests, streamRequests }),
    runStatus: () => store.snapshot().run!.status,
    basicTargetTitles: () =>
      store.basicDesign()!.scope.targets.map((target) => target.title),
    failBasicDesign: () => {
      for (let i = 0; i < 3; i++) {
        const selected = store.claim({ fixture: "basic-ui" });
        assert.ok(selected);
        store.fail(
          selected.task.id,
          selected.task.attemptToken!,
          new Error("Incomplete response returned, reason: max_output_tokens"),
        );
      }
      command("pause");
      server!.changed();
    },
    persistedCommands: () =>
      Number(
        store.db.prepare("SELECT count(*) AS count FROM commands").get()!.count,
      ),
    dropNextCommandReply: () => {
      dropCommandReply = true;
    },
    rejectSessions: (value: boolean) => {
      rejectSessions = value;
    },
    holdNextSessionReply: () => {
      holdSessionReply = true;
    },
    hasHeldSessionReply: () => heldSessionReply !== null,
    releaseSessionReply: () => {
      heldSessionReply?.();
      heldSessionReply = null;
    },
    holdPostReplies: (mode: "network" | "session" | "csrf") => {
      heldPostMode = mode;
    },
    heldPostReplies: () => heldPostReplies.length,
    releasePostReplies: () => {
      for (const release of heldPostReplies.splice(0)) release();
    },
    runThree: () => {
      if (store.snapshot().run!.status !== "running") command("start");
      for (let i = 0; i < 3; i++)
        assert.ok(store.claim({ fixture: "connection-only" }));
      server!.changed();
    },
  };
}

test(
  "Firefox trennt Kartenbestand je Phase und aktive Worker, aktualisiert Freigaben und kennzeichnet veraltete Zahlen",
  { timeout: 45000 },
  async (t) => {
    const f = await fixture(t, true);
    const state = f.snapshot();
    const template = state.tasks[0]!;
    const task = (
      id: string,
      kind: NonNullable<Task["basicDesign"]>["kind"] | null,
      roleId = "designer-systems",
    ): Task => {
      const base = structuredClone(template);
      delete base.workflow;
      delete base.basicDesign;
      return {
        ...base,
        id,
        roleId,
        status: "running",
        ...(kind ? { basicDesign: { ...template.basicDesign!, kind } } : {}),
      };
    };
    const design = task("design-fixture", "integration");
    const production = task("production-fixture", "elaboration", "coordinator");
    const quality = task("quality-fixture", null, "studio-quality");
    const waiting = task("waiting-fixture", "production", "implementation");
    waiting.status = "queued";
    const complete = task("complete-fixture", "perspective");
    complete.status = "accepted";
    state.tasks = [design, production, quality, waiting, complete];
    const productionStatuses = [
      "queued",
      "elaborating",
      "paused",
      "attention",
      "producing",
      "queued",
      "elaborating",
      "producing",
    ] as const;
    const approve = (index: number) => {
      const card = state.basicDesignCards[index]!;
      card.approval = {
        orderId: card.currentOrderId,
        approvedAt: "2026-12-04T07:00:00Z",
        versionHash: hash("navigation-fixture:" + card.targetId),
      };
    };
    state.basicDesignCards.forEach((card, index) => {
      card.status =
        index < 2
          ? "awaiting_approval"
          : index < 10
            ? productionStatuses[index - 2]!
            : "implemented";
      if (index >= 2 && index < 10) approve(index);
    });
    await f.page.route("**/api/state", (route) =>
      route.fulfill({ json: state }),
    );
    await f.page.setViewportSize({ width: 1280, height: 900 });
    await f.page.goto(f.url + "/#cards");
    const counts = f.page.locator(".nav-activity");
    const phases = f.page.locator(".nav-card-count");
    await expect(counts).toHaveText([
      "3 aktiv",
      "0 aktiv",
      "3 aktiv",
      "1 aktiv",
    ]);
    await expect(phases).toHaveText(["2 Karten", "8 Karten"]);
    await expect(
      f.page.locator('[data-activity-view="overview"]'),
    ).toHaveAttribute("title", "3 aktive Worker insgesamt.");
    await expect(
      f.page.locator('[data-card-phase="production"]'),
    ).toHaveAttribute("title", /8 Karten in der Umsetzung/);
    await expect.poll(() => f.stats().streamRequests).toBeGreaterThan(0);
    const next = async () => {
      state.revision = f.command("comment", {
        cardId: null,
        text: "Statuswechsel der isolierten Aktivitätsfixture.",
      });
      f.notify();
      await expect(f.page.locator("#snapshot-meta")).toContainText(
        "Revision " + new Intl.NumberFormat("de-DE").format(state.revision),
      );
    };
    const alert = f.page.locator("#production-check-alert");
    state.sharedCheckFailures = [
      {
        test: "packages/cards/src/card-spec-validation.test.ts > Hand und Heap",
        workers: [
          { taskId: "a", slot: 2, title: "Rückrufcontainer" },
          { taskId: "b", slot: 3, title: "Reservehalle Delta" },
        ],
      },
    ];
    await next();
    await expect(alert).toContainText("Gemeinsamer Testfehler");
    await expect(alert).toContainText("Worker 2 – Rückrufcontainer");
    await expect(alert).toContainText("Worker 3 – Reservehalle Delta");
    await expect(alert).toContainText("Hand und Heap");
    state.sharedCheckFailures = [];
    await next();
    await expect(alert).toBeHidden();
    const setline = task("setline-fixture", null, "set-reviewer");
    setline.workflow = {
      projectId: "fixture-project",
      kind: "review",
      baseSetRevision: 1,
      targetIds: [],
      proposedRevisionIds: [],
      predecessorRevisionIds: [],
      designAttempts: 0,
      reviewedRevisionHashes: [],
      reviewedSlotHashes: {},
      plan: null,
      planHash: null,
      issueResolutions: [],
    };
    const general = task("general-fixture", null);
    design.status = quality.status = "accepted";
    production.basicDesign!.kind = "production";
    state.tasks.push(setline, general);
    approve(0);
    await next();
    await expect(counts).toHaveText([
      "3 aktiv",
      "1 aktiv",
      "3 aktiv",
      "0 aktiv",
    ]);
    await expect(phases).toHaveText(["1 Karte", "9 Karten"]);
    setline.status = general.status = "submitted";
    design.status = "running";
    design.basicDesign!.kind = "perspective";
    production.basicDesign!.kind = "specialist";
    complete.status = "running";
    complete.basicDesign!.kind = "integration";
    approve(1);
    await next();
    await expect(counts).toHaveText([
      "3 aktiv",
      "0 aktiv",
      "3 aktiv",
      "0 aktiv",
    ]);
    await expect(phases).toHaveText(["0 Karten", "10 Karten"]);
    await f.page.locator("#navigation-details > summary").click();
    for (const width of [390, 320]) {
      await f.page.setViewportSize({ width, height: 844 });
      for (const node of await f.page
        .locator(".nav-activity, .nav-card-count")
        .all()) {
        const geometry = await node.evaluate((badge) => {
          const bounds = badge.getBoundingClientRect();
          const anchor = badge.closest("a")!;
          const link = anchor.getBoundingClientRect();
          const label = [...anchor.childNodes].find(
            (node) => node.nodeType === 3 && node.textContent!.trim(),
          )!;
          const range = anchor.ownerDocument.createRange();
          range.selectNodeContents(label);
          const text = range.getBoundingClientRect();
          return {
            view:
              badge.getAttribute("data-activity-view") ??
              badge.getAttribute("data-card-phase"),
            badge: {
              left: bounds.left,
              right: bounds.right,
              height: bounds.height,
            },
            link: { left: link.left, right: link.right },
            text: { left: text.left, right: text.right },
            separate: text.right <= bounds.left,
            inside:
              bounds.left >= link.left &&
              bounds.right <= link.right &&
              bounds.height < 30,
          };
        });
        assert.equal(geometry.inside, true, JSON.stringify(geometry));
        assert.equal(
          geometry.separate,
          true,
          JSON.stringify({ width, ...geometry }),
        );
      }
      assert.equal(
        await f.page
          .locator("html")
          .evaluate(
            (root) =>
              root.scrollWidth <= root.ownerDocument.defaultView!.innerWidth,
          ),
        true,
      );
    }
    for (const item of state.tasks)
      if (item.status === "running") item.status = "submitted";
    state.basicDesignCards[2]!.status = "implemented";
    await next();
    await expect(counts).toHaveText(Array(4).fill("0 aktiv"));
    await expect(phases).toHaveText(["0 Karten", "9 Karten"]);
    await expect(
      f.page.locator('.nav-activity[data-state="idle"]'),
    ).toHaveCount(4);
    state.controller.online = false;
    await next();
    await expect(counts).toHaveText(Array(4).fill("– aktiv"));
    await expect(phases).toHaveText(["0 Karten", "9 Karten"]);
    await expect(
      f.page.locator('.nav-card-count[data-state="stale"]'),
    ).toHaveCount(2);
    await expect(phases.nth(1)).toHaveAttribute("title", /Gespeicherter Stand/);
    state.controller.online = true;
    await next();
    await expect(counts).toHaveText(Array(4).fill("0 aktiv"));
    await expect(
      f.page.locator('.nav-card-count[data-state="current"]'),
    ).toHaveCount(2);
    assert.deepEqual(f.pageErrors, []);
  },
);

test(
  "Firefox stellt aktive Arbeit, Freigaben und vorgemerkte Aufträge vor Verlauf und fertige Karten",
  { timeout: 45000 },
  async (t) => {
    const f = await fixture(t, true);
    const state = f.snapshot();
    const template = state.basicDesignOrders[0]!;
    const now = new Date().toISOString();
    const cards = state.basicDesignCards.slice(0, 5);
    const order = (
      title: string,
      status: typeof template.status,
      indexes: number[],
    ) => {
      const id = randomUUID();
      const targets = indexes.map((index) => cards[index]!.target);
      const value = {
        ...structuredClone(template),
        id,
        title,
        status,
        scope: {
          selector: {
            kind: "cards" as const,
            targetIds: targets.map((target) => target.id),
          },
          targets,
          targetIds: targets.map((target) => target.id),
        },
        linkedTargetIds: targets.map((target) => target.id),
      };
      for (const index of indexes) {
        const card = cards[index]!;
        card.status = status;
        card.currentOrderId = id;
        card.orderIds = [id];
        card.current = {
          number: 1,
          hash: hash(card.targetId),
          orderId: id,
          iteration: 1,
          at: now,
          reason: "Explizite UI-Fixture",
          sketch: {
            targetId: card.targetId,
            side: "corp",
            cardType: "upgrade",
            workingTitle: card.target.title,
            effect: "Erhalte 2 Credits.",
            workingValues: "Rezkosten 2",
            function: "Aufbau",
            strengths: "Einfach",
            weaknesses: "Kosten",
          },
        };
      }
      return value;
    };
    cards[0]!.target.title = "Offener Entwurf A";
    cards[1]!.target.title = "Offener Entwurf B";
    cards[2]!.target.title = "Sicherheit zahlt sich aus";
    cards[3]!.target.title = "Bereits fertige Karte";
    cards[4]!.target.title = "Laufende Kartenarbeit";
    const active = order("Aktive Umsetzung", "producing", [4]);
    const approval = order(
      "Entwürfe zur Freigabe",
      "awaiting_approval",
      [0, 1],
    );
    const pending = {
      ...order("Sicherheit zahlt sich aus", "attention", [2]),
      resumeRequested: true,
    };
    const complete = order("Abgeschlossener Auftrag", "implemented", [3]);
    active.set = { ...active.set, id: "second-visible-set", title: "Folgeset" };
    cards[4]!.setId = active.set.id;
    cards[4]!.setTitle = active.set.title;
    const pictures = cardPreviewFixture(t);
    cards[3]!.production = {
      faces: ["de", "en"].map((locale) => ({
        locale,
        imageUrl: `/api/card-previews/completed-${locale}/${hash(locale)}.png`,
      })),
    } as NonNullable<(typeof cards)[number]["production"]>;
    await f.page.route("**/api/card-previews/*/*.png", (route) =>
      route.fulfill({ body: pictures.bytes, contentType: "image/png" }),
    );
    cards[2]!.orderIds = [approval.id, pending.id];
    cards[2]!.approval = {
      versionHash: cards[2]!.current!.hash,
      orderId: pending.id,
      approvedAt: now,
    };
    approval.scope.targetIds.push(cards[2]!.targetId);
    approval.scope.targets.push(cards[2]!.target);
    state.basicDesignOrders = [active, approval, pending, complete];
    state.basicDesignCards = cards;
    state.basicDesign = active;
    state.tasks = [state.tasks[0]!];
    Object.assign(state.tasks[0]!, {
      status: "running",
      startedAt: now,
      lastActivityAt: now,
      basicDesign: {
        ...state.tasks[0]!.basicDesign!,
        sessionId: active.id,
        kind: "production",
        productionStage: "implementation",
        targetIds: [cards[4]!.targetId],
      },
    });
    state.run!.status = "running";
    await f.page.route("**/api/state", (route) =>
      route.fulfill({ json: state }),
    );
    await f.page.setViewportSize({ width: 1280, height: 1000 });
    await f.page.goto(`${f.url}/#overview`);
    await expect(f.page.locator(".active-work-section")).toContainText(
      "Regelumsetzung und Tests",
    );
    await expect(
      f.page.getByRole("heading", { name: "Deine Freigaben", exact: true }),
    ).toBeVisible();
    await expect(f.page.locator(".studio-order-summary")).toContainText(
      "2 Karten warten auf deine Entscheidung",
    );
    await expect(f.page.locator(".studio-order-row")).toHaveCount(2);
    await expect(f.page.locator(".studio-order-summary")).toContainText(
      "Fortsetzung nach dem laufenden Auftrag vorgemerkt",
    );
    await expect(f.page.locator(".studio-order-summary")).not.toContainText(
      "Abgeschlossener Auftrag",
    );
    await expect(f.page.locator("#overview-work-details")).not.toHaveAttribute(
      "open",
    );
    await expect(f.page.locator("#navigation-details")).not.toHaveAttribute(
      "open",
    );
    await f.page.locator("#overview-work-details > summary").click();
    state.revision = f.command("comment", {
      cardId: null,
      text: "Neuer Arbeitsstand bei geöffnetem Übersichtsbereich.",
    });
    f.notify();
    await expect(f.page.locator("#snapshot-meta")).toContainText(
      "Revision " + new Intl.NumberFormat("de-DE").format(state.revision),
    );
    await expect(f.page.locator("#overview-work-details")).toHaveAttribute(
      "open",
    );
    await f.page.setViewportSize({ width: 390, height: 844 });
    await expect(
      f.page.locator(".studio-order-row").first().getByRole("button"),
    ).toBeVisible();
    assert.equal(
      await f.page.evaluate(
        "document.documentElement.scrollWidth > window.innerWidth",
      ),
      false,
    );
    await f.page
      .getByRole("button", { name: "Entwürfe prüfen", exact: true })
      .click();
    await expect(
      f.page.locator(`[data-target-id="${cards[0]!.targetId}"]`),
    ).toHaveAttribute("open");
    const originalOrder = f.page.locator(
      `.basic-order[data-order-id="${approval.id}"]`,
    );
    await originalOrder.locator(":scope > summary").click();
    await expect(originalOrder.locator(":scope > summary")).toContainText(
      "2 Karten aktuell",
    );
    await expect(originalOrder.locator(".basic-order-links")).not.toContainText(
      "Sicherheit zahlt sich aus",
    );
    await expect(
      originalOrder.getByRole("link", {
        name: "Sicherheit zahlt sich aus",
        exact: true,
      }),
    ).toBeHidden();
    await originalOrder
      .getByText("Früher zugeordnet · 1", { exact: true })
      .click();
    await expect(
      originalOrder.getByRole("link", {
        name: "Sicherheit zahlt sich aus",
        exact: true,
      }),
    ).toBeVisible();
    await f.page.locator('#navigation a[data-view="production"]').click();
    assert.deepEqual(
      await f.page
        .locator("#navigation > a")
        .evaluateAll((links) =>
          links.map((link) => link.getAttribute("data-view")),
        ),
      ["overview", "design", "production", "cards", "reviews"],
    );
    const activeCard = f.page.locator(
      `.basic-sketch[data-target-id="${cards[4]!.targetId}"]`,
    );
    await expect(activeCard).toHaveClass(/is-active/);
    await expect(
      f.page
        .locator('.basic-set-group[data-set-id="second-visible-set"]')
        .getByRole("heading", { name: "Folgeset", exact: true }),
    ).toBeVisible();
    await expect(
      activeCard.getByText("Wird gerade bearbeitet", { exact: true }),
    ).toBeVisible();
    await expect(activeCard).toHaveCSS("box-shadow", /inset/);
    state.controller.online = false;
    await f.page.reload();
    await expect(f.page.locator("#connection-status")).toHaveText(
      "Controller inaktiv",
    );
    await expect(activeCard).toBeVisible();
    await expect(activeCard).not.toHaveClass(/is-active/, { timeout: 2000 });
    await expect(
      activeCard.getByText("Wird gerade bearbeitet", { exact: true }),
    ).toHaveCount(0);
    await expect(
      f.page.getByText("Workeraktivität unbestätigt", { exact: false }).first(),
    ).toBeVisible();
    await expect(
      f.page.getByRole("button", { name: "Produktion pausieren" }),
    ).toBeDisabled();
    state.controller.online = true;
    await f.page.reload();
    await expect(
      activeCard.getByText("Wird gerade bearbeitet", { exact: true }),
    ).toBeVisible();
    await expect(
      f.page.locator(`.basic-sketch[data-target-id="${cards[2]!.targetId}"]`),
    ).not.toHaveClass(/is-active/);
    const archive = f.page
      .locator(".basic-archive")
      .filter({
        has: f.page.locator("summary", { hasText: "Umgesetzte Karten" }),
      })
      .first();
    await expect(archive).not.toHaveAttribute("open");
    await expect(archive.locator(".basic-sketch")).toHaveCount(0);
    await expect(
      f.page.getByText("Bereits fertige Karte", { exact: true }).first(),
    ).toBeHidden();
    await archive.locator(":scope > summary").click();
    await expect(
      f.page.getByText("Bereits fertige Karte", { exact: true }).first(),
    ).toBeVisible();
    const completedCard = archive
      .locator(".basic-sketch")
      .filter({
        has: f.page.locator(":scope > summary", {
          hasText: cards[3]!.current!.sketch.workingTitle,
        }),
      })
      .first();
    await completedCard.locator(":scope > summary").click();
    const finalPictures = completedCard.locator(
      ":scope > .basic-produced-card",
    );
    await expect(
      finalPictures.getByRole("heading", {
        name: "Fertige Kartenbilder · DE / EN",
      }),
    ).toBeVisible();
    assert.equal(await finalPictures.locator("img").count(), 2);
    await expect
      .poll(() =>
        finalPictures
          .locator("img")
          .evaluateAll((images) =>
            images.every(
              (image) =>
                "naturalWidth" in image && Number(image.naturalWidth) > 0,
            ),
          ),
      )
      .toBe(true);
    assert.equal(
      await completedCard
        .locator(":scope > summary + section")
        .getAttribute("class"),
      "basic-produced-card",
    );
    active.status = cards[4]!.status = "attention";
    active.reason = "Die Illustration konnte nicht gestartet werden.";
    cards[4]!.approval = {
      versionHash: cards[4]!.current!.hash,
      orderId: active.id,
      approvedAt: now,
    };
    pending.status = cards[2]!.status = "producing";
    pending.resumeRequested = false;
    pending.production = {
      sharedWorkspace: true,
    } as NonNullable<typeof pending.production>;
    const holder = state.tasks[0]!;
    holder.status = "failed";
    holder.basicDesign!.productionStage = "illustration";
    state.sharedProductionOwnerTaskId = holder.id;
    await f.page.reload();
    const waitingCard = f.page.locator(".basic-production-card").filter({
      has: f.page.locator(`[data-target-id="${cards[2]!.targetId}"]`),
    });
    await expect(
      waitingCard.getByText("Wartet auf den Produktionsplatz"),
    ).toBeVisible();
    await expect(
      waitingCard.getByText(
        "Laufende Kartenarbeit hält den Produktionsplatz und braucht eine Fortsetzung.",
      ),
    ).toBeVisible();
    await expect(
      waitingCard.getByRole("button", { name: "Umsetzung fortsetzen" }),
    ).toHaveCount(0);
    const blockedCard = f.page
      .locator(".basic-production-card")
      .filter({ has: activeCard });
    await expect(
      blockedCard.getByText("Unterbrochen · Illustration"),
    ).toBeVisible();
    await expect(
      blockedCard.getByText("Die Illustration konnte nicht gestartet werden."),
    ).toBeVisible();
    await expect(
      blockedCard.getByRole("button", { name: "Umsetzung fortsetzen" }),
    ).toBeVisible();
    await expect(activeCard).not.toHaveClass(/is-active/);
    await expect(
      activeCard.getByText("Wird gerade bearbeitet", { exact: true }),
    ).toHaveCount(0);
    assert.deepEqual(f.pageErrors, []);
  },
);

test(
  "Firefox zeigt neue Grunddesignziele ohne Fehlerspam und 32 Karten als kompakten Auftrag",
  { timeout: 45000 },
  async (t) => {
    const f = await fixture(t, true);
    f.failBasicDesign();
    await f.page.setViewportSize({ width: 1280, height: 1000 });
    await f.page.goto(`${f.url}/#overview`);
    await expect(
      f.page.getByText("Konkrete Blockaden und Rückgaben", { exact: true }),
    ).toBeVisible();
    await expect(
      f.page.getByText("32 Karten", { exact: true }).first(),
    ).toBeVisible();
    await expect(
      f.page.getByText("Kartenbezug nicht auflösbar", { exact: false }),
    ).toHaveCount(0);
    await f.page
      .getByRole("button")
      .filter({ hasText: "Testdesigner" })
      .first()
      .click();
    const dialog = f.page.getByRole("dialog");
    await dialog.getByText("Karten im Auftrag", { exact: true }).click();
    await expect(
      dialog.getByText(f.basicTargetTitles()[0]!, { exact: true }),
    ).toBeVisible();
    await expect(
      dialog.getByText(f.basicTargetTitles()[31]!, { exact: true }),
    ).toBeVisible();
    await expect(
      dialog.getByText("Kartenbezug fehlt:", { exact: false }),
    ).toHaveCount(0);
    assert.deepEqual(f.pageErrors, []);
  },
);

test("Firefox zeigt gemeinsame Setregeln vollständig in getrennten Sprachansichten", async (t) => {
  const f = await fixture(t);
  await f.page.route("**/api/state", async (route) => {
    const response = await route.fetch();
    const snapshot = await response.json();
    const binding = {
      setBriefHash: snapshot.setBrief.hash,
      defaultsHash: hash("defaults"),
      sourceRevision: hash("rules-source"),
    };
    snapshot.setProject = {
      project: {
        schemaVersion: 1,
        id: "rules-ui",
        version: 1,
        setRevision: 1,
        title: { de: "Regeltest", en: "Rule test" },
        goal: "Gemeinsamen Regelentwurf anzeigen.",
        binding,
        allowedKinds: ["theory", "documentation"],
        phase: "structure",
        artifactHeads: { "set-rules": "rules-revision" },
        lastCheckpointId: null,
      },
      status: "paused",
      reason: null,
      sourceRunId: "fixture",
      runId: snapshot.run.id,
      action: "work",
      artifacts: [
        {
          id: "rules-revision",
          projectId: "rules-ui",
          artifactId: "set-rules",
          predecessorRevisionId: null,
          baseRevisionId: null,
          baseSetRevision: 0,
          binding,
          author: {
            taskId: "rules-author",
            inputHash: hash("author"),
            roleId: "coordinator",
            sessionId: randomUUID(),
          },
          hash: hash("rules"),
          content: {
            kind: "set_rules",
            texts: {
              de: {
                title: "Wartung",
                subtitle: null,
                rulesText: "Reparatur kostet eine Aktion und 2 Credits.",
              },
              en: {
                title: "Maintenance",
                subtitle: null,
                rulesText: "Repair costs one action and 2 credits.",
              },
            },
            designNotes: "Isolierter Darstellungsnachweis.",
          },
        },
      ],
      counts: { slots: 0, cards: 0, open: 0 },
      issues: [],
    };
    await route.fulfill({ response, json: snapshot });
  });
  await f.page.goto(f.url + "/#setline");
  await expect(
    f.page.getByRole("heading", { name: "Gemeinsame Setregeln", exact: true }),
  ).toBeVisible();
  await expect(
    f.page.getByText("Reparatur kostet eine Aktion und 2 Credits.", {
      exact: true,
    }),
  ).toBeVisible();
  const english = f.page.locator("details").filter({
    has: f.page.locator("summary", { hasText: "English · Maintenance" }),
  });
  await english.locator("summary").click();
  await expect(
    english.getByText("Repair costs one action and 2 credits.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    f.page.getByText("Setgerüst noch offen", { exact: true }),
  ).toBeVisible();
  assert.deepEqual(f.pageErrors, []);
  assert.equal(f.stats().commandRequests, 0);
});

test(
  "Firefox lädt Implementierungen erst bei Bedarf und aktualisiert sie bei Standwechsel",
  { timeout: 45000 },
  async (t) => {
    const f = await fixture(t);
    await f.page.setViewportSize({ width: 1280, height: 900 });
    let implementationLoads = 0;
    await f.page.route("**/api/card-implementations", async (route) => {
      implementationLoads++;
      await route.fulfill({
        json: {
          schemaVersion: "netgrid.set-design-normal-implementations.v2",
          records: [],
          sets: [],
        },
      });
    });
    await f.page.goto(f.url);
    await expect(f.page.locator("#connection-status")).toHaveText(
      "Live verbunden",
    );
    assert.equal(implementationLoads, 0);
    await f.page.locator('#navigation a[data-view="cards"]').click();
    await expect.poll(() => implementationLoads).toBeGreaterThan(0);
    const snapshot = await (
      await f.page.request.get(f.url + "/api/state")
    ).json();
    const first = implementationLoads;
    await f.page.locator("#refresh-button").click();
    await expect.poll(() => implementationLoads).toBeGreaterThan(first);
    const unchanged = await (
      await f.page.request.get(f.url + "/api/state")
    ).json();
    assert.equal(unchanged.revision, snapshot.revision);
    await expect(f.page.locator("#connection-status")).toHaveText(
      "Live verbunden",
    );
    const timeOrigin = await f.page.evaluate("performance.timeOrigin");
    const beforeLive = implementationLoads;
    f.runThree();
    await expect.poll(() => implementationLoads).toBeGreaterThan(beforeLive);
    assert.equal(await f.page.evaluate("performance.timeOrigin"), timeOrigin);
    assert.deepEqual(f.pageErrors, []);
  },
);

test(
  "Firefox zeigt DE/EN-Kartenproben und offene Lesbarkeit im zugehörigen Kartendialog",
  { timeout: 45000 },
  async (t) => {
    const f = await fixture(t),
      previews = cardPreviewFixture(t);
    await f.page.setViewportSize({ width: 1280, height: 900 });
    let loads = 0;
    await f.page.route("**/api/card-previews", async (route) => {
      loads++;
      await route.fulfill({ json: cardPreviewCatalog(previews.directory) });
    });
    await f.page.route("**/api/card-previews/*/*.png", async (route) =>
      route.fulfill({ body: previews.bytes, contentType: "image/png" }),
    );
    await f.page.route("**/api/state", async (route) => {
      const response = await route.fetch(),
        snapshot = await response.json();
      const binding = {
        setBriefHash: snapshot.setBrief.hash,
        defaultsHash: hash("defaults"),
        sourceRevision: hash("source"),
      };
      const slot = {
        id: "mw-r17",
        side: "runner",
        cardType: "resource",
        state: "active",
        rarity: "common",
        function: "Wiederkehrende Wirtschaft",
        complexityTarget: "simple",
        deckIdeas: [],
      };
      const revision = {
        id: previews.manifest.records[0]!.artifactRevisionId,
        artifactId: "card:mw-r17",
        hash: "1".repeat(64),
        author: {
          roleId: "designer-systems",
          taskId: "fixture-only",
          sessionId: randomUUID(),
          inputHash: hash("input"),
        },
        content: {
          kind: "card",
          slotId: slot.id,
          side: "runner",
          cardType: "resource",
          characteristics: {
            installCost: 2,
            rezCost: null,
            playCost: null,
            trashCost: null,
            memoryCost: null,
            advancementRequirement: null,
            agendaPoints: null,
            strength: null,
            subtypes: [],
            unique: false,
          },
          texts: {
            de: {
              title: "Servicepauschale",
              subtitle: null,
              rulesText: "Isolierter deutscher Testtext.",
            },
            en: {
              title: "Service Retainer",
              subtitle: null,
              rulesText: "Isolated English fixture text.",
            },
          },
          designNotes: "Explizite Browserfixture, keine echte Kartenprüfung.",
        },
      };
      snapshot.setProject = {
        project: {
          schemaVersion: 1,
          id: "preview-ui",
          version: 1,
          setRevision: 8,
          title: { de: "Kartensatzprobe", en: "Card type study" },
          goal: "Vollständige Kartenproben im Kontext",
          binding,
          phase: "work",
          artifactHeads: { "card:mw-r17": revision.id },
          lastCheckpointId: null,
        },
        status: "paused",
        reason: null,
        runId: snapshot.run.id,
        action: "work",
        artifacts: [
          revision,
          {
            id: "skeleton-fixture",
            artifactId: "set-skeleton",
            content: { kind: "set_skeleton", slots: [slot] },
          },
        ],
        counts: { slots: 1, cards: 1, open: 0 },
        issues: [],
      };
      await route.fulfill({ response, json: snapshot });
    });
    await f.page.goto(f.url + "/#setline");
    await f.page.locator(".card-tile").click();
    const section = f.page.locator("dialog .card-previews");
    await expect(
      f.page.locator("dialog .dialog-body > :first-child"),
    ).toHaveClass(/card-previews/);
    await expect(
      section.getByRole("heading", {
        name: "Vollständige Kartenproben · DE / EN",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      section.getByAltText(
        "Servicepauschale – vollständige deutsche Kartenprobe",
      ),
    ).toBeVisible();
    await expect(
      section.getByAltText(
        "Service Retainer – vollständige englische Kartenprobe",
      ),
    ).toBeVisible();
    await expect(
      section.getByText(/Unter dem bisherigen Vorlagenminimum/),
    ).toBeVisible();
    await expect(section.getByText(/Regeltext passt innerhalb/)).toBeVisible();
    assert.equal(await section.locator("a[target=_blank]").count(), 2);
    await f.page
      .getByRole("button", { name: "Schließen", exact: true })
      .click();
    const before = loads;
    await f.page.locator("#refresh-button").click();
    await expect.poll(() => loads).toBeGreaterThan(before);
    assert.deepEqual(f.pageErrors, []);
  },
);

test(
  "Firefox verbindet sich nach echtem Server-/Sitzungswechsel ohne Reload und ohne erneuten Schreibbefehl",
  { timeout: 45000 },
  async (t) => {
    const f = await fixture(t);
    await f.page.goto(f.url);
    await expect(f.page.locator("#connection-status")).toHaveText(
      "Live verbunden",
    );
    await expect(f.page.locator(".work-status-line")).toContainText(
      "0 aktuell aktiv",
    );
    const timeOrigin = await f.page.evaluate("performance.timeOrigin");
    const cookie = (await f.page.context().cookies()).find(
      (c) => c.name === "studio_session",
    )!.value;
    const persistedBefore = f.persistedCommands();
    await f.page
      .getByRole("button", { name: "Steuerung", exact: true })
      .click();
    f.dropNextCommandReply();
    await f.page.getByRole("button", { name: "Starten", exact: true }).click();
    await expect.poll(() => f.runStatus()).toBe("running");
    await expect.poll(() => f.persistedCommands()).toBe(persistedBefore + 1);
    await expect(f.page.locator(".work-status-line")).toContainText(
      "Lauf aktiv",
    );
    // Firefox may transparently retransmit a reset HTTP connection. The real
    // idempotency owner must still persist just one logical command. Neither
    // session renewal nor SSE recovery may issue another POST afterwards.
    const postsBeforeRestart = f.stats().commandRequests;
    assert.ok(postsBeforeRestart >= 1);
    await f.stop();
    await expect(f.page.locator("#connection-status")).not.toHaveText(
      "Live verbunden",
    );
    await expect(f.page.locator(".nav-activity")).toHaveText(
      Array(4).fill("– aktiv"),
    );
    await f.start();
    f.runThree();
    await expect(f.page.locator(".work-status-line")).toContainText(
      "3 aktuell aktiv",
      { timeout: 20000 },
    );
    await expect(f.page.locator("#connection-status")).toHaveText(
      "Live verbunden",
    );
    await expect(f.page.locator("#nav-task-count")).toHaveText("3 aktiv");
    assert.notEqual(
      (await f.page.context().cookies()).find(
        (c) => c.name === "studio_session",
      )!.value,
      cookie,
    );
    assert.equal(await f.page.evaluate("performance.timeOrigin"), timeOrigin);
    assert.equal(
      f.stats().commandRequests,
      postsBeforeRestart,
      "Unklar beantwortete Mutation wird nicht automatisch wiederholt.",
    );
    assert.ok(f.stats().sessionRequests >= 2);
    assert.ok(f.stats().streamRequests >= 2);
    assert.deepEqual(f.pageErrors, []);
  },
);

test(
  "Firefox erneuert den geschlossenen Livestream nach mobilem pagehide/pageshow",
  { timeout: 30000 },
  async (t) => {
    const f = await fixture(t);
    await f.page.goto(f.url);
    await expect(f.page.locator("#connection-status")).toHaveText(
      "Live verbunden",
    );
    await expect.poll(() => f.stats().streamRequests).toBeGreaterThan(0);
    const streams = f.stats().streamRequests;
    const timeOrigin = await f.page.evaluate("performance.timeOrigin");
    await f.page.evaluate(
      "window.dispatchEvent(new PageTransitionEvent('pagehide', {persisted:true}))",
    );
    f.runThree();
    await f.page.evaluate(
      "window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true}))",
    );
    await expect(f.page.locator(".work-status-line")).toContainText(
      "3 aktuell aktiv",
    );
    await expect.poll(() => f.stats().streamRequests).toBeGreaterThan(streams);
    assert.equal(await f.page.evaluate("performance.timeOrigin"), timeOrigin);
    assert.equal(f.stats().commandRequests, 0);
    assert.deepEqual(f.pageErrors, []);
  },
);

test(
  "Firefox versucht eine gescheiterte Erstsitzung sichtbar und ohne schnelle Anfrageschleife erneut",
  { timeout: 30000 },
  async (t) => {
    const f = await fixture(t);
    f.rejectSessions(true);
    await f.page.goto(f.url);
    await expect(f.page.locator("#alert-banner")).toContainText(
      "Explizite Transportfixture",
    );
    const timeOrigin = await f.page.evaluate("performance.timeOrigin");
    await expect.poll(() => f.stats().sessionRequests).toBeGreaterThan(1);
    assert.ok(
      f.stats().sessionRequests <= 3,
      "Zeitlich zurückgestaffelte Sitzung statt enger Schleife.",
    );
    f.rejectSessions(false);
    f.runThree();
    await expect(f.page.locator(".work-status-line")).toContainText(
      "3 aktuell aktiv",
      { timeout: 15000 },
    );
    await expect(f.page.locator("#connection-status")).toHaveText(
      "Live verbunden",
    );
    assert.equal(await f.page.evaluate("performance.timeOrigin"), timeOrigin);
    assert.equal(f.stats().commandRequests, 0);
    assert.deepEqual(f.pageErrors, []);
  },
);

test(
  "Eine schnelle mobile Rückkehr während des Sitzungshandshakes verliert die Wiederverbindung nicht",
  { timeout: 30000 },
  async (t) => {
    const f = await fixture(t);
    await f.page.goto(f.url);
    await expect(f.page.locator("#connection-status")).toHaveText(
      "Live verbunden",
    );
    await expect.poll(() => f.stats().streamRequests).toBeGreaterThan(0);
    const streams = f.stats().streamRequests;
    f.holdNextSessionReply();
    await f.page.evaluate("window.dispatchEvent(new Event('online'))");
    await expect.poll(() => f.hasHeldSessionReply()).toBe(true);
    await f.page.evaluate(
      "window.dispatchEvent(new PageTransitionEvent('pagehide', {persisted:true})); window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted:true}));",
    );
    f.runThree();
    f.releaseSessionReply();
    await expect(f.page.locator(".work-status-line")).toContainText(
      "3 aktuell aktiv",
      { timeout: 10000 },
    );
    await expect(f.page.locator("#connection-status")).toHaveText(
      "Live verbunden",
    );
    await expect.poll(() => f.stats().streamRequests).toBeGreaterThan(streams);
    assert.equal(f.stats().commandRequests, 0);
    assert.deepEqual(f.pageErrors, []);
  },
);

for (const mode of ["network", "session", "csrf"] as const) {
  test(
    `Eine verspätete alte ${mode}-Mutationsantwort entwertet keine neue Live-/CSRF-Verbindung`,
    { timeout: 30000 },
    async (t) => {
      const f = await fixture(t);
      await f.page.goto(f.url);
      await expect(f.page.locator("#connection-status")).toHaveText(
        "Live verbunden",
      );
      await expect.poll(() => f.stats().streamRequests).toBeGreaterThan(0);
      const persisted = f.persistedCommands();
      const originalRun = f.snapshot().run!;
      await f.page
        .getByRole("button", { name: "Steuerung", exact: true })
        .click();
      f.holdPostReplies(mode);
      await f.page
        .getByRole("button", { name: "Starten", exact: true })
        .click();
      await expect.poll(() => f.heldPostReplies()).toBeGreaterThan(0);
      const streams = f.stats().streamRequests;
      const sessions = f.stats().sessionRequests;
      await f.page.evaluate("window.dispatchEvent(new Event('online'))");
      await expect
        .poll(() => f.stats().streamRequests)
        .toBeGreaterThan(streams);
      await expect(f.page.locator("#connection-status")).toHaveText(
        "Live verbunden",
      );
      const renewedSessions = f.stats().sessionRequests;
      assert.ok(renewedSessions > sessions);
      await expect
        .poll(
          async () => {
            f.releasePostReplies();
            const message = await f.page.locator("#alert-banner").textContent();
            return message?.includes(
              mode === "network"
                ? "Controller nicht erreichbar"
                : mode === "session"
                  ? "Lokale Sitzung fehlt"
                  : "Sicherheitskennung fehlt",
            );
          },
          { timeout: 10000 },
        )
        .toBe(true);
      assert.equal(
        f.persistedCommands(),
        persisted + (mode === "network" ? 1 : 0),
      );
      await expect(f.page.locator("#connection-status")).toHaveText(
        "Live verbunden",
      );
      await expect(
        f.page.getByRole("button", {
          name: mode === "network" ? "Pausieren" : "Starten",
          exact: true,
          includeHidden: true,
        }),
      ).toBeEnabled();
      const expectedStatus = mode === "network" ? "running" : "ready";
      assert.equal(f.runStatus(), expectedStatus);
      const response = await f.page.request.get(f.url + "/api/state");
      assert.equal(response.status(), 200);
      const current = await response.json();
      assert.equal(current.run.id, originalRun.id);
      assert.equal(current.revision, f.snapshot().revision);
      assert.equal(current.run.status, expectedStatus);
      assert.equal(
        f.stats().sessionRequests,
        renewedSessions,
        "Alter Fehler löst keinen neuen Handshake aus.",
      );
      assert.deepEqual(f.pageErrors, []);
    },
  );
}

test(
  "Firefox trennt Kartenpool, Entwürfe und Umsetzung und erhält die Setplanung mit kurzen Kartenkennungen",
  { timeout: 45000 },
  async (t) => {
    const f = await fixture(t);
    const ids = [
      "mw-c32",
      `${randomUUID()}-idea-${randomUUID()}`,
      `${randomUUID()}-idea-${randomUUID()}`,
      "mw-r33",
      `${randomUUID()}-idea-${randomUUID()}`,
    ];
    const titles = [
      "Systempflege",
      "Der nächste Großauftrag",
      "Eine zusätzliche Karte mit deutlich längerem Titel für mehrere Zeilen",
      "Störenfried",
      "Neue Runnerkarte",
    ];
    const types = ["operation", "agenda", "operation", "program", "program"];
    const retiredId = `${randomUUID()}-idea-${randomUUID()}`;
    const nextId = `${randomUUID()}-idea-${randomUUID()}`;
    let appendNext = false;
    let implementationFailure = false;
    let brokenBinding = false;
    await f.page.route("**/api/card-implementations", async (route) => {
      await route.fulfill({
        status: implementationFailure ? 422 : 200,
        json: implementationFailure
          ? {
              error: {
                code: "FIXTURE_INVALID",
                message: "Kartenquelle der Testfixture fehlt.",
              },
            }
          : {
              schemaVersion: "netgrid.set-design-normal-implementations.v2",
              sets: [galleryProject()],
              records: ids.map((id, index) => ({
                cardId: `card:${id}`,
                artifactRevisionId: brokenBinding
                  ? "unpassende-fassung"
                  : `gallery-revision-${index}`,
                artifactHash: hash(id),
                cardDefinitionId: 900 + index,
                setId: "maintenance-window",
                printingId: `fixture-printing-${index}`,
                collectorNumber: [
                  "MW-C32",
                  "MW-C33",
                  "MW-C89",
                  "MW-R33",
                  "MW-R34",
                ][index],
                specPath: `packages/cards/src/specs/maintenance-window/fixture-${index}.card-spec.ts`,
                specSHA256: hash(`spec-${index}`),
                matchesPrintedDraft: index !== 1,
                matchesStudioReference: true,
              })),
            },
      });
    });
    function galleryProject() {
      const slots = ids.map((id, index) => ({
        id,
        side: index >= 3 ? "runner" : "corp",
        cardType: types[index],
        state: "active",
        rarity: "common",
        function: "Isolierte Kartenübersicht, keine echte Designarbeit.",
        complexityTarget: "simple",
        deckIdeas: [],
      }));
      const revisions = slots.map((slot, index) => ({
        id: `gallery-revision-${index}`,
        artifactId: `card:${slot.id}`,
        hash: hash(slot.id),
        author: {
          roleId: "designer-systems",
          taskId: "fixture-only",
          sessionId: randomUUID(),
          inputHash: hash("input"),
        },
        content: {
          kind: "card",
          slotId: slot.id,
          side: slot.side,
          cardType: slot.cardType,
          characteristics: {
            installCost: null,
            rezCost: null,
            playCost: null,
            trashCost: null,
            memoryCost: null,
            advancementRequirement: null,
            agendaPoints: null,
            strength: null,
            subtypes: [],
            unique: false,
          },
          texts: {
            de: {
              title: titles[index],
              subtitle: null,
              rulesText: "Testtext.",
            },
            en: {
              title: "Fixture card",
              subtitle: null,
              rulesText: "Fixture.",
            },
          },
          designNotes: "Nur eine Browserfixture.",
        },
      }));
      return {
        project: {
          schemaVersion: 1,
          id: "gallery-ui",
          version: 1,
          setRevision: 1,
          title: { de: "Kartenübersicht", en: "Card gallery" },
          goal: "Kartenköpfe prüfen",
          phase: "cards",
          artifactHeads: Object.fromEntries(
            revisions.map((revision) => [revision.artifactId, revision.id]),
          ),
          lastCheckpointId: null,
        },
        status: "paused",
        reason: null,
        runId: f.snapshot().run!.id,
        action: "work",
        artifacts: [
          ...revisions,
          {
            id: "skeleton-fixture",
            artifactId: "set-skeleton",
            content: {
              kind: "set_skeleton",
              slots: [
                ...slots,
                { ...slots[0], id: retiredId, state: "retired" },
                ...(appendNext ? [{ ...slots[0], id: nextId }] : []),
              ],
            },
          },
        ],
        counts: { slots: appendNext ? 6 : 5, cards: 5, open: 0 },
        issues: [],
      };
    }
    await f.page.route("**/api/state", async (route) => {
      const response = await route.fetch();
      const snapshot = await response.json();
      snapshot.setProject = galleryProject();
      snapshot.basicDesignCards = [
        "awaiting_approval",
        "design_queued",
        "producing",
        "implemented",
      ].map((status, index) => ({
        setId: "gallery-ui",
        setTitle: "Kartenübersicht",
        targetId: `basic-fixture-${index}`,
        target: {
          id: `basic-fixture-${index}`,
          title: `Arbeitsidee ${index}`,
          side: "corp",
          cardType: "operation",
          seed: "Fixture",
          sourceHash: null,
        },
        orderIds: [],
        currentOrderId: "fixture-without-order",
        status,
        current: null,
        history: [],
        approval:
          index >= 2
            ? {
                versionHash: hash(`basic-${index}`),
                orderId: "fixture-without-order",
                approvedAt: "2026-12-03T12:00:00Z",
              }
            : null,
        elaboration: null,
      }));
      await route.fulfill({ response, json: snapshot });
    });
    await f.page.setViewportSize({ width: 1280, height: 900 });
    await f.page.goto(f.url + "/#cards");
    const stages = f.page.locator(".card-workflow-stage");
    await expect(stages.locator("h3")).toHaveText([
      "Im Kartenpool",
      "Entwürfe",
      "In Umsetzung",
    ]);
    await expect(stages.locator(".card-workflow-number")).toHaveText([
      "5",
      "2",
      "1",
    ]);
    await expect(
      f.page.getByText(
        /importierte Vorentwürfe|vorgeschlagene Karten|übernommen/,
      ),
    ).toHaveCount(0);
    const tiles = f.page.locator(".card-tile");
    await expect(tiles).toHaveCount(5);
    await expect(
      f.page.locator(".card-pool-set").getByRole("heading", {
        name: "Kartenübersicht",
        exact: true,
      }),
    ).toBeVisible();
    await expect(f.page.locator("#card-set")).toHaveCount(0);
    await expect(tiles.locator(".card-id")).toHaveText([
      "MW-C32",
      "MW-C33",
      "MW-C89",
      "MW-R33",
      "MW-R34",
    ]);
    await expect(tiles.nth(1).locator(".card-id")).toHaveAttribute(
      "title",
      `Interne Studio-ID: ${ids[1]}`,
    );
    await expect(
      tiles.nth(1).getByText("Studioentwurf abweichend", { exact: true }),
    ).toBeVisible();
    for (const width of [1280, 390]) {
      await f.page.setViewportSize({ width, height: 900 });
      const geometry = await tiles.evaluateAll((nodes) =>
        nodes.map((tile) => {
          const banner = tile.querySelector(".card-tile-banner")!;
          const side = banner
            .querySelector(".card-side")!
            .getBoundingClientRect();
          const box = tile.getBoundingClientRect();
          const head = banner.getBoundingClientRect();
          return {
            top: head.top - box.top,
            left: head.left - box.left,
            height: head.height,
            width: head.width,
            tileWidth: box.width,
            sideVisible: side.left >= head.left && side.right <= head.right,
          };
        }),
      );
      for (const head of geometry) {
        assert.equal(
          head.top,
          1,
          `Kopf sitzt bei ${width}px direkt am oberen Rand`,
        );
        assert.equal(head.left, 1);
        assert.equal(head.width, head.tileWidth - 2);
        assert.equal(head.height, 68);
        assert.equal(head.sideVisible, true);
      }
      assert.equal(
        await f.page.evaluate(
          "document.documentElement.scrollWidth <= window.innerWidth",
        ),
        true,
      );
    }
    await f.page.locator("#card-side").selectOption("runner");
    await expect(tiles).toHaveCount(2);
    await f.page.locator("#card-side").selectOption("all");
    await f.page.locator("#card-type").selectOption("agenda");
    await expect(tiles).toHaveCount(1);
    await f.page.locator("#card-type").selectOption("all");
    await f.page.locator("#card-search").fill("mw-r34");
    await expect(tiles.locator("h3")).toHaveText(["Neue Runnerkarte"]);
    await f.page.locator("#card-search").fill("");
    await tiles.nth(1).click();
    const dialog = f.page.getByRole("dialog");
    await expect(dialog.getByText("MW-C33", { exact: true })).toBeVisible();
    await expect(dialog.getByText(ids[1]!, { exact: true })).toBeVisible();
    await dialog
      .getByRole("button", { name: "Schließen", exact: true })
      .click();
    appendNext = true;
    await f.page.reload();
    await expect(tiles).toHaveCount(5);
    await expect(stages.locator(".card-workflow-number")).toHaveText([
      "5",
      "2",
      "1",
    ]);
    await f.page
      .getByRole("button", { name: "Entwürfe ansehen", exact: true })
      .click();
    await expect(f.page).toHaveURL(f.url + "/#design");
    await expect(
      f.page.locator("#main > .stack > .section-heading"),
    ).toContainText("Grunddesign");
    await f.page.goto(f.url + "/#cards");
    await f.page
      .getByRole("button", { name: "Umsetzung ansehen", exact: true })
      .click();
    await expect(f.page).toHaveURL(f.url + "/#production");
    await expect(
      f.page.locator("#main > .stack > .section-heading"),
    ).toContainText("Umsetzung");
    await f.page.goto(f.url + "/#setline");
    await expect(tiles.locator(".card-id")).toHaveText([
      "mw-c32",
      "mw-c33",
      "mw-c34",
      "mw-r33",
      "mw-r34",
      "mw-c36",
    ]);
    implementationFailure = true;
    await f.page.goto(f.url + "/#cards");
    await f.page.reload();
    await expect(stages.locator(".card-workflow-number")).toHaveText([
      "Nicht verfügbar",
      "2",
      "1",
    ]);
    await expect(
      f.page.getByText("Kartenquelle der Testfixture fehlt.", { exact: true }),
    ).toBeVisible();
    await expect(tiles).toHaveCount(0);
    implementationFailure = false;
    brokenBinding = true;
    await f.page.reload();
    await expect(f.page.getByText(/Die Kartenpoolzuordnung zu/)).toBeVisible();
    await expect(tiles).toHaveCount(0);
    assert.deepEqual(f.pageErrors, []);
  },
);

test(
  "Firefox zeigt frühere und neue Sets im Kartenpool und öffnet jede Karte mit ihrem eigenen Setgerüst",
  { timeout: 45000 },
  async (t) => {
    const f = await fixture(t);
    const project = (
      id: string,
      title: string,
      slotId: string,
      cardTitle: string,
    ) => {
      const slot = {
        id: slotId,
        side: "runner",
        cardType: "resource",
        state: "active",
        rarity: "common",
        function: "Isolierte Setordnungs-Fixture",
        complexityTarget: "simple",
        deckIdeas: [],
      };
      const revision = {
        id: `${id}-revision`,
        artifactId: `card:${slotId}`,
        hash: hash(slotId),
        author: {
          roleId: "coordinator",
          taskId: "fixture-only",
          sessionId: "fixture",
          inputHash: hash("input"),
        },
        content: {
          kind: "card",
          slotId,
          side: "runner",
          cardType: "resource",
          designNotes: "Keine echte Kartenproduktion.",
          characteristics: {
            installCost: null,
            rezCost: null,
            playCost: null,
            trashCost: null,
            memoryCost: null,
            advancementRequirement: null,
            agendaPoints: null,
            strength: null,
            subtypes: [],
            unique: false,
          },
          texts: {
            de: {
              title: cardTitle,
              subtitle: null,
              rulesText: "Isolierter Testtext.",
            },
            en: {
              title: cardTitle,
              subtitle: null,
              rulesText: "Isolated fixture text.",
            },
          },
        },
      };
      return {
        project: { id, title: { de: title, en: title } },
        artifacts: [
          revision,
          {
            id: `${id}-skeleton`,
            artifactId: "set-skeleton",
            content: { kind: "set_skeleton", slots: [slot] },
          },
        ] as const,
      };
    };
    const old = project(
      "old-set",
      "Abgeschlossenes Set",
      "old-r01",
      "Alte Karte",
    );
    const next = project("new-set", "Neues Set", "new-r01", "Neue Karte");
    await f.page.route("**/api/state", async (route) => {
      const response = await route.fetch();
      const snapshot = await response.json();
      snapshot.setProject = {
        ...next,
        status: "paused",
        reason: null,
        runId: snapshot.run.id,
        counts: { slots: 1, cards: 1, open: 0 },
        issues: [],
      };
      await route.fulfill({ response, json: snapshot });
    });
    await f.page.route("**/api/card-implementations", (route) =>
      route.fulfill({
        json: {
          schemaVersion: "netgrid.set-design-normal-implementations.v2",
          sets: [next, old],
          records: [old, next].map((set, index) => {
            const card = set.artifacts[0]!;
            return {
              cardId: card.artifactId,
              artifactRevisionId: card.id,
              artifactHash: card.hash,
              cardDefinitionId: 900 + index,
              setId: index ? "after-hours" : "maintenance-window",
              printingId: `multi-set-printing-${index}`,
              collectorNumber: index ? "N-22" : "A-77",
              specPath: `packages/cards/src/specs/fixture-${index}.card-spec.ts`,
              specSHA256: hash(`spec-${index}`),
              matchesPrintedDraft: true,
              matchesStudioReference: true,
            };
          }),
        },
      }),
    );
    await f.page.goto(f.url + "/#cards");
    const tiles = f.page.locator(".card-tile");
    await expect(tiles).toHaveCount(2);
    await expect(f.page.locator(".card-pool-set")).toHaveCount(2);
    await expect(
      f.page.getByRole("heading", { name: "Abgeschlossenes Set", exact: true }),
    ).toBeVisible();
    await f.page.locator("#card-set").selectOption("old-set");
    await expect(tiles).toHaveCount(1);
    await expect(tiles.locator(".card-id")).toHaveText("A-77");
    await tiles.click();
    const dialog = f.page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", {
        name: "Alte Karte",
        exact: true,
        level: 2,
      }),
    ).toBeVisible();
    await expect(dialog.getByText("old-r01", { exact: true })).toBeVisible();
    await expect(dialog.getByText("A-77", { exact: true })).toBeVisible();
    await dialog
      .getByRole("button", { name: "Schließen", exact: true })
      .click();
    await f.page.locator("#card-set").selectOption("new-set");
    await expect(tiles.locator(".card-id")).toHaveText("N-22");
    await f.page.reload();
    await expect(tiles).toHaveCount(2);
    assert.deepEqual(f.pageErrors, []);
  },
);

test("Prüfungen zählen Empfehlungen separat und übernehmen erst nach Bestätigung", async (t) => {
  const f = await fixture(t, true);
  const state = f.snapshot();
  const project = state.basicDesignOrders[0]!.set;
  const setId = "maintenance-window";
  const run = state.run!;
  const task = state.tasks[0]!;
  run.status = "review_ready";
  run.assessment = {
    mode: "main",
    main: "abcdef0123",
    setId,
    title: project.title,
    edition: "test",
    count: 1,
    objective: "Prüfen",
  };
  task.roleId = "coordinator";
  task.status = "accepted";
  const category = "Wirtschaft und Preis";
  task.result = {
    summary: "Preise prüfen",
    findings: [
      {
        category,
        severity: "major",
        observation: "MW-C16/MW-R04 kosten zusammen 3 Credits.",
        recommendation:
          "MW-C16 prüfen. MW-R04s Effekt bleibt. MW-C160 ist unbekannt.",
        evidence:
          "MW-C16 (card:mw-c16) und card:definition-19. MW-R0400, 166, MW-C16xyz.",
      },
    ],
    verdict: "revise",
    reviewDecisions: [],
    proposal: null,
    localizations: null,
    nextStep: "Prüfen",
  };
  const row = {
    id: "review",
    taskId: task.id,
    runId: run.id,
    setId,
    index: 0,
    category,
    status: "open" as const,
  };
  state.recommendations = [row];
  await f.page.route("**/api/state", (route) =>
    route.fulfill({
      json: {
        ...state,
        catalogEnabled: true,
        designSets: [project],
        reviewProjects: { [project.id]: setId },
        canReview: true,
      },
    }),
  );
  let lookups = 0;
  await f.page.route("**/api/catalog?*", (route) => {
    const query = new URL(route.request().url()).searchParams;
    if (query.has("references")) {
      lookups++;
      assert.equal(query.get("mode"), run.assessment!.edition);
      assert.ok(
        query.get("references")!.split(",").includes("card:definition-19"),
      );
      return route.fulfill({
        json: {
          digest: run.assessment!.edition,
          cards: [
            {
              setId,
              id: "card:mw-c16",
              title: "Früheres Rack",
              definitionId: 657,
              number: "MW-C16",
              facts: {
                rules: "Beziehe zwei Credits.",
                rulesEn: "Gain two credits.",
              },
            },
            {
              setId,
              id: "card:mw-r04",
              title: "Rückweg",
              number: "MW-R04",
              facts: { rules: "Ziehe eine Karte." },
            },
            {
              setId: "classic",
              id: "card:definition-19",
              title: "Wirbel",
              number: "C015",
              facts: { rules: "Kehre zurück." },
            },
            {
              setId: "originalset-v1",
              id: "card:definition-110",
              title: "Vorabzugang",
              number: "110",
              facts: { rules: "Beispiel." },
            },
          ],
        },
      });
    }
    return route.fulfill({
      json: {
        sets: [{ id: setId, title: project.title, count: 1 }],
        cards: [{ number: "MW-C16", title: "Aktuelle Karte" }],
        main: "abcdef0123",
        digest: "edition",
      },
    });
  });
  await f.page.route("**/api/design-options", (route) =>
    route.fulfill({
      json: [
        {
          id: project.id,
          edition: "current",
          targets: [
            {
              id: "card:mw-r04",
              title: "Rückweg",
              number: "MW-R04",
              cardType: "asset",
            },
            {
              id: "card:mw-c16",
              title: "Aktuelle Karte",
              number: "MW-C16",
              cardType: "asset",
            },
          ],
        },
      ],
    }),
  );
  const posts: unknown[] = [];
  await f.page.route("**/api/commands", (route) => {
    const { command, payload } = route.request().postDataJSON();
    posts.push({ command, payload });
    if (command === "decide_recommendation")
      state.recommendations = [{ ...row, status: payload.status }];
    return route.fulfill({ json: { ok: true, revision: ++state.revision } });
  });
  const page = f.page;
  await page.goto(f.url + "/#reviews");
  const count = page.locator("#nav-review-count");
  await expect(count).toHaveText("1 offen");
  const heading = page.getByText(category, { exact: true });
  assert.equal(lookups, 0);
  await heading.click();
  const rack = page.getByRole("button", {
    name: "Früheres Rack (MW-C16)",
    exact: true,
  });
  await expect(page.locator(".review-rule-text")).toHaveText([
    "Beziehe zwei Credits.",
    "Ziehe eine Karte.",
    "Kehre zurück.",
  ]);
  await expect(rack).toHaveCount(3);
  await expect(
    page
      .locator(".review-rule")
      .getByRole("button", { name: "Rückweg (MW-R04)", exact: true }),
  ).toBeVisible();
  await expect(page.locator("#main")).toContainText("MW-C160 ist unbekannt.");
  await expect(
    page.getByRole("button", { name: "MW-R04s (Rückweg)" }),
  ).toBeVisible();
  await rack.first().click();
  const preview = page.getByRole("dialog");
  await expect(preview).toContainText("Beziehe zwei Credits.");
  await preview.getByText("Englischer Regeltext").click();
  await expect(
    preview.getByText("Gain two credits.", { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByText("Belege", { exact: true }).click();
  await expect(rack).toHaveCount(4);
  await expect(
    page.locator(".review-rule").getByRole("button", { name: "Wirbel (C015)" }),
  ).toBeVisible();
  await expect(page.locator("#main")).toContainText(
    "MW-R0400, 166, MW-C16xyz.",
  );
  assert.equal(lookups, 1);
  const transfer = page.getByRole("button", {
    name: "Änderung ausarbeiten",
  });
  await expect(
    page.getByRole("button", { name: "Zur Umsetzung freigeben" }),
  ).toBeDisabled();
  await transfer.click();
  await expect(page.locator("#basic-design-directives")).toHaveValue(
    /MW-C16 prüfen/,
  );
  await expect(page.locator(".basic-selection-row input:checked")).toHaveCount(
    0,
  );
  await expect(page.getByText(/Keine eindeutige Vorauswahl/)).toBeVisible();
  await page
    .getByRole("button", { name: "Schließen", exact: true })
    .last()
    .click();
  assert.deepEqual(posts, []);
  await page
    .getByRole("button", { name: "Zurückstellen", exact: true })
    .click();
  await expect(count).toHaveText("0 offen");
  await page.locator("#review-status").selectOption("deferred");
  await heading.click();
  await page.getByRole("button", { name: "Wieder öffnen" }).click();
  await expect(count).toHaveText("1 offen");
  await page.locator("#review-status").selectOption("open");
  let imageLoads = 0;
  await page.route("**/api/review-card/**", (route) => {
    imageLoads++;
    assert.equal(
      new URL(route.request().url()).pathname,
      "/api/review-card/test/657.webp",
    );
    return route.fulfill({ status: 404 });
  });
  const edited = {
    category: "„Früheres Rack“ ist im Vergleich mit „Rückweg“ zu günstig",
    affectedCards:
      "Früheres Rack (MW-C16), Rückweg (MW-R04) und Vorabzugang (110)",
    observation: "Die beiden Karten kosten zusammen drei Credits.",
    evidence: "Sie lassen sich früh spielen. Vergleichswert (110).",
    comparison: "Wirbel (C015) kostet zwei Credits weniger.",
    options: [
      "Den Preis für „Früheres Rack“ erhöhen.",
      "Den Ertrag begrenzen.",
      "Den Preis beibehalten.",
    ],
    recommendation: "Teste beide im ersten Zug.",
  };
  Object.assign(row, { edited });
  state.recommendations = [row];
  await page.reload();
  await page.getByText(edited.category, { exact: true }).click();
  await expect(page.locator(".review-section h4")).toHaveText([
    "Einschätzung",
    "Begründung",
    "Vergleich",
    "Möglichkeiten",
    "Empfehlung",
    "Betroffene Karten",
  ]);
  await expect(page.locator(".review-section ol li")).toHaveText(
    edited.options,
  );
  await expect(
    page
      .locator(".review-section")
      .nth(2)
      .getByRole("button", { name: "Wirbel (C015)" }),
  ).toBeVisible();
  const rules = page.locator(".review-rule");
  await expect(rules.locator(".review-rule-text")).toHaveText([
    "Beziehe zwei Credits.",
    "Ziehe eine Karte.",
    "Beispiel.",
    "Kehre zurück.",
  ]);
  await expect(rules.first()).toBeVisible();
  assert.equal(imageLoads, 0);
  await rules
    .first()
    .getByRole("button", { name: "Früheres Rack (MW-C16)" })
    .click();
  await expect(preview).toContainText("Das deutsche Kartenbild konnte");
  await expect(preview).toContainText("Beziehe zwei Credits.");
  assert.equal(imageLoads, 1);
  await page.keyboard.press("Escape");
  await expect(page.getByText(edited.evidence, { exact: true })).toBeVisible();
  await page.getByText("Ursprünglicher Befund", { exact: true }).click();
  await expect(page.getByText(/MW-C160 ist unbekannt/)).toBeVisible();
  await transfer.click();
  const selected = page.locator(".basic-selection-row input:checked");
  await expect(selected).toHaveCount(1);
  await expect(page.locator(".basic-selection-row").first()).toContainText(
    "Aktuelle Karte",
  );
  await expect(
    page.locator(".basic-selection-row").first().locator("input"),
  ).toBeChecked();
  const directives = page.locator("#basic-design-directives");
  await expect(directives).toHaveValue(
    /Bevorzugte Variante\nDen Preis für „Früheres Rack“ erhöhen/,
  );
  await directives.fill((await directives.inputValue()) + "\nEigener Hinweis");
  await page.locator("#basic-design-card-search").fill("mw-c16");
  await page
    .getByRole("button", { name: "Überarbeitung starten", exact: true })
    .click();
  await expect(page.locator("#page-title")).toHaveText("Grunddesign");
  assert.deepEqual(posts.at(-1), {
    command: "start_basic_design",
    payload: {
      setId: project.id,
      edition: "current",
      recommendationId: row.id,
      selection: { kind: "cards", targetIds: ["card:mw-c16"] },
      directives:
        [
          edited.category,
          "Bevorzugte Variante\n" + edited.options[0],
          edited.recommendation,
          edited.observation,
          "In der Prüfung genannte Karten\n" + edited.affectedCards,
        ].join("\n\n") + "\nEigener Hinweis",
    },
  });
  // A completed revision stays linked to its recommendation. The comparison
  // must show the source bound at order start, not the older review edition.
  const order = state.basicDesignOrders[0]!;
  const record = state.basicDesignCards[0]!;
  const id = "card:mw-c16";
  const target = {
    ...record.target,
    id,
    title: "Aktuelle Karte",
    sourceHash: "bound",
    seed: JSON.stringify({
      id,
      setId,
      digest: "bound",
      title: "Aktuelle Karte",
      facts: {
        rules: "Beziehe drei Credits.",
        characteristics: { numeric: { rezCost: 1 } },
      },
    }),
  };
  order.scope = {
    selector: { kind: "cards", targetIds: [id] },
    targets: [target],
    targetIds: [id],
  };
  order.linkedTargetIds = [id];
  order.status = "awaiting_approval";
  order.edition = "current";
  order.editionSet = setId;
  record.targetId = id;
  record.target = target;
  record.orderIds = [order.id];
  record.currentOrderId = order.id;
  record.status = order.status;
  record.current = {
    hash: hash("revision"),
    number: 2,
    orderId: order.id,
    iteration: 1,
    at: new Date().toISOString(),
    reason: "Preisänderung",
    sketch: {
      targetId: id,
      side: "corp",
      cardType: "asset",
      workingTitle: "Neues Rack",
      effect: "Einnahmen",
      proposedRulesText: "Beziehe vier Credits.",
      workingValues: "Rezkosten 2",
      function: "Aufbau",
      strengths: "Einfach",
      weaknesses: "Kosten",
    },
  };
  state.basicDesignCards = [record];
  const otherFinding = {
    ...edited,
    category: "„Rückweg“ kostet zu viel",
    options: [],
  };
  Object.assign(row, { edited: otherFinding });
  state.recommendations = [row];
  await page.goto(f.url + "/#reviews");
  await page.reload();
  await page.getByText(otherFinding.category, { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Zur Umsetzung freigeben" }),
  ).toBeDisabled();

  // A quoted replacement identifies the affected texts even if the
  // recommendation itself does not name any cards.
  Object.assign(row, {
    edited: {
      ...edited,
      category: "Englischen Text überarbeiten",
      options: [],
      observation: "„Gain two credits“ durch „Gain 2 credits“ ersetzen.",
    },
  });
  await page.reload();
  await page.getByText("Englischen Text überarbeiten", { exact: true }).click();
  await transfer.click();
  await expect(selected).toHaveCount(1);
  await expect(
    page.locator(".basic-selection-row:has(input:checked)"),
  ).toContainText("Aktuelle Karte");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Zur Umsetzung freigeben" }).click();
  await page.locator("#review-draft").selectOption("0");
  await expect(page.locator("dialog .basic-revision")).toContainText(
    "Beziehe drei Credits.",
  );
  await page.keyboard.press("Escape");
  Object.assign(row, { edited });
  state.recommendations = [{ ...row, status: "design", orderId: order.id }];
  await page.reload();
  await page.locator("#review-status").selectOption("design");
  await page.getByText(edited.category, { exact: true }).click();
  await page
    .getByRole("button", { name: "Änderung prüfen · Neues Rack" })
    .click();
  const comparison = page.locator(".basic-revision");
  await expect(comparison).toBeVisible();
  await expect(comparison).toContainText("Vorher · Aktuelle Karte");
  await expect(comparison).toContainText("Rez 1");
  await expect(comparison).toContainText("Beziehe drei Credits.");
  await expect(comparison).toContainText("Entwurf · Neues Rack");
  await expect(comparison).toContainText("Rezkosten 2");
  await expect(comparison).toContainText("Beziehe vier Credits.");
  assert.equal(
    await comparison.evaluate((node) => node.scrollWidth <= node.clientWidth),
    true,
  );
  assert.equal(posts.length, 3);
  await page
    .locator(".basic-card-release")
    .getByRole("button", { name: "Zur Umsetzung freigeben" })
    .click();
  await expect
    .poll(() => posts.at(-1))
    .toEqual({
      command: "approve_basic_design_card",
      payload: {
        setId: project.id,
        targetId: id,
        versionHash: record.current.hash,
        note: "",
      },
    });
  assert.deepEqual(f.pageErrors, []);
});
