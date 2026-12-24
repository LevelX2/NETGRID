import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { firefox, expect } from "@playwright/test";
import { testAudioOptions } from "../../../tests/e2e/helpers/browser-audio.ts";
import type { AgentAdapter } from "../src/adapter.ts";
import { basicDesignRoles, type BasicSketch } from "../src/basic-design.ts";
import type { Role, WorkerResult } from "../src/contracts.ts";
import { StudioController } from "../src/controller.ts";
import { createStudioServer } from "../src/server.ts";
import type { SetArtifactContent } from "../src/set-project.ts";
import { hash, type SourceBundle } from "../src/sources.ts";
import { StudioStore } from "../src/store.ts";
import type {
  CardReferenceCorpus,
  PrintedCardReference,
} from "../src/reference-cards.ts";

const repository = fileURLToPath(new URL("../../..", import.meta.url));

test(
  "Firefox zeigt fünf eindeutige Karten mit Verlauf und mehreren Auftragsverknüpfungen; Chat und optionale Formulare steuern denselben Stand",
  { timeout: 45000 },
  async (t) => {
    const directory = mkdtempSync(
      path.join(tmpdir(), "netgrid-basic-design-web-"),
    );
    const artDirectory = path.join(directory, "art");
    mkdirSync(artDirectory);
    writeFileSync(
      path.join(artDirectory, "manifest.json"),
      JSON.stringify({
        schemaVersion: "netgrid.set-design-art-assets.v1",
        setId: "maintenance-window",
        assets: [],
      }),
    );
    const evidenceFile = path.join(directory, "evidence.json");
    writeFileSync(
      evidenceFile,
      JSON.stringify({
        schemaVersion: "netgrid.set-design-external-evidence.v2",
        records: [],
      }),
    );
    const source: SourceBundle = {
      repository,
      framework: "Explizite Browserfixture ohne echte Designarbeit.",
      cards: [],
      titles: [],
      authoringSources: [],
      manifest: [],
      setBrief: {
        title: "Fixture",
        body: "Keine realen Karten oder Partien.",
        hash: hash("basic-web-brief"),
        sourcePath: "fixture.md",
      },
    };
    const roles: Role[] = [
      ...basicDesignRoles,
      "coordinator",
      "rules-editor",
      "naming-editor",
      "art-director",
      "implementation",
    ].map((id) => ({
      id,
      name: id,
      description: "Browserfixture",
      instructions: "Nur isolierter Ablaufnachweis.",
      skillPath: "fixture",
      revision: hash(id),
      executable: true,
    }));
    const references: PrintedCardReference[] = [
      "Preparation Plan",
      "Existing Contact",
    ].map((title, index) => {
      const excerpt = {
        kind: "source_excerpt" as const,
        section: "fixture",
        source: "{}",
        literal: true,
        line: 1,
      };
      return {
        refId: `fixture:${index}`,
        title,
        side: index === 0 ? "corp" : "runner",
        cardType: index === 0 ? "upgrade" : "resource",
        source: { path: `fixture-${index}.ts`, hash: hash(title) },
        english: {
          rulesText: { kind: "literal", value: "Gain 2 credits." },
          subtitle: null,
          flavorText: null,
          reminderText: null,
        },
        characteristics: excerpt,
        unique: null,
        ruleReferences: excerpt,
        printings: excerpt,
        unresolvedFields: [],
      };
    });
    source.manifest = references.map((card) => card.source);
    source.titles = references.map((card) => ({
      title: card.title,
      sourcePath: card.source.path,
    }));
    const corpus: CardReferenceCorpus = {
      schemaVersion: "printed-card-references-v1",
      repository,
      hash: hash("explicit-browser-fixture"),
      scope: {
        root: "packages/cards/src/specs/",
        excludedSegments: [],
        excludedSources: [],
      },
      cards: references,
      index: references.map(({ refId, title, side, cardType, source }) => ({
        refId,
        title,
        side,
        cardType,
        source,
      })),
    };
    const store = new StudioStore(
      path.join(directory, "studio.sqlite"),
      source,
      roles,
      { cardReferences: corpus },
    );
    const adapter: AgentAdapter = {
      async execute() {
        throw new Error("Browsertest führt keine echten Agenten aus.");
      },
    };
    const controller = new StudioController(store, adapter, repository);
    // This fixture advances work explicitly; keep the real owner lease alive
    // without starting the controller's automatic worker scheduler.
    const heartbeat = setInterval(() => store.heartbeat(), 1000);
    const probe = createServer();
    await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
    const port = (probe.address() as AddressInfo).port;
    await new Promise<void>((resolve) => probe.close(() => resolve()));
    assert.ok(![3100, 8787, 4891].includes(port));
    const server = createStudioServer(
      controller,
      path.join(repository, "studio/app/web"),
      port,
      { artDirectory, evidenceFile },
    );
    await new Promise<void>((resolve) =>
      server.server.listen(port, "127.0.0.1", resolve),
    );
    const browser = await firefox.launch({ headless: true, ...testAudioOptions("firefox") });
    t.after(async () => {
      clearInterval(heartbeat);
      await browser.close();
      server.closeClients();
      server.server.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        server.server.close((error) => (error ? reject(error) : resolve())),
      );
      store.close();
      assert.equal(
        path.dirname(path.resolve(directory)),
        path.resolve(tmpdir()),
      );
      rmSync(directory, { recursive: true });
    });
    function fullCard(card: BasicSketch): SetArtifactContent {
      return {
        kind: "card",
        slotId: card.targetId.slice(5),
        side: card.side,
        cardType: card.cardType,
        characteristics: {
          installCost: card.side === "runner" ? 2 : null,
          rezCost: card.cardType === "upgrade" ? 2 : null,
          trashCost: card.cardType === "upgrade" ? 3 : null,
          playCost: null,
          memoryCost: null,
          advancementRequirement: null,
          agendaPoints: null,
          strength: null,
          subtypes: card.subtypeDesign?.ids ?? [],
          unique: false,
        },
        texts: {
          de: {
            title: card.workingTitle,
            subtitle: null,
            rulesText: "Erhalte 2 Credits.",
          },
          en: {
            title: "Working card",
            subtitle: null,
            rulesText: "Gain 2 credits.",
          },
        },
        designNotes: "Nur Fixturetext für einen Bedienungsnachweis.",
      };
    }
    function drain(
      initialClaim?: NonNullable<ReturnType<StudioStore["claim"]>>,
    ) {
      for (let i = 0; i < 25; i++) {
        store.advanceProject();
        const session = store.basicDesign()!;
        if (["awaiting_approval", "elaborated"].includes(session.status)) {
          controller.onChange();
          return;
        }
        const selected =
          i === 0 && initialClaim
            ? initialClaim
            : store.claim({ fixture: "basic-web" });
        assert.ok(selected, JSON.stringify(store.snapshot().run));
        const input = selected.input.basicDesign!;
        const cards: BasicSketch[] = input.scope.targets
          .filter((target) => input.targetIds.includes(target.id))
          .map((target, index) => ({
            targetId: target.id,
            side: target.side ?? (index === 0 ? "corp" : "runner"),
            cardType:
              target.cardType ??
              (index === 0 ? "upgrade" : index === 2 ? "event" : "resource"),
            workingTitle: `${index === 0 ? "Werkstatt-Upgrade" : "Servicekontakt"} · Runde ${input.iteration}`,
            workingTitleEn: `${index === 0 ? "Workshop Upgrade" : "Service Contact"} · Round ${input.iteration}`,
            nameRationale:
              "Die Werkstatt bereitet Material vor. Aus dieser Vorbereitung entsteht der Creditgewinn.",
            comparisons: references.map((card) => ({
              ...card,
              rulesText: card.english.rulesText,
              similarity: "Erzeugt ebenfalls Einkommen.",
              difference: "Der neue Entwurf verlangt Vorbereitung.",
            })),
            effect: "Erhalte 2 Credits nach Vorbereitung.",
            ...(index === 0
              ? {
                  proposedRulesText: "1 Aktion:\nErhalte 2 Credits.",
                  subtypeDesign: {
                    ids: [
                      input.iteration === 1
                        ? "control_system"
                        : "access_control",
                    ],
                    rationale:
                      input.iteration === 1
                        ? "Das Upgrade steuert die ICE-Aktivierung."
                        : "Das Upgrade wirkt unmittelbar vor dem Zugriff.",
                    interactions:
                      "Die Typzeile benennt die Funktion des Upgrades.",
                  },
                }
              : {}),
            workingValues:
              "Rez 2 Credits; Zugriffstrash 3 Credits; 1 MU; Uncommon; Ein zusätzlicher Hinweis bleibt sichtbar.",
            function: "Ein einfacher Aufbauweg.",
            strengths: "Lohnende Vorbereitung.",
            weaknesses: "Benötigt Zeit.",
          }));
        const body =
          input.stage === "perspective"
            ? {
                kind: "basic_design_perspective",
                summary: `Eigene Sicht: ${selected.task.roleId}.`,
                cards,
              }
            : input.stage === "integration"
              ? {
                  kind: "basic_design_integration",
                  summary: `Prüfbarer Entwurf in Runde ${input.iteration}.`,
                  cards,
                  next: "ready_for_human",
                  directives: "",
                }
              : input.stage === "elaboration"
                ? {
                    kind: "basic_design_elaboration",
                    approvedDraftHash: input.approvedDraft!.hash,
                    approvalHash: input.approval?.decisionHash,
                    outcome: "complete",
                    reason: "Ausgearbeitete Fixturetexte.",
                    cards: input
                      .approvedDraft!.cards.filter((card) =>
                        input.targetIds.includes(card.targetId),
                      )
                      .map((card) => {
                        const full = fullCard(card);
                        if (
                          full.kind === "card" &&
                          input.approval?.note === "Rezkosten 3 statt 2"
                        )
                          full.characteristics.rezCost = 3;
                        return full;
                      }),
                  }
                : {
                    kind: "basic_design_specialist",
                    approvedDraftHash: input.approvedDraft!.hash,
                    approvalHash: input.approval?.decisionHash,
                    outcome: "complete",
                    reason: "Gebundener Fixturebericht ohne Mechanikänderung.",
                  };
        const result: WorkerResult = {
          summary: "Isolierter Bedienungsnachweis.",
          verdict: "pass",
          findings: [],
          proposal: {
            title: "Fixture",
            body: JSON.stringify(body),
            rationale: "Nur Testdaten.",
          },
          nextStep: "Am gebundenen Ablauf fortfahren.",
          reviewDecisions: [],
          localizations: null,
        };
        store.updateWorker(
          selected.task.id,
          selected.task.attemptToken!,
          "session",
          randomUUID(),
        );
        store.finish(selected.task.id, selected.task.attemptToken!, {
          result,
          usage: { input: 1, cached: 0, output: 1 },
        });
      }
      assert.fail("Der Fixtureablauf erreicht keinen Checkpoint.");
    }
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    async function openControls(orderId: string) {
      const order = page.locator(`[data-order-id="${orderId}"]`);
      await expect(order).toHaveCount(1);
      if (!(await order.evaluate("(node) => node.open")))
        await order.locator(":scope > summary").click();
      const control = order.locator("details").filter({
        has: page.locator("summary", {
          hasText: /^Optionale Bedienung ohne Chat$/,
        }),
      });
      if (!(await control.evaluate("(node) => node.open")))
        await control.locator(":scope > summary").click();
    }
    await page.addInitScript(`
      const NativeEventSource = window.EventSource;
      window.EventSource = class extends NativeEventSource {
        constructor(...args) {
          super(...args);
          window.studioStream = this;
        }
      };
    `);
    await page.goto(`http://127.0.0.1:${port}/#design`);
    await expect(page.locator("#connection-status")).toHaveText(
      "Live verbunden",
    );
    await page.locator("#new-basic-design-button").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Umfang")).toHaveValue("new");
    await expect(
      dialog.getByLabel("Karten nach Namen oder Nummer filtern"),
    ).toBeHidden();
    await dialog
      .getByLabel("Setname", { exact: true })
      .fill("Wartungswerkstatt");
    await dialog
      .getByLabel("Motiv und Ziel", { exact: true })
      .fill(
        "Nützliche einfache Wartungskarten. Vergleiche Preparation Plan und Existing Contact.",
      );
    await dialog
      .getByLabel("Erste Kartenideen")
      .fill(
        "Ein Werkstatt-Upgrade\nEin hilfreicher Kontakt\nEin Diagnosewerkzeug\nEin Wartungsplan\nEine Neustartidee",
      );
    await dialog
      .getByLabel("Direktiven")
      .fill("Spürbare Wirkung und wenige Nebenregeln.");
    await dialog
      .getByRole("button", { name: "Grunddesign starten", exact: true })
      .click();
    await expect(dialog).toHaveCount(0);
    assert.equal(store.basicDesign()!.scope.targetIds.length, 5);
    const pendingDesign = store.claim({ fixture: "active-working-ideas" });
    assert.ok(pendingDesign);
    assert.equal(pendingDesign.task.roleId, "designer-systems");
    assert.equal(
      store.snapshot().basicDesignCards.filter((card) => card.current === null)
        .length,
      5,
    );
    controller.onChange();
    await expect(
      page.locator("#main .basic-sketch.is-active .basic-active-badge"),
    ).toHaveCount(5);
    await expect(
      page.locator("#main .basic-sketch > summary .basic-card-title"),
    ).toHaveCount(5);
    await expect(page.locator("#connection-status")).toHaveText(
      "Live verbunden",
    );
    await expect(page.locator("#alert-banner")).toBeHidden();
    drain(pendingDesign);
    await openControls(store.basicDesign()!.id);
    await expect(
      page.getByRole("button", {
        name: "Diesen Entwurf freigeben und ausarbeiten",
      }),
    ).toBeVisible();
    assert.equal(store.basicDesign()!.approval, null);
    const sketches = page.locator(
      "#main > .stack > .basic-set-group :is(.basic-sketch-grid, .basic-production-card) > details.basic-sketch",
    );
    await expect(sketches).toHaveCount(5);
    await expect(sketches.nth(2).locator(":scope > summary")).toContainText(
      "Prep",
    );
    await expect(page.locator("#new-run-button")).toBeHidden();
    await expect(
      page.getByText(/Änderungswünsche und Freigaben/),
    ).toBeVisible();
    await expect(sketches.first().locator(":scope > summary")).toContainText(
      "Workshop Upgrade",
    );
    await expect(
      sketches.first().locator(".basic-effect").first(),
    ).toBeHidden();
    await sketches.first().locator(":scope > summary").click();
    await expect(
      sketches.first().locator(".basic-effect").first(),
    ).toBeVisible();
    await expect(
      sketches.first().getByRole("heading", {
        name: "Voraussichtlicher Kartentext",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      sketches.first().locator(".basic-proposed-rules .basic-effect"),
    ).toHaveText("1 Aktion:\nErhalte 2 Credits.");
    await expect(
      sketches.first().locator(".basic-proposed-rules .basic-effect"),
    ).toHaveCSS("white-space", "pre-wrap");
    await expect(
      sketches.first().locator(":scope > p.basic-effect"),
    ).toBeVisible();
    await expect(
      sketches.first().locator(":scope > p.basic-effect"),
    ).toHaveText("Erhalte 2 Credits nach Vorbereitung.");
    await sketches.nth(1).locator(":scope > summary").click();
    await expect(sketches.nth(1).locator(".basic-proposed-rules")).toHaveText(
      "Voraussichtlicher KartentextNoch kein Kartentextentwurf vorhanden.",
    );
    await expect(
      sketches.nth(1).locator(".basic-proposed-rules .basic-effect"),
    ).toHaveCount(0);
    await sketches.nth(1).locator(":scope > summary").click();
    await expect(sketches.first().locator(".basic-comparison")).toHaveCount(2);
    await expect(
      sketches.first().locator(".basic-name-rationale"),
    ).toContainText("Aus dieser Vorbereitung entsteht der Creditgewinn.");
    await expect(
      sketches.first().locator(":scope > .basic-subtype-design"),
    ).toContainText("Leittechnik");
    await expect(
      sketches.first().locator(":scope > .basic-subtype-design"),
    ).toContainText("Das Upgrade steuert die ICE-Aktivierung.");
    await expect(sketches.first()).toContainText("Preparation Plan");
    await expect(sketches.first().getByRole("table")).toContainText(
      "Rezkosten",
    );
    await expect(
      sketches.first().getByRole("row", { name: "Trashkosten 3 Credits" }),
    ).toBeVisible();
    await expect(
      sketches.first().getByRole("row", { name: "Speicher 1 MU" }),
    ).toBeVisible();
    await page.evaluate("window.dispatchEvent(new Event('online'))");
    await expect(page.locator("#connection-status")).toHaveText(
      "Live verbunden",
    );
    await expect(sketches.first()).toHaveAttribute("open", "");
    await expect(sketches.nth(1).locator(".basic-effect").first()).toBeHidden();
    await page
      .getByRole("button", { name: "Mit Direktiven überarbeiten" })
      .click();
    await dialog
      .getByLabel("Was soll sich ändern?")
      .fill("Den Einsatzgrund deutlicher machen.");
    await dialog
      .getByRole("button", { name: "Neue Designrunde starten" })
      .click();
    await expect(dialog).toHaveCount(0);
    assert.equal(store.basicDesign()!.iteration, 2);
    drain();
    await expect(page.locator(".result-summary")).toHaveText(
      "Prüfbarer Entwurf in Runde 2.",
    );
    await expect(
      sketches.first().locator(":scope > .basic-subtype-design"),
    ).toContainText("Zugriffsschutz");
    await page
      .getByRole("button", { name: "Diesen Entwurf freigeben und ausarbeiten" })
      .click();
    await expect.poll(() => store.basicDesign()!.status).toBe("elaborating");
    const approved = store.basicDesign()!;
    assert.equal(approved.approval!.draftHash, approved.latestDraft!.hash);
    await expect(page).toHaveURL(/#design$/);
    await expect(sketches).toHaveCount(0);
    await expect(page.locator("#notice")).toHaveText(
      "Die Karten wurden in die Umsetzung übergeben.",
    );
    await page.locator('#navigation a[data-view="production"]').click();
    drain();
    await expect(page).toHaveURL(/#production$/);
    await expect(sketches).toHaveCount(5);
    await expect(
      sketches.first().getByText("Ausgearbeitete Fassung", { exact: true }),
    ).toBeVisible();
    await expect(
      sketches.first().locator(":scope > .basic-proposed-rules h4"),
    ).toHaveText("Ausgearbeiteter Kartentext");
    await expect(
      sketches.first().locator(":scope > .basic-proposed-rules .basic-effect"),
    ).toHaveText("Erhalte 2 Credits.");
    await page.locator("#new-basic-design-button").click();
    await dialog.getByLabel("Umfang").selectOption("cards");
    const cardSearch = dialog.getByLabel(
      "Karten nach Namen oder Nummer filtern",
    );
    const choices = dialog.locator(".basic-selection-row");
    await expect(choices).toHaveCount(5);
    await cardSearch.fill("  WeRKSTATT  ");
    await expect(choices).toHaveCount(1);
    await expect(choices.first()).toContainText("Werkstatt-Upgrade");
    await choices.first().getByRole("checkbox").check();
    await cardSearch.fill("Name ohne Treffer");
    await expect(choices).toHaveCount(0);
    await expect(dialog.getByText("Keine passenden Karten.")).toBeVisible();
    await expect(dialog).toContainText("1 Karte ausgewählt.");
    await expect(dialog).toContainText(
      "Durch den Filter ausgeblendet: 1 Karte.",
    );
    await cardSearch.press("Enter");
    await expect(dialog).toBeVisible();
    await cardSearch.clear();
    await expect(choices).toHaveCount(5);
    await expect(
      choices.filter({ hasText: "Werkstatt-Upgrade" }).getByRole("checkbox"),
    ).toBeChecked();
    await dialog.getByLabel("Umfang").selectOption("type");
    await expect(cardSearch).toBeHidden();
    await dialog
      .getByLabel("Kartentyp", { exact: true })
      .selectOption("upgrade");
    await expect(dialog).toContainText("1 Karte ausgewählt.");
    await dialog
      .getByLabel("Direktiven")
      .fill("Nur die Upgrades offensiver neu entwerfen.");
    await dialog
      .getByRole("button", { name: "Grunddesign starten", exact: true })
      .click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/#design$/);
    const current = store.basicDesign()!;
    assert.equal(current.scope.targetIds.length, 1);
    assert.equal(current.scope.targets[0]!.cardType, "upgrade");
    const prior = store
      .snapshot()
      .basicDesignOrders.find((item) => item.id === approved.id)!;
    assert.deepEqual(
      prior.approval!.activeTargetIds,
      approved.scope.targetIds.filter(
        (id) => !current.scope.targetIds.includes(id),
      ),
    );
    drain();
    await expect(sketches).toHaveCount(1);
    const shared = store
      .snapshot()
      .basicDesignCards.find(
        (card) => card.targetId === current.scope.targetIds[0],
      )!;
    assert.deepEqual(shared.orderIds, [approved.id, current.id]);
    const sharedView = page.locator(`[data-target-id="${shared.targetId}"]`);
    await expect(sharedView).toHaveCount(1);
    await expect(
      sharedView.getByText("Zugehörige Aufträge · 2", { exact: true }),
    ).toBeVisible();
    assert.equal(prior.scope.targetIds.length, 4);
    assert.deepEqual(prior.linkedTargetIds, approved.scope.targetIds);
    await expect(
      page.getByText("Abgeschlossene Aufträge", { exact: true }),
    ).toBeVisible();
    assert.equal(
      await page.evaluate(
        "document.documentElement.scrollWidth > window.innerWidth",
      ),
      false,
    );
    await page.reload();
    await expect(page.locator("#connection-status")).toHaveText(
      "Live verbunden",
    );
    await openControls(current.id);
    await expect(sketches).toHaveCount(1);
    await expect(
      page.getByRole("button", {
        name: "Diesen Entwurf freigeben und ausarbeiten",
      }),
    ).toBeVisible();
    const siblings = store
      .snapshot()
      .basicDesignCards.filter(
        (card) => !current.scope.targetIds.includes(card.targetId),
      );
    const target = store
      .snapshot()
      .basicDesignCards.find(
        (card) => card.targetId === current.scope.targetIds[0],
      )!;
    const cardEntry = page.locator(
      `:is(.basic-sketch-grid, .basic-production-card) > [data-target-id="${target.targetId}"]`,
    );
    await cardEntry.locator(":scope > summary").click();
    const note = cardEntry.getByLabel(
      "Kurzer Hinweis zur Umsetzung (optional)",
    );
    await expect(note).toBeVisible();
    await note.fill("Rezkosten 3 statt 2");
    await page.evaluate("window.dispatchEvent(new Event('online'))");
    await expect(page.locator("#connection-status")).toHaveText(
      "Live verbunden",
    );
    await expect(note).toHaveValue("Rezkosten 3 statt 2");
    await cardEntry
      .getByRole("button", { name: "Zur Umsetzung freigeben", exact: true })
      .click();
    await expect
      .poll(
        () =>
          store
            .snapshot()
            .basicDesignCards.find((card) => card.targetId === target.targetId)!
            .status,
      )
      .toBe("elaborating");
    await expect(page).toHaveURL(/#design$/);
    await expect(cardEntry).toHaveCount(0);
    await expect(sketches).toHaveCount(0);
    await expect(page.locator("#notice")).toContainText(
      `${target.current!.sketch.workingTitle}“ wurde in die Umsetzung übergeben.`,
    );
    await expect(
      page.getByText("Keine offenen Grundentwürfe", { exact: true }),
    ).toBeVisible();
    await page.locator('#navigation a[data-view="production"]').click();
    await expect(cardEntry.locator(".basic-approval-note")).toHaveText(
      "Rezkosten 3 statt 2",
    );
    await expect(
      cardEntry.getByRole("button", {
        name: "Zur Umsetzung freigeben",
        exact: true,
      }),
    ).toHaveCount(0);
    assert.deepEqual(
      store
        .snapshot()
        .basicDesignCards.filter((card) => card.targetId !== target.targetId),
      siblings,
    );
    drain();
    await expect(cardEntry).toContainText("Bildauftrag · Liegt vor");
    await expect(page).toHaveURL(/#production$/);
    await expect(cardEntry).toContainText(
      "Regelumsetzung und Tests · Eingeplant",
    );
    await expect(cardEntry).toContainText(
      "Regel- und Namensprüfung · Liegt vor",
    );
    await expect(sketches).toHaveCount(5);
    const released = store
      .snapshot()
      .basicDesignCards.find((card) => card.targetId === target.targetId)!;
    assert.equal(
      released.elaboration?.kind === "card" &&
        released.elaboration.characteristics.rezCost,
      3,
    );
    await expect(
      cardEntry.getByRole("row", { name: "Rezkosten 3", exact: true }),
    ).toBeVisible();
    await page.locator('#navigation a[data-view="design"]').click();
    await expect(sketches).toHaveCount(0);
    await expect(
      page.getByText("Keine offenen Grundentwürfe", { exact: true }),
    ).toBeVisible();
    await page.locator('#navigation a[data-view="production"]').click();
    await expect(sketches).toHaveCount(5);
    assert.equal(
      await page.evaluate(
        "document.documentElement.scrollWidth > window.innerWidth",
      ),
      false,
    );
    await page.reload();
    await expect(page.locator("#connection-status")).toHaveText(
      "Live verbunden",
    );
    await cardEntry.locator(":scope > summary").click();
    await expect(cardEntry.locator(".basic-approval-note")).toHaveText(
      "Rezkosten 3 statt 2",
    );
    const namingTask = store
      .snapshot()
      .tasks.find(
        (task) =>
          task.roleId === "naming-editor" &&
          task.basicDesign?.sessionId === released.currentOrderId,
      );
    assert.ok(namingTask);
    await page.locator("#navigation-details > summary").click();
    await page.locator('#navigation a[data-view="team"]').click();
    const namingRow = page
      .locator("tbody tr")
      .filter({ hasText: "naming-editor" });
    await expect(namingRow).toContainText(
      released.current!.sketch.workingTitle,
    );
    await namingRow.locator(".task-title").click();
    await expect(
      dialog.getByRole("heading", {
        name: released.current!.sketch.workingTitle,
        exact: true,
      }),
    ).toBeVisible();
    await expect(dialog).toContainText(
      "Prüft den deutschen und englischen Namen",
    );
    await expect(dialog).not.toContainText("Gesamtes Studio");
    for (const label of [
      "Auftragskennung",
      "Eingabebindung",
      "Rollenrevision",
      "Sitzung",
      "Konfigurationsquelle",
    ])
      await expect(dialog.getByText(label, { exact: true })).toHaveCount(0);
    await expect(dialog).not.toContainText(namingTask.id);
    await expect(dialog).not.toContainText(namingTask.objective);
    await expect(dialog.getByText("Eingeplant", { exact: true })).toBeHidden();
    await dialog.getByText("Zeitpunkte", { exact: true }).click();
    await expect(dialog.getByText("Eingeplant", { exact: true })).toBeVisible();
    await expect(
      dialog.getByText("Vollständiger Vorschlag", { exact: true }),
    ).toBeVisible();
    await expect(dialog.locator("pre")).toBeHidden();
    await dialog
      .getByRole("button", { name: "Schließen", exact: true })
      .click();
    const dispatch = (
      command:
        | "start_basic_design"
        | "approve_basic_design_card"
        | "cancel"
        | "complete_basic_design_details",
      payload: Record<string, unknown>,
    ) =>
      store.command({
        command,
        payload,
        idempotencyKey: randomUUID(),
        expectedRevision: store.snapshot().revision,
      });
    dispatch("start_basic_design", {
      newSet: {
        title: "Wiederaufnahme im Firefox",
        brief:
          "Isolierte Bedienungsfixture für zwei unabhängige Karten. Vergleiche Preparation Plan und Existing Contact.",
        seeds: ["Ein Upgrade", "Eine Ressource"],
      },
    });
    drain();
    const retryCards = store
      .snapshot()
      .basicDesignCards.filter(
        (card) => card.setId === store.basicDesign()!.set.id,
      );
    const approve = (index: number) =>
      dispatch("approve_basic_design_card", {
        setId: retryCards[index]!.setId,
        targetId: retryCards[index]!.targetId,
        versionHash: retryCards[index]!.current!.hash,
      });
    approve(0);
    const interruptedOrder = store.basicDesign()!;
    const interrupted = store.claim({ fixture: "browser-resume" })!;
    assert.ok(interrupted);
    store.fail(
      interrupted.task.id,
      interrupted.task.attemptToken!,
      new Error("Unterbrochene Fixturearbeit"),
    );
    store.advanceProject();
    approve(1);
    const active = store.claim({ fixture: "other-browser-order" })!;
    assert.ok(active);
    const activeRunId = store.snapshot().run!.id;
    controller.onChange();
    await page.goto(`http://127.0.0.1:${port}/#production`);
    const olderCard = page.locator(".basic-production-card").filter({
      has: page.locator(`[data-target-id="${retryCards[0]!.targetId}"]`),
    });
    await expect(olderCard).toHaveCount(1);
    await expect(olderCard.locator("details.basic-sketch")).not.toHaveAttribute(
      "open",
    );
    await expect(olderCard.locator(".basic-production-controls")).toContainText(
      "Unterbrochen · Ausarbeitung",
    );
    const resume = olderCard.getByRole("button", {
      name: "Umsetzung fortsetzen",
      exact: true,
    });
    await expect(resume).toBeEnabled();
    await resume.click();
    await expect
      .poll(
        () =>
          store
            .snapshot()
            .basicDesignOrders.find(
              (order) => order.id === interruptedOrder.id,
            )!.status,
      )
      .toBe("elaborating");
    assert.equal(
      store
        .runDetail(interruptedOrder.runId)
        .tasks.find((task) => task.id === interrupted.task.id)!.status,
      "queued",
    );
    assert.equal(store.snapshot().run!.id, activeRunId);
    assert.equal(
      store.snapshot().tasks.find((task) => task.id === active.task.id)!
        .attemptToken,
      active.task.attemptToken,
    );
    await expect(resume).toHaveCount(0);
    await expect(page.getByText(/1 aktiv · 1 wartend/)).toBeVisible();
    await expect(page.locator("#new-basic-design-button")).toBeEnabled();
    const resumed = store.claim({ fixture: "browser-parallel-resume" })!;
    assert.ok(resumed);
    assert.equal(resumed.task.basicDesign!.sessionId, interruptedOrder.id);
    assert.equal(
      store.snapshot().tasks.filter((task) => task.status === "running").length,
      2,
    );
    assert.equal(store.snapshot().run!.id, activeRunId);
    assert.deepEqual(errors, []);
    await page
      .getByRole("button", { name: "Produktionsstatus prüfen" })
      .click();
    await expect(page.getByText("Laufende Schritte · 2")).toBeVisible();
    await page.getByRole("button", { name: "Produktion pausieren" }).click();
    await expect.poll(() => store.snapshot().productionPaused).toBe(true);
    await expect(
      page.getByText(/Pause angefordert. Laufende Schritte/),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Produktion fortsetzen" }),
    ).toBeDisabled();
    assert.equal(store.claim({}), null);
    assert.equal(
      store.snapshot().tasks.filter((t) => t.status === "running").length,
      2,
    );
    for (const sessionId of new Set([
      interruptedOrder.id,
      active.task.basicDesign!.sessionId,
    ]))
      dispatch("cancel", { sessionId });
    await page
      .getByRole("button", { name: "Produktionsstatus prüfen" })
      .click();
    const continueAll = page.getByRole("button", {
      name: "Produktion fortsetzen",
    });
    await expect(
      page.getByText(
        /Produktion angehalten. Es laufen keine Produktionsschritte/,
      ),
    ).toBeVisible();
    await expect(continueAll).toBeEnabled();
    await continueAll.click();
    await expect.poll(() => store.snapshot().productionPaused).toBe(false);
    dispatch("start_basic_design", {
      newSet: {
        title: "Schnelle Freigaben",
        brief:
          "Vier unabhängige Entwürfe. Vergleiche Preparation Plan und Existing Contact.",
        seeds: ["Karte A", "Karte B", "Karte C", "Karte D", "Hintergrundkarte"],
      },
    });
    drain();
    const rapidCards = store
      .snapshot()
      .basicDesignCards.filter(
        (card) => card.setId === store.basicDesign()!.set.id,
      );
    const backgroundCard = rapidCards[4]!;
    dispatch("approve_basic_design_card", {
      setId: backgroundCard.setId,
      targetId: backgroundCard.targetId,
      versionHash: backgroundCard.current!.hash,
    });
    store.advanceProject();
    const background = store.claim({ fixture: "active-during-approval" })!;
    assert.ok(background);
    let releaseFirstPost!: () => void;
    const firstPost = new Promise<void>((resolve) => {
      releaseFirstPost = resolve;
    });
    let approvalPosts = 0;
    let staleCardOnNextPost = false;
    await page.route("**/api/commands", async (route) => {
      const body = route.request().postDataJSON();
      if (body.command === "approve_basic_design_card") {
        approvalPosts++;
        store.updateWorker(
          background.task.id,
          background.task.attemptToken!,
          "activity",
          "Worker meldet sich während der Freigabe.",
        );
        if (staleCardOnNextPost) {
          staleCardOnNextPost = false;
          const currentOrder = store
            .snapshot()
            .basicDesignOrders.find(
              (order) => order.id === rapidCards[3]!.currentOrderId,
            )!;
          dispatch("complete_basic_design_details", {
            sessionId: currentOrder.id,
            draftHash: currentOrder.latestDraft!.hash,
            cards: [
              {
                targetId: rapidCards[3]!.targetId,
                workingTitle: "Geänderter Entwurf vor Annahme",
              },
            ],
          });
        }
        if (approvalPosts === 1) await firstPost;
      }
      if (body.command === "start_basic_design" && body.payload.versionHash) {
        store.updateWorker(
          background.task.id,
          background.task.attemptToken!,
          "activity",
          "Worker meldet sich während der kartenbezogenen Überarbeitung.",
        );
      }
      await route.continue();
    });
    await page.locator('#navigation a[data-view="design"]').click();
    await expect(sketches).toHaveCount(4);
    const designCounter = page.locator('[data-card-phase="drafts"]');
    const productionCounter = page.locator('[data-card-phase="production"]');
    const designBefore = Number(
      (await designCounter.textContent())!.split(" ")[0],
    );
    const productionBefore = Number(
      (await productionCounter.textContent())!.split(" ")[0],
    );
    assert.ok(
      Number.isInteger(designBefore) && Number.isInteger(productionBefore),
    );
    await page.evaluate(
      "window.handoffNotices = []; new MutationObserver(() => window.handoffNotices.push(document.querySelector('#notice').textContent)).observe(document.querySelector('#notice'), {childList:true});",
    );
    for (const card of rapidCards.slice(0, 3)) {
      const entry = page.locator(
        `.basic-sketch-grid > [data-target-id="${card.targetId}"]`,
      );
      await entry.locator(":scope > summary").click();
    }
    for (const card of rapidCards.slice(0, 3)) {
      const entry = page.locator(
        `.basic-sketch-grid > [data-target-id="${card.targetId}"]`,
      );
      await entry
        .getByRole("button", { name: "Zur Umsetzung freigeben", exact: true })
        .click();
      await expect(
        entry.getByRole("button", { name: "Wird übergeben …", exact: true }),
      ).toBeDisabled();
    }
    assert.equal(
      approvalPosts,
      1,
      "Weitere Freigaben bleiben während einer offenen Antwort vorgemerkt.",
    );
    let releaseState!: () => void;
    const stateGate = new Promise<void>((resolve) => {
      releaseState = resolve;
    });
    let stateReads = 0;
    let evidenceReads = 0;
    const stateRoute = "**/api/state";
    const evidenceRoute = "**/api/card-evidence";
    await page.route(stateRoute, async (route) => {
      stateReads++;
      await stateGate;
      await route.continue();
    });
    await page.route(evidenceRoute, async (route) => {
      evidenceReads++;
      await route.continue();
    });

    releaseFirstPost();
    await expect(sketches).toHaveCount(1);
    await expect(designCounter).toHaveText(
      `${designBefore - 3} ${designBefore - 3 === 1 ? "Karte" : "Karten"}`,
    );
    await expect(productionCounter).toHaveText(
      `${productionBefore + 3} Karten`,
    );
    await expect(page).toHaveURL(/#design$/);
    assert.equal(approvalPosts, 3);
    assert.deepEqual(
      await page.evaluate("window.handoffNotices"),
      rapidCards
        .slice(0, 3)
        .map(
          (card) =>
            `„${card.current!.sketch.workingTitle}“ wurde in die Umsetzung übergeben.`,
        ),
    );
    await expect.poll(() => stateReads).toBe(1);
    assert.equal(evidenceReads, 0);
    const approvedRevision = store.executionState().revision;
    const notifySameRevision = () =>
      page.evaluate(`window.studioStream.dispatchEvent(new MessageEvent("change", {
        data: JSON.stringify({ revision: ${approvedRevision} }),
      }))`);
    await notifySameRevision();
    await notifySameRevision();
    await page.locator('#navigation a[data-view="production"]').click();
    for (const card of rapidCards.slice(0, 3))
      await expect(
        page.locator(`#main [data-target-id="${card.targetId}"]`).first(),
      ).toBeVisible();
    await page.locator('#navigation a[data-view="design"]').click();
    releaseState();
    await expect(page.locator("#snapshot-meta")).toContainText(
      `Revision ${approvedRevision.toLocaleString("de-DE")}`,
    );
    assert.equal(
      evidenceReads,
      0,
      "Freigaben lösen in der Designansicht keinen Abruf der Kartenbelege aus.",
    );
    await notifySameRevision();
    await expect(sketches).toHaveCount(1);
    assert.equal(
      stateReads,
      1,
      "Freigabeantwort und Live-Signale teilen sich den Abruf.",
    );
    await page.unroute(stateRoute);
    await page.unroute(evidenceRoute);
    await expect(page.locator("#notice")).toBeVisible();
    assert.equal(
      await page.evaluate(
        "getComputedStyle(document.querySelector('#notice')).position",
      ),
      "fixed",
    );
    await expect(page.locator("#notice")).toBeHidden({ timeout: 4500 });
    const unchanged = page.locator(
      `.basic-sketch-grid > [data-target-id="${rapidCards[3]!.targetId}"]`,
    );
    await unchanged.locator(":scope > summary").click();
    staleCardOnNextPost = true;
    await unchanged
      .getByRole("button", { name: "Zur Umsetzung freigeben", exact: true })
      .click();
    await expect(unchanged.locator(".basic-release-error")).toContainText(
      "Kartenfassung hat sich geändert",
    );
    await expect(unchanged.locator(".basic-release-error")).toBeVisible();
    store.updateWorker(
      background.task.id,
      background.task.attemptToken!,
      "activity",
      "Noch eine unabhängige Workeraktivität",
    );
    controller.onChange();
    await expect(unchanged.locator(".basic-release-error")).toBeVisible();
    await expect(
      unchanged.getByRole("button", {
        name: "Zur Umsetzung freigeben",
        exact: true,
      }),
    ).toBeEnabled();
    assert.equal(
      store
        .snapshot()
        .basicDesignCards.find(
          (card) => card.targetId === rapidCards[3]!.targetId,
        )!.approval,
      null,
    );
    const beforeCardRevision = store.snapshot();
    const beforeCard = beforeCardRevision.basicDesignCards.find(
      (card) => card.targetId === rapidCards[3]!.targetId,
    )!;
    const feedback =
      "Den passiven Bonus durch einen Anreiz für riskante Runs ersetzen.";
    const revisionPayload = {
      setId: beforeCard.setId,
      selection: { kind: "cards", targetIds: [beforeCard.targetId] },
      versionHash: beforeCard.current!.hash,
      directives: feedback,
    };
    assert.throws(
      () =>
        dispatch("start_basic_design", {
          ...revisionPayload,
          versionHash: rapidCards[3]!.current!.hash,
        }),
      { code: "BASIC_DESIGN_STALE_REVISION" },
    );
    assert.throws(
      () =>
        dispatch("start_basic_design", {
          ...revisionPayload,
          selection: {
            kind: "cards",
            targetIds: [beforeCard.targetId, backgroundCard.targetId],
          },
        }),
      { code: "BASIC_DESIGN_SCOPE_MISMATCH" },
    );
    assert.equal(store.snapshot().revision, beforeCardRevision.revision);

    const row = unchanged.locator(".basic-card-release .button-row");
    await expect(
      row.getByRole("button", { name: "Zur Umsetzung freigeben", exact: true }),
    ).toBeVisible();
    await row
      .getByRole("button", { name: "Grunddesign überarbeiten", exact: true })
      .click();
    await expect(dialog).toContainText(beforeCard.current!.sketch.workingTitle);
    const feedbackField = dialog.getByLabel("Was soll sich ändern?");
    await feedbackField.fill("   ");
    const submitRevision = dialog.getByRole("button", {
      name: "Neue Designrunde starten",
    });
    await submitRevision.click();
    await expect(dialog.getByRole("alert")).toContainText("Bitte beschreibe");
    assert.equal(
      store.snapshot().basicDesignOrders.length,
      beforeCardRevision.basicDesignOrders.length,
    );
    await feedbackField.fill(feedback);
    await submitRevision.click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/#design$/);
    const afterCardRevision = store.snapshot();
    const afterCard = afterCardRevision.basicDesignCards.find(
      (card) => card.targetId === beforeCard.targetId,
    )!;
    const submittedOrder = afterCardRevision.basicDesignOrders.find(
      (order) => order.id === afterCard.currentOrderId,
    )!;
    assert.notEqual(afterCard.currentOrderId, beforeCard.currentOrderId);
    assert.deepEqual(submittedOrder.scope.targetIds, [beforeCard.targetId]);
    assert.equal(submittedOrder.directives, feedback);
    assert.equal(submittedOrder.approval, null);
    assert.equal(afterCard.approval, null);
    assert.deepEqual(
      afterCardRevision.basicDesignCards.filter(
        (card) => card.targetId !== beforeCard.targetId,
      ),
      beforeCardRevision.basicDesignCards.filter(
        (card) => card.targetId !== beforeCard.targetId,
      ),
    );

    const cardsBeforeAddition = structuredClone(
      store.snapshot().basicDesignCards,
    );
    const ordersBeforeAddition = store.snapshot().basicDesignOrders.length;
    await page.locator("#new-basic-design-button").click();
    await dialog
      .getByLabel("Umfang")
      .selectOption({ label: "Neue Karten ergänzen" });
    await dialog
      .getByLabel("Set", { exact: true })
      .selectOption(approved.set.id);
    await expect(
      dialog.getByLabel("Kartenanzahl", { exact: true }),
    ).toHaveValue("16");
    await expect(dialog.getByLabel("Seitenaufteilung")).toHaveValue("balanced");
    await expect(dialog).toContainText(
      "16 Karten neu: 8 Runner, 8 Corporation.",
    );
    await expect(dialog.getByLabel("Erste Kartenideen")).toBeHidden();
    await expect(dialog.getByLabel("Kartentyp", { exact: true })).toBeHidden();
    await expect(
      dialog.getByLabel("Runnerkarten", { exact: true }),
    ).toBeHidden();
    const submitAddition = dialog.getByRole("button", {
      name: "Grunddesign starten",
      exact: true,
    });
    await submitAddition.click();
    await expect(dialog.getByRole("alert")).toContainText("Auftragstext");
    assert.equal(
      store.snapshot().basicDesignOrders.length,
      ordersBeforeAddition,
    );
    const assignment =
      "Tagging, Schaden und Traces mit vielseitigen Karten bereichern.";
    await dialog.getByLabel("Auftragstext").fill(assignment);
    await dialog.getByLabel("Kartenanzahl", { exact: true }).fill("15");
    await submitAddition.click();
    await expect(dialog.getByRole("alert")).toContainText(
      "gerade Kartenanzahl",
    );
    await dialog.getByLabel("Seitenaufteilung").selectOption("custom");
    await expect(
      dialog.getByLabel("Runnerkarten", { exact: true }),
    ).toBeVisible();
    await submitAddition.click();
    await expect(dialog.getByRole("alert")).toContainText(
      "zusammen der Kartenanzahl",
    );
    assert.equal(
      store.snapshot().basicDesignOrders.length,
      ordersBeforeAddition,
    );
    await dialog.getByLabel("Runnerkarten", { exact: true }).fill("7");
    await expect(dialog).toContainText(
      "15 Karten neu: 7 Runner, 8 Corporation.",
    );
    await dialog.getByLabel("Seitenaufteilung").selectOption("runner");
    await expect(dialog).toContainText(
      "15 Karten neu: 15 Runner, 0 Corporation.",
    );
    await dialog.getByLabel("Seitenaufteilung").selectOption("corp");
    await expect(dialog).toContainText(
      "15 Karten neu: 0 Runner, 15 Corporation.",
    );
    await dialog.getByLabel("Kartenanzahl", { exact: true }).fill("16");
    await dialog.getByLabel("Seitenaufteilung").selectOption("balanced");
    assert.equal(
      await page.evaluate(
        "document.querySelector('dialog').scrollWidth > document.querySelector('dialog').clientWidth",
      ),
      false,
    );
    await submitAddition.click();
    await expect(dialog).toHaveCount(0);
    const addition = store.basicDesign()!;
    assert.equal(addition.set.id, approved.set.id);
    assert.equal(addition.directives, assignment);
    assert.deepEqual(addition.scope.selector, {
      kind: "additions",
      count: 16,
      sideCounts: { runner: 8, corp: 8 },
    });
    assert.equal(
      addition.scope.targets.filter((target) => target.side === "runner")
        .length,
      8,
    );
    assert.equal(
      addition.scope.targets.filter((target) => target.side === "corp").length,
      8,
    );
    assert.ok(
      addition.scope.targets.every((target) => target.cardType === null),
    );
    assert.equal(addition.approval, null);
    for (const card of cardsBeforeAddition)
      assert.deepEqual(
        store
          .snapshot()
          .basicDesignCards.find(
            (current) => current.targetId === card.targetId,
          ),
        card,
      );
    await page.locator("#new-basic-design-button").click();
    await dialog.getByLabel("Umfang").selectOption("additions");
    await dialog
      .getByLabel("Set", { exact: true })
      .selectOption(approved.set.id);
    await dialog.getByLabel("Kartenanzahl", { exact: true }).fill("5");
    await dialog.getByLabel("Seitenaufteilung").selectOption("custom");
    await dialog.getByLabel("Runnerkarten", { exact: true }).fill("2");
    await dialog.getByLabel("Corporation-Karten", { exact: true }).fill("3");
    await dialog
      .getByLabel("Auftragstext")
      .fill("Eine weitere kleine Ergänzungsrunde.");
    await submitAddition.click();
    await expect(dialog).toHaveCount(0);
    assert.deepEqual(store.basicDesign()!.scope.selector, {
      kind: "additions",
      count: 5,
      sideCounts: { runner: 2, corp: 3 },
    });
    assert.deepEqual(errors, []);
  },
);

test(
  "Firefox führt Originalkarten vom Importdialog direkt zur Kartenfreigabe",
  { timeout: 30000 },
  async (t) => {
    const repositoryFixture = mkdtempSync(
      path.join(tmpdir(), "netgrid-original-card-web-"),
    );
    const rulesText = "Gain 1 credit.";
    const image = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6wS8AAAAASUVORK5CYII=",
      "base64",
    );
    for (const [file, contents] of [
      [
        "packages/cards/src/sets/chrysalid-matrix.set-spec.ts",
        'export const setSpec = { setId: "chrysalid-matrix" };',
      ],
      [
        "packages/cards/src/generated/card-spec-import-index.ts",
        'export const GENERATED_CARD_SPEC_SOURCE_REFS = [{ cardDefinitionId: 1, sourcePath: "fixture.ts" }] as const;',
      ],
      ["source.txt", rulesText],
      ["original.png", image],
    ] as const) {
      const destination = path.join(repositoryFixture, file);
      mkdirSync(path.dirname(destination), { recursive: true });
      writeFileSync(destination, contents);
    }
    const store = new StudioStore(
      path.join(repositoryFixture, "studio.sqlite"),
      {
        repository: repositoryFixture,
        framework: "Firefox-Test für geprüfte Originalfassungen",
        titles: [],
        cards: [],
        authoringSources: [],
        manifest: [],
        setBrief: {
          title: "Test",
          body: "Test",
          hash: hash("Test"),
          sourcePath: "source.txt",
        },
      },
      ["coordinator", "rules-editor", "naming-editor", "implementation"].map(
        (id) => ({
          id,
          name: id,
          description: id,
          instructions: id,
          skillPath: "fixture",
          revision: hash(id),
          executable: true,
        }),
      ),
      {
        designDefaults: {
          body: "Test",
          hash: hash("Test"),
          sourcePath: "source.txt",
        },
        production: {
          runtimeRepository: repository,
          workspaceRoot: repositoryFixture,
        },
      },
    );
    const controller = new StudioController(
      store,
      {
        async execute() {
          throw new Error(
            "Die Browserfixture startet keine fachlichen Worker.",
          );
        },
      },
      repository,
    );
    const heartbeat = setInterval(() => store.heartbeat(), 1000);
    const probe = createServer();
    await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
    const port = (probe.address() as AddressInfo).port;
    await new Promise<void>((resolve) => probe.close(() => resolve()));
    assert.ok(![3100, 8787, 4891].includes(port));
    const server = createStudioServer(
      controller,
      path.join(repository, "studio/app/web"),
      port,
    );
    await new Promise<void>((resolve) =>
      server.server.listen(port, "127.0.0.1", resolve),
    );
    t.after(async () => {
      clearInterval(heartbeat);
      server.closeClients();
      server.server.closeAllConnections();
      await new Promise<void>((resolve) =>
        server.server.close(() => resolve()),
      );
      store.close();
      assert.equal(
        path.dirname(path.resolve(repositoryFixture)),
        path.resolve(tmpdir()),
      );
      rmSync(repositoryFixture, { recursive: true });
    });
    const browser = await firefox.launch({ headless: true, ...testAudioOptions("firefox") });
    const page = await browser.newPage();
    try {
      await page.goto(`http://127.0.0.1:${port}/`);
      await page
        .getByRole("button", { name: "Originalkarten übernehmen", exact: true })
        .click();
      const dialog = page.getByRole("dialog", {
        name: "Originalkarten übernehmen",
      });
      await dialog.locator("input[type=file]").setInputFiles({
        name: "originalkarten.json",
        mimeType: "application/json",
        buffer: Buffer.from(
          JSON.stringify({
            setId: "chrysalid-matrix",
            title: "Originalimport im Firefox",
            brief: "Technische Kartenübernahme.",
            cards: [
              {
                title: "Gebundene Originalkarte",
                targetId: "card:import-fixture",
                side: "corp",
                cardType: "operation",
                definitionId: 1031,
                printing: {
                  printingId: "cm-import-fixture",
                  collectorNumber: "CM-C031",
                },
                source: {
                  sourcePath: "source.txt",
                  sha256: hash(rulesText),
                  location: "Seite 4",
                },
                personalImage: {
                  sourcePath: "original.png",
                  sha256: createHash("sha256").update(image).digest("hex"),
                },
                rarity: "common",
                rulesText,
                characteristics: {
                  installCost: null,
                  rezCost: null,
                  playCost: 0,
                  trashCost: null,
                  memoryCost: null,
                  advancementRequirement: null,
                  agendaPoints: null,
                  strength: null,
                  subtypes: [],
                  unique: false,
                },
              },
            ],
          }),
        ),
      });
      await dialog
        .getByRole("button", { name: "Quellen prüfen", exact: true })
        .click();
      await expect(dialog).toHaveCount(0);
      await expect(
        page.getByRole("heading", { name: "Originalkarten zur Freigabe" }),
      ).toBeVisible();
      assert.deepEqual(store.snapshot().tasks, []);
      const entry = page.locator('[data-target-id="card:import-fixture"]');
      await entry.locator(":scope > summary").click();
      await expect(entry.getByText(rulesText, { exact: true })).toBeVisible();
      await expect(
        entry.getByRole("button", {
          name: "Grunddesign überarbeiten",
          exact: true,
        }),
      ).toHaveCount(0);
      await expect(
        entry.getByText("source.txt · Seite 4", { exact: true }),
      ).toBeVisible();
      await entry
        .getByRole("button", { name: "Zur Umsetzung freigeben", exact: true })
        .click();
      await expect(entry).toHaveCount(0);
      const tasks = store.snapshot().tasks;
      assert.deepEqual(
        tasks.map((task) => task.basicDesign?.kind),
        ["elaboration", "specialist", "specialist", "specialist"],
      );
      for (const task of tasks) {
        assert.deepEqual(task.basicDesign?.targetIds, ["card:import-fixture"]);
      }
    } finally {
      await browser.close();
    }
  },
);
