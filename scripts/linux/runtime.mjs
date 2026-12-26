import {
  existsSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  statSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import {
  readLinuxGameBinding,
  verifySealedLinuxGameSelection,
  prepareAndSealLinuxGameAssets,
} from "./update-game-assets.mjs";

export function checkPlatform() {
  if (
    process.platform !== "linux" ||
    process.arch !== "x64" ||
    !process.report.getReport().header.glibcVersionRuntime ||
    process.versions.node.split(".")[0] !== "24"
  )
    throw Error("linux_x64_glibc_node24_required");
}
export function checkTree(root) {
  const base = realpathSync(root);
  for (const p of [
    "server.mjs",
    "storage-admin.mjs",
    "updater/update-service.mjs",
    "updater/update-plan.mjs",
    "updater/update-stage.mjs",
    "updater/update-game-assets.mjs",
    "update-game-assets.mjs",
    "scripts/linux/update-game-assets.mjs",
    "scripts/linux/prepare-game-assets.mjs",
    "scripts/card-asset-delivery.mjs",
    "scripts/fetch-card-assets.mjs",
    "scripts/package-card-assets.mjs",
    "scripts/sync-card-assets.mjs",
    "scripts/lib/card-asset-delivery-selection.mjs",
    "scripts/lib/card-asset-publication-contract.mjs",
    "scripts/lib/card-asset-zip.mjs",
    "scripts/lib/card-asset-image-validation.mjs",
    "scripts/lib/card-production-bindings.mjs",
    "scripts/lib/card-asset-workspace.mjs",
    "data/card-assets/delivery-selection.json",
    "updater/update-pin.mjs",
    "updater/update-archive.mjs",
    "updater/update-archive.py",
    "release/update-trust.mjs",
    "updater/update-access.mjs",
    "release/contabo.conf",
    "private-access/_netgrid_login.html",
    "private-access/access.js",
    "private-access/access.css",
    "updater/netgrid-updater.service",
    "deck-export.mjs",
    "account-auth.mjs",
    "apps/web/server.js",
    "apps/web/.next-linux/BUILD_ID",
    "apps/web/public/brand/netgrid.ico",
    "apps/web/public/brand/netgrid-wordmark-cyber-v1.png",
    "build.json",
  ])
    if (!statSync(path.join(base, p), { throwIfNoEntry: false })?.isFile())
      throw Error("linux_missing:" + p);
  readLinuxGameBinding(base); // code-only package check; no network or selected images
  for (const item of readdirSync(base, {
    recursive: true,
    withFileTypes: true,
  })) {
    const file = path.join(item.parentPath, item.name);
    const rel = path.relative(base, file).split(path.sep).join("/");
    if (
      item.isSymbolicLink() &&
      (path.isAbsolute(readlinkSync(file)) ||
        !realpathSync(file).startsWith(base + path.sep))
    )
      throw Error("linux_external_link:" + rel);
    if (
      /(^|\/)(\.env($|\.)|\.git$|\.next-linux\/cache|local-assets\/|.*\.(sqlite(-wal|-shm)?|pem|key|log)$)/.test(
        rel,
      )
    )
      throw Error("linux_forbidden_file:" + rel);
    if (
      item.isFile() &&
      rel !== "runtime.mjs" &&
      !rel.includes("node_modules/") &&
      /\.m?js$/.test(rel) &&
      /packages\/cards\/src\/specs\/testset|ai-v09-tune-|ai-v143-tuning-|tutorial_runner_v160/.test(
        readFileSync(file, "utf8"),
      )
    )
      throw Error("linux_development_content:" + rel);
  }
}
export function configuration(role, env) {
  if (!["web", "server", "account-auth", "storage-admin"].includes(role))
    throw Error("linux_role_required");
  const origin = URL.parse(env.NETGRID_WEB_BASE_URL);
  if (
    !origin ||
    origin.hostname.includes("*") ||
    origin.protocol !== "https:" ||
    origin.origin !== env.NETGRID_WEB_BASE_URL
  )
    throw Error("linux_https_origin_required");
  const data = env.NETGRID_DATA_ROOT;
  if (
    !data ||
    !path.isAbsolute(data) ||
    path.resolve(data) === path.parse(data).root
  )
    throw Error("linux_external_data_required");
  const port = role === "web" ? env.PORT : env.NETGRID_SERVER_PORT;
  if (!/^\d+$/.test(port) || Number(port) < 1024 || Number(port) > 65535)
    throw Error("linux_port_invalid");
  const config = {
    PATH: env.PATH,
    HOME: env.HOME,
    NODE_ENV: "production",
    NEXT_TELEMETRY_DISABLED: "1",
    NETGRID_RUNTIME_PROFILE: "release",
    NETGRID_DEPLOYMENT_PROFILE: "private_internet",
    NETGRID_TRUST_PROXY_HEADERS: "true",
    NETGRID_ACCOUNT_ACCESS_MODE: "invite_only",
    NETGRID_PUBLIC_HOST: origin.hostname,
    NETGRID_WEB_BASE_URL: origin.origin,
    NETGRID_SERVER_BASE_URL: origin.origin,
    NETGRID_ALLOWED_ORIGINS: origin.origin,
    NETGRID_MAINTENANCE_ENABLED: "true",
    NETGRID_MAINTENANCE_BASE_URL: origin.origin,
    NETGRID_MAINTENANCE_ALLOWED_ORIGINS: origin.origin,
    NETGRID_MAINTENANCE_TRUSTED_PROXY_ADDRESSES: "127.0.0.1",
    NETGRID_RATE_LIMIT_PROFILE: "private_internet",
    NETGRID_HEALTH_DETAIL: "safe",
    NETGRID_DATA_ROOT: data,
  };
  if (role === "web") return { ...config, HOSTNAME: "127.0.0.1", PORT: port };
  if (role === "server" || role === "storage-admin") {
    config.NETGRID_VPS_DECK_PERFORMANCE = "enabled";
  }
  if (role === "server") {
    if (env.NETGRID_WEB_UPDATES === "enabled") {
      if (data !== "/var/lib/netgrid")
        throw Error("linux_update_data_root_invalid");
      config.NETGRID_WEB_UPDATES = "enabled";
      if (env.NETGRID_UPDATE_CDN_PROXY === "enabled") {
        config.NODE_USE_ENV_PROXY = "1";
        config.HTTPS_PROXY = "http://127.0.0.1:19289";
        config.NO_PROXY = "api.github.com,localhost,127.0.0.1,::1";
      }
      for (const key of [
        "NETGRID_UPDATE_GITHUB_TOKEN",
        "NETGRID_UPDATE_PUBLIC_KEY_FILE",
      ]) {
        if (env[key] !== undefined) config[key] = env[key];
      }
    }
    for (const key of [
      "NETGRID_AI_WORKERS",
      "NETGRID_ACCOUNT_EMAIL",
      "NETGRID_SMTP_HOST",
      "NETGRID_SMTP_PORT",
      "NETGRID_SMTP_FROM",
      "NETGRID_SMTP_BOUNCE",
      "NETGRID_SMTP_USER",
      "NETGRID_SMTP_PASSWORD",
      "NETGRID_GITHUB_APP_ID",
      "NETGRID_GITHUB_INSTALLATION_ID",
      "NETGRID_GITHUB_KEY_FILE",
    ]) {
      if (env[key] !== undefined) config[key] = env[key];
    }
  }
  if (!env.NETGRID_TOKEN_SALT || env.NETGRID_TOKEN_SALT.trim().length < 32)
    throw Error("linux_token_salt_required");
  return {
    ...config,
    NETGRID_SQLITE_STORAGE_PATH: path.join(
      data,
      "runtime",
      "multiplayer",
      "netgrid.sqlite",
    ),
    NETGRID_SERVER_HOST: "127.0.0.1",
    NETGRID_INITIAL_CLEANUP_RETENTION_DAYS:
      env.NETGRID_INITIAL_CLEANUP_RETENTION_DAYS,
    NETGRID_INITIAL_CLEANUP_VACUUM: env.NETGRID_INITIAL_CLEANUP_VACUUM,
    NETGRID_SERVER_PORT: port,
    NETGRID_TOKEN_SALT: env.NETGRID_TOKEN_SALT,
    NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD:
      role === "account-auth"
        ? env.NETGRID_ACCOUNT_BOOTSTRAP_PASSWORD
        : undefined,
  };
}
export function superviseChild(role, child, parent = process) {
  let terminationRequested = false;
  function terminate() {
    if (child.kill("SIGTERM")) terminationRequested = true;
  }
  const interrupt = () => child.kill("SIGINT");
  parent.on("SIGTERM", terminate);
  parent.on("SIGINT", interrupt);
  child.once("exit", (code, signal) => {
    parent.off("SIGTERM", terminate);
    parent.off("SIGINT", interrupt);
    // Next.js exits with 128 + SIGTERM after completing its shutdown.
    if (role === "web" && (code === 143 || signal === "SIGTERM")) {
      parent.exitCode = terminationRequested ? 0 : 143;
      return;
    }
    parent.exitCode = code ?? (signal === "SIGTERM" ? 0 : 1);
  });
}

// Node resolves the module path but keeps the current symlink in argv[1].
if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  import.meta.filename === realpathSync(process.argv[1])
) {
  checkPlatform();
  const root = fileURLToPath(new URL(".", import.meta.url));
  const [role, ...args] = process.argv.slice(2);
  if (role === "check") checkTree(root);
  else if (role === "prepare-images") {
    if (args.length !== 1 || process.getuid() === 0)
      throw Error("linux_game_prepare_requires_unprivileged_cache");
    const consumer = await prepareAndSealLinuxGameAssets({
      releaseDir: root,
      cache: path.resolve(args[0]),
      uid: process.getuid(),
      gid: process.getgid(),
    });
    console.log("LINUX_GAME_IMAGES_OK", consumer);
  } else {
    const env = configuration(role, process.env);
    const data = realpathSync(env.NETGRID_DATA_ROOT);
    if (
      data === "/" ||
      data === realpathSync(root) ||
      data.startsWith(realpathSync(root) + path.sep) ||
      realpathSync(root).startsWith(data + path.sep)
    )
      throw Error("linux_external_data_required");
    if (!statSync(data).isDirectory())
      throw Error("linux_external_data_required");
    if (role === "web") {
      const binding = readLinuxGameBinding(root);
      env.NETGRID_LINUX_GAME_ASSET_ROOT = verifySealedLinuxGameSelection({
        releaseDir: root,
        binding,
      });
      env.NETGRID_LINUX_GAME_ASSET_INDEX_SHA = binding.gameAssets.indexSha256;
    }
    const child = spawn(
      process.execPath,
      [role === "web" ? "server.js" : role + ".mjs", ...args],
      {
        env,
        cwd: role === "web" ? path.join(root, "apps/web") : root,
        stdio: "inherit",
      },
    );
    superviseChild(role, child);
  }
}
