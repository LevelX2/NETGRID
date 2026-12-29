import { markupAttributes, markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  base,
  encounterChain,
  apply,
  offer,
  choose,
  continueRun,
  withOptionalDrawAmount,
} from "../../../tests/maintenance-window/auditor/fixture";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionPresentationText } from "../i18n/action-presentation";
import {
  actionButtonLabel,
  contextualCardActionLabel,
  boardCardActionLabel,
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "presents native and numbered Auditor actions and actual side-safe chronicles in %s",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const source = presentations[1250]!.title;
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const f = base();
    addRezzedCorpIceForTest(f.state, 98, "hq", "auditor-position-one");
    addRezzedCorpIceForTest(f.state, 98, "hq", "auditor-position-two");
    const native = getPlayerView(f.state, "corp");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const actions = view.legalActions.filter(
        (a) =>
          a.type === "install_card" &&
          a.source === f.source &&
          a.payload?.serverId === "hq",
      );
      expect(actions).toHaveLength(3);
      const menu = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <CardActionsPopover
            actions={actions}
            anchorRef={createRef<HTMLButtonElement>()}
            disabled={false}
            actionLabelForAction={(a, part) =>
              boardCardActionLabel(view, a, presentations, locale, part)
            }
            onAction={() => {}}
          />
        </IntlProvider>,
      );
      expect(markupAttributes(menu, "button", "aria-label")).toEqual([
        { de: "Vor HQ", en: "Protect HQ", fr: "Devant QG" }[locale],
      ]);
      expect(actions.map((a) => Number(a.payload?.iceInstallIndex)).sort((a,b) => a-b)).toEqual([0,1,2]);
      for (const action of actions) {
        const index = Number(action.payload?.iceInstallIndex);
        const expected = actionPresentationText(
          locale,
          "actionInstallProtectServerPosition",
          { server: locale === "fr" ? "QG" : "HQ", position: index + 1 },
        );
        expect(
          boardCardActionLabel(
            view,
            action,
            presentations,
            locale,
            "icePosition",
          ),
        ).toBe(`Position ${index + 1}`);
        for (const label of [
          actionButtonLabel(action, presentations, locale),
          contextualCardActionLabel(action, presentations, locale),
          boardCardActionLabel(view, action, presentations, locale),
        ]) {
          expect(label).toContain(expected);
          expect(label).not.toContain(source);
        }
      }
    }
    const installed = apply(
      f.state,
      offer(
        f.state,
        "corp",
        "install_card",
        (a) =>
          a.source === f.source &&
          a.payload?.serverId === "hq" &&
          a.payload?.iceInstallIndex === 1,
      ),
    );
    expect(installed.corp.servers.find((s) => s.id === "hq")!.ice[1]).toBe(f.source);
    for (const side of ["corp", "runner"] as const) {
      const label = formatChronicleEvent(
        getPlayerView(installed, side).publicEvents.at(-1)!,
        side,
        { translate, cardPresentationsById: presentations },
      ).title;
      expect(label).toContain("2");
      expect(label).toContain(locale === "fr" ? "QG" : "HQ");
      if (side === "runner") expect(label).not.toContain(source);
    }
    for (const amount of [1, 2]) {
      for (const selected of [0, amount]) {
        const e = encounterChain();
        withOptionalDrawAmount(e.state, e.source, amount, amount === 1);
        const opened = continueRun(e.state);
        const privateTitles = opened.corp.rd
          .slice(0, amount)
          .map(
            (id) =>
              presentations[opened.cardInstances[id]!.definitionId]!.title,
          );
        for (const shown of [
          getPlayerView(opened, "corp"),
          buildMatchPlayerOffer(getPlayerView(opened, "corp")),
        ]) {
          const choice = shown.pendingChoice!;
          expect(
            choicePromptPresentationLabel(choice, locale, presentations),
          ).toBe(actionPresentationText(locale, "choicePromptPrintedDraw"));
          expect(
            choiceOptionPresentationLabel(
              choice,
              choice.options.find((o) => o.metadata?.amount === 0)!,
              locale,
              presentations,
            ),
          ).toBe(actionPresentationText(locale, "choiceDeclineDraw"));
          expect(
            choiceOptionPresentationLabel(
              choice,
              choice.options.find((o) => o.metadata?.amount === amount)!,
              locale,
              presentations,
            ),
          ).toContain(String(amount));
        }
        expect(opened.pendingChoice?.sourceCardInstanceId).toBe(e.source);
        const selectedOption = opened.pendingChoice!.options.find((o) => o.value === selected)!;
        const chosen = choose(opened, selectedOption.id);
        expect(chosen.corp.hq.slice(opened.corp.hq.length)).toEqual(opened.corp.rd.slice(0, selected));
        expect(chosen.corp.rd).toEqual(opened.corp.rd.slice(selected));
        const after = continueRun(chosen);
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(after, side).publicEvents.slice(
            e.state.eventLog.length,
          );
          for (const detailMode of ["simple", "full"] as const) {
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
                  detailMode={detailMode}
                  cardLanguage="en"
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            );
            const text = markupText(html);
            expect(text).toContain(
              translate("details.subroutineDrawChoiceOpened", {
                source,
                amount,
              }),
            );
            if (selected === 0)
              expect(text).toContain(
                translate("details.subroutineDrawDeclined", { source }),
              );
            else
              expect(text).toMatch(
                new RegExp(selected + " (Karte|card|carte)"),
              );
            if (amount === 1)
              expect(text).toContain(
                translate("details.subroutineLastPassageNoEndRun", {
                  source,
                  number: 3,
                }),
              );
            expect(text).not.toMatch(
              /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
            );
            for (const title of privateTitles)
              expect(text).not.toContain(title);
          }
        }
      }
    }
    const e = encounterChain([1250]);
    let s = continueRun(e.state);
    s = continueRun(s);
    const before = s.eventLog.length;
    s = continueRun(s);
    expect(s.run).toBeUndefined();
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(s, side).publicEvents.slice(before);
      for (const detailMode of ["simple", "full"] as const) {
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
              detailMode={detailMode}
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(markupText(html)).toContain(
          translate("details.subroutineLastPassageEndRun", {
            source,
            number: 2,
          }),
        );
      }
    }
  },
);
