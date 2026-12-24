import { expect, it } from "vitest";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import {
  prototypeFixture,
  score,
  choose,
  movePrior,
} from "../../../packages/engine/src/index-tests/maintenance-window/from-prototype-to-production.test-support";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
it.each(["install", "decline", "unavailable"] as const)(
  "renders real %s choice/results in DE/EN/FR from both views",
  (mode) => {
    const f = prototypeFixture({ definitionId: 697 }, true);
    if (mode === "unavailable") movePrior(f.state, f.source, "archives");
    const state = score(f);
    const option = state.pendingChoice?.options.find(
      (o) =>
        o.value === f.source &&
        o.metadata?.targetServerId === "hq" &&
        o.metadata.iceInstallIndex === 1,
    );
    const after =
      mode === "unavailable"
        ? state
        : choose(state, mode === "install" ? [option!.id] : []);
    expect(after.corp.scoreArea).toContain(f.agenda);
    expect(after.corp.credits).toBe(state.corp.credits - (mode === "install" ? 3 : 0));
    const hqIce = after.corp.servers.find((s) => s.id === "hq")!.ice;
    if (mode === "install") {
      expect(hqIce).toEqual([f.installed[0], f.source, ...f.installed.slice(1)]);
      expect(after.cardInstances[f.source]!.rezzed).toBe(false);
      expect(after.corp.hq).not.toContain(f.source);
    } else {
      expect(hqIce).toEqual(f.installed);
      expect(after[ "corp" ][mode === "decline" ? "hq" : "archives"]).toContain(f.source);
    }
    for (const locale of ["de", "en", "fr"] as const) {
      const presentations = {
        1246: {
          title:
            locale === "de"
              ? "Vom Versuch in die Serie"
              : "From Prototype to Production",
        },
        589: { title: "Hidden ICE identity" },
      };
      const t = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
        onError: (error) => {
          throw error;
        },
      }) as unknown as ChronicleTranslate;
      const view = getPlayerView(state, "corp");
      if (view.pendingChoice)
        for (const choice of [
          view.pendingChoice,
          buildMatchPlayerOffer(view).pendingChoice!,
        ]) {
          expect(choicePromptPresentationLabel(choice, locale)).not.toContain(
            "[missing",
          );
          const hqOptions = choice.options.filter((o) => o.metadata?.targetServerId === "hq");
          expect(hqOptions.map((o) => Number(o.metadata?.iceInstallIndex)).sort((a,b) => a-b)).toEqual([0,1,2,3]);
          const labels = hqOptions.map((o) => choiceOptionPresentationLabel(choice, o, locale, presentations));
          expect(new Set(labels).size).toBe(4);
          const chosenOption = hqOptions.find((o) => o.metadata?.iceInstallIndex === 1)!;
          const chosenLabel = choiceOptionPresentationLabel(choice, chosenOption, locale, presentations);
          expect(chosenLabel).toContain("2");
          expect(chosenLabel).toMatch(/3 Credits|3 credits|3 crédits/);
          expect(chosenLabel).toMatch(/ICE-Position|ICE position|position GLACE/);
        }
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(after, side).publicEvents.slice(
          f.state.eventLog.length,
        );
        expect(events.length).toBe(mode === "unavailable" ? 1 : 2);
        for (const event of events) {
          expect(publicChronicleCardDefinitionIds(event)).toContain(1246);
          expect(publicChronicleCardDefinitionIds(event)).not.toContain(589);
          const item = formatChronicleEvent(event, side, {
            translate: t,
            cardPresentationsById: presentations,
          });
          expect(item.title).toContain(presentations[1246].title);
          expect(item.title).not.toContain("Hidden ICE identity");
        }
        const result = formatChronicleEvent(events.at(-1)!, side, {
          translate: t,
          cardPresentationsById: presentations,
        });
        expect(result.title).toMatch(
          mode === "install"
            ? /3 Credits|3 credits|3 crédits/
            : mode === "decline"
              ? /verzichtet|Declined|renonce/
              : /keine|no affordable|aucune/,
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
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html).toContain(presentations[1246].title);
        expect(html).not.toContain("Hidden ICE identity");
        expect(html).toMatch(
          mode === "install"
            ? /3 Credits|3 credits|3 crédits/
            : mode === "decline"
              ? /verzichtet|Declined|renonce/i
              : /keine|no affordable|aucune/i,
        );
      }
    }
  },
);
