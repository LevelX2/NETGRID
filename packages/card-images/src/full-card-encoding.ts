import { randomUUID } from "node:crypto";
import { rename, rm, writeFile } from "node:fs/promises";
import sharp from "sharp";

export const FULL_CARD_WIDTH = 756;
export const FULL_CARD_HEIGHT = 1056;
export const FULL_CARD_WEBP_OPTIONS = { lossless: true, effort: 4 } as const;

function invalidImage(file: string, cause?: unknown): Error {
  return Object.assign(
    new Error("Ungültiges oder unvollständiges WebP-Vollkartenbild.", {
      cause,
    }),
    { code: "CARD_IMAGE_WEBP_INVALID", file },
  );
}

/** Validate the whole bitstream, not only dimensions advertised by its header. */
export async function validateFullCardImage(
  bytes: Buffer,
  file = "<card-image>",
): Promise<void> {
  try {
    if (
      bytes.length < 20 ||
      bytes.toString("ascii", 0, 4) !== "RIFF" ||
      bytes.toString("ascii", 8, 12) !== "WEBP" ||
      bytes.readUInt32LE(4) + 8 !== bytes.length
    )
      throw invalidImage(file);
    let lossless = false;
    for (let offset = 12; offset < bytes.length; ) {
      if (offset + 8 > bytes.length) throw invalidImage(file);
      const kind = bytes.toString("ascii", offset, offset + 4);
      const length = bytes.readUInt32LE(offset + 4);
      if (["VP8 ", "ANIM", "ANMF"].includes(kind)) throw invalidImage(file);
      if (kind === "VP8L") lossless = true;
      offset += 8 + length + (length % 2);
      if (offset > bytes.length) throw invalidImage(file);
    }
    if (!lossless) throw invalidImage(file);
    const image = sharp(bytes, {
      failOn: "warning",
      limitInputPixels: FULL_CARD_WIDTH * FULL_CARD_HEIGHT,
    });
    const metadata = await image.metadata();
    if (
      metadata.format !== "webp" ||
      metadata.width !== FULL_CARD_WIDTH ||
      metadata.height !== FULL_CARD_HEIGHT ||
      (metadata.pages !== undefined && metadata.pages !== 1)
    )
      throw invalidImage(file);
    await image.raw().toBuffer();
  } catch (cause) {
    throw invalidImage(file, cause);
  }
}

/** Keep the shell's original pixels outside the title, including translucent edges. */
export async function encodeTitledCard(
  shell: Buffer,
  rendered: Buffer,
): Promise<Buffer> {
  const raw = {
    width: FULL_CARD_WIDTH,
    height: FULL_CARD_HEIGHT,
    channels: 4 as const,
  };
  const decode = async (bytes: Buffer) => {
    const { data, info } = await sharp(bytes, {
      failOn: "warning",
      limitInputPixels: raw.width * raw.height,
    })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    if (
      info.width !== raw.width ||
      info.height !== raw.height ||
      info.channels !== 4
    )
      throw invalidImage("title");
    return data;
  };
  const [base, face] = await Promise.all([decode(shell), decode(rendered)]);
  let changed = false;
  for (let i = 0; i < base.length; i += 4) {
    const x = (i / 4) % raw.width,
      y = Math.floor(i / 4 / raw.width);
    if (x >= 45 && x < 590 && y >= 35 && y < 116) {
      if (base.readUInt32LE(i) !== face.readUInt32LE(i)) changed = true;
      base.writeUInt32LE(face.readUInt32LE(i), i);
    } else if (
      base[i + 3] !== face[i + 3] ||
      (base[i + 3] === 255 && base.readUInt32LE(i) !== face.readUInt32LE(i))
    ) {
      throw new Error("CARD_TITLE_OUT_OF_BOUNDS");
    }
  }
  if (!changed) throw new Error("CARD_TITLE_MISSING");
  return encodeFullCardImage(await sharp(base, { raw }).png().toBuffer());
}

/** Build-time only: preserve every visible RGBA pixel and the full resolution. */
export async function encodeFullCardImage(png: Buffer): Promise<Buffer> {
  const source = sharp(png, {
    failOn: "warning",
    limitInputPixels: FULL_CARD_WIDTH * FULL_CARD_HEIGHT,
  });
  const { data: before, info } = await source
    .clone()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (
    info.width !== FULL_CARD_WIDTH ||
    info.height !== FULL_CARD_HEIGHT ||
    info.channels !== 4
  )
    throw Object.assign(new Error("Vollkartenauflösung stimmt nicht."), {
      code: "CARD_IMAGE_SOURCE_DIMENSIONS_INVALID",
    });
  const encoded = await source.webp(FULL_CARD_WEBP_OPTIONS).toBuffer();
  const after = await sharp(encoded).ensureAlpha().raw().toBuffer();
  for (let i = 0; i < before.length; i += 4) {
    const alpha = before[i + 3];
    // RGB beneath completely transparent pixels is not part of the image.
    if (
      alpha !== after[i + 3] ||
      (alpha !== 0 &&
        (before[i] !== after[i] ||
          before[i + 1] !== after[i + 1] ||
          before[i + 2] !== after[i + 2]))
    )
      throw Object.assign(
        new Error("Verlustfreie Bildprüfung fehlgeschlagen."),
        {
          code: "CARD_IMAGE_PIXELS_CHANGED",
        },
      );
  }
  return encoded;
}

export async function writeCardImageAtomically(
  file: string,
  bytes: Buffer,
): Promise<void> {
  const temporary = `${file}.${randomUUID()}.next`;
  try {
    await writeFile(temporary, bytes, { flag: "wx" });
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}
