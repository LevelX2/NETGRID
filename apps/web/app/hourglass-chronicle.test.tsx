import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { accessibleCreditText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  openModes,
  choose,
  repairTurn,
  apply,
  offer,
} from "../../../tests/maintenance-window/hourglass/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { printedSubroutineModeOptionPresentation } from "../features/actions/printed-subroutine-mode-presentation";
import {
  actionPresentationText,
  actionPresentationNoun,
} from "../i18n/action-presentation";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders Hourglass's actual modes, zero loss and maintenance in %s for both sides",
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
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const source = presentations[705]!.title;
    for (const clicks of [0, 3]) {
      const f = fixture(clicks);
      const opened = openModes(f.state);
      expect(opened.runner.clicks).toBe(Math.max(0, clicks - 1));
      const choice = getPlayerView(opened, "corp").pendingChoice!;
      const numericChoice = buildMatchPlayerOffer(
        getPlayerView(opened, "corp"),
      ).pendingChoice!;
      for (const shown of [choice, numericChoice]) {
        const normal = printedSubroutineModeOptionPresentation(
          shown,
          shown.options.find(
            (o) =>
              o.subroutineModePresentation?.subroutine.type ===
              "runner_lose_credits",
          )!,
          locale,
        )!;
        expect(normal.overload).toBe(false);
        expect(normal.tooltip).toBe(
          actionPresentationText(locale, "choicePrintedRunnerLosesCredits", {
            amount: 2,
            credits: actionPresentationNoun(locale, "credit", 2),
          }),
        );
        const peak = printedSubroutineModeOptionPresentation(
          shown,
          shown.options.find(
            (o) =>
              o.subroutineModePresentation?.subroutine.type === "end_the_run",
          )!,
          locale,
        )!;
        expect(peak.overload).toBe(true);
        expect(peak.tooltip).toContain(
          actionPresentationText(locale, "choicePrintedEndRun"),
        );
      }
      for (const mode of ["normal", "maintenance"]) {
        let state = choose(opened, mode);
        const outcome =
          mode === "normal"
            ? translate("details.modeCreditsLost", { amount: 2 })
            : translate("details.modeRunEnded");
        const resolved = state;
        expect(resolved.runner.clicks).toBe(Math.max(0, clicks - 1));
        expect(resolved.runner.credits).toBe(opened.runner.credits - (mode === "normal" ? 2 : 0));
        expect(resolved.cardInstances[f.source]!.maintenance === true).toBe(mode === "maintenance");
        if (mode === "maintenance") expect(resolved.run).toBeUndefined();
        else expect(resolved.run?.runId).toBe(opened.run?.runId);
        if (mode === "maintenance") {
          state = repairTurn(state);
          state = apply(
            state,
            offer(state, "corp", "repair_card", (a) => a.source === f.source),
          );
        }
        for (const side of ["corp", "runner"] as const) {
          const openedEvent = getPlayerView(opened, side).publicEvents.at(-1)!;
          const chosenEvent = getPlayerView(resolved, side).publicEvents.at(
            -1,
          )!;
          expect(withChroniclePresentationForTest(openedEvent, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
          expect(withChroniclePresentationForTest(chosenEvent, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
          expect(openedEvent.publicPayload).toMatchObject({
            sourceDefinitionId: 705, subroutineIndex: 1, subroutineModeChoiceOpened: true,
          });
          expect(chosenEvent.publicPayload).toMatchObject({
            sourceDefinitionId: 705, subroutineIndex: 1, subroutineModeSelected: mode,
          });
          expect(chosenEvent.publicPayload.resolvedEffects).toContainEqual(expect.objectContaining({
            sourceDefinitionId: 705, subroutineIndex: 1,
            ...(mode === "normal" ? { subroutineType: "runner_lose_credits", amount: 2 } : { subroutineType: "end_the_run", endedRun: true }),
          }));
          const context = {
            translate,
            cardPresentationsById: presentations,
            omitTurnActorPrefix: true,
            turnSide: "corp" as const,
          };
          const begun = formatChronicleEvent(openedEvent, side, context).title;
          // The Corp chooses during the Runner's run. Maintenance is in its own turn.
          const chosen = formatChronicleEvent(chosenEvent, side, {
            ...context,
            turnSide: "runner",
          }).title;
          expect(begun).toContain(source);
          expect(chosen).toContain(source);
          expect(chosen).toContain(outcome);
          const render = (snapshot: typeof state) => {
            const view = getPlayerView(snapshot, side);
            const html = renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
              >
                <ChroniclePanel
                  events={view.publicEvents.slice(f.state.eventLog.length)}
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
            return accessibleCreditText(html);
          };
          expect(render(opened)).toContain(begun);
          const rendered = render(state);
          expect(rendered).not.toContain(begun);
          expect(rendered).toContain(
            translate("details.subroutine_runner_lose_actions", {
              amount: Math.min(1, clicks),
            }),
          );
          expect(rendered).toContain(chosen);
          if (mode === "maintenance") {
            expect(state.cardInstances[f.source]!.maintenance === true).toBe(false);
            const repair = formatChronicleEvent(
              getPlayerView(state, side).publicEvents.at(-1)!,
              side,
              context,
            ).title;
            expect(repair).toContain(source);
            expect(rendered).toContain(repair);
          }
          expect(rendered).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
          );
        }
      }
    }
    const hidden = getPlayerView(fixture().installed, "runner").publicEvents.at(
      -1,
    )!;
    expect(
      formatChronicleEvent(hidden, "runner", {
        translate,
        cardPresentationsById: presentations,
      }).title,
    ).not.toContain(source);
  },
);
