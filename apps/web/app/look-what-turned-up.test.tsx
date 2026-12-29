import { toPublicEvent } from "../../../packages/engine/src/game/view/public-event-view";
import { deriveOpponentActionCues } from "./action-cues";
import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { accessibleCreditText, markupAttributes } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import {
  add,
  fixture,
  fullImpFixture,
  taxedFixture,
  play,
  choose,
  installOption,
  apply,
  offer,
} from "../../../tests/maintenance-window/look-what-turned-up/fixture";
import { CardChoicePanel } from "../features/actions/CardChoicePanel";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
  shouldUseCardChoicePanel,
  boardCardActionLabel,
} from "./action-board-ui";
import {
  chronicleEventProjectionPlan,
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  createPortal: (children: unknown) => children,
}));
beforeEach(() => vi.stubGlobal("document", { body: {} }));
afterEach(() => vi.unstubAllGlobals());

it.each(["de", "en", "fr"] as const)(
  "shows one draw/install result with its action badge in %s for both sides",
  (locale) => {
    const messages = { de, en, fr }[locale];
    const titles = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages,
      namespace: "Chronicle",
    }) as unknown as ChronicleTranslate;
    const initial = fixture();
    add(initial, 714, "cavitation", "stack");
    const offered = play(initial);
    expect(initial.runner.stack).toContain("cavitation");
    expect(offered.runner.grip).toContain("cavitation");
    expect(offered.runner.stack).not.toContain("cavitation");
    for (const [final, expectedStatus] of [
      [choose(offered, [installOption(offered, "cavitation")]), "installed"],
      [choose(offered, []), "declined"],
    ] as const) {
      expect(final.runner.rig.programs.includes("cavitation")).toBe(expectedStatus === "installed");
      expect(final.runner.grip.includes("cavitation")).toBe(expectedStatus === "declined");
      expect(final.runner.grip).toContain("draw_filler");
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(final, side).publicEvents.slice(-2);
        const before = structuredClone(events);
        const [progress, result] = events;
        const render = (shown = events) =>
          renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={shown}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={titles}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
        const pending = render([progress!]);
        expect(markupAttributes(pending, "div", "data-read-key")).toHaveLength(1);
        const html = render();
        expect(markupAttributes(html, "div", "data-read-key")).toHaveLength(2);
        const plainText = accessibleCreditText(html);
        const status = result!.publicPayload.drawInstallStatus;
        expect(status).toBe(expectedStatus);
        if (expectedStatus === "installed") expect(result!.publicPayload.drawInstallTargetDefinitionId).toBe(714);
        if (status === "declined") {
          const drawOnly = {
            de: "2 Karten gezogen.",
            en: "drew 2 cards.",
            fr: "2 cartes piochées.",
          }[locale];
          expect(plainText.split(drawOnly)).toHaveLength(2);
        }
        expect(plainText).toContain(
          translate(`details.drawInstall_${status}`, {
            source: titles[719]!.title,
            amount: 2,
            ...(status === "installed"
              ? {
                  target: titles[714]!.title,
                  credits: offered.runner.credits - final.runner.credits,
                }
              : {}),
          }),
        );
        const plan = chronicleEventProjectionPlan(events, translate);
        expect(plan.suppressedEventIds.has(progress!.eventId)).toBe(false);
        const use = plan.actionUseByEventId[progress!.eventId]!;
        expect(use.clicks).toBe(initial.runner.clicks - final.runner.clicks);
        expect(markupAttributes(html, "span", "aria-label").filter((label) => label === use.title)).toHaveLength(1);
        expect(events).toEqual(before);
      }
    }
  },
);

