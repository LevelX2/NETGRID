import { lstatSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import {
  assetPublicationRepository,
  isAssetPublicationTag,
} from "./card-asset-publication-contract.mjs";

export const deliverySelectionPath = "data/card-assets/delivery-selection.json";
export const deliverySelectionSchema =
  "netgrid-card-asset-delivery-selection-v1";
const exactKeys = (value, names) =>
  value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.keys(value).length === names.length &&
  names.every((name) => Object.hasOwn(value, name));
const sha = /^[a-f0-9]{64}$/;
const basis = /^[a-f0-9]{40}$/;
const maxIndex = 64 * 1024 * 1024;
const fail = (code) => {
  throw Error("card_asset_delivery_selection_invalid:" + code);
};

export function validateDeliverySelection(record) {
  if (
    !exactKeys(record, ["schemaVersion", "game", "production"]) ||
    record.schemaVersion !== deliverySelectionSchema
  )
    fail("schema");
  for (const kind of ["game", "production"]) {
    const entry = record[kind];
    if (
      !exactKeys(entry, [
        "repository",
        "releaseTag",
        "indexName",
        "indexByteSize",
        "indexSha256",
        "imageBasis",
      ]) ||
      entry.repository !== assetPublicationRepository ||
      !isAssetPublicationTag(entry.releaseTag, kind) ||
      entry.indexName !== entry.releaseTag + ".index.json" ||
      !Number.isSafeInteger(entry.indexByteSize) ||
      entry.indexByteSize < 1 ||
      entry.indexByteSize > maxIndex ||
      typeof entry.indexSha256 !== "string" ||
      !sha.test(entry.indexSha256) ||
      typeof entry.imageBasis !== "string" ||
      !basis.test(entry.imageBasis)
    )
      fail("binding:" + kind);
  }
  return record;
}
export function readDeliverySelection(root) {
  const resolved = path.resolve(root);
  if (realpathSync(resolved) !== resolved) fail("root_redirect");
  const file = path.join(resolved, deliverySelectionPath);
  const st = lstatSync(file);
  if (
    !st.isFile() ||
    st.isSymbolicLink() ||
    realpathSync(file) !== file ||
    st.size < 1 ||
    st.size > 64 * 1024
  )
    fail("file");
  return validateDeliverySelection(JSON.parse(readFileSync(file, "utf8")));
}
