import { verifyUpdateManifest } from "../../scripts/release/update-trust.mjs";
import { readFileSync as read } from "node:fs";
import { createHash, createPublicKey } from "node:crypto";
import { join } from "node:path";
import assert from "node:assert/strict";
const [, , directory, version] = process.argv;
const publicKeyPem = process.env.PUBLIC_PEM;
assert.equal(
  createHash("sha256")
    .update(
      createPublicKey(publicKeyPem).export({ format: "der", type: "spki" }),
    )
    .digest("hex"),
  "238acf797257de3094637b9b3a2d5bc6050dcd88cc518996c4730bdcbdd294d8",
);
const manifest = verifyUpdateManifest({
  manifestBytes: read(join(directory, "update-manifest.json")),
  signatureBytes: read(join(directory, "update-manifest.sig")),
  allowedChannel: "development",
  publicKeyPem,
});
assert.equal(
  manifest.commit,
  {
    13079: "24073d97e1a357f1148a6d01928abc4d3750f974",
    12954: "87c6c7e5ecdd5fe0e36a4b38c03a5dc3dec2f451",
  }[version],
);
assert.equal(String(manifest.build), version);
const a = manifest.packages.find((a) => a.id === "linux-x64-tar.gz");
const input = read(join(directory, a.filename));
assert.equal(input.byteLength, a.size);
assert.equal(createHash("sha256").update(input).digest("hex"), a.sha256);
console.log(
  "SIGNED_TAR_OK",
  manifest.commit,
  manifest.channel,
  a.size,
  a.sha256,
);
