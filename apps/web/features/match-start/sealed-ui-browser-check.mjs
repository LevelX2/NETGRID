// Focused component browser check. No running NETGRID instance, real accounts,
// engine game or production storage; synthetic in-memory API tests UI wiring.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "@playwright/test";

const source = `import React,{useState} from 'react'; import {createRoot} from 'react-dom/client';import {IntlProvider} from 'use-intl/react';import messages from './messages/en.json';import {SealedStartPanel} from './features/match-start/SealedStartPanel';import {SealedDeckEditor} from './features/decks/SealedDeckEditor';import {DeckWorkspaceNavigation} from './features/decks/DeckWorkspaceNavigation';
const ownCard={catalogCardId:404,side:'corp',title:'OwnAgendaExample',type:'agenda',subtypes:[],unique:false,faction:'neutral',setId:'originalset-v1',setName:'Original',collectorNumber:'192',numeric:{agendaPoints:2},text:'',statuses:{catalog_ready:true,playable:true,deck_legal:true}};const foreignCard={...ownCard,catalogCardId:405,title:'ForeignAgendaShouldNotRender'};
import {createAccountDeckWrites} from './features/decks/account-deck-writes';
const copies = [{name:'Unsaved local draft'}];
const fingerprints = {};
const writes = createAccountDeckWrites({
  isCurrent:()=>true, csrfToken:()=>'synthetic',
  updateDrafts:fn=>{ const next=fn(copies); copies.splice(0,copies.length,...next); },
  updateFingerprints:fn=>Object.assign(fingerprints,fn(fingerprints)),
  onBusy:()=>{},
});
writes.loadRecords([]);
const copyToPersonal=writes.create;
function App(){let [view,setView]=useState(null);return <IntlProvider locale='en' messages={messages} timeZone='UTC'>{view?<SealedDeckEditor initial={view} onCopyToPersonal={copyToPersonal} csrf='synthetic' playableCards={[ownCard,foreignCard]} cardDetailsById={{404:ownCard,405:foreignCard}} catalogStatus='ready' onRetryCatalog={()=>{}} navigation={<DeckWorkspaceNavigation accountId='synthetic-account' current={view} onPreparation={()=>setView(null)} onOpen={setView} />}/>:<SealedStartPanel csrf='synthetic' accountId='synthetic-account' allowed initialSide='random' swap={false} format='unlimited' onOpen={setView}/>}</IntlProvider>}createRoot(document.getElementById('root')).render(<App/>);window.testCopies=copies;window.fingerprints=fingerprints;`;
const result = await build({
  stdin: {
    contents: source,
    resolveDir: fileURLToPath(new URL("../../", import.meta.url)),
    loader: "tsx",
  },
  bundle: true,
  platform: "browser",
  jsx: "automatic",
  write: false,
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "warning",
});
const drawn = {
  cardId: 404,
  printingId: "onr_v1_192_corporate-boon",
  setId: "originalset-v1",
  side: "corp",
  rarity: "vital",
};
const session = {
  sessionId: "synthetic-session",
  poolId: "synthetic-pool",
  createdAt: "2026-12-27T00:00:00Z",
  initialSide: "corp",
  status: "building",
  participant: 0,
  requiredSides: ["corp"],
  matchCardPool: "originalset",
  recipe: null,
  possession: [{ cardId: 404, quantity: 2 }],
  boosterCards: [
    {
      packId: "p",
      setId: "originalset-v1",
      profileRevision: "v1",
      patternId: "A",
      cards: [drawn],
    },
  ],
  vitalPack: {
    packId: "v",
    profileId: "original-vital",
    profileRevision: "v1",
    cards: [{ role: "agenda-2", card: drawn }],
  },
  diagnostics: {
    corpCards: 2,
    runnerCards: 0,
    agendaPoints: 4,
    requiredSides: ["corp"],
    missingRequiredDeck: true,
    reviewedBreakerCopies: { wall: 0, "code-gate": 0, sentry: 0 },
  },
  drafts: [],
  registrations: [],
};
let previewStatus = "agenda-secured";
let created = false,
  nextId = 0;
