import { markupText, markupAttributes, markupElementTexts } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import {
  materialSampleFixture,
  reachSampleOffer,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/material-sample-fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  boardCardActionLabel,
  runAwareActionButtonLabel,
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import { actionPresentationText } from "../i18n/action-presentation";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders the optional search, private choices and all outcomes in %s from both sides",
  (locale) => {
    const t = createTranslator({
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

    const f = materialSampleFixture();
    const first = getPlayerView(f.state, "runner");
    for (const view of [first, buildMatchPlayerOffer(first)]) {
      const actions = view.legalActions.filter(
        (a) => a.source === f.event && a.type === "play_event",
      );
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, titles, locale),
      );
      expect(new Set(labels).size).toBe(4);
      const buttons = actions.map((a) =>
        runAwareActionButtonLabel(view, a, titles, locale),
      );
      expect(new Set(buttons).size).toBe(4);
      for (const [index, action] of actions.entries()) {
        expect(labels[index]).not.toContain(titles[1256]!.title);
        expect(buttons[index]).not.toContain(titles[1256]!.title);
        if (action.payload?.serverId === "hq") {
          const hq = locale === "fr" ? "QG" : "HQ";
          expect(labels[index]).toContain(hq);
          expect(buttons[index]).toContain(hq);
        }
      }
    }
    const offer = reachSampleOffer(f, "rd");
    const selection = applyChoice(offer, "runner", "search");
    for (const state of [offer, selection]) {
      const raw = getPlayerView(state, "runner");
      for (const view of [raw, buildMatchPlayerOffer(raw)]) {
        const choice = view.pendingChoice!;
        const prompt = choicePromptPresentationLabel(choice, locale);
        const labels = choice.options
          .filter((o) => o.selectable !== false)
          .map((o) =>
            choiceOptionPresentationLabel(choice, o, locale, titles, view),
          );
        expect(new Set(labels).size).toBe(labels.length);
        if (state === offer) {
          expect(prompt).toBe(
            actionPresentationText(locale, "choicePromptHardwareSearch", {
              amount: 2,
            }),
          );
          expect(labels).toContain(
            actionPresentationText(locale, "choiceSearchHardware"),
          );
        } else {
          expect(prompt).toBe(
            actionPresentationText(locale, "choicePromptHardwareInstall"),
          );
          expect(labels).toContain(
            actionPresentationText(locale, "choiceShuffleWithoutInstall"),
          );
          for (const id of [668, 1236])
            expect(labels).toContain(
              actionPresentationText(locale, "choiceInstallFreeHardware", {
                card: titles[id]!.title,
              }),
            );
        }
      }
    }
    for (const hidden of [offer, selection]) {
      const corp = getPlayerView(hidden, "corp");
      for (const visible of [corp, buildMatchPlayerOffer(corp)]) {
        expect(visible.pendingChoice?.options ?? []).toHaveLength(0);
        const encoded = JSON.stringify(visible);
        expect(encoded).not.toContain('"'+f.pico+'"');
        expect(encoded).not.toContain('"'+f.aster+'"');
        expect(encoded).not.toContain('"'+f.costly+'"');
      }
    }
    const selectedAster = applyChoice(selection, "runner", f.aster);
    const selectedPico = applyChoice(selection, "runner", f.pico);
    for (const [result, selected, other] of [
      [selectedAster, f.aster, f.pico],
      [selectedPico, f.pico, f.aster],
    ] as const) {
      expect(result.runner.rig.hardware).toContain(selected);
      expect(result.runner.rig.hardware).not.toContain(other);
      expect(result.runner.stack).not.toContain(selected);
      expect(result.runner.stack).toContain(other);
      expect(result.runner.credits).toBe(selection.runner.credits);
    }
    for (const [state, statuses] of [
      [offer, ["hardware_opened"]],
      [selection, ["hardware_opened", "hardware_searching"]],
      [
        applyChoice(offer, "runner", "decline"),
        ["hardware_opened", "hardware_declined"],
      ],
      [
        applyChoice(selection, "runner", "decline"),
        ["hardware_opened", "hardware_searching", "hardware_not_found"],
      ],
      [
        selectedAster,
        ["hardware_opened", "hardware_searching", "hardware_installed"],
      ],
      [
        selectedPico,
        ["hardware_opened", "hardware_searching", "hardware_installed"],
      ],
    ] as const) {
      for (const side of ["runner", "corp"] as const) {
        const installedAster = state.runner.rig.hardware.includes(f.aster);
        const visible = installedAster
          ? apply(state, "runner", (a) => a.type === "access_card")
          : state;
        const events = getPlayerView(visible, side).publicEvents.slice(
          f.state.eventLog.length,
        );
        const expected: string[] = [];
        const changes = events.flatMap(
          (e) => e.publicPayload.maintenanceCompletionChanges ?? [],
        );
        expect(changes.map((c) => c.status)).toEqual(statuses);
        for (const event of events)
          for (const change of event.publicPayload
            .maintenanceCompletionChanges ?? []) {
            const text = t(`details.completion_${change.status}`, {
              server: t("server.rd"),
              source: titles[1256]!.title,
              credits: 2,
              target:
                titles[
                  state.runner.rig.hardware.includes(f.aster) ? 668 : 1236
                ]!.title,
            });
            expect(
              formatChronicleEvent(event, side, {
                translate: t,
                cardPresentationsById: titles,
              }).title,
            ).toContain(text);
            expected.push(text);
          }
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
              cardPresentationsById={titles}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const rendered = markupText(html);
        expect(markupAttributes(html, "button", "aria-label").filter((label) => label.includes(t("group.run", { server: t("server.rd") })))).toHaveLength(1);
        for (const [hidden, def] of [[f.aster, 668], [f.pico, 1236]] as const) {
          if (!state.runner.rig.hardware.includes(hidden)) {
            expect(rendered).not.toContain(titles[def]!.title);
            expect(html).not.toMatch(new RegExp("/api/card-images/" + def + "(?:\\b|/)"));
            expect(events.some((e) => e.publicPayload.maintenanceCompletionChanges?.some((c) => c.targetDefinitionId === def))).toBe(false);
          }
        }
        for (const [index, text] of expected.entries()) {
          const message = text.replace(
            /\s(?:Credits?|credits?|crédits?)\b/g,
            "",
          );
          if (index === expected.length - 1)
            expect(rendered).toContain(message);
          else expect(rendered).not.toContain(message);
        }
        if (installedAster) {
          const asterEntries = markupElementTexts(html, "article")
            .filter((part) => part.includes(titles[668]!.title));
          expect(asterEntries).toHaveLength(2);
          expect(
            asterEntries.some((entry) =>
              /\b3\b/.test(entry.replaceAll(titles[668]!.title, "")),
            ),
          ).toBe(true);
        }
        expect(rendered).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|undefined/,
        );
      }
    }
  },
);
