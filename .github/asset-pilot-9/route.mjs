// Isolated source-level probe. No programs from the installation archives run.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { join, dirname } from "node:path";
import {
  readFileSync,
  existsSync,
  mkdirSync,
  writeFileSync,
  copyFileSync,
  accessSync,
  constants,
} from "node:fs";
import { configuration } from "../../scripts/linux/runtime.mjs";
import {
  readLinuxGameBinding,
  verifySealedLinuxGameSelection,
} from "../../scripts/linux/update-game-assets.mjs";
const [, , phase, releaseDir, data] = process.argv;
const start = Date.now();
assert(["first", "restart", "invalid"].includes(phase));
assert(process.getuid() > 0);
assert.match(
  readFileSync("/proc/self/cgroup", "utf8"),
  /netgrid-pilot-(first|restart|invalid)\.service/,
);
assert.deepEqual(
  readFileSync("/proc/net/dev", "utf8")
    .trim()
    .split("\n")
    .slice(2)
    .map((s) => s.split(":")[0].trim()),
  ["lo"],
);
const binding = readLinuxGameBinding(releaseDir);
const digest = binding.gameAssets.indexSha256;
assert.equal(
  digest,
  "928eeef4fc28e1bd7655dc5a504ae8954425b0cad51af8e5f6e62af428ce30e9",
);
const selection = verifySealedLinuxGameSelection({
  releaseDir,
  binding,
  owner: 0,
});
assert.throws(() => accessSync(selection, constants.W_OK), { code: "EACCES" });
const rows = binding.bindings;
assert.equal(rows.length, 2930);
for (const row of rows)
  assert.throws(
    () => accessSync(join(selection, row.logicalPath), constants.W_OK),
    { code: "EACCES" },
  );
const bad = phase === "invalid";
const failed = rows.filter(
  (b) => b.catalogCardId === 400 && b.language !== "identity",
);
assert.equal(failed.length, 3);
const active = bad ? join(data, "invalid", digest) : selection;
if (bad) {
  for (const row of failed) {
    const legacy = join(
      data,
      row.language === "de" ? "card-assets/localized" : "card-images",
      row.logicalPath,
    );
    mkdirSync(dirname(legacy), { recursive: true });
    copyFileSync(join(selection, row.logicalPath), legacy);
    const target = join(active, row.logicalPath);
    mkdirSync(dirname(target), { recursive: true });
    if (row.language !== "en")
      writeFileSync(target, Buffer.alloc(row.byteSize), { flag: "wx" });
  }
}
const server = createServer();
server.listen(0, "127.0.0.1");
await once(server, "listening");
const port = String(server.address().port);
const url = "http://127.0.0.1:" + port;
try {
  Object.assign(
    process.env,
    configuration("web", {
      PATH: process.env.PATH,
      HOME: data,
      PORT: port,
      NETGRID_WEB_BASE_URL: "https://pilot.example",
      NETGRID_DATA_ROOT: data,
    }),
    {
      NETGRID_LINUX_GAME_ASSET_ROOT: active,
      NETGRID_LINUX_GAME_ASSET_INDEX_SHA: digest,
    },
  );
  const { GET } =
    await import("../../apps/web/app/api/card-images/[cardId]/route.ts");
  server.on("request", async (req, res) => {
    const cardId = new URL(req.url, url).pathname.split("/").at(-1);
    const response = await GET(
      new Request(new URL(req.url, url), { headers: req.headers }),
      { params: Promise.resolve({ cardId }) },
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  const samples = rows.filter(
    (b) =>
      b.catalogCardId === 400 ||
      b.printingId === "maintenance_window_mw-c69" ||
      b.language === "identity",
  );
  assert.equal(samples.length, 8);
  const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
  const proof = [];
  let full = 0,
    previews = 0,
    notModified = 0,
    rejected = 0,
    bytes = 0;
  for (const b of bad ? failed : rows) {
    const language = b.language === "identity" ? "en" : b.language;
    const source =
      url +
      "/api/card-images/" +
      b.catalogCardId +
      "?source=netgrid&skin=" +
      language +
      "&v=" +
      b.sha256;
    for (const variant of samples.includes(b)
      ? ["full", "thumb", "preview"]
      : ["full"]) {
      const link = source + "&variant=" + variant;
      const r = await fetch(link, { signal: AbortSignal.timeout(15000) });
      if (bad) {
        assert.equal(r.status, 404);
        assert.equal(
          (await r.json()).error.code,
          "card_image_selection_invalid",
        );
        assert.equal(r.headers.get("cache-control"), "private, no-store");
        rejected++;
        continue;
      }
      assert.equal(r.status, 200, b.logicalPath);
      assert.equal(r.headers.get("content-type"), "image/webp");
      const body = Buffer.from(await r.arrayBuffer());
      assert.equal(body.toString("ascii", 8, 12), "WEBP");
      const actual = sha(body);
      if (variant === "full") {
        assert.equal(actual, b.sha256, b.logicalPath);
        assert.equal(body.length, b.byteSize);
        full++;
        bytes += body.length;
      } else previews++;
      const etag = r.headers.get("etag");
      assert(etag);
      proof.push([b.logicalPath, variant, actual, etag]);
      if (samples.includes(b)) {
        const cached = await fetch(link, {
          headers: { "if-none-match": etag },
        });
        assert.equal(cached.status, 304);
        assert.equal((await cached.arrayBuffer()).byteLength, 0);
        notModified++;
      }
    }
  }
  const record = join(data, "first.json");
  if (bad) assert.equal(rejected, 9);
  else {
    assert.deepEqual(
      [full, bytes, previews, notModified],
      [2930, 1598596382, 16, 24],
    );
    if (phase === "first")
      writeFileSync(record, JSON.stringify(proof), { flag: "wx" });
    else assert.deepEqual(proof, JSON.parse(readFileSync(record)));
    assert(existsSync(join(data, "runtime/card-image-previews")));
  }
  console.log(
    "ROUTE_OK",
    JSON.stringify({
      phase,
      digest,
      uid: process.getuid(),
      port,
      readOnly: rows.length,
      full,
      bytes,
      previews,
      notModified,
      rejected,
      proof: sha(JSON.stringify(proof)),
      elapsedMs: Date.now() - start,
    }),
  );
} finally {
  server.close();
}
