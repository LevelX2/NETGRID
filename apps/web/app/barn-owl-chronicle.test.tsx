import { markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  breakIndexes,
  continueEncounter,
  resolveTrace,
  choose,
} from "../../../tests/maintenance-window/barn-owl/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders native trace, tag/prevention, separate breaks and run end in %s for both sides",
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
    const source = presentations[729]!.title;
    for (const variant of [
      "tag",
      "tie",
      "avoid",
      "break-trace",
      "break-stop",
      "break-both",
    ] as const) {
      const broken =
        variant === "break-trace"
          ? [0]
          : variant === "break-stop"
            ? [1]
            : variant === "break-both"
              ? [0, 1]
              : [];
      const f = fixture({
        breaker: broken.length > 0,
        prevention: variant === "avoid",
      });
      const brokenState = breakIndexes(f.state, broken);
      expect([...(brokenState.run?.brokenSubroutineIndexes ?? [])].sort()).toEqual([...broken].sort());
      let state = continueEncounter(brokenState);
      expect(Boolean(state.trace)).toBe(!broken.includes(0));
      const started = state.trace ? state : undefined;
      if (started) expect(started.trace).toMatchObject({
        sourceCardInstanceId: f.source,
        sourceDefinitionId: 729,
        sourceRunId: f.state.run!.runId,
        subroutineIndex: 0,
        traceLimit: 4,
      });
      if (state.trace) {
        state = resolveTrace(state, 0, variant === "tie" ? 4 : 0);
        if (variant === "avoid") {
          const option = state.pendingChoice!.options.find((o) =>
            o.id.includes(f.prevention!),
          )!;
          state = choose(state, option.id);
        }
        state = continueEncounter(state);
      }
      expect(state.runner.tags).toBe(f.before.runner.tags + (variant === "tag" || variant === "break-stop" ? 1 : 0));
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(state, side);
        const events = view.publicEvents.slice(f.before.eventLog.length);
        const context = {
          translate,
          cardPresentationsById: presentations,
          omitTurnActorPrefix: true,
        };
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
        const rendered = markupText(html);
        expect(rendered).toContain(source);
        expect(rendered).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|Action exécutée|Choix résolu/,
        );
        if (started) {
          const startItem = formatChronicleEvent(
            getPlayerView(started, side).publicEvents.at(-1)!,
            side,
            context,
          );
          expect(startItem.title).toContain(source);
          expect(startItem.title).toContain("4");
          expect(rendered).toContain(
            translate("details.subroutineOutcome", {
              source,
              number: 1,
              outcome: translate("details.subroutine_initiate_trace", {
                trace: 4,
                amount: 0,
              }),
            }),
          );
          expect(rendered).not.toContain(translate("details.unknown"));
          expect(rendered).toContain(
            translate(
              variant === "tie" ? "trace.unsuccessful" : "trace.successful",
            ),
          );
          if (variant === "tag" || variant === "break-stop")
            expect(rendered).toContain(
              translate(
                side === "runner" ? "trace.tagsYou" : "trace.tagsRunner",
                { amount: 1 },
              ),
            );
        }
        const endMessage = translate("effect.numberedEndRunSubroutine", {
          source,
          number: 2,
        });
        if (broken.includes(1)) expect(rendered).not.toContain(endMessage);
        else expect(rendered).toContain(endMessage);
        if (variant === "avoid") {
          const prevented = events.find(
            (e) => e.publicPayload.eventModificationOutcome === "avoided",
          )!;
          expect(prevented.publicPayload).toMatchObject({
            preventedTags: 1,
            tagsAdded: 0,
          });
          const item = formatChronicleEvent(prevented, side, context);
          expect(item.title).toContain(presentations[373]!.title);
          expect(rendered).toContain(item.title);
        }
        if (broken.length)
          expect(rendered).toContain(presentations[266]!.title);
        expect(!!state.run).toBe(broken.includes(1));
      }
    }
  },
);
