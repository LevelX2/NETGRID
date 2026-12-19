import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import images from "../../lib/shell-images.json";

const access = (file: string) =>
  readFileSync(
    new URL(
      "../../../../scripts/linux/private-access/" + file,
      import.meta.url,
    ),
    "utf8",
  );

describe("versioned shell images", () => {
  it.each(Object.entries(images))(
    "ships %s at the original resolution under its content hash",
    async (key, path) => {
      const file = new URL("../../public" + path, import.meta.url);
      const bytes = readFileSync(file);
      const hash = createHash("sha256")
        .update(bytes)
        .digest("hex")
        .slice(0, 12);
      expect(path.endsWith(`.${hash}.webp`)).toBe(true);
      const png = readFileSync(
        new URL(file.href.replace(`.${hash}.webp`, ".png")),
      );
      const { width, height } = await sharp(png).metadata();
      expect(await sharp(bytes).metadata()).toMatchObject({
        format: "webp",
        width,
        height,
      });
      expect(bytes.length).toBeLessThan(png.length);
      if (key === "wordmark") {
        // Lossless WebP omits RGB under fully transparent pixels. Check all
        // alpha values and every RGB channel with nonzero coverage exactly.
        const rendered = async (data: Buffer) => {
          const rgba = await sharp(data).ensureAlpha().raw().toBuffer();
          for (let i = 0; i < rgba.length; i += 4) {
            if (rgba[i + 3] === 0) rgba.fill(0, i, i + 3);
          }
          return rgba;
        };
        expect((await rendered(bytes)).equals(await rendered(png))).toBe(true);
      }
    },
  );

  it.each(["contabo.conf", "nginx.conf"])(
    "shares only the login images before authentication in %s",
    (file) => {
      const html = access("_netgrid_login.html");
      const config = access(file);
      expect(html).toContain(`href="${images.world}"`);
      expect(html).toContain(`src="${images.wordmark}"`);
      for (const url of [images.world, images.wordmark]) {
        const location = config.split(`location = ${url} {`)[1]?.split("}")[0];
        expect(location).toContain(
          "root /opt/netgrid/current/apps/web/public;",
        );
        expect(location).toContain("default_type image/webp;");
        expect(location).toContain("expires 365d;");
      }
      for (const url of [images.black, images.white]) {
        expect(config).not.toContain(url);
        expect(html).not.toContain(url);
      }
      expect(config).toMatch(
        /location \/ \{\s+auth_request \/_netgrid_session;/,
      );
    },
  );
});
