import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  choose,
  apply,
  offer,
  strength,
} from "../../../tests/maintenance-window/hot-wire/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
} from "./action-board-ui";
import { actionPresentationText } from "../i18n/action-presentation";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders native Hot Wire choices, damage, run end and wear in %s for both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const source = presentations[1218]!.title;
    for (const temporary of [false, true]) {
      const f = fixture({ temporary });
      const accepted = choose(f.state, "use");
      const declined = choose(f.state, "decline");
      expect(accepted.run?.encounteredIceId).toBe(f.ice);
      expect(declined.run?.encounteredIceId).toBe(f.ice);
      expect(strength(accepted)).toBe(6);
      expect(strength(declined)).toBe(3);
      const ended = apply(accepted, offer(accepted, "runner", "continue_run"));
      expect(ended.runner.grip).toHaveLength(accepted.runner.grip.length - 2);
      expect(ended.run).toBeUndefined();
      expect(ended.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(temporary ? 0 : 1);
      if (temporary) expect(ended.corp.archives).toContain(f.ice);
      for (const side of ["corp", "runner"] as const) {
        for (const [phase, state] of [
          ["opened", f.state],
          ["accepted", accepted],
          ["declined", declined],
          ["ended", ended],
        ] as const) {
          const event = getPlayerView(state, side).publicEvents.at(-1)!;
          const item = formatChronicleEvent(event, side, {
            translate,
            cardPresentationsById: presentations,
          });
          const effects = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate).map((i) => i.title);
          if (phase !== "ended") {
            const result = translate(
              phase === "opened"
                ? "details.encounterStrengthOpened"
                : phase === "accepted"
                  ? "details.encounterStrengthAccepted"
                  : "details.encounterStrengthDeclined",
              {
                source,
                strength: phase === "declined" ? 0 : 3,
                amount: phase === "declined" ? 0 : 1,
              },
            );
            const rez = translate("event.cardRezzed", {
              subject: translate(side === "corp" ? "actor.you" : "actor.corp"),
              card: source,
            });
            expect(item.title).toBe(
              phase === "opened" && !temporary ? `${rez} ${result}` : result,
            );
          } else {
            expect(effects).toContain(
              translate("details.encounterStrengthEnded", {
                source,
                target: source,
                strength: 3,
                amount: 1,
                total: 1,
              }),
            );
            expect(effects).toContain(
              translate("details.subroutineDamage", {
                source,
                number: 1,
                amount: 2,
                damage: translate("damageType.net"),
              }),
            );
            expect(effects).toContain(
              translate("effect.numberedEndRunSubroutine", {
                source,
                number: 2,
              }),
            );
          }
          for (const detailMode of ["simple", "full"] as const) {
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
                  detailMode={detailMode}
                  cardLanguage={locale}
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            );
            const visible = markupText(html);
            expect(visible).toContain(source);
            expect(visible).not.toMatch(
              /Aktion ausgeführt|Auswahl aufgelöst|missing|undefined/,
            );
            if (phase === "ended") {
              expect(visible).toContain("2");
              expect(visible).toContain(
                translate("details.subroutineDamage", {
                  source,
                  number: 1,
                  amount: 2,
                  damage: translate("damageType.net"),
                }),
              );
              expect(visible).toMatch(/Verschleiß|wear|tension/);
              expect(visible).toContain(
                translate("effect.numberedEndRunSubroutine", {
                  source,
                  number: 2,
                }),
              );
            }
          }
          const hidden =
            side === "runner"
              ? [...state.corp.hq, ...state.corp.rd]
              : state.runner.grip;
          for (const id of hidden)
            expect(JSON.stringify(event)).not.toContain('"' + id + '"');
        }
      }
      for (const numbered of [false, true]) {
        const native = getPlayerView(f.state, "corp");
        const view = numbered ? buildMatchPlayerOffer(native) : native;
        const choice = view.pendingChoice!;
        expect(choicePromptPresentationLabel(choice, locale)).toBe(
          actionPresentationText(locale, "choicePromptEncounterStrength", {
            strength: 3,
            amount: 1,
          }),
        );
        expect(
          choiceOptionPresentationLabel(choice, choice.options[0]!, locale),
        ).toBe(
          actionPresentationText(locale, "choiceEncounterStrengthAdd", {
            strength: 3,
            amount: 1,
          }),
        );
        expect(
          choiceOptionPresentationLabel(choice, choice.options[1]!, locale),
        ).toBe(
          actionPresentationText(locale, "choiceEncounterStrengthDecline"),
        );
      }
    }
  },
);
