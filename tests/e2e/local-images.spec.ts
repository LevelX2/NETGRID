import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { BASE_URL, waitForMatchStartPreferences } from "./helpers/match-flow";

test("Firefox imports a local IMG07 pack, keeps it after reload and removes it without upload", async ({
  page,
}, info) => {
  test.setTimeout(150000);
  const root = info.outputPath("synthetic");
  const { file, folder, count } = JSON.parse(
    execFileSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "--input-type=module",
        "-e",
        `
 import {createRequire} from "node:module";
 import {mkdirSync,writeFileSync} from "node:fs";
 import {resolve} from "node:path";
 import {createRuntimeCardsById} from "./packages/catalog/src/index.ts";
 import {serializeCardImageMappingCsv} from "./packages/card-images/src/csv.ts";
 import {buildPrivateCardImagePack,buildPrivateCardImagePackZip} from "./packages/card-images/src/packs.ts";
 const sharp=createRequire(resolve("apps/web/package.json"))("sharp");
 const root=process.argv[1];
 mkdirSync(root,{recursive:true});
 await sharp({create:{width:360,height:504,channels:3,background:"#205090"}}).png().toFile(resolve(root,"sample.png"));
 const cards=Object.values(createRuntimeCardsById()).filter(c=>c.setId==="classic");
 const mappingFile=resolve(root,"mapping.csv");
 writeFileSync(mappingFile,serializeCardImageMappingCsv(cards,new Map(cards.map(c=>[c.printingId,{source:"sample.png"}]))));
 const options={mappingFile,profileId:"classic",pathOptions:{env:{NETGRID_DATA_ROOT:root}}};
 const {outputFile:file}=await buildPrivateCardImagePackZip(options);
 const {outputDirectory:folder}=await buildPrivateCardImagePack(options);
 console.log(JSON.stringify({file,folder,count:cards.length}));
 `,
        root,
      ],
      { encoding: "utf8" },
    ),
  ) as { file: string; folder: string; count: number };
  const uploads: string[] = [];
  page.on("request", (r) => {
    if (r.postDataBuffer()?.length && !r.url().includes("/_next/"))
      uploads.push(new URL(r.url()).pathname);
  });
  await page.goto(BASE_URL);
  await waitForMatchStartPreferences(page);
  async function settings() {
    await page.getByRole("button", { name: "Optionen", exact: true }).click();
    await page.getByRole("tab", { name: "Karten", exact: true }).click();
  }
  await settings();
  const ui = page.locator(".localImagePackages");
  await expect(ui).toBeVisible();
  await expect(ui.locator(".packageBody")).toBeHidden();
  await ui.locator("summary").press("Enter");
  await expect(ui.locator(".packageBody")).toBeVisible();
  uploads.length = 0;
  const zip = ui.locator('input[accept*="zip"]');
  await zip.setInputFiles(file);
  await page.getByRole("tab", { name: "Darstellung", exact: true }).click();
  await expect(ui).toHaveCount(0);
  await page.getByRole("tab", { name: "Karten", exact: true }).click();
  await ui
    .getByRole("button", { name: "Importieren", exact: true })
    .click({ timeout: 45000 });
  await expect(ui).toContainText(count + " Karten ·", { timeout: 30000 });
  expect(uploads).toEqual([]);
  await page.setViewportSize({ width: 1280, height: 1200 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: info.outputPath("cards-packs.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 375, height: 900 });
  await expect(ui.getByRole("button", { name: "ZIP auswählen" })).toBeVisible();
  expect(
    await ui.evaluate((e) => e.scrollWidth - e.clientWidth),
  ).toBeLessThanOrEqual(1);
  await ui.screenshot({ path: info.outputPath("cards-packs-mobile.png") });
  await page.setViewportSize({ width: 1280, height: 900 });
  await ui.locator("input[webkitdirectory]").setInputFiles(folder);
  await expect(
    ui.getByRole("button", { name: "Paket ersetzen" }),
  ).toBeVisible();
  await ui.getByRole("button", { name: "Abbrechen" }).click();
  const fileName = join(
    folder,
    "images",
    readdirSync(join(folder, "images")).sort().at(-1)!,
  );
  const bytes = readFileSync(fileName);
  bytes[bytes.length - 1] = bytes.at(-1)! ^ 1;
  writeFileSync(fileName, bytes);
  await ui.locator("input[webkitdirectory]").setInputFiles(folder);
  await ui.getByRole("button", { name: "Paket ersetzen" }).click();
  await expect(ui.getByRole("alert")).toContainText("stimmt nicht");
  await expect(ui).toContainText(count + " Karten ·");
  await zip.setInputFiles({
    name: "broken.zip",
    mimeType: "application/zip",
    buffer: Buffer.from("broken"),
  });
  await expect(ui.getByRole("alert")).toBeVisible();
  await page
    .getByRole("combobox", { name: "Sprache der Karten" })
    .selectOption("de");
  await page
    .getByRole("combobox", { name: "Bevorzugte Bildquelle" })
    .selectOption("personal");
  await expect(page.locator(".cardImageSourceControl .meta")).toContainText(
    "Vorrang vor der Kartensprache",
  );
  await page.reload();
  await waitForMatchStartPreferences(page);
  async function card() {
    await page.getByRole("button", { name: "Katalog", exact: true }).click();
    await page.locator("#catalogSearch").fill("Superserum");
    await page
      .locator(".catalogItem")
      .filter({ hasText: "Superserum" })
      .first()
      .click();
    return page.locator(".catalogImagePreview .card img").first();
  }
  const image = await card();
  await expect(image).toHaveAttribute("src", /^blob:/);
  await expect(image).toHaveJSProperty("naturalWidth", 360);
  const other = await page.context().newPage();
  await other.route("**/api/account/session", (route) =>
    route.fulfill({
      json: {
        account: {
          accountId: "second",
          displayName: "Second",
          status: "active",
          role: "user",
        },
        session: {
          sessionId: "second-session",
          accountId: "second",
          authStrength: "local_profile",
          expiresAt: "2099-01-01T00:00:00Z",
        },
        csrfToken: "test-only",
      },
    }),
  );
  await other.route("**/api/account/ui-preferences", (route) =>
    route.fulfill({
      json: {
        chronicleWidth: "wide",
        options: {
          images: JSON.stringify({
            cardLanguage: "de",
            cardImageSourcePreference: "personal",
            showSetBadges: true,
          }),
        },
      },
    }),
  );
  await other.goto(BASE_URL);
  await expect(other.getByRole("button", { name: /Second.*Profil/ })).toBeVisible();
  await other.getByRole("button", { name: "Neues Spiel", exact: true }).click();
  await expect(other.getByTestId("match-start-account-name")).toHaveText(
    "Second",
  );
  await other.getByRole("button", { name: "Optionen", exact: true }).click();
  await other.getByRole("tab", { name: "Karten", exact: true }).click();
  await expect(other.locator(".localImagePackages")).toBeVisible();
  await other.locator(".localImagePackages summary").click();
  await expect(other.locator(".localImagePackages")).not.toContainText(
    count + " Karten ·",
  );
  await expect(
    other.getByRole("combobox", { name: "Bevorzugte Bildquelle" }),
  ).toHaveValue("personal");
  await other.close();
  await settings();
  await ui.locator("summary").click();
  page.once("dialog", (dialog) => dialog.accept());
  await ui.getByRole("button", { name: "Entfernen" }).click();
  await expect(ui).not.toContainText(count + " Karten ·");
  await expect(await card()).toHaveAttribute("src", /source=netgrid/);
});
