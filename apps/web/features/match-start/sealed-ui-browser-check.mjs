// Focused component browser check. No running NETGRID instance, real accounts,
// engine game or production storage; synthetic in-memory API tests UI wiring.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium, firefox } from "@playwright/test";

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
const syntheticAccount=new URLSearchParams(location.search).get('account')||'synthetic-account';function App(){let [view,setView]=useState(null);window.s13View=view;return <IntlProvider locale='en' messages={messages} timeZone='UTC'>{view?<SealedDeckEditor initial={view} onCopyToPersonal={copyToPersonal} csrf='synthetic' playableCards={[ownCard,foreignCard]} cardDetailsById={{404:ownCard,405:foreignCard}} catalogStatus='ready' onRetryCatalog={()=>{}} navigation={<DeckWorkspaceNavigation accountId={syntheticAccount} current={view} onPersonal={()=>setView(null)} onPreparation={()=>setView(null)} onOpen={setView} />}/>:<SealedStartPanel csrf='synthetic' accountId={syntheticAccount} allowed initialSide='random' swap={false} format='unlimited' onOpen={setView}/>}</IntlProvider>}createRoot(document.getElementById('root')).render(<App/>);window.testCopies=copies;window.fingerprints=fingerprints;`;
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
const inviteRecords = new Map();
const peerSessions = new Map();
let nextInvite = 0;
function proposalView(record, account) {
  const owner = record.owner === account;
  return {
    proposalId: record.id,
    createdAt: record.createdAt,
    expiresAt: record.expiresAt,
    recipe: record.recipe,
    buildSettings: record.buildSettings,
    initialSide: record.initialSide,
    role: owner ? "owner" : "invitee",
    status: record.guest ? "accepted" : "proposed",
    ...(owner && !record.guest ? { invitationCode: record.id } : {}),
  };
}
function prepView(record, account) {
  const owner = record.owner === account;
  const visible = record.buildSettings.timing === "async";
  return {
    ...structuredClone(session),
    sessionId: record.id,
    poolId: visible ? `${record.id}-${owner ? "pool-a" : "pool-b"}` : "",
    recipe: record.recipe,
    initialSide: "corp",
    pvp: true,
    invitationPending: !record.guest,
    participant: owner ? 0 : 1,
    opponentReady: false,
    status: "building",
    drafts: [],
    registrations: [],
    possession: visible ? [{ cardId: owner ? 404 : 405, quantity: 2 }] : [],
    boosterCards: visible
      ? [
          {
            packId: "p",
            setId: "originalset-v1",
            profileRevision: "v1",
            patternId: "A",
            cards: [{ ...drawn, cardId: owner ? 404 : 405 }],
          },
        ]
      : [],
    vitalPack: null,
    requiredSides: ["corp"],
    build: {
      settings: record.buildSettings,
      phase: "initial",
      state: visible ? "building" : "waiting",
      poolVisible: visible,
      ownReady: false,
      ownStarted: visible,
      selectedDrafts: [],
    },
  };
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1").pathname;
  const account =
    req.headers["x-netgrid-synthetic-account"] ?? "synthetic-account";
  if (url === "/") {
    res.setHeader("content-type", "text/html");
    res.end(
      `<!doctype html><html data-netgrid-server-origin="http://127.0.0.1:${server.address().port}"><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/globals.css"><link rel="stylesheet" href="/styles/entry.css"><link rel="stylesheet" href="/styles/match-start.css"></head><body><main id="root" class="matchStartConsole"></main><script src="/bundle.js"></script></body></html>`,
    );
    return;
  }
  if (url === "/globals.css" || /^\/styles\/[a-z0-9-]+\.css$/.test(url)) {
    res.setHeader("content-type", "text/css");
    res.end(await readFile(new URL(`../../app${url}`, import.meta.url)));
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
  function json(value, status = 200) {
    res.statusCode = status;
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
  const proposalsPath = "/api/account/sealed/proposals";
  if (req.method === "POST" && url === proposalsPath) {
    const now = new Date();
    const record = {
      id: `synthetic-invite-${++nextInvite}`,
      owner: account,
      guest: null,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 7 * 86400000).toISOString(),
      recipe: data.recipe,
      buildSettings: data.buildSettings,
      initialSide: data.initialSide,
    };
    inviteRecords.set(record.id, record);
    if (record.buildSettings.timing === "async")
      peerSessions.set(`${account}:${record.id}`, prepView(record, account));
    return json({ proposal: proposalView(record, account) });
  }
  if (req.method === "GET" && url === proposalsPath)
    return json({
      proposals: [...inviteRecords.values()]
        .filter((r) => r.owner === account || r.guest === account)
        .map((r) => proposalView(r, account)),
    });
  if (url.startsWith(`${proposalsPath}/`)) {
    const code = url.slice(proposalsPath.length + 1).split("/")[0];
    if (code === "expired" || code === "withdrawn")
      return json({ error: { code: "sealed_proposal_expired" } }, 400);
    const record = inviteRecords.get(code);
    if (
      !record ||
      (record.guest && record.guest !== account && record.owner !== account)
    )
      return json({ error: { code: "sealed_session_not_found" } }, 404);
    if (req.method === "GET")
      return json({ proposal: proposalView(record, account) });
    if (req.method === "POST" && url.endsWith("/accept")) {
      assert.notEqual(account, record.owner);
      assert.deepEqual(data.recipe, record.recipe);
      assert.deepEqual(data.buildSettings, record.buildSettings);
      assert.equal(data.initialSide, record.initialSide);
      record.guest = account;
      if (!peerSessions.has(`${record.owner}:${record.id}`))
        peerSessions.set(
          `${record.owner}:${record.id}`,
          prepView(record, record.owner),
        );
      if (!peerSessions.has(`${account}:${record.id}`))
        peerSessions.set(`${account}:${record.id}`, prepView(record, account));
      peerSessions.get(`${record.owner}:${record.id}`).invitationPending =
        false;
      peerSessions.get(`${account}:${record.id}`).invitationPending = false;
      return json({ session: peerSessions.get(`${account}:${record.id}`) });
    }
  }
  if (
    req.method === "GET" &&
    url === "/api/account/sealed" &&
    account !== "synthetic-account"
  ) {
    return json({
      sessions: [...peerSessions.entries()]
        .filter(([id]) => id.startsWith(`${account}:`))
        .map(([, view]) => ({
          sessionId: view.sessionId,
          createdAt: view.createdAt,
          initialSide: view.initialSide,
          status: view.status,
          pvp: true,
          build: view.build,
        })),
    });
  }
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
  if (req.method === "GET" && account !== "synthetic-account") {
    const requested = peerSessions.get(`${account}:${url.split("/").at(-1)}`);
    return requested
      ? json({ session: requested })
      : json({ error: { code: "sealed_session_not_found" } }, 404);
  }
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
  json({ error: { code: "synthetic_unexpected_request" } }, 400);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  const useChromium = process.env.NETGRID_TEST_BROWSER === "chromium";
  browser = await (useChromium ? chromium : firefox).launch({
    headless: true,
    ...(useChromium
      ? { args: ["--mute-audio"] }
      : { firefoxUserPrefs: { "media.volume_scale": "0.0" } }),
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
  await page.getByTestId("sealed-advanced-options").locator("summary").click();
  assert.equal(await page.getByTestId("sealed-build-mode").inputValue(), "async");
  await page.getByTestId("sealed-build-mode").selectOption("sync");
  await page.getByTestId("sealed-side-swap").click();
  assert.equal(await rebuild.inputValue(), "fixed");
  assert(await swapHint.isHidden());
  await rebuild.selectOption("switch");
  assert(await swapHint.isVisible());
  assert.equal(
    await rebuild.getAttribute("aria-describedby"),
    await swapHint.getAttribute("id"),
  );
  await page.getByTestId("sealed-build-mode").selectOption("async");
  assert(await swapHint.isVisible());
  assert(await page.getByTestId("sealed-between-minutes").isHidden());
  await page.getByTestId("sealed-fixed").click();
  assert(await swapHint.isHidden());
  await rebuild.selectOption("fixed");
  await page.getByTestId("sealed-series-games").selectOption("1");
  await page.getByTestId("sealed-build-mode").selectOption("sync");
  const newPath = page.getByTestId("sealed-entry-new");
  const invitePath = page.getByTestId("sealed-entry-invite");
  const resumePath = page.getByTestId("sealed-entry-resume");
  const code = page.getByTestId("sealed-invitation-code");
  assert.equal(await newPath.getAttribute("aria-pressed"), "true");
  assert.equal(await code.count(), 0);
  await invitePath.focus();
  await invitePath.press("Enter");
  await code.waitFor();
  assert.equal(await page.getByTestId("sealed-create").count(), 0);
  await code.fill("unsubmitted");
  await resumePath.focus();
  await resumePath.press("Space");
  await page.getByText("You have no saved Sealed preparations.").waitFor();
  assert.equal(await code.count(), 0);
  const countGets = (url) =>
    requests.filter((req) => req.url === url && req.method === "GET").length;
  const lists = ["/api/account/sealed", "/api/account/sealed/proposals"];
  const before = lists.map(countGets);
  await page.getByRole("button", { name: "Refresh list" }).click();
  await page.getByText("List refreshed.").waitFor();
  assert.deepEqual(
    lists.map(countGets),
    before.map((count) => count + 1),
  );
  await invitePath.click();
  assert.equal(await code.inputValue(), "");
  await newPath.click();
  assert.equal(await code.count(), 0);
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
  assert(await search.isVisible());
  await view.click();
  await sort.selectOption("cost-asc");
  assert(await search.isVisible());
  await filter.click();
  assert(await sort.isHidden());
  assert(await available.isChecked());
  await search.fill("ForeignAgenda");
  await page.getByText("No matching card found.", { exact: true }).waitFor();
  await search.fill("OwnAgendaExample");
  await view.click();
  assert(await search.isVisible());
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
  await page.evaluate(() => window.scrollBy(0, 360));
  await toggle.press("Enter");
  await page.getByTestId("sealed-register").waitFor();
  assert.equal(await toggle.getAttribute("aria-expanded"), "true");
  await page.waitForFunction(() => {
    const bar = document.querySelector(".sealedStatusBar");
    const nav = document.querySelector(".deckWorkspaceNavigation");
    return bar && nav && nav.getBoundingClientRect().top >= bar.getBoundingClientRect().bottom - 1;
  }, undefined, { timeout: 3000 });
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
    .getByRole("button", { name: "Go to Sealed start" })
    .click();
  await resumePath
    .locator(".sealedEntryCount")
    .getByText("1", { exact: true })
    .waitFor();
  assert.equal(await code.count(), 0);
  await resumePath.click();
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
  await page.getByRole("button", { name: "Copy to My decks" }).click();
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
  // Two independent synthetic browser contexts; never real accounts. The
  // server-native tests separately prove the real authority/reservation rules.
  const ownerContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    extraHTTPHeaders: { "x-netgrid-synthetic-account": "account-a" },
  });
  const guestContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    extraHTTPHeaders: { "x-netgrid-synthetic-account": "account-b" },
  });
  const ownerPage = await ownerContext.newPage(),
    guestPage = await guestContext.newPage();
  ownerPage.on("pageerror", (error) => errors.push(String(error)));
  guestPage.on("pageerror", (error) => errors.push(String(error)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const screenshotDir = process.env.NETGRID_TEST_SCREENSHOT_DIR;
  async function screenshot(target, name) {
    const fits = await target
      .locator(".sealedEntryChoices")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
    assert.equal(fits, true, `Entry controls overflow in ${name}`);
    if (!screenshotDir) return;
    await mkdir(screenshotDir, { recursive: true });
    await target.screenshot({
      path: path.join(screenshotDir, `${name}.png`),
      fullPage: true,
    });
  }
  try {
    await ownerPage.goto(`${origin}/?account=account-a`);
    await guestPage.goto(`${origin}/?account=account-b`);
    await ownerPage.getByTestId("sealed-opponent-pvp").click();
    await ownerPage.getByTestId("sealed-advanced-options").locator("summary").click();
    await ownerPage.getByTestId("sealed-build-mode").selectOption("async");
    await ownerPage.getByTestId("sealed-trace").selectOption("classic_blind");
    await ownerPage.getByTestId("sealed-game-clock").selectOption("player_clock");
    await screenshot(ownerPage, "s13-new-wide");
    await ownerPage.setViewportSize({ width: 390, height: 844 });
    await screenshot(ownerPage, "s13-new-narrow");
    await ownerPage.setViewportSize({ width: 1440, height: 900 });
    await ownerPage.getByRole("button", { name: "Check booster mix" }).click();
    await ownerPage.getByTestId("sealed-create").click();
    await ownerPage
      .getByText("Invitation created.", { exact: false })
      .waitFor();
    assert.equal(
      await ownerPage
        .getByTestId("sealed-entry-resume")
        .getAttribute("aria-pressed"),
      "true",
    );
    assert.equal(
      await ownerPage
        .getByText("Saved Sealed preparations", { exact: true })
        .evaluate((el) => el === document.activeElement),
      true,
    );
    const invitationCode = await ownerPage
      .locator(".sealedProposal input[readonly]")
      .inputValue();
    assert.ok(invitationCode);
    assert.equal(
      await ownerPage
        .getByRole("button", { name: "Open deck builder" })
        .isVisible(),
      true,
    );
    await screenshot(ownerPage, "s13-owner-resume-wide");
    await ownerPage.setViewportSize({ width: 390, height: 844 });
    await screenshot(ownerPage, "s13-owner-resume-narrow");
    await ownerPage.setViewportSize({ width: 1440, height: 900 });
    await guestPage.getByTestId("sealed-entry-invite").focus();
    await guestPage.getByTestId("sealed-entry-invite").press("Enter");
    const guestCode = guestPage.getByTestId("sealed-invitation-code");
    const viewInvite = guestPage.getByRole("button", {
      name: "View invitation",
    });
    for (const [invalid, message] of [
      ["invalid", "The code is invalid"],
      ["expired", "The invitation has expired"],
      ["withdrawn", "The invitation has expired"],
    ]) {
      await guestCode.fill(invalid);
      await viewInvite.click();
      await guestPage.getByRole("alert").filter({ hasText: message }).waitFor();
      assert.equal(
        await guestPage.getByTestId("sealed-invitation-preview").count(),
        0,
      );
    }
    const beforePreview = requests.filter((r) =>
      r.url.endsWith("/accept"),
    ).length;
    await guestCode.fill(invitationCode);
    await guestCode.press("Enter");
    await guestPage.getByTestId("sealed-invitation-preview").waitFor();
    await guestPage.getByTestId("sealed-invitation-preview").getByText(/20 min/i).waitFor();
    assert.equal(
      await guestPage.locator(".sealedProposal input[readonly]").count(),
      0,
    );
    assert.equal(
      requests.filter((r) => r.url.endsWith("/accept")).length,
      beforePreview,
    );
    assert.equal(peerSessions.size, 1);
    await screenshot(guestPage, "s13-invite-preview-narrow");
    await guestPage.setViewportSize({ width: 1440, height: 900 });
    await screenshot(guestPage, "s13-invite-preview-wide");
    await guestPage.setViewportSize({ width: 390, height: 844 });
    await guestPage.getByTestId("sealed-entry-new").click();
    await guestPage.getByTestId("sealed-entry-invite").click();
    assert.equal(await guestCode.inputValue(), "");
    assert.equal(
      await guestPage.getByTestId("sealed-invitation-preview").count(),
      0,
    );
    await guestCode.fill(invitationCode);
    await viewInvite.click();
    await guestPage.getByRole("button", { name: "Accept booster mix" }).click();
    await guestPage.waitForFunction(() => Boolean(window.s13View?.poolId));
    assert.equal(
      await guestPage.evaluate(() => window.s13View.sessionId),
      invitationCode,
    );
    assert.equal(
      await guestPage.evaluate(() => window.s13View.poolId),
      `${invitationCode}-pool-b`,
    );
    await ownerPage.getByRole("button", { name: "Open deck builder" }).click();
    await ownerPage.waitForFunction(() => Boolean(window.s13View?.poolId));
    assert.equal(
      await ownerPage.evaluate(() => window.s13View.poolId),
      `${invitationCode}-pool-a`,
    );
    assert.equal(
      requests.filter((r) => r.url.endsWith("/accept")).length,
      beforePreview + 1,
    );
    assert.equal(peerSessions.size, 2);
    await guestPage.getByTestId("sealed-controls-toggle").click();
    await guestPage
      .getByRole("button", { name: "Go to Sealed start" })
      .click();
    await guestPage.getByTestId("sealed-entry-resume").click();
    await guestPage.getByRole("button", { name: "Open deck builder" }).click();
    await guestPage.waitForFunction(() => Boolean(window.s13View?.poolId));
    assert.equal(
      await guestPage.evaluate(() => window.s13View.poolId),
      `${invitationCode}-pool-b`,
    );
    assert.equal(peerSessions.size, 2);
    assert.equal(
      requests.filter(
        (r) => r.url === "/api/account/sealed/proposals" && r.method === "POST",
      ).length,
      1,
    );
    // Synchronous proposal: code/next action visible, neither pool exposed
    // before explicit acceptance; shared begin remains its existing owner.
    await ownerPage.goto(`${origin}/?account=account-a`);
    await ownerPage.getByTestId("sealed-opponent-pvp").click();
    await ownerPage.getByTestId("sealed-advanced-options").locator("summary").click();
    await ownerPage.getByTestId("sealed-build-mode").selectOption("sync");
    await ownerPage.getByRole("button", { name: "Check booster mix" }).click();
    await ownerPage.getByTestId("sealed-create").click();
    await ownerPage
      .getByText("Invitation created.", { exact: false })
      .waitFor();
    const syncCard = ownerPage
      .locator(".sealedProposal")
      .filter({ has: ownerPage.locator("input[readonly]") });
    const syncCode = await syncCard.locator("input[readonly]").inputValue();
    assert.notEqual(syncCode, invitationCode);
    assert.equal(
      await syncCard.getByRole("button", { name: "Open deck builder" }).count(),
      0,
    );
    assert.equal(peerSessions.size, 2);
    await guestPage.goto(`${origin}/?account=account-b`);
    await guestPage.getByTestId("sealed-entry-invite").click();
    await guestPage.getByTestId("sealed-invitation-code").fill(syncCode);
    await guestPage.getByRole("button", { name: "View invitation" }).click();
    await guestPage.getByTestId("sealed-invitation-preview").waitFor();
    assert.equal(peerSessions.size, 2);
    await guestPage.getByRole("button", { name: "Accept booster mix" }).click();
    await guestPage.waitForFunction(
      (id) => window.s13View?.sessionId === id,
      syncCode,
    );
    assert.equal(await guestPage.evaluate(() => window.s13View.poolId), "");
    assert.equal(
      await guestPage.evaluate(() => window.s13View.build.state),
      "waiting",
    );
  } finally {
    await ownerContext.close();
    await guestContext.close();
  }
  assert.deepEqual(errors, []);
  console.log(
    "SEALED_BROWSER_UI_OK: defaults, preview, allocation, required side, private filter, pool cap, save, independent duplicate, return, reopen; one allocation; personal copy only on explicit request; synthetic API.",
  );
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
