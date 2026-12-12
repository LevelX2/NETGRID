import { build } from "esbuild";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
// Like src/index.ts, the entry must sit three levels below the checkout
// for server-build-info.ts. The AI pool uses this same file as its worker.
const output = path.join(root, "apps/server/dist/local-server.mjs");
const started = performance.now();

try {
  // Resolve the native module from its owning workspace package. The local
  // server does not have a direct sharp dependency or a release node_modules.
  const sharp = createRequire(
    new URL("../packages/card-images/package.json", import.meta.url),
  ).resolve("sharp");
  const result = await build({
    absWorkingDir: root,
    entryPoints: ["apps/server/src/index.ts"],
    bundle: true,
    format: "esm",
    platform: "node",
    target: "node24",
    write: false,
    banner: {
      js: 'import { createRequire as __netgridCreateRequire } from "node:module"; const require = __netgridCreateRequire(import.meta.url);',
    },
    plugins: [
      {
        name: "local-native-sharp",
        setup(builder) {
          builder.onResolve({ filter: /^sharp$/ }, () => ({
            path: pathToFileURL(sharp).href,
            external: true,
          }));
        },
      },
    ],
  });
  const temporary = output + "." + process.pid + ".tmp";
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(temporary, result.outputFiles[0].contents);
  await rename(temporary, output);
  console.log(
    "NETGRID local_server_built ms=" + Math.round(performance.now() - started),
  );
} catch (error) {
  console.error("NETGRID local_server_build_failed", error);
  process.exitCode = 1;
}
