import { markupText, markupAttributes } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it, vi } from "vitest";
import {
  activateCorpDrawDiscard,
  corpDrawDiscardFixture,
  exactCorpHand,
  topCorpDraws,
} from "../../../packages/engine/src/test-fixtures/corp-draw-discard-fixture";
import {
  applyChoices,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { presentation } from "../test-utils/chronicle-run-start";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { formatChronicleEvent } from "./chronicle";
import { choicePromptPresentationLabel } from "./action-board-ui";
import { localizedCardCapabilityActionLabel } from "../i18n/card-capability-action-translations";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
// Exercise the generic draw-then-discard protocol independently of the
// current discard-only and ambush cards used as its test identities.
vi.mock("@netgrid/cards/engine", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/engine")>();
  const { legacyCorpDrawDiscardCard, legacyCorpDrawDiscardDefinition } =
    await import("../../../packages/engine/src/test-fixtures/legacy-corp-draw-discard-implementation");
  return {
    ...actual,
    cardSpecImplementations: () =>
      actual
        .cardSpecImplementations()
        .map((rule) =>
          legacyCorpDrawDiscardDefinition(rule, rule.cardDefinitionId),
        ),
    cardSpecImplementationById: (id: number) =>
      legacyCorpDrawDiscardDefinition(
        actual.cardSpecImplementationById(id),
        id,
      ),
    engineCardByDefinitionId: (id: number) =>
      legacyCorpDrawDiscardCard(actual.engineCardByDefinitionId(id), id),
  };
});
it("keeps the actual draw independent when R&D runs out before discarding", () => {
  const { state, sourceId } = corpDrawDiscardFixture();
  exactCorpHand(state, []);
  for (const id of state.corp.rd.splice(1)) {
    state.corp.archives.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
  }
  const end = activateCorpDrawDiscard(state, sourceId);
  expect(end.winner).toBe("runner");
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(end, side).publicEvents.at(-1)!;
    expect(event.publicPayload.corpDiscardSelectionStarted).toBeUndefined();
    for (const locale of ["de", "en", "fr"] as const) {
      const view = presentation(listPublicCardViews(), locale, side);
      const text = view.render([event], "full");
      expect(text.split(view.translate("details.compactDraw", { amount: 1 })), text).toHaveLength(2);
    }
    expect(event.publicPayload.corpDrawResultEffectId).toBeUndefined();
  }
});

