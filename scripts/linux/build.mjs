import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { generateReleaseCardSpecImportIndex } from "../generate-card-spec-import-index.mjs";
import { checkPlatform, checkTree } from "./runtime.mjs";
import { packageAccess } from "./build-access.mjs";
import {
  collectLinuxGameIndex,
  packageLinuxGameAssets,
} from "./prepare-game-index.mjs";

checkPlatform();
const root = fileURLToPath(new URL("../../", import.meta.url));
process.chdir(root);
const [buildNumber, revision, sourceDate, labHash, ...extra] = readFileSync(
  "linux-source.txt",
  "utf8",
)
  .trim()
  .split(",");
if (
  !/^[1-9]\d*$/.test(buildNumber) ||
  !/^[a-f0-9]{40}$/.test(revision) ||
  !Number.isFinite(Date.parse(sourceDate)) ||
  (labHash !== "-" && !/^[a-f0-9]{64}$/.test(labHash)) ||
  extra.length
)
  throw Error("linux_source_identity_invalid");
const selectedGame = await collectLinuxGameIndex({
  root,
  indexFile: process.env.NETGRID_BUILD_GAME_INDEX,
});
const info = {
  buildNumber,
  commit: revision.slice(0, 9),
  sourceDate,
  dirty: false,
};
const name = "netgrid-linux-x64-" + buildNumber + "-" + info.commit;
const dist = ".next-linux";
const out = path.resolve("output", name);
const webDist = path.resolve("apps/web", dist);
const serverIndex = path.resolve("output", "linux-index.ts");
if (existsSync(out) || existsSync(out + ".tar.gz") || existsSync(webDist))
  throw Error("linux_build_requires_fresh_source");
mkdirSync("output", { recursive: true });
writeFileSync(
  serverIndex,
  await generateReleaseCardSpecImportIndex(root, "output/linux-index.ts"),
);
const fixtures = path.resolve(
  "packages/runtime-data/src/release-deck-fixtures.ts",
);
// The product simulator consumes only holdout membership for its metrics.
const { holdoutSeeds } = JSON.parse(
  readFileSync("data/ai/ai-soak-seeds-0.9.json", "utf8"),
);
if (
  !Array.isArray(holdoutSeeds) ||
  !holdoutSeeds.length ||
  holdoutSeeds.some((s) => typeof s !== "string")
)
  throw Error("linux_simulation_metrics_invalid");
