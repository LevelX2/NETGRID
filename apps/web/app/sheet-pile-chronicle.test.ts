import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { choiceOptionPresentationForEngineKey } from "@netgrid/shared";
import { toPublicEventForSide } from "../../../packages/engine/src/game/view/public-event-view";
import {
  fixture,
  choose,
  apply,
  offer,
  strength,
} from "../../../tests/maintenance-window/sheet-pile/fixture";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  shouldSuppressChronicleEventItem,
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
  "shows native Sheet Pile choice, boost and encounter-end strain in %s for both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const source = titles[703]!.title;
    const context = { translate, cardPresentationsById: titles };
    for (const temporary of [false, true]) {
      const f = fixture({ temporary });
      for (const viewer of ["runner", "corp"] as const) {
        const opened = toPublicEventForSide(f.state.eventLog.at(-1)!, viewer);
        expect(withChroniclePresentationForTest(opened, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        const question = translate("details.encounterStrengthOpened", {
          source,
          strength: 4,
          amount: 1,
        });
        const rez = translate("event.cardRezzed", {
          subject: translate(viewer === "corp" ? "actor.you" : "actor.corp"),
          card: source,
        });
        expect(formatChronicleEvent(opened, viewer, context).title).toBe(
          temporary ? question : `${rez} ${question}`,
        );
        for (const option of ["use", "decline"]) {
          const s = choose(f.state, option);
          expect(s.run?.encounteredIceId).toBe(f.ice);
          expect(strength(s)).toBe(option === "use" ? 6 : 2);
          expect(s.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
          const event = toPublicEventForSide(s.eventLog.at(-1)!, viewer);
          expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
          expect(formatChronicleEvent(event, viewer, context).title).toBe(
            translate(
              option === "use"
                ? "details.encounterStrengthAccepted"
                : "details.encounterStrengthDeclined",
              {
                source,
                strength: option === "use" ? 4 : 0,
                amount: option === "use" ? 1 : 0,
              },
            ),
          );
        }
        let s = choose(f.state, "use");
        s = apply(s, offer(s, "runner", "continue_run"));
        expect(s.run).toBeUndefined();
        expect(s.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(temporary ? 0 : 1);
        if (temporary) expect(s.corp.archives).toContain(f.ice);
        const ended = toPublicEventForSide(s.eventLog.at(-1)!, viewer);
        const effects = withChroniclePresentationForTest(ended, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, titles, translate);
        expect(effects.map((i) => i.title)).toContain(
          translate("details.encounterStrengthEnded", {
            source,
            target: source,
            strength: 4,
            amount: 1,
            total: 1,
          }),
        );
        expect(effects.map((i) => i.title).join(" ")).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst/,
        );
      }
      const choice = getPlayerView(f.state, "corp").pendingChoice!;
      expect(choice.presentationKey).toBe("encounter_strength_counter");
      for (const shown of [
        choice,
        {
          ...choice,
          choiceId: 1,
          options: choice.options.map((o, index) => {
            const presentation = choiceOptionPresentationForEngineKey(o.id);
            if (!presentation) throw Error("missing match presentation");
            return { ...o, id: index + 1, presentation };
          }),
        },
      ]) {
        expect(choicePromptPresentationLabel(shown, locale)).toBe(
          actionPresentationText(locale, "choicePromptEncounterStrength", {
            strength: 4,
            amount: 1,
          }),
        );
        expect(
          choiceOptionPresentationLabel(shown, shown.options[0]!, locale),
        ).toBe(
          actionPresentationText(locale, "choiceEncounterStrengthAdd", {
            strength: 4,
            amount: 1,
          }),
        );
        expect(
          choiceOptionPresentationLabel(shown, shown.options[1]!, locale),
        ).toBe(
          actionPresentationText(locale, "choiceEncounterStrengthDecline"),
        );
      }
    }
  },
);
