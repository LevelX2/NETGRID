import { installRunnerProgramForTest } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { accessibleCreditText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  amount,
  apply,
  beginTrace,
  endTurn,
  fixture,
  offer,
  runnerBid,
  select,
} from "../../../tests/maintenance-window/return-channel/fixture";
import {
  add as addDrawCard,
  choose as chooseDrawInstall,
  fixture as drawInstallFixture,
  installOption,
  play as playDrawInstall,
} from "../../../tests/maintenance-window/look-what-turned-up/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders intermediate allocations and printed post-bid Link payments in %s",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const f = fixture(2);
    const opened = runnerBid(beginTrace(f.state), 2);
    const allocated = amount(opened, 1);
    const paid = amount(allocated, 1);
    expect(allocated.runner.credits).toBe(opened.runner.credits);
    expect(paid.runner.credits).toBe(opened.runner.credits);
    for (const id of f.sources) {
      expect(allocated.cardInstances[id]?.counters?.bit).toBe(2);
      expect(paid.cardInstances[id]?.counters?.bit).toBe(1);
    }
    const zeroBid = runnerBid(beginTrace(f.state), 0);
    const zeroBidIds = publicChronicleCardDefinitionIds(
      getPlayerView(zeroBid, "runner").publicEvents.at(-1)!,
    );
    expect(zeroBidIds).toContain(1216);
    const linkFixture = fixture(1, "modern_open", false, true);
    let link = amount(beginTrace(linkFixture.state), 0);
    link = select(link, "pass");
    link = amount(link, 0);
    link = select(
      link,
      link.pendingChoice!.options.find((o) => o.value === linkFixture.link)!.id,
    );
    const linkPaid = amount(link, 1);
    expect(linkPaid.runner.credits).toBe(link.runner.credits);
    expect(linkPaid.cardInstances[linkFixture.sources[0]!]?.counters?.bit).toBe(
      1,
    );
    for (const side of ["corp", "runner"] as const) {
      const render = (state: typeof opened) =>
        accessibleCreditText(
          renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={getPlayerView(state, side).publicEvents.slice(-1)}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={
                  state === zeroBid
                    ? Object.fromEntries(
                        zeroBidIds.map((id) => [id, presentations[id]!]),
                      )
                    : presentations
                }
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          ),
        );
      expect(render(zeroBid)).toContain(presentations[1216]!.title);
      const allocationText = render(allocated);
      expect(allocationText).toContain(presentations[1216]!.title);
      expect(allocationText).toMatch(/1.*(Credit|credit|crédit)/);
      expect(allocationText).not.toMatch(/bezahlt|paid|payés/);
      const paidText = render(paid);
      expect(paidText).toContain(presentations[1216]!.title);
      expect(paidText).toMatch(/bezahlt|paid|payé/);
      const linkText = render(linkPaid);
      expect(render(link)).toContain(presentations[1216]!.title);
      expect(linkText).toContain(presentations[215]!.title);
      expect(linkText).toContain(presentations[1216]!.title);
      expect(linkText).toMatch(/Link|link|liaison/);
      for (const text of [allocationText, paidText, linkText])
        expect(text).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
        );
    }
  },
);
it.each(["de", "en", "fr"] as const)(
  "renders actual install, allocation, payment and refill in %s for both sides",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const f = fixture();
    const opened = runnerBid(beginTrace(f.state), 2);
    const choice = getPlayerView(opened, "runner").pendingChoice!;
    expect(
      choicePromptPresentationLabel(choice, locale, presentations),
    ).toContain(presentations[1216]!.title);
    for (const option of choice.options) {
      const label = choiceOptionPresentationLabel(
        choice,
        option,
        locale,
        presentations,
      );
      expect(label).toMatch(/Credit|credit|crédit/);
      expect(label).not.toContain("missing");
    }
    for (const contribution of [0, 1, 2]) {
      const paid = amount(opened, contribution);
      expect(paid.runner.credits).toBe(
        opened.runner.credits - (2 - contribution),
      );
      expect(paid.cardInstances[f.sources[0]!]?.counters?.bit ?? 0).toBe(
        2 - contribution,
      );
      const render = (
        state: typeof paid,
        side: "corp" | "runner",
        from: number,
      ) =>
        accessibleCreditText(
          renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={getPlayerView(state, side).publicEvents.slice(from)}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          ),
        );
      for (const side of ["corp", "runner"] as const) {
        const installText = render(f.state, side, f.initial.eventLog.length);
        expect(installText).toContain(presentations[1216]!.title);
        expect(installText).toMatch(/2.*(Credit|credit|crédit)/);
        const openingText = render(opened, side, opened.eventLog.length - 1);
        expect(openingText).toContain(presentations[1216]!.title);
        expect(openingText).toMatch(/Link|link|liaison/);
        const paidText = render(paid, side, paid.eventLog.length - 1);
        expect(paidText).toContain(presentations[1216]!.title);
        const channel = presentations[1216]!.title;
        const remaining = 2 - contribution;
        const left = {
          de: remaining === 1 ? "1 Credit übrig" : remaining + " Credits übrig",
          en: remaining === 1 ? "1 credit left" : remaining + " credits left",
          fr:
            remaining <= 1
              ? remaining + " crédit restant"
              : "2 crédits restants",
        }[locale];
        expect(paidText).toContain(
          {
            de: "Der Runner bezahlt für sein Gebot 2 Credits",
            en: "The Runner paid 2 credits",
            fr: "Le Runner a payé 2 crédits",
          }[locale],
        );
        expect(paidText).toContain(
          contribution === 0
            ? {
                de: `${channel} nicht genutzt (${left})`,
                en: `${channel} not used (${left})`,
                fr: `${channel} non utilisé (${left})`,
              }[locale]
            : {
                de: `${contribution} von ${channel} (${left})`,
                en: `${contribution} from ${channel} (${left})`,
                fr: `${contribution} de ${channel} (${left})`,
              }[locale],
        );
        const pool = {
          de: "aus dem Creditpool",
          en: "from the credit pool",
          fr: "de la réserve de crédits",
        }[locale];
        if (contribution === 0) expect(paidText).toContain(pool);
        else if (contribution === 1) expect(paidText).toContain("1 " + pool);
        else expect(paidText).not.toContain(pool);
        expect(paidText).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
        );
      }
      let state = paid;
      for (let i = 0; state.run && i < 10; i++) {
        const side = state.pendingChoice?.side ?? state.activeSide;
        const actions = getLegalActions(state, side);
        const action =
          actions.find((a) => a.type === "jack_out") ??
          actions.find((a) => a.type === "continue_run");
        if (!action) throw Error("Run completion action missing");
        state = apply(state, action);
      }
      state = endTurn(state);
      state = apply(
        state,
        offer(state, "corp", (a) => a.type === "mandatory_draw"),
      );
      const before = state.eventLog.length;
      state = endTurn(state);
      expect(state.cardInstances[f.sources[0]!]?.counters?.bit).toBe(2);
      for (const side of ["corp", "runner"] as const) {
        const text = render(state, side, before);
        if (contribution > 0) {
          expect(text).toContain(presentations[1216]!.title);
          expect(text).toMatch(
            new RegExp(contribution + ".*(Credit|credit|crédit)"),
          );
        } else expect(text).not.toContain(presentations[1216]!.title);
        for (const hidden of [...state.corp.hq, ...state.runner.grip])
          expect(text).not.toContain(hidden);
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "keeps hosted credits visible after a native draw-effect installation in %s for both sides",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
    });
    const initial = drawInstallFixture();
    addDrawCard(initial, 1216, "return_channel", "stack");
    const opened = playDrawInstall(initial);
    const installed = chooseDrawInstall(opened, [
      installOption(opened, "return_channel"),
    ]);
    expect(installed.cardInstances.return_channel!.counters?.bit).toBe(2);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(installed, side).publicEvents.slice(-2);
      expect(events.at(-1)!.publicPayload).toMatchObject({
        drawInstallStatus: "installed",
        drawInstallSourceDefinitionId: 719,
        drawInstallTargetDefinitionId: 1216,
        drawInstallCredits: 3,
        hostedCreditsAdded: 2,
        hostedCreditsAfter: 2,
      });
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={presentations}
            displayMode="text-card"
            detailMode="simple"
            cardLanguage="en"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const text = accessibleCreditText(html);
      expect(text).toContain(
        translate("details.drawInstall_installed", {
          source: presentations[719]!.title,
          target: presentations[1216]!.title,
          amount: 2,
          credits: 3,
        }),
      );
      const credited = translate("details.mergedHosted", {
        source: presentations[1216]!.title,
        amount: 2,
      });
      // The credit result appears once; separate counter entries remain valid.
      expect(text.split(credited)).toHaveLength(2);
    }
  },
);
it.each(["de", "en", "fr"] as const)(
  "reports Fragmentation Storm's run lock without bidding again in %s",
  (locale) => {
    const f = fixture();
    f.state.cardInstances[f.ice]!.definitionId = 458;
    installRunnerProgramForTest(f.state, 591);
    const paid = amount(runnerBid(beginTrace(f.state), 1), 1);
    const resumed = select(paid, paid.pendingChoice!.options[0]!.id);
    const cards = listPublicCardViews();
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(resumed, side).publicEvents.slice(-2);
      const presentations = Object.fromEntries(
        events.flatMap(publicChronicleCardDefinitionIds).map((id) => {
          const card = cards.find((c) => c.cardDefinitionId === id)!;
          return [
            id,
            { title: card.localizations?.[locale]?.title ?? card.title },
          ];
        }),
      );
      const render = (window: typeof events) =>
        accessibleCreditText(
          renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={window}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          ),
        );
      const text = render(events.slice(-1));
      expect(text).toContain(presentations[458]!.title);
      expect(text).toContain(presentations[591]!.title);
      expect(text).toMatch(/1 (Credit|credit|crédit)\b/);
      expect(text).not.toMatch(
        /unbekannt|unknown|inconnu|Gebote|Bids|Enchères|Trace mit Stärke|started a trace|traque lancée|Auswahl aufgelöst|Choice resolved/i,
      );
      expect(text).not.toContain(presentations[1216]!.title);
      const combined = render(events);
      expect(combined).toContain(presentations[1216]!.title);
      expect(combined).toContain(presentations[591]!.title);
    }
  },
);
