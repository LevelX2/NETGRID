import { accessibleCreditText } from "../test-utils/markup";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import {
  fixture,
  hunter,
  avoid,
  choose,
  definitionId,
} from "../../../tests/maintenance-window/not-my-address/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "presents hidden installation, avoidance choices and actual results in %s from both sides",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.title, ...(c.localizations && { localizations: c.localizations }) },
      ]),
    );
    const f = fixture(2);
    const installed = f.state,
      opened = hunter(installed);
    const title = cards[definitionId]!.localizations?.[locale]?.title ?? cards[definitionId]!.title;
    for (const source of f.sources) {
      expect(installed.cardInstances[source]!.faceup).toBe(false);
      expect(getPlayerView(installed, "corp").opponent.rig?.find((c) => c.instanceId === source)?.definitionId).toBeUndefined();
      expect(getPlayerView(opened, "corp").opponent.rig?.find((c) => c.instanceId === source)?.definitionId).toBeUndefined();
    }
    expect(getPlayerView(opened, "corp").pendingChoice).toBeUndefined();
    for (const view of [
      getPlayerView(opened, "runner"),
      buildMatchPlayerOffer(getPlayerView(opened, "runner")),
    ]) {
      const choice = view.pendingChoice!;
      const option = choice.options.find(
        (o) => o.metadata?.tagAvoidanceEndsRun === true,
      )!;
      const label = choiceOptionPresentationLabel(
        choice,
        option,
        locale,
        cards,
        view,
      );
      expect(label).toContain(title);
      expect(label).toMatch(/Run.*beenden|end the run|mettre fin au run/i);
      expect(label).toMatch(/trash|détruire/i);
      expect(choicePromptPresentationLabel(choice, locale)).not.toMatch(
        /missing|undefined/,
      );
    }
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(opened, "runner"))),
    ).not.toContain("runnerPreventionQuote");
    const drawn = opened.runner.stack[0]!;
    const used = avoid(opened, f.sources[0]!);
    const passed = choose(opened, "pass");
    expect(used.runner.tags).toBe(opened.runner.tags);
    expect(passed.runner.tags).toBe(opened.runner.tags + 1);
    expect(used.runner.heap).toContain(f.sources[0]);
    expect(used.cardInstances[f.sources[0]!]!.faceup).toBe(true);
    expect(used.runner.rig.resources).toContain(f.sources[1]);
    expect(used.cardInstances[f.sources[1]!]!.faceup).toBe(false);
    expect(passed.runner.rig.resources).toEqual(expect.arrayContaining(f.sources));
    expect(used.runner.grip).toHaveLength(opened.runner.grip.length);
    for (const [mode, state] of [
      ["installed", installed],
      ["opened", opened],
      ["used", used],
      ["passed", passed],
    ] as const) {
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(-1);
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
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const text = accessibleCreditText(html);
        expect(text).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
        );
        expect(html).not.toContain("runnerPreventionQuote");
        if (mode === "installed") {
          expect(text).toMatch(
            /verdeckte Ressource|hidden resource|ressource installée face cachée/i,
          );
          expect(text).not.toContain(title);
          expect(html).not.toMatch(new RegExp("/api/card-images/" + definitionId + "(?:\\b|/)"));
        }
        if (mode === "opened") {
          expect(text).toMatch(/Tag|tag|marquage/);
          expect(text).not.toContain(title);
          expect(html).not.toMatch(new RegExp("/api/card-images/" + definitionId + "(?:\\b|/)"));
          expect(JSON.stringify(events)).not.toContain(String(definitionId));
        }
        if (mode === "used") {
          expect(text).toContain(title);
          expect(text).toMatch(/1.*(Tag|tag|marquage)/);
          expect(text).toMatch(/trash|effac/i);
          expect(used.run).toBeUndefined();
          expect(text).not.toMatch(/1.*(Karte gezogen|card drawn|carte piochée)/i);
          expect(JSON.stringify(events)).not.toContain(drawn);
        }
        if (mode === "passed")
          expect(text).toMatch(/verzichtet|declined|refusé/i);
      }
    }
  },
);
