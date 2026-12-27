import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import names from "../../apps/web/i18n/standard-deck-names.json" with { type: "json" };
import de from "../../apps/web/messages/de.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };

const web = new URL("../../apps/web/", import.meta.url);
const cssUrl = new URL("app/globals.css", web);
const css = readFileSync(cssUrl, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, p: string) => readFileSync(new URL(p, cssUrl), "utf8"),
);
const client = build({
  stdin: {
    loader: "tsx",
    resolveDir: fileURLToPath(web),
    contents: `
      import {createRoot} from "react-dom/client";
      import {IntlProvider} from "use-intl/react";
      import {useState} from "react";
      import {PlayerPanel,OpponentPanel} from "./features/game-board/SideStatusPanels";
      import {DeckIconPicker} from "./features/decks/DeckIcon";
      import {DeckSlotSelect} from "./features/decks/DeckSelectionControls";
      const {locale,messages,deckMetadata}=window.fixture;
      const noop=()=>{};
      function Demo(){
       const [icon,setIcon]=useState("Ghost");
       const [mode,setMode]=useState("human");
       const view={side:"runner",phase:"runner_action_phase",turnSerial:1,own:{identity:{}},opponent:{identity:{}},deckMetadata};
       if(mode==="simulation"){
         view.ownDeckGuideRef={standardDeckId:"standard_runner_umweg_uebers_archiv"};
         view.aiOpponentStandardDeckId="standard_corp_noch_eine_tuer";
       }
       const panel={view,showResourceStats:false,scoreAreaCards:[],agendaPointsToWin:7,onToggleScoreArea:noop};
       return <IntlProvider locale={locale} messages={messages} timeZone="Europe/Berlin">
         <div className="deckDetailsHeader">
           <DeckIconPicker id={icon} name="Night Shift" onChange={setIcon}/>
         </div>
         <div className="matchStartConsole"><div className="matchStartDecks">
         <DeckSlotSelect label="Runner" side="runner" source="local"
           selectedLocalDeckId="my-deck" selectedSnapshotId=""
           snapshots={[{deckSnapshotId:"example",sourceDeckId:"standard_runner_rent_i_con_shellspiel_2026_07_17",name:"Shell Game"}]}
           localDecks={[{deckId:"my-deck",iconId:icon,name:"Night Shift"}]}
           onSource={noop} onSnapshot={noop} onLocalDeck={noop}/>
         </div></div>
         <OpponentPanel {...panel} aiControlled={mode==="ai"||mode==="simulation"} displayName={mode==="ai"?"NETGRID":"Nova"} portraitId={mode==="guest"?undefined:"runner-3"} deckIconId="Rocket"/>
         <PlayerPanel {...panel} aiControlled={mode==="simulation"} displayName="Sam" portraitId="corp-1" title="Runner" deckIconId={icon}/>
         {["guest","ai","simulation"].map(m=><button type="button" key={m} onClick={()=>setMode(m)}>{m}</button>)}
       </IntlProvider>
      }
      createRoot(document.querySelector("main")).render(<Demo/>);
    `,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  define: { "process.env.NODE_ENV": '"production"' },
});

for (const [locale, messages, width] of [
  ["de", de, 1280],
  ["en", en, 375],
  ["fr", fr, 320],
] as const) {
  test(`deck motif selection, ${locale}, ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: width > 500 ? 840 : 640 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("https://netgrid.test/portraits/*", async (route) => {
      const file = new URL(route.request().url()).pathname.split("/").pop();
      if (file !== "corp.webp" && file !== "runner.webp") return route.abort();
      await route.fulfill({
        contentType: "image/webp",
        body: readFileSync(new URL("public/portraits/" + file, web)),
      });
    });
    await page.setContent(
      '<!doctype html><html><head><base href="https://netgrid.test/"></head><body><main class="app" data-theme="black" style="display:block;height:100dvh"></main></body></html>',
    );
    await page.addStyleTag({ content: css });
    const deckMetadata = {
      own: { deckName: "Night Shift – " + "W".repeat(106) },
      opponent: { deckName: "Tax & Punish" },
    };
    await page.addScriptTag({
      content:
        "window.fixture=" +
        JSON.stringify({ locale, messages, deckMetadata }) +
        ";" +
        (await client).outputFiles[0]!.text,
    });
    const t = messages.Decks.icons;
    const trigger = page.getByRole("button", { name: t.choose, exact: true });
    const selected = page.locator(".deckSlotTrigger [data-deck-icon]");
    await expect(selected).toHaveAttribute("data-deck-icon", "Ghost");
    await trigger.click();
    const gallery = page.getByRole("dialog");
    await expect(gallery.getByRole("radio")).toHaveCount(
      Object.keys(t.motifs).length,
    );
    await expect(
      gallery.getByRole("radio", { name: t.motifs.Ghost, exact: true }),
    ).toBeFocused();
    expect(
      await gallery.evaluate(
        (d) =>
          d.scrollWidth <= d.clientWidth &&
          d.getBoundingClientRect().right <= innerWidth,
      ),
    ).toBe(true);
    await gallery.screenshot({ path: info.outputPath("deck-gallery.png") });
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Escape");
    await expect(gallery).not.toBeVisible();
    await expect(selected).toHaveAttribute("data-deck-icon", "Ghost");
    await trigger.click();
    await gallery.getByRole("button", { name: t.random }).click();
    await expect(
      gallery.getByRole("radio", { name: t.motifs.Ghost, exact: true }),
    ).not.toBeChecked();
    await gallery.locator("label:has([data-deck-icon=Vault])").click();
    await gallery.getByRole("button", { name: t.apply }).click();
    await expect(selected).toHaveAttribute("data-deck-icon", "Vault");
    const own = page.locator(".sideStatusPanel.side-runner");
    const opponent = page.locator(".sideStatusPanel.side-corp");
    await expect(own.locator("[data-deck-icon=Vault]")).toBeVisible();
    await expect(opponent.locator("[data-deck-icon]")).toHaveCount(0);
    const tooltip = page.getByRole("tooltip");
    await own.locator("[data-deck-icon]").hover();
    await expect(tooltip).toHaveText(deckMetadata.own.deckName);
    expect(
      await tooltip.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return (
          rect.left >= 0 &&
          rect.right <= innerWidth &&
          rect.top >= 0 &&
          rect.bottom <= innerHeight &&
          element.scrollWidth <= element.clientWidth &&
          element.scrollHeight <= element.clientHeight
        );
      }),
    ).toBe(true);
    await opponent.locator(".playerPortrait").hover();
    await expect(tooltip).toHaveCount(0);
    await expect(
      opponent.getByRole("img", { name: deckMetadata.opponent.deckName }),
    ).toHaveCount(0);
    await expect(own.locator(".playerPortrait")).toHaveAttribute(
      "data-portrait",
      "corp-1",
    );
    await expect(opponent.locator(".playerPortrait")).toHaveAttribute(
      "data-portrait",
      "runner-3",
    );
    await page.getByRole("button", { name: "guest", exact: true }).click();
    await expect(opponent.locator(".playerPortrait")).toHaveCount(0);
    await expect(opponent.locator("[data-deck-icon]")).toHaveCount(0);
    await expect(opponent).toContainText("Nova");
    await page.getByRole("button", { name: "ai", exact: true }).click();
    await expect(opponent.locator(".aiPortrait")).toBeVisible();
    await opponent.locator("[data-deck-icon]").hover();
    await expect(tooltip).toHaveText(deckMetadata.opponent.deckName);
    await opponent.locator(".aiPortrait").hover();
    await expect(tooltip).toHaveCount(0);
    await expect(opponent.locator("[data-portrait]")).toHaveCount(0);
    await expect(opponent.locator("[data-deck-icon=Rocket]")).toBeVisible();
    await expect(own.locator("[data-portrait=corp-1]")).toBeVisible();
    await opponent.screenshot({ path: info.outputPath("deck-bars.png") });
    await page.getByRole("button", { name: "simulation", exact: true }).click();
    await expect(page.locator(".aiPortrait")).toHaveCount(2);
    await expect(own.getByRole("img", {name: names.standard_runner_umweg_uebers_archiv[locale], exact:true})).toBeVisible();
    await expect(opponent.getByRole("img", {name: names.standard_corp_noch_eine_tuer[locale], exact:true})).toBeVisible();
    await expect(page.locator("[data-portrait]")).toHaveCount(0);
    await expect(own.locator("[data-deck-icon=Vault]")).toBeVisible();
    await trigger.click();
    await expect(
      gallery.getByRole("radio", { name: t.motifs.Vault, exact: true }),
    ).toBeChecked();
    await page.keyboard.press("Escape");
    await page.locator(".deckSlotTrigger").click();
    // This isolated fixture has no legality reports. Reveal unverified entries explicitly.
    await page.locator(".deckSlotFilter input").check();
    await expect(
      page.locator(".deckSlotOption [data-deck-icon=Boxes]"),
    ).toBeVisible();
    await expect(
      page.locator(".deckSlotOption [data-deck-icon=Vault]"),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });
}
