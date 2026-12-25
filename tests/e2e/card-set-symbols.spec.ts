import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { build } from "esbuild";
import { readCardAssetWorkspace } from "../../scripts/lib/card-asset-workspace.mjs";
import images from "../../data/card-assets/maintenance-window/cards.images.json" with { type: "json" };

test("ICE set symbols follow the printed face for both viewers at every scale", async ({
  page,
}, testInfo) => {
  const web = new URL("../../apps/web/", import.meta.url);
  const css = new URL("app/globals.css", web);
  const stylesheet = readFileSync(css, "utf8").replace(
    /@import "([^"]+)";/g,
    (_, path: string) => readFileSync(new URL(path, css), "utf8"),
  );
  const bundle = await build({
    stdin: {
      resolveDir: fileURLToPath(web),
      loader: "tsx",
      contents: `
        import {createRoot} from "react-dom/client";
        import {IntlProvider} from "use-intl/react";
        import messages from "./messages/de.json";
        import {CardView} from "./features/cards/CardView";
        import {CardImagePreferenceContext} from "./features/cards/card-display-settings";
        const ice = [[658,"Argus","sentry"],[659,"Iris","code_gate"],[703,"Spundwand","wall"]];
        createRoot(document.getElementById("root")).render(
          <IntlProvider locale="de" messages={messages} timeZone="UTC">
            <CardImagePreferenceContext.Provider value={{cardImageSourcePreference:"netgrid",cardLanguage:"de",showSetBadges:true}}>
              {["corp","runner"].map(viewer =>
                <div key={viewer} className="fortColumns" data-viewer={viewer}>
                  {[false,true].map(rotated =>
                    <div key={String(rotated)} className={rotated ? "iceLane" : "hand"} style={{display:"flex", gap:8, alignItems:"center"}}>
                      {ice.flatMap(([definitionId,title,subtype]) => [54,108,170].map(width =>
                        <div key={title+width} data-subtype={subtype} style={{width:rotated ? width*1.4 : width,flex:"none"}}>
                          <CardView displayMode="placeholder" card={{
                            instanceId:title+width, known:true, definitionId, title, type:"ice",
                            setId:"maintenance-window", subtypes:[subtype]
                          }}/>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="desktopHandFanCard" style={{width:108,"--desktop-hand-angle":viewer === "corp" ? "-6deg" : "6deg"}}>
                    <CardView displayMode="placeholder" card={{
                      instanceId:"hand", known:true, definitionId:658, title:"Argus",
                      type:"ice", setId:"maintenance-window", subtypes:["sentry"], tapped:true
                    }}/>
                  </div>
                </div>
              )}
            </CardImagePreferenceContext.Provider>
          </IntlProvider>
        );
      `,
    },
    bundle: true,
    outfile: "card-faces.js",
    write: false,
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  await page.setViewportSize({ width: 1560, height: 920 });
  const workspace = readCardAssetWorkspace({
    root: fileURLToPath(new URL("../../", import.meta.url)),
  });
  await page.route("**/api/card-images/**", (route) => {
    const url = new URL(route.request().url());
    const face = images.cards.find(
      (card) => card.de.sha256 === url.searchParams.get("v"),
    )!;
    return route.fulfill({
      ...(workspace.mode === "git"
        ? {
            path: fileURLToPath(
              new URL(
                "../../data/local-assets/card-images/" + face.de.file,
                import.meta.url,
              ),
            ),
          }
        : {
            body: workspace.resolveGameImage({
              logicalPath: face.de.file,
              printingId: face.printingId,
              language: "de",
              sha256: face.de.sha256,
              byteSize: face.de.byteSize,
            }).bytes,
          }),
      contentType: "image/webp",
    });
  });
  await page.setContent(
    '<!doctype html><base href="https://netgrid.test"><main id="root"></main>',
  );
  await page.addStyleTag({ content: stylesheet });
  for (const file of bundle.outputFiles) {
    if (file.path.endsWith(".css"))
      await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
  const cards = page.locator("[data-subtype] .card.withImage");
  await expect(cards).toHaveCount(36);
  await cards
    .locator("img")
    .evaluateAll((imgs) =>
      Promise.all(imgs.map((img) => (img as HTMLImageElement).decode())),
    );
  await page.screenshot({
    path: testInfo.outputPath("ice.png"),
    fullPage: true,
  });
  for (const viewer of ["corp", "runner"]) {
    const symbol = page.locator(
      `[data-viewer="${viewer}"] .desktopHandFanCard .cardSetSymbol`,
    );
    const angle = await symbol.evaluate((svg) => {
      const { a, b } = (svg as SVGSVGElement).getScreenCTM()!;
      return (Math.atan2(b, a) * 180) / Math.PI;
    });
    expect(angle).toBeCloseTo((viewer === "corp" ? -6 : 6) - 1.5, 1);
  }
  const faces = await cards.evaluateAll((elements) =>
    elements.map((card) => {
      const image = card.querySelector("img")!.getBoundingClientRect();
      const symbol = card.querySelector<SVGSVGElement>(".cardSetSymbol")!;
      const box = symbol.getBoundingClientRect();
      const { a, b } = symbol.getScreenCTM()!;
      const rotated = !!card.closest(".iceLane");
      return {
        rotated,
        split:
          card.closest("[data-subtype]")!.getAttribute("data-subtype") !==
          "sentry",
        angle: (Math.atan2(b, a) * 180) / Math.PI,
        width: rotated ? image.height : image.width,
        size: box.width,
        right: rotated
          ? (box.top - image.top) / image.height
          : (image.right - box.right) / image.width,
        bottom: rotated
          ? (image.right - box.right) / image.width
          : (image.bottom - box.bottom) / image.height,
      };
    }),
  );
  for (const face of faces) {
    expect(face.angle).toBeCloseTo(face.rotated ? -90 : 0, 1);
    expect(face.right).toBeCloseTo(0.08, 2);
    expect(face.bottom).toBeCloseTo(face.split ? 0.065 : 0.49, 2);
    expect(face.size).toBeCloseTo(
      Math.max(Math.min(face.width * 0.18, 10), face.width * 0.12),
      1,
    );
  }
});