it("keeps independent draw/install sequences and child outcomes visible", () => {
  const initial = fixture();
  add(initial, 714, "cavitation", "stack");
  const offered = play(initial);
  const completed = choose(offered, [installOption(offered, "cavitation")]);
  const [progress, result] = getPlayerView(
    completed,
    "runner",
  ).publicEvents.slice(-2);
  const protect = (changed: typeof progress, changedResult = result) => {
    expect(
      chronicleEventProjectionPlan([changed!, changedResult!])
        .suppressedEventIds.size,
    ).toBe(0);
  };
  for (const extra of [
    { drawTaxDecision: "pay_credit" },
    { rezCostPaid: 2 },
    { crashEverettChoiceOpened: true },
    { crashEverettDisposition: "trash" },
    { normalCreditsSpent: 1 },
    { creditChanges: [{ side: "runner" as const, before: 20, after: 19 }] },
  ]) {
    protect({
      ...progress!,
      publicPayload: { ...progress!.publicPayload, ...extra },
    });
  }
  for (const extra of [
    { drawInstallSourceDefinitionId: 714 },
    { drawInstallDrawnCount: 1 },
    { actor: "corp" as const },
    { drawInstallStatus: "offered" },
  ]) {
    protect(progress, {
      ...result!,
      publicPayload: { ...result!.publicPayload, ...extra },
    });
  }
  protect(progress, { ...result!, eventId: result!.eventId + 1 });
  protect(progress, {
    ...result!,
    stateVersionBefore: result!.stateVersionBefore + 1,
  });
  protect(progress, { ...result!, turnSerial: result!.turnSerial! + 1 });
  const interrupted = getPlayerView(
    play(taxedFixture(true, false)),
    "runner",
  ).publicEvents;
  expect(
    chronicleEventProjectionPlan(interrupted).suppressedEventIds.size,
  ).toBe(0);

  let taxed = play(taxedFixture(true, false));
  taxed = choose(taxed, ["rez_city"]);
  for (let tax = 0; tax < 3; tax++) {
    taxed = choose(taxed, [tax === 1 ? "take_tag" : "pay_credit"]);
  }
  const removed = taxed.pendingChoice!.options.find(
    (option) =>
      option.id.startsWith("trash_") && option.id !== "trash_drawn_program",
  )!;
  taxed = choose(taxed, [removed.id]);
  taxed = choose(taxed, [installOption(taxed, "drawn_program")]);
  for (const side of ["runner", "corp"] as const) {
    const events = getPlayerView(taxed, side).publicEvents;
    const replacement = events.at(-2)!;
    expect(replacement.publicPayload.crashEverettDisposition).toBe("trash");
    expect(
      chronicleEventProjectionPlan(events).suppressedEventIds.has(
        replacement.eventId,
      ),
    ).toBe(false);
  }
});

