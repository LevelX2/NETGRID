import { readFileSync } from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const normalize = (file) => file.replaceAll("\\", "/");
const fixture = (file) =>
  /\/(?:test-fixtures|test-utils|tests)\/|\.(?:test|spec|test-support)\.[jt]sx?$/.test(
    file,
  );

// One esbuild invocation for all entry points. Package exports, relative
// imports and the AI reset hook must see the same module instances.
export function packageBundle(root, suite, cache) {
  const packages = path.resolve(root, "../../packages");
  const names =
    suite === "engine"
      ? ["shared", "cards", "engine"]
      : ["shared", "cards", "engine", "ai", "catalog", "decks", "runtime-data"];
  const aliases = new Map();
  const inputs = new Set();
  for (const name of names) {
    const dir = path.join(packages, name);
    const manifest = JSON.parse(
      readFileSync(path.join(dir, "package.json"), "utf8"),
    );
    for (const [key, entry] of Object.entries(manifest.exports)) {
      const file = normalize(path.resolve(dir, entry));
      if (fixture(normalize(path.relative(packages, file)))) continue;
      const id = key === "." ? manifest.name : manifest.name + key.slice(1);
      aliases.set(id, file);
      inputs.add(file);
    }
  }
  const roots = names.map(
    (name) => normalize(path.join(packages, name, "src")) + "/",
  );
  for (const { dependencies } of cache.values()) {
    for (const dependency of dependencies) {
      const file = normalize(dependency);
      if (
        roots.some((prefix) => file.startsWith(prefix)) &&
        !fixture(normalize(path.relative(packages, file)))
      )
        inputs.add(file);
    }
  }
  if (suite === "server")
    inputs.add(
      normalize(
        path.join(packages, "ai/src/plans/resident-plan-portfolio-memory.ts"),
      ),
    );

  const dir = normalize(path.join(root, ".netgrid-ci-bundle"));
  const entries = [...inputs].sort();
  const bySource = new Map(
    entries.map((file, i) => [file, dir + "/part-" + i + ".mjs"]),
  );
  // The two Vitest projects use the same immutable output, never a shared
  // live module cache. Discovery and source-only runs don't start esbuild.
  let output;
  async function compile() {
    const result = await build({
      absWorkingDir: root,
      entryPoints: Object.fromEntries(
        entries.map((file, i) => ["part-" + i, file]),
      ),
      outdir: dir,
      platform: "node",
      target: "node24",
      format: "esm",
      bundle: true,
      splitting: true,
      write: false,
      sourcemap: "external",
      outExtension: { ".js": ".mjs" },
    });
    return new Map(
      result.outputFiles.map((file) => [normalize(file.path), file.text]),
    );
  }

  return {
    name: "netgrid-ci-package-bundle",
    enforce: "pre",
    resolveId(id, importer) {
      if (id.startsWith(dir + "/")) return id;
      if (aliases.has(id)) return bySource.get(aliases.get(id));
      if (!importer || !id.startsWith(".")) return;
      const file = normalize(path.resolve(path.dirname(importer), id));
      if (importer.startsWith(dir + "/")) return file;
      const base = file.replace(/\.[jt]s$/, "");
      return bySource.get(base + ".ts") ?? bySource.get(base + "/index.ts");
    },
    async load(id) {
      if (!id.startsWith(dir + "/")) return;
      output ??= compile();
      const chunks = await output;
      const code = chunks.get(id);
      if (code === undefined) throw Error("ci_bundle_chunk_missing: " + id);
      return { code, map: JSON.parse(chunks.get(id + ".map")) };
    },
  };
}
