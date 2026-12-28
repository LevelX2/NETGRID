import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { accessibleCreditText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import {
  fixture,
  encounter,
  threaten,
  protect,
  apply,
  choose,
  offer,
} from "../../../tests/maintenance-window/bodyguard/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
} from "./action-board-ui";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import { actionPresentationText } from "../i18n/action-presentation";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders Bodyguard offers, source/target choices, use, decline and maintenance in %s for both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const f = fixture([712, 686]),
      source = f.installed[712]![0]!,
      target = f.installed[686]![0]!;
    const opened = threaten(encounter(f), target);
    const targetChoice = choose(
      opened,
      opened.pendingChoice!.options.find(
        (o) => o.metadata?.sourceCardInstanceId === source,
      )!.id,
    );
    for (const shown of [
      getPlayerView(opened, "runner").pendingChoice!,
      buildMatchPlayerOffer(getPlayerView(opened, "runner")).pendingChoice!,
    ]) {
      expect(choicePromptPresentationLabel(shown, locale)).toBe(
        actionPresentationText(locale, "choicePromptTrashPrevention"),
      );
      const option = shown.options.find(
        (o) => o.metadata?.maintenanceSourceCardId === source,
      )!;
      expect(choiceOptionPresentationLabel(shown, option, locale)).toContain(
        "1",
      );
      expect(choiceOptionPresentationLabel(shown, option, locale)).toMatch(
        /überlast|overload|surcharg/i,
      );
    }
    for (const shown of [
      getPlayerView(targetChoice, "runner").pendingChoice!,
      buildMatchPlayerOffer(getPlayerView(targetChoice, "runner"))
        .pendingChoice!,
    ]) {
      expect(choicePromptPresentationLabel(shown, locale)).toBe(
        actionPresentationText(locale, "choicePromptTrashPreventionTargets"),
      );
      const targetOption = shown.options.find(
        (option) => option.metadata?.targetCardInstanceId === target,
      )!;
      expect(targetOption).toBeDefined();
      expect(
        choiceOptionPresentationLabel(shown, targetOption, locale),
      ).toContain(presentations[686]!.title);
    }
    const used = protect(opened, source, target),
      declined = choose(opened, "pass");
    expect(used.runner.credits).toBe(opened.runner.credits - 1);
    expect(used.cardInstances[source]!.maintenance).toBe(true);
    expect(used.cardInstances[target]!.zone).toMatchObject({
      side: "runner",
      zone: "rig",
    });
    expect(declined.cardInstances[target]!.zone).toMatchObject({
      side: "runner",
      zone: "heap",
    });
    expect(declined.runner.credits).toBe(opened.runner.credits);
    let repaired = used;
    while (repaired.run)
      repaired = apply(repaired, offer(repaired, "runner", "continue_run"));
    repaired = apply(
      repaired,
      offer(repaired, "runner", "repair_card", (a) => a.source === source),
    );
    const bankFixture = fixture([712, 686, 191]);
    bankFixture.state.runner.credits = 1;
    const bankSource = bankFixture.installed[712]![0]!,
      bankTarget = bankFixture.installed[686]![0]!;
    const bankPending = protect(
      threaten(encounter(bankFixture), bankTarget),
      bankSource,
      bankTarget,
    );
    expect(bankPending.cardInstances[bankSource]!.maintenance).toBeUndefined();
    const funded = apply(
      bankPending,
      offer(
        bankPending,
        "runner",
        "activated_card_ability",
        (a) => a.source === bankFixture.installed[191]![0],
      ),
    );
    const bankPaid = choose(funded, bankTarget);
    for (const side of ["corp", "runner"] as const) {
      for (const s of [
        opened,
        targetChoice,
        used,
        declined,
        repaired,
        bankPending,
        bankPaid,
      ]) {
        const view = getPlayerView(s, side),
          event = view.publicEvents.at(-1)!;
        expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
        });
        expect(item.title).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|eine Entscheidung beantwortet/,
        );
        if (
          s === opened ||
          s === used ||
          s === declined ||
          s === bankPending ||
          s === bankPaid
        )
          expect(item.title).toContain(presentations[691]!.title);
        if (s !== opened && s !== declined)
          expect(item.title).toContain(presentations[712]!.title);
        if (s !== repaired)
          expect(item.title).toContain(presentations[686]!.title);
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
        expect(accessibleCreditText(html)).toContain(item.title);
      }
      const event = getPlayerView(used, side).publicEvents.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        enteredMaintenance: true,
        paidCredits: 1,
        preventedTrashCount: 1,
      });
      expect(
        getPlayerView(targetChoice, side).pendingChoice !== undefined,
      ).toBe(side === "runner");
    }
  },
);