it.each(["de", "en", "fr"] as const)(
  "renders real and numbered install variants and the actual chronicle in %s",
  (locale) => {
    const messages = { de, en, fr }[locale];
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages,
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const context = { translate, cardPresentationsById: titles };
    const checkEvent = (state: ReturnType<typeof fixture>, status: string) => {
      const shown: string[] = [];
      for (const side of ["runner", "corp"] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(event.publicPayload.drawInstallStatus).toBe(status);
        expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        const title = formatChronicleEvent(event, side, context).title;
        expect(title).toContain(
          translate(`details.drawInstall_${status}`, {
            source: titles[719]!.title,
            amount: event.publicPayload.drawInstallDrawnCount as number,
            ...(status === "installed"
              ? {
                  target:
                    titles[
                      event.publicPayload
                        .drawInstallTargetDefinitionId as number
                    ]!.title,
                  credits: event.publicPayload.drawInstallCredits as number,
                }
              : {}),
          }),
        );
        if (event.publicPayload.drawTaxDecision) {
          const child = {
            ...event,
            publicPayload: Object.fromEntries(
              Object.entries(event.publicPayload).filter(
                ([key]) => !key.startsWith("drawInstall"),
              ),
            ),
          };
          const childTitle = formatChronicleEvent(child, side, context).title;
          const prompt = event.publicPayload.crashEverettChoiceOpened === true
            ? translate("details.drawReplacementChoiceOpened", { source: titles[369]!.title }) : undefined;
          for (const part of (prompt ? [childTitle.replace(prompt, "").trim(), prompt] : [childTitle]).filter(Boolean))
            expect(title.split(part)).toHaveLength(2);
          if (prompt) expect(title.endsWith(prompt)).toBe(true);
        }
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={[event]}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={titles}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html).toContain(titles[719]!.title);
        if (event.publicPayload.chronicleParts?.some(part => part.receipt.kind === "drawReplacementResolved"))
          expect(accessibleCreditText(html)).toContain(translate("panel.sequenceStartMissing", { eventId: event.eventId }));
        expect(accessibleCreditText(html)).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|missing|undefined/,
        );
        shown.push(title);
      }
      return shown[0]!;
    };
    let initial = fixture();
    initial.runner.clicks = 2;
    add(initial, "Imp", "host");
    initial = apply(
      initial,
      offer(
        initial,
        "runner",
        (a) => a.type === "install_card" && a.source === "host",
      ),
    );
    add(initial, "Corrosion", "drawn_program", "stack");
    const drawn = play(initial);
    checkEvent(drawn, "offered");
    for (const view of [
      getPlayerView(drawn, "runner"),
      buildMatchPlayerOffer(getPlayerView(drawn, "runner")),
    ]) {
      const choice = view.pendingChoice!;
      expect(shouldUseCardChoicePanel(choice)).toBe(true);
      const labels = choice.options.map((option) =>
        choiceOptionPresentationLabel(choice, option, locale, titles, view),
      );
      expect(new Set(labels).size).toBe(labels.length);
      for (const [i, option] of choice.options.entries()) {
        expect(labels[i]).toContain(
          boardCardActionLabel(
            view,
            option.runnerInstallAction!,
            titles,
            locale,
          ),
        );
      }
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages}
          timeZone="Europe/Berlin"
        >
          <CatalogCardPresentationsProvider value={titles}>
            <CardChoicePanel
              choice={choice}
              action={view.legalActions[0]!}
              view={view}
              disabled={false}
              highlighted={false}
              enrichCard={(card) => card}
              onChoiceOptions={() => undefined}
            />
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(html).toContain("card-choice-install-route");
      expect(html.match(/data-testid="card-choice-install"/g)).toHaveLength(
        choice.options.length,
      );
      expect(html).toContain('data-testid="card-choice-keep"');
      expect(html).not.toContain('data-testid="card-choice-submit"');
      for (const label of labels)
        expect(html).toContain(renderToStaticMarkup(label));
      expect(html).toContain(choicePromptPresentationLabel(choice, locale));
      expect(html).toContain(
        titles[drawn.cardInstances.host!.definitionId]!.title,
      );
      expect(html).not.toContain("Optional ein Programm");
    }
    const bound = fixture();
    for (const [i, known] of [true, false].entries()) {
      const id = `bound_ice_${i}`;
      bound.corp.servers[0]!.ice.push(id);
      bound.cardInstances[id] = {
        instanceId: id,
        definitionId: 481,
        owner: "corp",
        controller: "corp",
        zone: {
          side: "corp",
          zone: "serverIce",
          serverId: bound.corp.servers[0]!.id,
        },
        faceup: known,
        rezzed: known,
        advancementCounters: 0,
        strengthModifier: 0,
      };
    }
    add(bound, "Black Widow", "widow", "stack");
    const targeted = play(bound);
    for (const view of [
      getPlayerView(targeted, "runner"),
      buildMatchPlayerOffer(getPlayerView(targeted, "runner")),
    ]) {
      const choice = view.pendingChoice!;
      const labels = choice.options.map((option) =>
        choiceOptionPresentationLabel(choice, option, locale, titles, view),
      );
      expect(new Set(labels).size).toBe(labels.length);
      expect(labels.some((label) => label.includes("1"))).toBe(true);
      expect(labels.some((label) => label.includes("2"))).toBe(true);
      expect(labels[1]).not.toContain(titles[481]!.title);
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages}
          timeZone="Europe/Berlin"
        >
          <CatalogCardPresentationsProvider value={titles}>
            <CardChoicePanel
              choice={choice}
              action={view.legalActions[0]!}
              view={view}
              disabled={false}
              highlighted={false}
              enrichCard={(card) => card}
              onChoiceOptions={() => undefined}
            />
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      for (const label of labels) expect(html).toContain(label);
    }
    checkEvent(choose(drawn, []), "declined");
    checkEvent(
      choose(drawn, [installOption(drawn, "drawn_program")]),
      "installed",
    );
    let memory = fixture();
    memory.runner.clicks = 5;
    memory.runner.credits = 40;
    for (let i = 0; i < 4; i++) {
      const id = add(memory, "Clown", `memory_${i}`);
      memory = apply(
        memory,
        offer(
          memory,
          "runner",
          (a) => a.type === "install_card" && a.source === id,
        ),
      );
    }
    add(memory, "Corrosion", "memory_target", "stack");
    memory = play(memory);
    memory = choose(memory, [installOption(memory, "memory_target", "memory")]);
    checkEvent(memory, "installing");
    checkEvent(choose(memory, []), "declined");
    const installedAfterMemory = choose(memory, ["card_memory_0"]);
    expect(checkEvent(installedAfterMemory, "installed")).toContain("Clown");
    const memoryEvents = getPlayerView(
      installedAfterMemory,
      "runner",
    ).publicEvents.slice(-3);
    const memoryPlan = chronicleEventProjectionPlan(memoryEvents, translate);
    expect(memoryPlan.suppressedEventIds.size).toBe(0);
    expect(memoryPlan.actionUseByEventId[memoryEvents[0]!.eventId]!.clicks).toBe(1);

    let supported = fixture();
    supported.runner.clicks = 2;
    add(supported, 210, "swiss");
    supported = apply(
      supported,
      offer(
        supported,
        "runner",
        (a) => a.type === "install_card" && a.source === "swiss",
      ),
    );
    add(supported, "Corrosion", "supported_target", "stack");
    supported.runner.credits = 1;
    supported = play(supported);
    supported = choose(supported, [
      installOption(supported, "supported_target"),
    ]);
    checkEvent(supported, "installing");
    supported = apply(
      supported,
      offer(supported, "runner", (a) => a.source === "swiss"),
    );
    supported = apply(
      supported,
      offer(supported, "runner", (a) => a.type === "install_card"),
    );
    checkEvent(supported, "installed");

    const poor = fixture();
    poor.runner.credits = 0;
    add(poor, "Corrosion", "poor_target", "stack");
    const empty = play(poor);
    for (const view of [
      getPlayerView(empty, "runner"),
      buildMatchPlayerOffer(getPlayerView(empty, "runner")),
    ]) {
      const choice = view.pendingChoice!;
      expect(shouldUseCardChoicePanel(choice)).toBe(true);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <CatalogCardPresentationsProvider value={titles}>
            <CardChoicePanel
              choice={choice}
              action={view.legalActions[0]!}
              view={view}
              disabled={false}
              highlighted={false}
              enrichCard={(card) => card}
              onChoiceOptions={() => undefined}
            />
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(html).toContain('data-testid="card-choice-keep"');
      expect(html).not.toContain('data-testid="card-choice-install"');
    }
    checkEvent(empty, "offered");
    checkEvent(choose(empty, []), "declined");

    let interrupted = play(taxedFixture(true, false));
    checkEvent(interrupted, "drawing");
    interrupted = choose(interrupted, ["rez_city"]);
    expect(checkEvent(interrupted, "drawing")).toContain(titles[525]!.title);
    for (let tax = 0; tax < 3; tax++) {
      interrupted = choose(interrupted, [
        tax === 1 ? "take_tag" : "pay_credit",
      ]);
      checkEvent(interrupted, "drawing");
    }
    const removed = interrupted.pendingChoice!.options.find(
      (o) => o.id.startsWith("trash_") && o.id !== "trash_drawn_program",
    )!;
    interrupted = choose(interrupted, [removed.id]);
    expect(checkEvent(interrupted, "offered")).toContain(titles[369]!.title);
    checkEvent(
      choose(interrupted, [installOption(interrupted, "drawn_program")]),
      "installed",
    );
  },
);