const requests = [];
const errors = [];
const server = createServer(async (req, res) => {
  const url = req.url ?? "/";
  if (url === "/") {
    res.setHeader("content-type", "text/html");
    res.end(
      `<html data-netgrid-server-origin="http://127.0.0.1:${server.address().port}"><body><div id="root"></div><script src="/bundle.js"></script></body></html>`,
    );
    return;
  }
  if (url === "/bundle.js") {
    res.setHeader("content-type", "application/javascript");
    res.end(result.outputFiles[0].contents);
    return;
  }
  if (url === "/api/account/decks" && req.method === "POST") {
    let body = "";
    for await (const chunk of req) body += chunk;
    const { deck } = JSON.parse(body);
    requests.push({ method: req.method, url, data: deck });
    return json({
      deck: {
        cloudDeckId: "personal",
        deckVersion: 1,
        deck: { ...deck, deckId: "personal", deckVersion: "1" },
      },
    });
  }
  if (!url.startsWith("/api/account/sealed")) {
    res.writeHead(404);
    res.end();
    return;
  }
  let body = "";
  for await (const chunk of req) body += chunk;
  const data = body ? JSON.parse(body) : {};
  requests.push({ method: req.method, url, data });
  function json(value) {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(value));
  }
  function record(draft, id, version) {
    return {
      draftId: id,
      version,
      deck: {
        ...draft,
        deckId: id,
        deckVersion: String(version),
        identityCardId: 3,
        cardPoolSnapshotId: "card-snapshot-0.8",
        formatProfileId: "unlimited",
        createdAt: session.createdAt,
        updatedAt: session.createdAt,
      },
    };
  }
  if (req.method === "GET" && url === "/api/account/sealed/proposals")
    return json({ proposals: [] });
  if (req.method === "GET" && url === "/api/account/sealed")
    return json({
      sessions: created
        ? [
            {
              sessionId: session.sessionId,
              createdAt: session.createdAt,
              initialSide: session.initialSide,
              status: session.status,
            },
          ]
        : [],
    });
  if (req.method === "POST" && url.endsWith("/preview"))
    return json({
      feasibility: {
        status: previewStatus,
        boosterCardsPerParticipant: 150,
        minimumBoosterCardsPerSide: 75,
        requiredCorpDecks: 1,
        minimumDeckCards: 45,
        minimumAgendaPointsPerCorpDeck: 18,
        combinedAgendaUpperBound: 80,
        individualAgendaUpperBound: 40,
        individualAgendaLowerBound: 18,
        issues: [],
        advisories: [],
        recommendedMix: [],
      },
    });
  if (req.method === "POST" && url === "/api/account/sealed") {
    created = true;
    session.recipe = data.recipe;
    session.build = {
      settings: data.buildSettings,
      phase: "initial",
      state: "waiting",
      poolVisible: false,
      ownReady: false,
      ownStarted: false,
      selectedDrafts: [],
    };
    return json({
      session: {
        ...session,
        poolId: "",
        possession: [],
        boosterCards: [],
        vitalPack: null,
        drafts: [],
        registrations: [],
      },
    });
  }
  if (req.method === "GET" && url.endsWith(session.sessionId))
    return json({ session });
  if (
    req.method === "POST" &&
    url.endsWith("/build") &&
    data.action === "begin"
  ) {
    session.build = {
      ...session.build,
      state: "building",
      poolVisible: true,
      ownStarted: true,
      startedAt: new Date().toISOString(),
      deadlineAt: new Date(Date.now() + 1800000).toISOString(),
    };
    session.serverTime = new Date().toISOString();
    return json({ session });
  }
  if (req.method === "POST" && url.endsWith("/drafts")) {
    session.drafts.push(record(data.draft, `draft-${++nextId}`, 1));
    return json({ session });
  }
  if (req.method === "PUT" && url.includes("/drafts/")) {
    const id = url.split("/").at(-1);
    const index = session.drafts.findIndex((d) => d.draftId === id);
    session.drafts[index] = record(data.draft, id, data.expectedVersion + 1);
    return json({ session });
  }
  res.writeHead(400);
  json({ error: { code: "synthetic_unexpected_request" } });
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch({
    headless: true,
    args: ["--mute-audio"],
    ...(process.env.NETGRID_TEST_BROWSER_EXECUTABLE
      ? { executablePath: process.env.NETGRID_TEST_BROWSER_EXECUTABLE }
      : {}),
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page
    .getByText("150 booster cards + 14 extra cards per player")
    .waitFor();
  assert.equal(await page.getByTestId("sealed-create").isDisabled(), true);
  const rebuild = page.getByTestId("sealed-deck-switch");
  const swapHint = page.getByText(/adjust the deck for your new side/);
  assert(await rebuild.isHidden());
  await page.getByTestId("sealed-side-swap").click();
  assert.equal(await rebuild.inputValue(), "fixed");
  assert(await swapHint.isHidden());
  await rebuild.selectOption("switch");
  assert(await swapHint.isVisible());
  assert.equal(await rebuild.getAttribute("aria-describedby"), await swapHint.getAttribute("id"));
  await page.getByTestId("sealed-build-mode").selectOption("async");
  assert(await swapHint.isVisible());
  assert(await page.getByTestId("sealed-between-minutes").isHidden());
  await page.getByTestId("sealed-fixed").click();
  assert(await swapHint.isHidden());
  await rebuild.selectOption("fixed");
  await page.getByTestId("sealed-series-games").selectOption("1");
  await page.getByTestId("sealed-build-mode").selectOption("sync");
  const preparations = page.locator("details.sealedPreparations");
  const summary = preparations.locator("summary");
  const code = page.getByTestId("sealed-invitation-code");
  await summary.getByText("No preparations").waitFor();
  assert(await code.isHidden());
  await summary.press("Enter");
  await preparations
    .getByText("You have no saved Sealed preparations.")
    .waitFor();
  await code.fill("unsubmitted");
  const countGets = (url) =>
    requests.filter((req) => req.url === url && req.method === "GET").length;
  const lists = ["/api/account/sealed", "/api/account/sealed/proposals"];
  const before = lists.map(countGets);
  const refresh = preparations.getByRole("button", { name: "Refresh list" });
  await refresh.click();
  await summary.getByText("No preparations").waitFor();
  assert.deepEqual(
    lists.map(countGets),
    before.map((count) => count + 1),
  );
  assert.equal(await code.inputValue(), "unsubmitted");
  await summary.press("Space");
  assert(await code.isHidden());
  const checkMix = page.getByRole("button", { name: "Check booster mix" });
  const vital = page.getByTestId("sealed-vital-profile");
  await vital.selectOption("none");
  for (const status of ["impossible", "with-risk"]) {
    previewStatus = status;
    await checkMix.click();
    const warning = page.locator(
      `[data-testid="sealed-feasibility"][data-status="${status}"]`,
    );
    await warning.locator("strong").waitFor();
    assert(await warning.locator("p").first().isVisible());
    assert.equal(
      await page.getByTestId("sealed-create").isDisabled(),
      status === "impossible",
    );
  }
  previewStatus = "agenda-secured";
  await checkMix.click();
  await page.getByText("Agenda points secured", { exact: true }).waitFor();
  const result = page.getByTestId("sealed-feasibility");
  assert(await result.locator("p").first().isHidden());
  assert.equal(
    await page.locator(".sealedVitalInfo > p").innerText(),
    "All cards come from the selected boosters.",
  );
  await vital.selectOption("original-vital");
  assert(await result.isHidden());
  assert(await page.getByTestId("sealed-create").isDisabled());
  await checkMix.click();
  await result.waitFor();
  await result.locator("summary").click();
  assert(await result.locator("p").first().isVisible());
  await page.getByTestId("sealed-create").click();
  await page.getByTestId("sealed-build-begin").waitFor();
  assert.equal(await page.getByText("OwnAgendaExample").count(), 0);
  const toggle = page.getByTestId("sealed-controls-toggle");
  assert.equal(await toggle.count(), 0);
  await page.getByTestId("sealed-build-begin").click();
  await toggle.waitFor();
  assert.equal(await toggle.getAttribute("aria-expanded"), "false");
  assert(await page.getByTestId("sealed-register").isHidden());
  assert.equal(
    await page.getByRole("button", { name: "New Runner deck" }).isDisabled(),
    true,
  );
  await page.getByRole("button", { name: "New Corp deck" }).click();
  const filter = page.getByTestId("deck-library-filter-toggle");
  const view = page.getByTestId("deck-library-view-toggle");
  const sort = page.getByTestId("deck-library-sort");
  const available = page.getByTestId("sealed-only-available");
  const search = page.getByPlaceholder("Title, rules text, type, subtype");
  await view.waitFor();
  assert(await sort.isHidden());
  assert(await available.isHidden());
  assert(await search.isHidden());
  await view.click();
  await sort.selectOption("cost-asc");
  assert(await search.isHidden());
  await filter.click();
  assert(await sort.isHidden());
  assert(await available.isChecked());
  await search.fill("ForeignAgenda");
  await page.getByText("No matching card found.", { exact: true }).waitFor();
  await search.fill("OwnAgendaExample");
  await view.click();
  assert(await search.isHidden());
  assert(await available.isHidden());
  assert.equal(await sort.inputValue(), "cost-asc");
  await view.click();
  assert(await sort.isHidden());
  const card = page
    .locator(".deckLibraryCard")
    .filter({ hasText: "OwnAgendaExample" });
  await card.waitFor();
  const add = card.getByRole("button", { name: "Add OwnAgendaExample" });
  await add.click();
  await add.click();
  await card.waitFor({ state: "detached" });
  await filter.click();
  assert.equal(await search.inputValue(), "OwnAgendaExample");
  await available.uncheck();
  await card.waitFor();
  assert.equal(await add.isDisabled(), true);
  await filter.click();
  await toggle.press("Enter");
  await page.getByTestId("sealed-register").waitFor();
  assert.equal(await toggle.getAttribute("aria-expanded"), "true");
  await toggle.press("Space");
  assert(await page.getByTestId("sealed-register").isHidden());
  await toggle.click();
  await page
    .getByRole("button", { name: "Save draft", exact: true })
    .first()
    .click();
  await page.getByText("Draft saved.", { exact: true }).waitFor();
  assert.deepEqual(session.drafts[0].deck.cards, [
    { cardId: 404, quantity: 2 },
  ]);
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  await page.getByText("Draft saved.", { exact: true }).waitFor();
  assert.equal(session.drafts.length, 2);
  assert.deepEqual(session.drafts[1].deck.cards, [
    { cardId: 404, quantity: 2 },
  ]);
  await page
    .getByRole("button", { name: "Return to Sealed preparation" })
    .click();
  await summary.getByText("1 preparation", { exact: true }).waitFor();
  assert(await code.isHidden());
  await summary.click();
  await page
    .getByRole("heading", { name: "Saved Sealed preparations" })
    .waitFor();
  await page.getByRole("button", { name: "Open deck builder" }).click();
  await toggle.click();
  await page
    .getByText("My private Sealed pool", { exact: true })
    .first()
    .waitFor();
  assert.equal(session.drafts.length, 2);
  assert.equal(
    requests.filter(
      (req) => req.url === "/api/account/sealed" && req.method === "POST",
    ).length,
    1,
  );
  assert.equal(
    requests.some((req) => req.url.includes("/api/account/decks")),
    false,
  );
  assert.equal(await page.evaluate(() => window.testCopies.length), 1);
  await page.getByRole("button", { name: "Create personal copy" }).click();
  await page.getByText("Personal copy saved.", { exact: true }).waitFor();
  assert.deepEqual(
    await page.evaluate(() => window.testCopies.map((d) => d.cards)),
    [undefined, session.drafts[0].deck.cards],
  );
  assert.equal(
    await page.evaluate(() => window.testCopies[0].name),
    "Unsaved local draft",
  );
  assert.deepEqual(
    await page.evaluate(() => Object.keys(window.fingerprints)),
    ["personal"],
  );
  assert.equal(
    requests.filter((req) => req.url === "/api/account/decks").length,
    1,
  );
  assert.deepEqual(errors, []);
  console.log(
    "SEALED_BROWSER_UI_OK: defaults, preview, allocation, required side, private filter, pool cap, save, independent duplicate, return, reopen; one allocation; personal copy only on explicit request; synthetic API.",
  );
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
