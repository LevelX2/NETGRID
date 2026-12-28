import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  operations,
  apply,
} from "../../../tests/maintenance-window/while-were-at-it/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import { accessibleCreditText } from "../test-utils/markup";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
const messages = { de, en, fr };

it.each([1, 2])(
  "renders the real %s-target result in DE/EN/FR for both sides without revealing concealed targets",
  (count) => {
    for (const hidden of [false, true]) {
      const f = fixture();
      for (const id of [f.first, f.second]) {
        f.state.cardInstances[id]!.rezzed = !hidden;
        f.state.cardInstances[id]!.faceup = !hidden;
      }
      const action = operations(f).find(
        (a) =>
          a.payload?.targetCardId === f.first &&
          Boolean(a.payload?.maintenanceRepairSecondTargetId) === (count === 2),
      )!;
      const after = apply(f.state, action);
      expect(after.corp.credits).toBe(f.state.corp.credits - 2 * count);
      expect(after.corp.clicks).toBe(f.state.corp.clicks - 1);
      expect(after.cardInstances[f.first]!.maintenance).toBeUndefined();
      expect(Boolean(after.cardInstances[f.second]!.maintenance)).toBe(count === 1);
      expect(after.corp.rd).toEqual(f.state.corp.rd);
      expect(after.corp.hq).not.toContain(f.source);
      for (const locale of ["de", "en", "fr"] as const) {
        const presentations = {
          696: {
            title: locale === "de" ? "In einem Aufwasch" : "While We're at It",
          },
          659: { title: "Iris" },
          671: { title: locale === "de" ? "Helix R-4" : "Helix R-4" },
        };
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError: (error) => {
            throw error;
          },
        }) as unknown as ChronicleTranslate;
        for (const side of ["corp", "runner"] as const) {
          const event = getPlayerView(after, side).publicEvents.at(-1)!;
          const direct = { cardPresentationsById: presentations };
          const item = formatChronicleEvent(event, side, { ...direct, translate });
          if (locale === "de") expect(formatChronicleEvent(event, side, direct)).toEqual(item);
          expect(event.publicPayload).toMatchObject({ repairedCardCount: count, paidRepairCredits: 2 * count });
          const publicIds = publicChronicleCardDefinitionIds(event);
          expect(publicIds.includes(659)).toBe(!hidden);
          expect(publicIds.includes(671)).toBe(!hidden && count === 2);
          expect(item.title).toContain(presentations[696].title);
          expect(item.title).toContain(
            locale === "de" ? "F&E ICE 1" : "R&D ICE 1",
          );
          expect(item.title).toMatch(
            /Überlastungsmarker|overload counters?|pions? Surcharge/u,
          );
          expect(item.title).not.toMatch(/gezogen|drawn|piochée/u);
          expect(item.title).toMatch(
            count === 2
              ? /4 (Credits|credits|crédits)/u
              : /2 (Credits|credits|crédits)/u,
          );
          expect(item.actionUse?.clicks).toBe(1);
          if (hidden) {
            expect(item.title).not.toContain("Iris");
            expect(item.title).not.toContain(presentations[671].title);
          } else {
            expect(item.title).toContain("Iris");
            if (count === 2)
              expect(item.title).toContain(presentations[671].title);
          }
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={[event]}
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
          const visible = accessibleCreditText(html);
          expect(visible).toContain(locale === "de" ? "F&E ICE 1" : "R&D ICE 1");
          if (hidden) {
            expect(visible).not.toContain("Iris");
            expect(visible).not.toContain(presentations[671].title);
          }
        }
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "renders the actual one-marker strain repair in %s for both sides",
  (locale) => {
    const f = fixture(true);
    f.state.cardInstances[f.first]!.counters = { strain: 2 };
    const pending = apply(
      f.state,
      operations(f).find(
        (action) => action.payload?.maintenanceRepairSecondTargetId,
      )!,
    );
    expect(pending.pendingChoice).toBeDefined();
    const done = apply(
      pending,
      getLegalActions(pending, "corp").find(
        (action) => action.type === "resolve_choice",
      )!,
      {
        choiceId: pending.pendingChoice!.choiceId,
        selectedOptionIds: [`repair:${f.first}`],
      },
    );
    const declined = apply(
      pending,
      getLegalActions(pending, "corp").find((action) => action.type === "resolve_choice")!,
      { choiceId: pending.pendingChoice!.choiceId, selectedOptionIds: ["decline"] },
    );
    expect(declined.cardInstances[f.first]!.counters?.strain).toBe(2);
    expect(done.pendingCorpDraw).toBeUndefined();
    const presentations = {
      696: {
        title: locale === "de" ? "In einem Aufwasch" : "While We're at It",
      },
      659: { title: "Iris" },
      671: { title: locale === "de" ? "Helix R-4" : "Helix R-4" },
      29: { title: "Strategic Planning Group" },
    };
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const markerName = { de: "Verschleiß", en: "wear counter", fr: "marqueur de tension" }[locale];
    const declineText = { de: "verzichtet", en: "declined", fr: "renonce" }[locale];
    for (const side of ["corp", "runner"] as const) {
      const start = getPlayerView(pending, side).publicEvents.at(-1)!;
      const end = getPlayerView(done, side).publicEvents.at(-1)!;
      const refusal = getPlayerView(declined, side).publicEvents.at(-1)!;
      const direct = { cardPresentationsById: presentations };
      const localized = { ...direct, translate };
      const skipped = formatChronicleEvent(refusal, side, localized);
      const result = formatChronicleEvent(end, side, localized);
      expect(skipped.title).toContain(declineText);
      expect(formatChronicleEvent(start, side, localized).title).not.toMatch(/gezogen|drawn|piochée/u);
      if (locale === "de") {
        expect(formatChronicleEvent(end, side, direct)).toEqual(result);
        expect(formatChronicleEvent(refusal, side, direct)).toEqual(skipped);
      }
      expect(result.title).toContain(markerName);
      expect(result.title).toContain(presentations[696].title);
      expect(result.title).toContain("1");
      expect(result.title).not.toContain("Strategic Planning Group");
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={[start, end]}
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
      expect(html.match(/class="chronicleEntry /g)).toHaveLength(2);
      expect(accessibleCreditText(html).split(markerName)).toHaveLength(2);
      // Only the mutation named in the decision belongs to its summary.
      const repair = end.publicPayload.resolvedEffects!.find(
        (effect) => effect.counterMutation?.counterType === "strain",
      )!;
      for (const sourceDefinitionId of [671, 696] as const) {
        const other = { ...repair, sourceDefinitionId, effectId: repair.effectId + 1 };
        const concurrent = {
          ...end,
          publicPayload: { ...end.publicPayload, resolvedEffects: [repair, other] },
        };
        const separate = withChroniclePresentationForTest(concurrent, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate);
        expect(separate).toHaveLength(1);
        expect(separate[0]!.title).toContain(presentations[sourceDefinitionId].title);
      }
      expect(html).not.toMatch(/gezogen|drawn|piochée/u);
      expect(html).not.toContain("Strategic Planning Group");
    }
  },
);
