import path from "node:path";
import { readAuthoringCatalog } from "./authoring-sources.ts";
import type { CardProduction } from "./production-contract.ts";
import { ensure } from "./validation.ts";

export const studioApplicationPath = "studio/app";

export function resolveStudioPaths(
  repository: string,
  options: {
    studioRoot?: string;
    database?: string;
    workspaceRoot?: string;
  } = {},
) {
  const root = path.resolve(
    options.studioRoot ?? path.join(repository, "studio"),
  );
  const database = path.resolve(
    options.database ?? path.join(root, "data/studio.sqlite"),
  );
  return {
    root,
    database,
    dataDirectory: path.dirname(database),
    cacheDirectory: path.join(root, "cache"),
    logDirectory: path.join(root, "logs"),
    workspaceRoot: path.resolve(
      options.workspaceRoot ?? path.join(root, "cache/worktrees"),
    ),
  };
}

/** Rendering sources belong to the explicitly selected project checkout. */
export function sourceStudioPackageDirectory(repository: string): string {
  const renderer = readAuthoringCatalog(repository).rendering.renderer;
  ensure(
    path.posix.basename(path.posix.dirname(renderer)) === "scripts",
    "STUDIO_SOURCE_PACKAGE_MISSING",
    "Der gebundene Renderer benötigt ein ausdrückliches Studio-Quellpaket.",
    422,
  );
  return path.posix.dirname(path.posix.dirname(renderer));
}

export function productionJobDirectory(
  production: Pick<CardProduction, "jobDirectory">,
): string {
  ensure(
    typeof production.jobDirectory === "string" &&
      path.isAbsolute(production.jobDirectory),
    "PRODUCTION_JOB_DIRECTORY_MISSING",
    "Der Produktionsauftrag benötigt sein dauerhaftes Auftragsverzeichnis.",
    409,
  );
  return production.jobDirectory;
}
