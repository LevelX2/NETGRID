import { createTranslator } from "use-intl/core";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import {
  reserveWorkshopFixture,
  installWorkshop,
  prepareWorkshop,
  nextTradeTurn,
  applyChoice,
  apply,
} from "../../../packages/engine/src/test-fixtures/reserve-workshop-fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CardView } from "../features/cards/CardView";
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
  "renders material, all priced delivery variants and actual chronology in %s from both sides",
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
    for (const [targetId, price] of [
      [346, 0],
      [668, 0],
      [351, 2],
      [349, 3],
    ])
      for (const mode of ["keep", "install", "source_loss"]) {
        const f = reserveWorkshopFixture(targetId);
        f.state.runner.tags = 1;
        let state = installWorkshop(f.state, f.source);
        for (const view of [
          getPlayerView(state, "runner"),
          buildMatchPlayerOffer(getPlayerView(state, "runner")),
        ]) {
          const offer = view.legalActions.find(
            (a) =>
              a.payload?.targetCardId === f.target &&
              a.payload?.secondTargetCardId === f.material,
          )!;
          const label = boardCardActionLabel(view, offer, titles, locale);
          expect(runAwareActionButtonLabel(view, offer, titles, locale)).toBe(
            label,
          );
          expect(label).toContain(titles[targetId!]!.title);
          expect(label).toContain(
            actionPresentationText(locale, "actionTrashReserveMaterial", {
              card: titles[346]!.title,
            }),
          );
          expect(label).not.toContain(titles[1242]!.title);
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <CardView
                card={view.own.rig!.find((c) => c.instanceId === f.source)!}
                displayMode="text-card"
                selected
                actions={[offer]}
                actionLabelForAction={(a) =>
                  boardCardActionLabel(view, a, titles, locale)
                }
                onAction={() => {}}
              />
            </IntlProvider>,
          );
          expect(html).toContain("card-action-button");
          expect(html.replaceAll("&amp;", "&")).toContain(label);
        }
        state = prepareWorkshop(state, f.source, f.target, f.material);
        const snapshots = [state];
        if (mode === "source_loss") {
          state = apply(state, "runner", (a) => a.type === "end_turn");
          if (
            state.activeSide === "corp" &&
            state.phase !== "corp_action_phase"
          )
            state = apply(state, "corp", (a) => a.type === "mandatory_draw");
          state = apply(state, "corp", (a) => a.type === "trash_resource");
          expect(state.runner.heap).toContain(f.target);
        } else {
          state = nextTradeTurn(state);
          snapshots.push(state);
          for (const view of [
            getPlayerView(state, "runner"),
            buildMatchPlayerOffer(getPlayerView(state, "runner")),
          ]) {
            const choice = view.pendingChoice!;
            expect(choicePromptPresentationLabel(choice, locale)).toBe(
              actionPresentationText(locale, "choicePromptReserveTrade"),
            );
            const labels = choice.options.map((o) =>
              choiceOptionPresentationLabel(choice, o, locale, titles, view),
            );
            expect(labels).toContain(
              actionPresentationText(locale, "choiceKeepReserveTrade", {
                card: titles[targetId!]!.title,
              }),
            );
            expect(new Set(labels).size).toBe(labels.length);
            const option = choice.options.find((o) => o.runnerInstallAction)!;
            expect(option.runnerInstallAction!.costs).toEqual([
              { clicks: 0, credits: price },
            ]);
            expect(
              choiceOptionPresentationLabel(
                choice,
                option,
                locale,
                titles,
                view,
              ),
            ).toContain(String(price));
          }
          state = applyChoice(
            state,
            "runner",
            mode === "keep"
              ? "keep"
              : state.pendingChoice!.options.find((o) => o.runnerInstallAction)!
                  .id,
          );
        }
        snapshots.push(state);
        for (const snapshot of snapshots)
          for (const side of ["runner", "corp"] as const) {
            const events = getPlayerView(snapshot, side).publicEvents.slice(
              f.state.eventLog.length,
            );
            const expected: string[] = [];
            for (const event of events)
              for (const change of event.publicPayload.programReserveChanges ??
                []) {
                const key =
                  change.status === "prepared"
                    ? "material_prepared"
                    : change.status;
                const text = t(`details.programReserve_${key}`, {
                  source: titles[1242]!.title,
                  target: titles[targetId!]!.title,
                  material: titles[346]!.title,
                  actions: 1,
                  ...(change.credits === undefined
                    ? {}
                    : { credits: change.credits }),
                });
                expect(
                  formatChronicleEvent(event, side, {
                    translate: t,
                    cardPresentationsById: titles,
                  }).title,
                ).toContain(text);
                expected.push(text);
              }
            expect(expected.length).toBeGreaterThan(0);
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
            const rendered = html
              .replace(/<[^>]*>/g, "")
              .replaceAll("&amp;", "&")
              .replaceAll("&#x27;", "'");
            for (const text of expected)
              expect(rendered).toContain(
                text.replace(/\s(?:Credits?|credits?|crédits?)\b/g, ""),
              );
            expect(rendered).not.toMatch(
              /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|undefined/,
            );
          }
      }
  },
);
