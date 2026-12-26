import type { GameState, Side } from "@netgrid/shared";
import { paidStressTestFixture } from "../../../packages/engine/src/test-fixtures/paid-stress-test";
import {
  accessibleCreditText,
  markupElementTexts,
  markupAttributes,
} from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  CARD,
  SHIELD,
  fixture,
  play,
  prevent,
} from "../../../tests/maintenance-window/paid-stress-test/fixture";
import {
  apply,
  applyChoice,
  installRunnerProgramForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
function cardTitles(locale: keyof typeof messages) {
  return Object.fromEntries(
    listPublicCardViews().map((card) => [
      card.cardDefinitionId,
      { title: card.localizations?.[locale]?.title ?? card.title },
    ]),
  );
}

function chronicle(
  snapshot: GameState,
  start: number,
  side: Side,
  locale: keyof typeof messages,
  presentations: ReturnType<typeof cardTitles>,
) {
  const events = getPlayerView(snapshot, side).publicEvents.slice(start);

  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="UTC"
      onError={(error) => {
        throw error;
      }}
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
}

it.each(["de", "en", "fr"] as const)(
  "renders native damage/prevention/payment and flatline in %s from both sides",
  (locale) => {
    const presentations = cardTitles(locale);
    for (const mode of [
      "normal",
      "flatline",
      "pass",
      "partial",
      "full",
      "paid",
      "replacement",
      "replacement-pass",
    ] as const) {
      const shield = ["pass", "partial", "full"].includes(mode);
      const replacement = mode.startsWith("replacement");
      const flatline = mode === "flatline" || mode === "replacement-pass";
      const { state, sources } = fixture({
        handAfterPlay: flatline || replacement ? 1 : 4,
        shield,
        paidPrevention: mode === "paid",
        credits: mode === "paid" ? 2 : 0,
      });
      if (replacement) installRunnerProgramForTest(state, 234);
      const start = state.eventLog.length;
      const opened = play(state, sources[0]!);
      let completed = opened;
      if (shield || mode === "paid") {
        for (const choice of [
          getPlayerView(opened, "runner").pendingChoice!,
          buildMatchPlayerOffer(getPlayerView(opened, "runner")).pendingChoice!,
        ]) {
          expect(choicePromptPresentationLabel(choice, locale)).toMatch(
            /Schaden|Damage|dégât/i,
          );
          for (const option of choice.options) {
            expect(
              choiceOptionPresentationLabel(choice, option, locale),
            ).toMatch(/verhind|prevent|préven|subir/i);
          }
        }
        expect(getPlayerView(opened, "corp").pendingChoice).toBeUndefined();
        completed =
          mode === "pass"
            ? applyChoice(opened, "runner", "pass")
            : prevent(opened, mode === "full" ? 2 : 1);
        if (completed.pendingChoice)
          completed = applyChoice(completed, "runner", "pass");
      }
      if (replacement) {
        expect(getPlayerView(opened, "corp").pendingChoice).toBeUndefined();
        const option = opened.pendingChoice!.options.find(
          (candidate) => candidate.id !== "pass",
        )!;
        completed = applyChoice(
          opened,
          "runner",
          mode === "replacement-pass" ? "pass" : option.id,
        );
      }
      expect(completed.runner.heap).toContain(sources[0]!);
      expect(Boolean(completed.winner)).toBe(flatline);
      expect(completed.runner.credits).toBe(flatline ? 0 : 5);
      if (opened.pendingChoice)
        expect(opened.runner.credits).toBe(state.runner.credits);
      const handAfterPlay = state.runner.grip.length - 1;
      const prevented =
        mode === "full" ? 2 : mode === "partial" || mode === "paid" ? 1 : 0;
      expect(completed.runner.grip).toHaveLength(
        replacement ? 0 : Math.max(0, handAfterPlay - (2 - prevented)),
      );
      for (const snapshot of new Set([opened, completed])) {
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(snapshot, side).publicEvents.slice(
            start,
          );
          const before = JSON.stringify(events);
          const html = chronicle(snapshot, start, side, locale, presentations);
          const text = accessibleCreditText(html);
          expect(text).toContain(presentations[CARD]!.title);
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
          );
          const payouts = markupAttributes(
            html,
            "span",
            "data-credit-amount",
          ).filter((amount) => amount === "5");
          if (snapshot === completed && !flatline) {
            expect(payouts).toHaveLength(1);
            const label = `5 ${locale === "de" ? "Credits" : locale === "en" ? "credits" : "crédits"}`;
            expect(html).toMatch(
              new RegExp(
                `<span(?=[^>]*data-credit-amount="5")(?=[^>]*role="img")(?=[^>]*aria-label="${label}")[^>]*>`,
              ),
            );
            expect(
              markupElementTexts(html, "span", {
                name: "data-credit-amount",
                value: "5",
              }),
            ).toEqual(["5"]);
            expect(text).toMatch(/5.*(Credit|credit|crédit)/);
          } else {
            expect(payouts).toHaveLength(0);
            expect(text).not.toMatch(/5.*(Credit|credit|crédit)/);
          }
          if (snapshot.pendingChoice)
            expect(text).toMatch(/Schaden|damage|dégât/i);
          else if (flatline) expect(text).toMatch(/flatlin|mort/i);
          else
            expect(text).toMatch(
              /Netz(?:werk)?schaden|net damage|dégât.*réseau/i,
            );
          if (mode === "replacement" && snapshot === completed) {
            expect(text).toContain(presentations[234]!.title);
            expect(text).toMatch(/2.*(verhind|prevent|préven|évité)/i);
            expect(text).toMatch(/1.*(Handkarte|card|carte)/i);
            expect(text).toMatch(/3.*(Aktion|action)/i);
          }
          if (mode === "full" && snapshot === completed) {
            const shieldTitle = presentations[SHIELD]!.title;
            expect(text).toContain(
              locale === "de"
                ? `mit ${shieldTitle} 2 Schaden verhindert; 0 Schaden bleibt übrig.`
                : locale === "en"
                  ? `prevented 2 damage with ${shieldTitle}; 0 damage remains.`
                  : `2 dégâts évités avec ${shieldTitle} ; il reste 0 dégâts.`,
            );
          }
          if (shield && snapshot === completed && mode !== "pass")
            expect(text).toContain(presentations[SHIELD]!.title);
          for (const id of snapshot.runner.grip) {
            expect(JSON.stringify(events)).not.toContain(id);
            expect(html).not.toContain(id);
          }
          expect(JSON.stringify(events)).toBe(before);
        }
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "shows the Runner's payout only after the Corp's allocation in %s",
  (locale) => {
    const presentations = cardTitles(locale);
    const { initial, event } = paidStressTestFixture(1, true);
    const start = initial.eventLog.length;
    const damaged = apply(
      initial,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    );
    const waiting = applyChoice(damaged, "runner", "draw");
    for (const side of ["runner", "corp"] as const) {
      const amounts = (html: string) =>
        markupAttributes(html, "span", "data-credit-amount");
      expect(
        amounts(chronicle(waiting, start, side, locale, presentations)),
      ).not.toContain("5");
      for (const option of ["redirect_0", "redirect_1"]) {
        const paid = applyChoice(waiting, "corp", option);
        const html = chronicle(paid, start, side, locale, presentations);
        const text = accessibleCreditText(html);
        expect(text).toContain(presentations[CARD]!.title);
        expect(text).toContain(presentations[1304]!.title);
        if (option === "redirect_1")
          expect(text).toContain(presentations[541]!.title);
        expect(
          amounts(html).filter((n) => n === "5"),
          text,
        ).toHaveLength(1);
        expect(text).toMatch(
          option === "redirect_0"
            ? /keine Credits umgeleitet|no credits redirected|aucun crédit redirigé/i
            : /umgeleitet und dafür|redirected|redirige/i,
        );
        const subject =
          side === "runner"
            ? /(?:Du|You|Vous)\s*[:].{0,26}5\s+(?:Credit|credit|crédit)/
            : /Runner\s*[:].{0,26}5\s+(?:Credit|credit|crédit)/;
        expect(text).toMatch(subject);
      }
    }
  },
);
