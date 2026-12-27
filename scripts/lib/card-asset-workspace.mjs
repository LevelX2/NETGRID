import { isAssetPublicationHeader } from "./card-asset-publication-contract.mjs";
import { createHash, randomUUID } from "node:crypto";
import {
  existsSync,
  lstatSync,
  realpathSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  renameSync,
  unlinkSync,
} from "node:fs";
import path from "node:path";

export const workspaceConfigPath = "output/card-asset-workspace.json";
export const workspaceDraftPath = "output/card-asset-draft";
const schema = "netgrid-card-asset-workspace-v1";
const digest = /^[a-f0-9]{64}$/;
const basisRef = /^[a-f0-9]{40}$/;
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
function fail(code, detail = "") {
  throw Error("CARD_ASSET_WORKSPACE_" + code + (detail ? ":" + detail : ""));
}
function canonicalRelative(rel) {
  return (
    typeof rel === "string" &&
    !rel.includes("\\") &&
    !rel.includes(":") &&
    !rel.startsWith("/") &&
    path.posix.normalize(rel) === rel &&
    rel
      .split("/")
      .every((p) => !!p && p !== "." && p !== ".." && !/[\x00-\x1f]/.test(p))
  );
}
function within(root, file) {
  const rel = path.relative(root, file);
  return (
    rel === "" ||
    (!path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + path.sep))
  );
}
function pathIn(root, rel) {
  if (!canonicalRelative(rel)) fail("PATH", String(rel));
  const result = path.resolve(root, rel);
  if (!within(root, result) || result === root) fail("PATH", rel);
  return result;
}
// Validate every existing component. Missing descendants are acceptable only
// when returning a write destination; a redirected parent is never acceptable.
function checkPath(file, { missing = false, directory = false } = {}) {
  const resolved = path.resolve(file),
    parent = path.dirname(resolved);
  if (parent !== resolved) checkPath(parent, { missing, directory: true });
  const st = lstatSync(resolved, { throwIfNoEntry: false });
  if (!st) {
    if (missing) return null;
    fail("FILE_MISSING", resolved);
  }
  if (
    st.isSymbolicLink() ||
    realpathSync(resolved) !== resolved ||
    (directory ? !st.isDirectory() : !st.isFile())
  )
    fail("PATH_REDIRECT", resolved);
  return st;
}
function readRegular(file, maxBytes = 2 ** 31 - 1, expectedSize) {
  const stat = checkPath(file);
  if (
    stat.size < 1 ||
    stat.size > maxBytes ||
    (expectedSize != null && stat.size !== expectedSize)
  )
    fail("FILE_SIZE", file);
  return readFileSync(file);
}
function normalRoot(root) {
  const resolved = path.resolve(root);
  checkPath(resolved, { directory: true });
  return resolved;
}
const fullGamePath =
  /^(?:generated-[a-z0-9-]+\/[a-z0-9_-]+\.webp|de\/rendered\/full\/[a-z0-9_-]+\.webp)$/;