const metrics = path.resolve("output/linux-simulation-metrics.mjs");
writeFileSync(
  metrics,
  "export const SOAK_SEEDS=" + JSON.stringify({ holdoutSeeds }) + ";\n",
);
const server = await build({
  entryPoints: {
    server: "apps/server/src/index.ts",
    "account-auth": "apps/server/src/account-auth-cli.ts",
    "storage-admin": "apps/server/src/storage-cli.ts",
    "deck-export": "apps/server/src/deck-export-cli.ts",
  },
  outdir: out,
  outExtension: { ".js": ".mjs" },
  bundle: true,
  format: "esm",
  platform: "node",
  target: "node24",
  define: {
    __NETGRID_DECK_RELEASE__: JSON.stringify(
      execFileSync(
        process.execPath,
        [
          "--import",
          "tsx",
          "scripts/deck-release.mts",
          revision,
          buildNumber,
          labHash,
        ],
        { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
      ),
    ),
    "process.env.NETGRID_SERVER_BUILD_INFO": JSON.stringify(
      JSON.stringify({ ...info, commit: revision }),
    ),
  },
  banner: {
    js: 'import { createRequire as __netgridRequire } from "node:module"; const require = __netgridRequire(import.meta.url);',
  },
  metafile: true,
  external: ["sharp"],
  alias: {
    "@netgrid/runtime-data/deck-format-profiles": fixtures,
    "@netgrid/runtime-data/legacy-demo-decks": fixtures,
  },
  plugins: [
    {
      name: "release-card-index",
      setup(ctx) {
        ctx.onResolve({ filter: /^\.\/soak-seed-data$/ }, (args) =>
          args.importer.endsWith("/simulation/ai-game-simulator.ts")
            ? { path: metrics }
            : undefined,
        );
        ctx.onResolve({ filter: /card-spec-import-index$/ }, (args) =>
          args.importer.endsWith("registry-runtime.ts")
            ? { path: serverIndex }
            : undefined,
        );
      },
    },
  ],
});
for (const input of Object.keys(server.metafile.inputs)) {
  if (
    /ai-soak-seeds-|\/specs\/testset\/|deck-(snapshots|templates)-0\.8\.json|\/generated\/card-spec-import-index\.ts/.test(
      input,
    )
  )
    throw Error("linux_development_input:" + input);
}
execFileSync(
  "corepack",
  ["pnpm", "--filter", "@netgrid/web", "exec", "next", "build", "--webpack"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      NETGRID_RELEASE_BUILD: "true",
      NETGRID_RUNTIME_PROFILE: "release",
      NETGRID_DATA_ROOT: path.resolve("output", "build-data"),
      NETGRID_RELEASE_CARD_INDEX: serverIndex,
      NETGRID_NEXT_DIST_DIR: dist,
      NETGRID_LINUX_BUILD_INFO: JSON.stringify(info),
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
);
const standalone = path.join(webDist, "standalone");
cpSync(standalone, out, {
  recursive: true,
  verbatimSymlinks: true,
  filter: (src) => {
    const rel = path.relative(standalone, src);
    return (
      !/^(packages|data|scripts|output)(\/|$)/.test(rel) &&
      !rel.endsWith(".map")
    );
  },
});
writeFileSync(
  path.join(out, "package.json"),
  JSON.stringify({
    name: "netgrid-linux",
    private: true,
    type: "module",
    engines: { node: "24.x" },
  }) + "\n",
);
const web = path.join(out, "apps/web");
cpSync("apps/web/public", path.join(web, "public"), { recursive: true });
cpSync(path.join(webDist, "static"), path.join(web, dist, "static"), {
  recursive: true,
});
// Resolve native dependencies from the same frozen pnpm installation as the server.
const modules = path.dirname(
  realpathSync("packages/card-images/node_modules/sharp"),
);
for (const pkg of [
  "sharp",
  "detect-libc",
  "semver",
  "@img/colour",
  "@img/sharp-linux-x64",
  "@img/sharp-libvips-linux-x64",
]) {
  const dest = path.join(out, "node_modules", pkg);
  if (!existsSync(dest))
    cpSync(path.join(modules, pkg), dest, {
      recursive: true,
      dereference: true,
    });
}
cpSync("scripts/linux/runtime.mjs", path.join(out, "runtime.mjs"));
packageLinuxGameAssets({ root, out, selectedGame });
packageAccess(out);
for (const name of [
  "update-service.mjs",
  "update-access.mjs",
  "update-plan.mjs",
  "update-stage.mjs",
  "update-pin.mjs",
  "update-archive.mjs",
  "update-archive.py",
  "netgrid-updater.service",
]) {
  cpSync(path.join("scripts/linux", name), path.join(out, "updater", name));
}
mkdirSync(path.join(out, "release"), { recursive: true });
cpSync(
  "scripts/release/update-trust.mjs",
  path.join(out, "release", "update-trust.mjs"),
);
writeFileSync(
  path.join(out, "build.json"),
  JSON.stringify(
    {
      ...info,
      revision,
      productVersion: "1.0." + buildNumber,
      updateProtocol: 3,
      gameAssets: selectedGame.gameAssets,
    },
    null,
    2,
  ) + "\n",
);
checkTree(out);
execFileSync("tar", ["-czf", name + ".tar.gz", name], {
  cwd: path.dirname(out),
});
console.log("LINUX_PACKAGE_OK", out + ".tar.gz");