it.each(["de", "en", "fr"] as const)(
  "renders draw-then-discard opening and outcomes in %s, in both views and numbered offers",
  (locale) => {
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
    });
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const [source, iceCount, spg, investmentFirm] of [
      [1245, 0, false, false],
      [1245, 1, false, false],
      [1245, 2, false, false],
      [1245, 1, true, false],
      [1245, 1, false, true],
      [674, 1, false, false],
    ] as const) {
      const { state, sourceId } = corpDrawDiscardFixture({
        source,
        spg,
        investmentFirm,
      });
      const old = exactCorpHand(state, [635, 622, 628, 663]);
      const drawn = source === 674 ? 2 : 3,
        count = source === 674 ? 1 : 2;
      const gain = source === 1245 && iceCount > 0 ? 1 : 0;
      topCorpDraws(state, [684, 684, 684, 628]);
      for (const view of [
        getPlayerView(state, "corp"),
        buildMatchPlayerOffer(getPlayerView(state, "corp")),
      ]) {
        const offer = view.legalActions.find(
          (a) => a.source === sourceId && a.type === "activated_card_ability",
        )!;
        const label = localizedCardCapabilityActionLabel(offer, locale);
        expect(label).toBe(
          source === 674
            ? {
                de: "2 Karten ziehen, dann 1 Karte aus HQ abwerfen",
                en: "Draw 2 cards, then discard 1 card from HQ",
                fr: "Piocher 2 cartes, puis défausser 1 carte du QG",
              }[locale]
            : {
                de: "3 Karten ziehen, dann 2 Karten aus HQ abwerfen; bei abgeworfenem ICE 1 Credit erhalten",
                en: "Draw 3 cards, then discard 2 cards from HQ; gain 1 credit if any discarded card is ICE",
                fr: "Piocher 3 cartes, puis défausser 2 cartes du QG ; gagner 1 crédit si une glace est défaussée",
              }[locale],
        );
      }
      const originalStack = state.corp.rd.slice();
      let pending = activateCorpDrawDiscard(state, sourceId);
      if (spg)
        pending = applyChoice(
          pending,
          "corp",
          pending.pendingChoice!.options[0]!.id,
        );
      if (spg) {
        const receipt = getPlayerView(pending, "runner").publicEvents.at(-1)!;
        expect(() => formatChronicleEvent({ ...receipt, publicPayload: {
          ...receipt.publicPayload, corpDiscardDrawnCount: drawn + 1,
        } }, "runner", { cardPresentationsById: titles })).toThrow("chronicle_draw_replacement_result_missing");
      }
      for (const view of [
        getPlayerView(pending, "corp"),
        buildMatchPlayerOffer(getPlayerView(pending, "corp")),
      ])
        expect(choicePromptPresentationLabel(view.pendingChoice!, locale)).toBe(
          {
            de: "Die geforderte Anzahl Karten aus HQ abwerfen",
            en: "Discard the required number of cards from HQ",
            fr: "Défausser le nombre requis de cartes du QG",
          }[locale],
        );
      expect(pending.corp.hq).toHaveLength(old.length + drawn);
      const newlyDrawn = pending.corp.hq.filter((id) => !old.includes(id));
      expect(newlyDrawn).toHaveLength(drawn);
      for (const id of newlyDrawn) {
        expect(originalStack).toContain(id);
        expect(pending.corp.rd).not.toContain(id);
      }
      expect(getPlayerView(pending, "runner").pendingChoice).toBeUndefined();
      const discarded = [
        ...old.slice(0, iceCount),
        ...old.slice(2, 2 + count - iceCount),
      ];
      for (const id of discarded) expect(pending.corp.hq).toContain(id);
      const after = applyChoices(pending, "corp", discarded);
      expect(after.corp.hq).toHaveLength(pending.corp.hq.length - count);
      for (const id of discarded) {
        expect(after.corp.hq).not.toContain(id);
        expect(after.corp.archives).toContain(id);
        expect(after.cardInstances[id]!.faceup).toBe(false);
      }
      for (const id of pending.corp.hq.filter((id) => !discarded.includes(id))) {
        expect(after.corp.hq).toContain(id);
      }
      const settled = investmentFirm
        ? applyChoice(after, "corp", "redirect_0")
        : after;
      expect(settled.corp.credits).toBe(state.corp.credits + gain);
      for (const snapshot of [...new Set([pending, after, settled])])
        for (const side of ["corp", "runner"] as const)
          for (const detailMode of ["simple", "full"] as const) {
            const events = getPlayerView(snapshot, side).publicEvents.slice(
              state.eventLog.length,
            );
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
                  cardPresentationsById={titles}
                  displayMode="text-card"
                  detailMode={detailMode}
                  cardLanguage="en"
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            );
            const text = markupText(html);
            expect(text).toContain(titles[source]!.title);
            expect(text).not.toMatch(
              /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|undefined|missing/,
            );
            if (spg) expect(text).toContain(titles[29]!.title);
            if (snapshot === pending) {
              expect(text).toContain(
                t("details.corpDiscardStarted", {
                  source: titles[source]!.title,
                  draw: spg ? "" : t("details.compactDraw", { amount: drawn }) + ". ",
                  count,
                }).slice(0, -1),
              );
            } else if (!spg) {
              expect(markupAttributes(html, "div", "data-read-key")).toHaveLength(
                investmentFirm && snapshot === settled ? 2 : 1,
              );
              expect(text).toContain(
                t("details.compactDraw", { amount: drawn }),
              );
              expect(text).toContain(t("details.discardedHq", { count }));
              const allocating = investmentFirm && snapshot === after;
              expect(
                text.includes(
                  t("details.discardAllocation", { amount: 1, target: titles[541]!.title }).replace(
                    / (credit|Credit|crédit)\b/,
                    "",
                  ),
                ),
              ).toBe(allocating);
              expect(html).not.toContain('data-credit-amount="0"');
              if (gain > 0)
                expect(html).toContain(`data-credit-amount="${gain}"`);
            } else {
              // The actor prefix is omitted and currency words become accessible icons.
              const expected = t(
                investmentFirm
                  ? "details.corpDiscardGainPending"
                  : "details.corpDiscardCompleted",
                {
                  source: titles[source]!.title,
                  count,
                  gain,
                  subject: "",
                },
              )
                .replace(/^\s*:\s*/, "")
                .replace(/(\d+)\s+(?:credits?|crédits?)\b/gi, "$1")
                .slice(0, -1);
              expect(text.toLowerCase()).toContain(expected.toLowerCase());
              if (!investmentFirm || snapshot === settled)
                expect(html).toContain('data-credit-amount="' + gain + '"');
            }
            for (const id of discarded)
              expect(JSON.stringify(events)).not.toContain(id);
          }
    }
  },
);
