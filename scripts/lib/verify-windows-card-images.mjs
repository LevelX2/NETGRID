import { createHash } from "node:crypto";

// Query the standalone web server with the same source and language as the UI.
// Every edition must return its own original bytes, including German skins.
export async function verifyWindowsCardImages(webUrl, images) {
  let checked = 0;
  let previews = 0;
  const sampled = new Set();
  for (const [file, { id, language, sha256, byteSize }] of images) {
    const url = new URL("/api/card-images/" + id, webUrl);
    url.searchParams.set("source", "netgrid");
    if (language !== "en") url.searchParams.set("skin", language);
    const bytes = await fetchWebp(url);
    if (
      bytes.length !== byteSize ||
      createHash("sha256").update(bytes).digest("hex") !== sha256
    )
      throw new Error("release_card_image_content_mismatch:" + file);
    checked++;
    const family = file.split("/")[2] + "/" + language;
    if (sampled.has(family)) continue;
    sampled.add(family);
    for (const variant of ["thumb", "preview"]) {
      url.searchParams.set("variant", variant);
      await fetchWebp(url);
      previews++;
    }
  }
  if (!checked) throw new Error("release_card_image_probe_empty");
  return { checked, previews };
}

async function fetchWebp(url) {
  const response = await fetch(url);
  if (!response.ok || response.headers.get("content-type") !== "image/webp")
    throw new Error(
      `release_card_image_http_failed:${url.pathname}${url.search}:${response.status}`,
    );
  const bytes = Buffer.from(await response.arrayBuffer());
  if (
    bytes.length < 12 ||
    bytes.toString("ascii", 0, 4) !== "RIFF" ||
    bytes.toString("ascii", 8, 12) !== "WEBP" ||
    bytes.readUInt32LE(4) + 8 !== bytes.length
  )
    throw new Error("release_card_image_invalid_webp:" + url.pathname);
  return bytes;
}