function gameSource(logical) {
  if (!fullGamePath.test(logical) || !canonicalRelative(logical))
    fail("GAME_PATH", String(logical));
  return logical.startsWith("de/")
    ? "data/card-assets/localized/" + logical
    : "data/local-assets/card-images/" + logical;
}
function productionSource(source) {
  if (
    !canonicalRelative(source) ||
    !(
      /^data\/card-assets\/(?:[a-z0-9-]+\/art|localized\/de\/art|french-card-shells\/maintenance-window\/art)\/[a-z0-9_.-]+\.png$/.test(
        source,
      ) ||
      /^docs\/ui-designsets\/maintenance-window-studio\/art\/[a-z0-9_.-]+\.png$/.test(
        source,
      ) ||
      /^data\/local-assets\/card-images\/generated-maintenance-window\/[a-z0-9_-]+-(?:de|en)-[a-f0-9]{16}\.webp$/.test(
        source,
      )
    )
  )
    fail("PRODUCTION_PATH", String(source));
  return source;
}
function validateConfig(config, root) {
  if (
    !config ||
    typeof config !== "object" ||
    config.schemaVersion !== schema ||
    config.workspaceRoot !== root ||
    !["git", "packages", "draft"].includes(config.mode) ||
    !["standard", "ai", "web", "full"].includes(config.profile)
  )
    fail("CONFIG", "schema_or_workspace");
  for (const kind of ["game", "production"]) {
    const s = config[kind];
    if (s === null) continue;
    if (
      !s ||
      typeof s !== "object" ||
      !path.isAbsolute(s.indexFile ?? "") ||
      !digest.test(s.indexSha ?? "") ||
      !basisRef.test(s.basis ?? "") ||
      !path.isAbsolute(s.target ?? "") ||
      !within(path.join(root, "output"), path.resolve(s.target)) ||
      [
        path.join(root, workspaceDraftPath),
        path.join(root, workspaceConfigPath),
      ].some(
        (p) =>
          within(p, path.resolve(s.target)) ||
          within(path.resolve(s.target), p),
      )
    )
      fail("CONFIG_SELECTION", kind);
  }
  if (config.mode === "git" && (config.game || config.production))
    fail("CONFIG", "git_with_selection");
  if (config.mode === "draft" && config.profile !== "full")
    fail("CONFIG", "draft_requires_full");
  return config;
}
function loadIndex(selection, kind) {
  if (!selection) fail("SELECTION_MISSING", kind);
  const bytes = readRegular(
    path.resolve(selection.indexFile),
    64 * 1024 * 1024,
  );
  if (sha(bytes) !== selection.indexSha) fail("INDEX_HASH", kind);
  const index = JSON.parse(bytes.toString("utf8"));
  const expected =
    kind === "game"
      ? "netgrid-card-asset-package-index-v1"
      : "netgrid-card-production-package-index-v1";
  if (
    index.schemaVersion !== expected ||
    (index.status !== "draft-local" &&
      !isAssetPublicationHeader(index, kind)) ||
    index.basisCommit !== selection.basis ||
    typeof index.releaseTag !== "string" ||
    path.basename(selection.indexFile) !== index.releaseTag + ".index.json" ||
    !Array.isArray(index.bindings) ||
    !index.bindings.length
  )
    fail("INDEX_BINDING", kind);
  const bound = new Map();
  for (const b of index.bindings) {
    const logical = kind === "game" ? b.logicalPath : b.sourcePath;
    const source =
      kind === "game" ? gameSource(logical) : productionSource(logical);
    if (
      b.sourcePath !== source ||
      b.logicalPath !== logical ||
      !digest.test(b.sha256 ?? "") ||
      !Number.isSafeInteger(b.byteSize) ||
      b.byteSize < 1 ||
      b.byteSize >= 2 ** 31
    )
      fail("INDEX_BINDING", String(logical));
    const previous = bound.get(logical) ?? [];
    if (
      previous.some(
        (x) => x.sha256 !== b.sha256 || x.byteSize !== b.byteSize,
      ) ||
      (kind === "game" && previous.length)
    )
      fail("INDEX_CONFLICT", logical);
    previous.push(b);
    bound.set(logical, previous);
  }
  const consumer = path.join(selection.target, kind, selection.indexSha);
  checkPath(consumer, { directory: true });
  return { bound, consumer };
}
function verified(file, binding, versionKey) {
  const bytes = readRegular(file, binding.byteSize, binding.byteSize);
  if (bytes.length !== binding.byteSize || sha(bytes) !== binding.sha256)
    fail("CONTENT_HASH", binding.sourcePath ?? binding.logicalPath);
  return {
    absolutePath: file,
    bytes,
    sha256: binding.sha256,
    byteSize: bytes.length,
    versionKey,
  };
}
function draftVerified(file, request, source, version) {
  const bytes = readRegular(
    file,
    request.byteSize ?? 2 ** 31 - 1,
    request.byteSize,
  );
  if (
    sha(bytes) !== request.sha256 ||
    (request.byteSize != null && bytes.length !== request.byteSize)
  )
    fail("DRAFT_HASH", source);
  if (
    source.endsWith(".webp") &&
    (bytes.length < 12 ||
      bytes.toString("ascii", 0, 4) !== "RIFF" ||
      bytes.toString("ascii", 8, 12) !== "WEBP" ||
      bytes.readUInt32LE(4) !== bytes.length - 8)
  )
    fail("DRAFT_FORMAT", source);
  if (
    source.endsWith(".png") &&
    !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    fail("DRAFT_FORMAT", source);
  return {
    absolutePath: file,
    bytes,
    sha256: request.sha256,
    byteSize: bytes.length,
    versionKey: version + ":" + request.sha256,
  };
}

/** Text outputs belong to the selected code workspace, not the shared
 * consumer selection. Reject redirected ancestors before staging a write. */
export function workspaceLocalTextPath(root, relative) {
  root = normalRoot(root);
  const file = pathIn(root, relative);
  checkPath(file, { missing: true });
  return file;
}

export function readCardAssetWorkspace({ root }) {
  root = normalRoot(root);
  const configFile = pathIn(root, workspaceConfigPath);
  const present = checkPath(configFile, { missing: true });
  const config = present
    ? validateConfig(
        JSON.parse(readRegular(configFile, 64 * 1024).toString("utf8")),
        root,
      )
    : {
        schemaVersion: schema,
        workspaceRoot: root,
        mode: "packages",
        profile: "full",
        game: null,
        production: null,
      };
  const draftRoot =
    config.mode === "draft" ? pathIn(root, workspaceDraftPath) : null;
  if (draftRoot) checkPath(draftRoot, { directory: true, missing: true });
  const selections = new Map();
  function get(kind) {
    // Lazy by kind: game-only consumers never read the production index.
    if (!selections.has(kind))
      selections.set(kind, loadIndex(config[kind], kind));
    return selections.get(kind);
  }
  function draftOutputPath(relative) {
    if (config.mode !== "draft") fail("DRAFT_NOT_SELECTED");
    if (
      !canonicalRelative(relative) ||
      ![
        "data/card-assets/",
        "data/local-assets/card-images/",
        "docs/ui-designsets/",
        "studio/app/",
      ].some((p) => relative.startsWith(p))
    )
      fail("DRAFT_PATH", String(relative));
    const file = pathIn(draftRoot, relative);
    // The target may be a file or directory; validate only existing ancestors
    // and reject a link at the destination itself.
    checkPath(path.dirname(file), { directory: true, missing: true });
    const st = lstatSync(file, { throwIfNoEntry: false });
    if (st && (st.isSymbolicLink() || realpathSync(file) !== file))
      fail("PATH_REDIRECT", relative);
    return file;
  }
  function resolve(kind, request) {
    if (config.mode === "git") fail("GIT_ROUTE_EXPLICIT", kind);
    if (
      !digest.test(request.sha256 ?? "") ||
      (request.byteSize != null &&
        (!Number.isSafeInteger(request.byteSize) || request.byteSize < 1))
    )
      fail("BOUND_DIGEST", kind);
    if (kind === "game" && request.byteSize == null)
      fail("BOUND_BYTE_SIZE", kind);
    const logical = kind === "game" ? request.logicalPath : request.sourcePath;
    const draftVariant =
      kind === "production" &&
      config.mode === "draft" &&
      /^docs\/ui-designsets\/maintenance-window-studio\/art\/type-variants\/[a-z0-9_.-]+\.png$/.test(
        logical,
      );
    if (kind === "game" && config.mode === "draft") {
      const { printingId, language, sha256 } = request;
      if (
        typeof printingId !== "string" ||
        !["identity", "de", "en", "fr"].includes(language) ||
        !(language === "identity"
          ? logical === "generated-identities/" + printingId + ".webp"
          : logical.startsWith("de/rendered/full/")
            ? language === "de" &&
              logical === "de/rendered/full/" + printingId + ".webp"
            : logical.split("/")[1] ===
              printingId + "-" + language + "-" + sha256.slice(0, 16) + ".webp")
      )
        fail("DRAFT_EDITION_BINDING", String(logical));
    }
    const source =
      kind === "game"
        ? gameSource(logical)
        : draftVariant
          ? logical
          : productionSource(logical);
    const { bound, consumer } = get(kind);
    const candidates = bound.get(logical) ?? [];
    const identity = candidates.filter(
      (b) =>
        (request.printingId == null || request.printingId === b.printingId) &&
        (request.language == null || request.language === b.language) &&
        (request.role == null || request.role === b.role),
    );
    const exact = identity.find(
      (b) =>
        b.sha256 === request.sha256 &&
        (request.byteSize == null || request.byteSize === b.byteSize),
    );
    if (exact)
      return verified(
        pathIn(consumer, logical),
        exact,
        config[kind].indexSha + ":" + exact.sha256,
      );
    // A changed declared version in explicit draft mode selects its owned
    // output; failure here never falls back to the old checked package/Git.
    // Same hash with contradictory size or identity is always a hard error.
    if (
      config.mode !== "draft" ||
      candidates.some((b) => b.sha256 === request.sha256) ||
      (candidates.length && identity.length === 0)
    )
      fail("BINDING_MISMATCH", logical);
    if (kind === "game" && request.byteSize == null)
      fail("DRAFT_BYTE_SIZE", logical);
    return draftVerified(draftOutputPath(source), request, source, "draft");
  }
  return {
    mode: config.mode,
    profile: config.profile,
    gameVersion: config.game?.indexSha ?? null,
    gameSelection: config.game ? Object.freeze({ ...config.game }) : null,
    productionVersion: config.production?.indexSha ?? null,
    draftRoot,
    // Test faces are development inputs. Never consult this tree for package images.
    resolveTestImage: ({ logicalPath, printingId, sha256, byteSize }) => {
      if (
        !/^generated-[a-z0-9-]+\/(?:simple_[a-z0-9_]+|v08_[a-z0-9_]+|efficient_fracter)\.webp$/.test(
          logicalPath,
        ) ||
        logicalPath.split("/")[1] !== printingId + ".webp" ||
        !digest.test(sha256) ||
        !Number.isSafeInteger(byteSize) ||
        byteSize < 1
      )
        fail("TEST_BINDING", String(logicalPath));
      const sourcePath = gameSource(logicalPath);
      return verified(
        pathIn(root, sourcePath),
        { sourcePath, sha256, byteSize },
        "test:" + sha256,
      );
    },
    resolveGameImage: (request) => resolve("game", request),
    resolveProductionImage: (request) => resolve("production", request),
    productionBindingsFor: (printingId, role) => {
      if (config.mode === "git") return [];
      return [...get("production").bound.values()]
        .flat()
        .filter(
          (b) =>
            b.printingId === printingId && (role == null || b.role === role),
        )
        .map((b) => structuredClone(b));
    },
    hasProductionBinding: (request) => {
      if (config.mode === "git") return false;
      if (
        /^docs\/ui-designsets\/maintenance-window-studio\/art\/type-variants\/[a-z0-9_.-]+\.png$/.test(
          request.sourcePath,
        )
      )
        return false;
      const logical = productionSource(request.sourcePath);
      return (get("production").bound.get(logical) ?? []).some(
        (b) =>
          b.sha256 === request.sha256 &&
          (request.printingId == null || request.printingId === b.printingId) &&
          (request.role == null || request.role === b.role) &&
          (request.byteSize == null || request.byteSize === b.byteSize),
      );
    },
    draftOutputPath,
  };
}

/** For the explicit workspace command and owner-registered worktree creator.
 * Selection verification itself is done by the command using Step 5's gates. */
export function writeCardAssetWorkspaceConfig({
  root,
  mode,
  profile,
  game = null,
  production = null,
}) {
  root = normalRoot(root);
  const config = validateConfig(
    {
      schemaVersion: schema,
      workspaceRoot: root,
      mode,
      profile,
      game,
      production,
    },
    root,
  );
  const file = pathIn(root, workspaceConfigPath);
  checkPath(file, { missing: true });
  mkdirSync(path.dirname(file), { recursive: true });
  checkPath(path.dirname(file), { directory: true });
  const tmp = file + "." + randomUUID() + ".tmp";
  try {
    writeFileSync(tmp, JSON.stringify(config, null, 2) + "\n", { flag: "wx" });
    renameSync(tmp, file);
  } finally {
    if (existsSync(tmp)) unlinkSync(tmp);
  }
  return config;
}
