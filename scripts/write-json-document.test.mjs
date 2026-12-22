import assert from "node:assert/strict";
import test from "node:test";
import { writeJsonDocument } from "./lib/write-json-document.mjs";

function assertJsonStream(value, maxCodeUnits) {
  const chunks = [];
  writeJsonDocument(
    value,
    (chunk) => {
      // The callback receives strings bounded in UTF-16 code units; the
      // sink encodes each callback independently as UTF-8.
      assert.equal(typeof chunk, "string");
      assert.ok(
        chunk.length <= maxCodeUnits,
        `callback exceeds ${maxCodeUnits} UTF-16 code units`,
      );
      assert.ok(
        chunk.isWellFormed(),
        "callback bisects a UTF-16 surrogate pair",
      );
      chunks.push(Buffer.from(chunk, "utf8"));
    },
    maxCodeUnits,
  );

  const actual = Buffer.concat(chunks);
  const expected = Buffer.from(`${JSON.stringify(value, null, 2)}\n`, "utf8");
  assert.ok(
    actual.equals(expected),
    `UTF-8 bytes differ at chunk limit ${maxCodeUnits}`,
  );
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(actual);
  assert.deepEqual(JSON.parse(decoded), value);
}

test("streams the unchanged registry JSON format with bounded chunks", () => {
  const document = {
    schemaVersion: 1,
    pairings: [
      { id: "544", reproduction_json: { text: 'Ä\n\\"ß😀'.repeat(200) } },
    ],
    games: [{ metadata_json: [null, true, false, 3.5, -2, {}, []] }],
    clusters: [],
    cases: [],
    fixes: [],
  };
  assertJsonStream(document, 17);
});

test("preserves escaped keys and values across small callback boundaries", () => {
  const value = {
    ['key😀\\"\ud800X\udc00']: '😀\ud800X\udc00\t\r\n\\"',
  };
  for (let size = 2; size < 25; size += 1) {
    assertJsonStream(value, size);
  }
});

test("fails visibly on values outside the registry JSON contract", () => {
  const cyclic = {};
  cyclic.self = cyclic;
  assert.throws(() => writeJsonDocument(cyclic, () => {}), /Circular/);
  assert.throws(
    () => writeJsonDocument({ missing: undefined }, () => {}),
    /Unsupported/,
  );
  assert.throws(() => writeJsonDocument({}, () => {}, 1), /chunk size/);
});
