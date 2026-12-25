import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Command } from "./contracts.ts";
import { StudioController } from "./controller.ts";
import { ensure, StudioError } from "./validation.ts";
import {
  artworkBytes,
  artworkCatalog,
  externalCardEvidence,
} from "./art-assets.ts";
import { hash } from "./sources.ts";
import { studioCardPool } from "./card-pool.ts";
import { cardPreviewBytes, cardPreviewCatalog } from "./card-preview-assets.ts";
import {
  studioAssetWorkspace,
  studioOutputDirectory,
  studioPreviewPath,
} from "./asset-workspace.ts";
import {
  createStudioNetworkAccess,
  type StudioNetworkAccess,
} from "./network-access.ts";

export function createStudioServer(
  controller: StudioController,
  webDirectory: string,
  port: number,
  options: {
    artDirectory?: string;
    cardPreviewDirectory?: string;
    evidenceFile?: string;
    network?: StudioNetworkAccess;
  } = {},
) {
  const artDirectory =
    options.artDirectory ??
    path.join(
      controller.store.bundle.repository,
      "docs/ui-designsets/maintenance-window-studio/art",
    );
  const selectedArt = () => ({
    workspace: studioAssetWorkspace(controller.store.bundle.repository),
    repository: controller.store.bundle.repository,
  });
  const evidenceFile =
    options.evidenceFile ??
    path.join(controller.store.dataDirectory, "external-card-evidence.json");
  const network = options.network ?? createStudioNetworkAccess(port);
  // Resolve the explicitly chosen workspace path at the request boundary.
  // Package mode is read-only and cannot silently display yesterday's Git preview.
  const cardPreviewDirectory = () =>
    studioOutputDirectory(
      studioAssetWorkspace(controller.store.bundle.repository),
      studioPreviewPath,
      path.join(controller.store.dataDirectory, "card-previews"),
      options.cardPreviewDirectory,
    );
  const sessions = new Map<string, string>();
  const clients = new Set<ServerResponse>();
  let lastRevision = -1;
  const changed = (confirmedRevision?: number) => {
    if (controller.store.closed || !clients.size) return;
    if (controller.fatal) {
      const error = {
        code: "CONTROLLER_UNHEALTHY",
        message: controller.fatal.message,
      };
      for (const client of clients)
        client.write(`event: change\ndata: ${JSON.stringify({ error })}\n\n`);
      return;
    }
    const revision =
      confirmedRevision ?? controller.store.executionState().revision;
    if (revision === lastRevision) return;
    lastRevision = revision;
    for (const client of clients)
      client.write(`event: change\ndata: ${JSON.stringify({ revision })}\n\n`);
  };
  controller.onChange = changed;
  controller.onActivity = (taskId, message) => {
    for (const client of clients)
      client.write(
        "event: activity\ndata: " +
          JSON.stringify({ taskId, message, at: controller.store.iso() }) +
          "\n\n",
      );
  };
  function json(response: ServerResponse, status: number, body: unknown): void {
    response.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
    });
    response.end(JSON.stringify(body));
  }
  function csrf(request: IncomingMessage): string | undefined {
    const cookie = request.headers.cookie
      ?.split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith("studio_session="))
      ?.slice("studio_session=".length);
    return cookie ? sessions.get(cookie) : undefined;
  }
  async function body(request: IncomingMessage): Promise<unknown> {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of request) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.length;
      ensure(
        size <= 40000,
        "BODY_TOO_LARGE",
        "Anfrage überschreitet 40 KB.",
        413,
      );
      chunks.push(buffer);
    }
    try {
      return JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
      );
    } catch {
      throw new StudioError(
        "INVALID_JSON",
        "Anfrage enthält kein gültiges UTF-8-JSON.",
      );
    }
  }
  const server = createServer((request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    void (async () => {
      ensure(
        network.allowedPeer(request.socket.remoteAddress ?? ""),
        "LOCAL_ONLY",
        "Studiozugriff ist nur lokal oder aus dem ausdrücklich freigegebenen Heimnetz möglich.",
        403,
      );
      ensure(
        network.allowedHost(request.headers.host ?? ""),
        "INVALID_HOST",
        "Unzulässiger Hostname.",
        403,
      );
      const origin = `http://${request.headers.host}`;
      ensure(
        !request.headers.origin || request.headers.origin === origin,
        "INVALID_ORIGIN",
        "Fremder Browserursprung ist nicht erlaubt.",
        403,
      );
      ensure(
        request.headers["sec-fetch-site"] !== "cross-site",
        "CROSS_SITE_REQUEST",
        "Websiteübergreifende Anfrage abgewiesen.",
        403,
      );
      const url = new URL(request.url ?? "/", origin);
      if (url.pathname === "/api/session" && request.method === "GET") {
        let token = csrf(request);
        if (!token) {
          const id = randomBytes(32).toString("hex");
          token = randomBytes(32).toString("hex");
          sessions.set(id, token);
          response.setHeader(
            "Set-Cookie",
            `studio_session=${id}; HttpOnly; SameSite=Strict; Path=/`,
          );
        }
        json(response, 200, { csrfToken: token });
        return;
      }
      if (url.pathname.startsWith("/api/")) {
        const token = csrf(request);
        ensure(
          token,
          "NO_SESSION",
          "Lokale Sitzung fehlt. Seite neu öffnen.",
          401,
        );
        if (url.pathname === "/api/archive" && request.method === "GET") {
          json(
            response,
            200,
            controller.store.archive(
              url.searchParams.get("kind"),
              Number(url.searchParams.get("page")),
            ),
          );
          return;
        }
        if (
          url.pathname === "/api/design-options" &&
          request.method === "GET"
        ) {
          json(response, 200, controller.store.designOptions());
          return;
        }
        if (
          url.pathname.startsWith("/api/review-card/") &&
          (request.method === "GET" || request.method === "HEAD")
        ) {
          const match =
            /^\/api\/review-card\/([a-f0-9]{64})\/([1-9]\d{0,8})\.webp$/.exec(
              url.pathname,
            );
          ensure(
            match && !url.search,
            "INVALID_REVIEW_CARD",
            "Prüfstand und Kartennummer erforderlich.",
            400,
          );
          const store = controller.store;
          ensure(
            store.editions,
            "CARD_CATALOG_UNAVAILABLE",
            "Kein Kartenregister eingerichtet.",
            409,
          );
          const bytes = store.editions.germanCardImage(
            store.catalog(match[1]!),
            Number(match[2]),
          );
          response.writeHead(200, {
            "Content-Type": "image/webp",
            "Content-Length": bytes.length,
            "Cache-Control": "private, max-age=31536000, immutable",
          });
          response.end(request.method === "HEAD" ? undefined : bytes);
          return;
        }
        if (url.pathname === "/api/catalog" && request.method === "GET") {
          const edition = controller.store.catalog(
            url.searchParams.get("mode") ?? "main",
          );
          const setId = url.searchParams.get("set");
          const { cards, sets, ...info } = edition;
          const references = url.searchParams.get("references");
          if (references !== null) {
            const keys = new Set(references.split(","));
            json(response, 200, {
              digest: edition.digest,
              cards: cards.filter(
                (card) =>
                  keys.has(card.id) || (card.number && keys.has(card.number)),
              ),
            });
            return;
          }
          json(response, 200, {
            ...info,
            sets: sets.map((set) => ({
              ...set,
              count: cards.filter((c) => c.setId === set.id).length,
            })),
            cards: cards.filter((card) => card.setId === setId),
          });
          return;
        }
        if (url.pathname === "/api/state" && request.method === "GET") {
          ensure(
            !controller.fatal,
            "CONTROLLER_UNHEALTHY",
            controller.fatal?.message ?? "Controller gestört.",
            503,
          );
          json(
            response,
            200,
            request.headers["x-studio-view"] === "workspace"
              ? controller.store.workspace()
              : controller.store.snapshot(),
          );
          return;
        }
        if (url.pathname === "/api/artworks" && request.method === "GET") {
          json(response, 200, artworkCatalog(artDirectory, selectedArt()));
          return;
        }
        if (url.pathname === "/api/card-previews" && request.method === "GET") {
          ensure(
            !url.search,
            "CARD_PREVIEW_ROUTE_INVALID",
            "Kartenproben werden aus dem bestehenden Probenverzeichnis gelesen.",
            400,
          );
          json(response, 200, cardPreviewCatalog(cardPreviewDirectory()));
          return;
        }
        if (url.pathname === "/api/card-evidence" && request.method === "GET") {
          ensure(
            !url.search,
            "INVALID_EVIDENCE_QUERY",
            "Kartennachweise besitzen keine frei wählbaren Dateiquellen.",
            400,
          );
          json(
            response,
            200,
            externalCardEvidence(
              evidenceFile,
              controller.store.bundle.repository,
              (id) => controller.store.projects.getArtifactRevision(id),
            ),
          );
          return;
        }
        if (
          url.pathname === "/api/card-implementations" &&
          request.method === "GET"
        ) {
          ensure(
            !url.search,
            "INVALID_IMPLEMENTATION_QUERY",
            "Normale Karten werden ausschließlich aus dem Projektquellstand gelesen.",
            400,
          );
          json(
            response,
            200,
            studioCardPool(
              controller.store.bundle.repository,
              controller.store.projects.catalog(),
            ),
          );
          return;
        }
        if (
          url.pathname === "/api/card-proposals" &&
          request.method === "GET"
        ) {
          ensure(
            !url.search,
            "INVALID_PROPOSAL_QUERY",
            "Vorschläge werden ausschließlich aus der aktuellen Runde gelesen.",
            400,
          );
          const snapshot = controller.store.snapshot();
          const project = snapshot.setProject;
          const proposals = [];
          if (project)
            for (const task of snapshot.tasks) {
              if (
                task.workflow?.projectId !== project.project.id ||
                task.runId !== project.runId ||
                task.workflow.kind !== "design" ||
                !["submitted", "accepted"].includes(task.status)
              )
                continue;
              const ids = task.workflow.proposedRevisionIds;
              ensure(
                ids.length > 0 &&
                  ids.length <= 3 &&
                  new Set(ids).size === ids.length,
                "PROPOSAL_EVIDENCE_INVALID",
                "Vorgelegter Entwurf hat keine eindeutigen gespeicherten Fassungen.",
                422,
              );
              const targets = [];
              for (const id of ids) {
                const revision =
                  controller.store.projects.getArtifactRevision(id);
                ensure(
                  revision.projectId === project.project.id &&
                    revision.content.kind === "card" &&
                    revision.artifactId === `card:${revision.content.slotId}` &&
                    revision.author.taskId === task.id &&
                    revision.author.inputHash === task.inputHash &&
                    revision.author.sessionId === task.sessionId &&
                    revision.author.roleId === task.roleId,
                  "PROPOSAL_EVIDENCE_INVALID",
                  "Gespeicherter Entwurf gehört nicht zum aktuellen gebundenen Autorenauftrag.",
                  422,
                );
                targets.push(revision.artifactId);
                proposals.push({ taskId: task.id, revision });
              }
              ensure(
                new Set(targets).size === targets.length &&
                  JSON.stringify(targets.sort()) ===
                    JSON.stringify([...task.workflow.targetIds].sort()),
                "PROPOSAL_EVIDENCE_INVALID",
                "Vorgelegte Entwürfe decken die gebundenen Slotziele nicht exakt ab.",
                422,
              );
            }
          const skeleton = project?.artifacts.find(
            (revision) => revision.content.kind === "set_skeleton",
          )?.content;
          const slotHashes = Object.fromEntries(
            skeleton?.kind === "set_skeleton"
              ? skeleton.slots
                  .filter((slot) => slot.state === "active")
                  .map((slot) => [
                    `card:${slot.id}`,
                    hash(JSON.stringify(slot)),
                  ])
              : [],
          );
          json(response, 200, {
            projectId: project?.project.id ?? null,
            runId: project?.runId ?? null,
            setRevision: project?.project.setRevision ?? null,
            slotHashes,
            reviewTasks: project
              ? controller.store.projectCardReviews(project.project.id)
              : [],
            proposals,
          });
          return;
        }
        if (
          url.pathname.startsWith("/api/card-previews/") &&
          (request.method === "GET" || request.method === "HEAD")
        ) {
          const match =
            /^\/api\/card-previews\/([a-z0-9][a-z0-9-]{0,154}-(?:de|en))\/([0-9a-f]{64})\.png$/.exec(
              url.pathname,
            );
          ensure(
            match && !url.search,
            "CARD_PREVIEW_ROUTE_INVALID",
            "Vollständige gebundene Kartenprobenadresse erforderlich.",
            400,
          );
          const bytes = cardPreviewBytes(
            cardPreviewDirectory(),
            match[1]!,
            match[2]!,
          );
          response.writeHead(200, {
            "Content-Type": "image/png",
            "Content-Length": bytes.length,
            "Cache-Control": "private, max-age=31536000, immutable",
          });
          response.end(request.method === "HEAD" ? undefined : bytes);
          return;
        }
        if (
          url.pathname.startsWith("/api/artworks/") &&
          (request.method === "GET" || request.method === "HEAD")
        ) {
          const match =
            /^\/api\/artworks\/([a-z0-9-]+)\/([0-9a-f]{64})\.png$/.exec(
              url.pathname,
            );
          ensure(
            match && !url.search,
            "ART_ROUTE_INVALID",
            "Vollständige manifestgebundene Bildadresse erforderlich.",
            400,
          );
          const bytes = artworkBytes(
            artDirectory,
            match[1]!,
            match[2]!,
            selectedArt(),
          );
          response.writeHead(200, {
            "Content-Type": "image/png",
            "Content-Length": bytes.length,
            "Cache-Control": "private, max-age=31536000, immutable",
          });
          response.end(request.method === "HEAD" ? undefined : bytes);
          return;
        }
        if (url.pathname.startsWith("/api/runs/") && request.method === "GET") {
          const runId = url.pathname.slice("/api/runs/".length);
          ensure(
            /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(runId),
            "INVALID_RUN_ID",
            "Gültige Laufkennung erforderlich.",
          );
          json(response, 200, controller.store.runDetail(runId));
          return;
        }
        if (url.pathname === "/api/events" && request.method === "GET") {
          response.writeHead(200, {
            "Content-Type": "text/event-stream; charset=utf-8",
            Connection: "keep-alive",
          });
          response.write(
            `event: change\ndata: ${JSON.stringify({ revision: controller.store.executionState().revision })}\n\n`,
          );
          clients.add(response);
          const heartbeat = setInterval(
            () => response.write(": heartbeat\n\n"),
            10000,
          );
          request.on("close", () => {
            clearInterval(heartbeat);
            clients.delete(response);
          });
          return;
        }
        if (url.pathname === "/api/commands" && request.method === "POST") {
          const supplied = request.headers["x-csrf-token"];
          ensure(
            typeof supplied === "string" &&
              /^[0-9a-f]{64}$/.test(supplied) &&
              timingSafeEqual(Buffer.from(supplied), Buffer.from(token)),
            "INVALID_CSRF",
            "Sicherheitskennung fehlt oder ist ungültig.",
            403,
          );
          ensure(
            request.headers["content-type"]?.split(";")[0] ===
              "application/json",
            "INVALID_CONTENT_TYPE",
            "application/json erforderlich.",
            415,
          );
          ensure(
            !controller.fatal,
            "CONTROLLER_UNHEALTHY",
            "Controller ist gestört; Diagnose prüfen und kontrolliert neu starten.",
            503,
          );
          const input = (await body(request)) as Command;
          const { replayed, ...result } = controller.store.commandResult(input);
          json(response, 200, {
            ok: true,
            ...result,
            ...(input.command === "approve_basic_design_card" && replayed
              ? { replayed }
              : {}),
          });
          if (!replayed) changed(result.revision);
          return;
        }
        throw new StudioError(
          "NOT_FOUND",
          "API-Pfad oder Methode nicht vorhanden.",
          404,
        );
      }
      ensure(
        request.method === "GET" || request.method === "HEAD",
        "METHOD_NOT_ALLOWED",
        "Methode nicht erlaubt.",
        405,
      );
      if (url.pathname === "/favicon.ico") {
        response.writeHead(204);
        response.end();
        return;
      }
      const staticFiles: Record<string, [string, string]> = {
        "/": ["index.html", "text/html; charset=utf-8"],
        "/index.html": ["index.html", "text/html; charset=utf-8"],
        "/card-resources.js": [
          "card-resources.js",
          "text/javascript; charset=utf-8",
        ],
        "/task-dialogs.js": [
          "task-dialogs.js",
          "text/javascript; charset=utf-8",
        ],
        "/card-views.js": ["card-views.js", "text/javascript; charset=utf-8"],
        "/activity-views.js": [
          "activity-views.js",
          "text/javascript; charset=utf-8",
        ],
        "/catalog.js": ["catalog.js", "text/javascript; charset=utf-8"],
        "/app.js": ["app.js", "text/javascript; charset=utf-8"],
        "/production-panel.js": [
          "production-panel.js",
          "text/javascript; charset=utf-8",
        ],
        "/basic-design.js": [
          "basic-design.js",
          "text/javascript; charset=utf-8",
        ],
        "/styles.css": ["styles.css", "text/css; charset=utf-8"],
      };
      const file = staticFiles[url.pathname];
      ensure(file, "NOT_FOUND", "Seite nicht vorhanden.", 404);
      response.writeHead(200, { "Content-Type": file[1] });
      response.end(
        request.method === "HEAD"
          ? undefined
          : readFileSync(path.join(webDirectory, file[0])),
      );
    })().catch((error) => {
      if (response.headersSent) {
        response.destroy(error instanceof Error ? error : undefined);
        return;
      }
      const failure =
        error instanceof StudioError
          ? error
          : new StudioError(
              "INTERNAL_ERROR",
              error instanceof Error ? error.message : String(error),
              500,
            );
      json(response, failure.status, {
        error: { code: failure.code, message: failure.message },
      });
    });
  });
  return {
    server,
    changed,
    closeClients: () => {
      for (const client of clients) client.end();
      clients.clear();
    },
  };
}
