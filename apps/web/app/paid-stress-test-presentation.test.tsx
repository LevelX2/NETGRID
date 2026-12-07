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
  applyChoice,
  installRunnerProgramForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { accessibleCreditMarkup } from "../test-utils/credit-markup";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders native damage/prevention/payment and flatline in %s from both sides",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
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
      for (const snapshot of new Set([opened, completed])) {
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(snapshot, side).publicEvents.slice(
            start,
          );
          const before = JSON.stringify(events);
          const html = renderToStaticMarkup(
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
          const text = accessibleCreditMarkup(html).replace(/<[^>]*>/g, "");
          expect(text).toContain(presentations[CARD]!.title);
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
          );
          const payouts = [
            ...html.matchAll(
              /<span[^>]*data-credit-amount="5"[^>]*><svg[\s\S]*?<\/svg><\/span>/g,
            ),
          ].map(([markup]) => markup);
          if (snapshot === completed && !flatline) {
            expect(payouts).toHaveLength(1);
            expect(payouts[0]).toContain('role="img"');
            expect(payouts[0]).toContain(
              `aria-label="5 ${locale === "de" ? "Credits" : locale === "en" ? "credits" : "crédits"}"`,
            );
            expect(payouts[0]!.replace(/<[^>]*>/g, "")).toBe("5");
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