it.each(["de", "en", "fr"] as const)(
  "renders a real full Imp installation, open memory choice and safe cancellation in %s",
  (locale) => {
    const messages = { de, en, fr }[locale];
    const titles = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages,
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const context = { translate, cardPresentationsById: titles };
    const f = fullImpFixture();
    const opened = f.opening;
    const success = choose(
      JSON.parse(JSON.stringify(opened)),
      opened.pendingChoice!.options.map((o) => o.id),
    );
    const cancelled = choose(JSON.parse(JSON.stringify(opened)), []);
    const source = titles[719]!.title,
      host = titles[245]!.title,
      target = titles[271]!.title;
    const guestNames = f.guests.map(
      (id) => titles[f.initial.cardInstances[id]!.definitionId]!.title,
    );
    const price = f.option.metadata!.creditCost!;
    const projected = (
      state: ReturnType<typeof fixture>,
      side: "runner" | "corp" | "observer",
    ) =>
      (side === "observer"
        ? state.eventLog.map(toPublicEvent)
        : getPlayerView(state, side).publicEvents
      ).filter((event) => event.stateVersionAfter > f.initial.stateVersion);
    // Actual private installation offer (including the numbered match version).
    for (const view of [
      getPlayerView(f.offered, "runner"),
      buildMatchPlayerOffer(getPlayerView(f.offered, "runner")),
    ]) {
      const choice = view.pendingChoice!;
      const option = choice.options.find(
        (o) =>
          o.runnerInstallAction?.payload?.hostOnCardId === f.host &&
          o.runnerInstallAction?.payload?.runnerProgramTrashBeforeInstall ===
            true &&
          o.card?.known === true &&
          o.card.definitionId === 271,
      )!;
      expect(option).toBeDefined();
      expect(option.metadata?.optionKind).toBe("memory");
      const label = boardCardActionLabel(
        view,
        option.runnerInstallAction!,
        titles,
        locale,
      );
      expect(label).toContain(host);
      expect(
        choiceOptionPresentationLabel(choice, option, locale, titles, view),
      ).toContain(label);
    }
    const render = (
      state: ReturnType<typeof fixture>,
      side: "runner" | "corp" | "observer",
      detailMode: "simple" | "full",
    ) =>
      renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={projected(state, side)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={titles}
            displayMode="text-card"
            detailMode={detailMode}
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
    for (const side of ["runner", "corp", "observer"] as const) {
      const openEvent = projected(opened, side).at(-1)!;
      const successEvent = projected(success, side).at(-1)!;
      const cancelEvent = projected(cancelled, side).at(-1)!;
      const openItem = formatChronicleEvent(openEvent, side, context);
      const successItem = formatChronicleEvent(successEvent, side, context);
      const cancelItem = formatChronicleEvent(cancelEvent, side, context);
      const itemText = (item: typeof openItem) =>
        [
          item.title,
          item.description,
          ...(item.resultLines ?? []).map((line) => line.text),
          ...item.chips,
        ]
          .filter(Boolean)
          .join(" ");
      expect(openEvent.publicPayload.drawInstallStatus).toBe("installing");
      expect(successEvent.publicPayload.drawInstallStatus).toBe("installed");
      expect(cancelEvent.publicPayload.drawInstallStatus).toBe("declined");
      expect.soft(openItem.diagnostic).toBeUndefined();
      expect.soft(successItem.diagnostic).toBeUndefined();
      expect.soft(cancelItem.diagnostic).toBeUndefined();
      expect.soft(itemText(successItem)).toContain(host);
      expect.soft(successItem.title).toContain(target);
      expect.soft(successItem.title).toContain(String(price));
      const trashReceipt = translate("details.muTrashed", {
        cards: guestNames.join(", "),
        count: 2,
      });
      expect.soft(successItem.title.split(trashReceipt)).toHaveLength(2);
      for (const mode of ["simple", "full"] as const) {
        const openHtml = render(opened, side, mode);
        const installedHtml = render(success, side, mode);
        const declinedHtml = render(cancelled, side, mode);
        const openText = accessibleCreditText(openHtml);
        const installedText = accessibleCreditText(installedHtml);
        const declinedText = accessibleCreditText(declinedHtml);
        const pending = translate("details.drawInstall_installing", {
          source,
          amount: 2,
        });
        const installed = translate("details.drawInstall_installed", {
          source,
          amount: 2,
          target: translate("details.accessRigHosted", { card: target, host }),
          credits: price,
        });
        const declined = translate("details.drawInstall_declined", {
          source,
          amount: 2,
        });
        expect.soft(openText.split(pending)).toHaveLength(2);
        expect.soft(installedText.split(installed)).toHaveLength(2);
        expect.soft(declinedText.split(declined)).toHaveLength(2);
        expect.soft(installedText).not.toContain(pending);
        expect.soft(declinedText).not.toContain(pending);
        const playEvent = projected(opened, side)[0]!;
        for (const [state, html] of [
          [opened, openHtml],
          [success, installedHtml],
          [cancelled, declinedHtml],
        ] as const) {
          const plan = chronicleEventProjectionPlan(
            projected(state, side),
            translate,
          );
          const use = plan.actionUseByEventId[playEvent.eventId]!;
          expect(use.clicks).toBe(1);
          expect(
            markupAttributes(html, "span", "aria-label").filter(
              (label) => label === use.title,
            ),
          ).toHaveLength(1);
        }
        expect.soft(openText).toContain(source);
        expect.soft(installedText.split(trashReceipt)).toHaveLength(2);
        expect.soft(declinedText).toContain(source);
        expect.soft(declinedText).not.toContain(target);
        for (const guest of guestNames)
          expect.soft(declinedText).not.toContain(guest);
        if (side !== "runner") {
          expect.soft(openText).not.toContain(target);
          expect.soft(itemText(openItem)).not.toContain(target);
          expect.soft(cancelItem.cardDefinitionId).not.toBe(271);
        }
      }
    }
    const opponentView = getPlayerView(cancelled, "corp");
    const opponentEvents = projected(cancelled, "corp");
    const cues = deriveOpponentActionCues({
      viewerSide: "corp",
      playerView: opponentView,
      events: opponentEvents,
      translate,
      contextByEventId: Object.fromEntries(
        opponentEvents.map((e) => [e.eventId, context]),
      ),
    });
    expect(
      cues.some(
        (cue) =>
          cue.cardDefinitionId === 271 || cue.relatedCard?.definitionId === 271,
      ),
    ).toBe(false);
    expect(JSON.stringify(cues)).not.toContain(f.target);
    expect(JSON.stringify(cues)).not.toContain(target);
  },
);
