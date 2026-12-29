import { markupAttributes, markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  encounter,
  withRewardParameters,
  legacyRewardFixture,
  nativeRewardFixture,
  roll,
  choose,
  finishRun,
  installFixture,
  apply,
  offer,
} from "../../../tests/maintenance-window/spot-check/fixture";
import { createRef } from "react";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { cardActionMenuEntries } from "../features/cards/card-action-run-menu";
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
  "shows native and numbered positions, rewards and the actual chronicle in %s",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const source = presentations[1223]!.title;
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const f = installFixture();
    addRezzedCorpIceForTest(f.state, 98, "rd", "spot-rd-one");
    addRezzedCorpIceForTest(f.state, 98, "rd", "spot-rd-two");
    const native = getPlayerView(f.state, "corp");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const installs = view.legalActions.filter(
        (a) => a.type === "install_card" && a.source === f.source,
      );
      const actions = installs.filter((a) => a.payload?.serverId === "hq");
      expect(actions).toHaveLength(3);
      const entries = cardActionMenuEntries(installs);
      for (const server of ["hq", "rd"]) {
        const group = entries.find(
          (entry) =>
            entry.kind === "icePosition" &&
            entry.actions[0]?.payload?.serverId === server,
        );
        if (group?.kind !== "icePosition") throw Error("missing position menu");
        expect(group.actions).toHaveLength(3);
        group.actions.forEach((action, index) => {
          expect(action).toBe(
            installs.find(
              (a) =>
                a.payload?.serverId === server &&
                a.payload.iceInstallIndex === index,
            ),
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
        });
      }
      for (const server of ["archives", "new_remote"]) {
        const single = installs.find((a) => a.payload?.serverId === server);
        expect(
          entries.some(
            (entry) => entry.kind === "action" && entry.action === single,
          ),
        ).toBe(true);
      }
      const menu = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <CardActionsPopover
            actions={installs}
            anchorRef={createRef<HTMLButtonElement>()}
            disabled={false}
            actionLabelForAction={(a, part) =>
              boardCardActionLabel(view, a, presentations, locale, part)
            }
            onAction={() => {}}
          />
        </IntlProvider>,
      );
      expect(markupAttributes(menu, "button", "aria-haspopup")).toEqual([
        "menu",
        "menu",
      ]);
      expect(markupAttributes(menu, "button", "aria-label")).toEqual([
        { de: "Vor HQ", en: "Protect HQ", fr: "Devant QG" }[locale],
        { de: "Vor F&E", en: "Protect R&D", fr: "Devant R&D" }[locale],
        { de: "Vor Archiv", en: "Protect Archives", fr: "Devant Archives" }[
          locale
        ],
        {
          de: "Neues Remote erstellen",
          en: "Create new remote",
          fr: "Créer un serveur distant",
        }[locale],
      ]);
      for (const action of actions) {
        const expected = actionPresentationText(
          locale,
          "actionInstallProtectServerPosition",
          {
            server: locale === "fr" ? "QG" : "HQ",
            position: Number(action.payload?.iceInstallIndex) + 1,
          },
        );
        expect(menu).not.toContain(expected);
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
      const event = getPlayerView(installed, side).publicEvents.at(-1)!;
      const label = formatChronicleEvent(event, side, {
        translate,
        cardPresentationsById: presentations,
      }).title;
      expect(label).toContain("2");
      expect(label).toContain(locale === "fr" ? "QG" : "HQ");
      if (side === "runner") expect(label).not.toContain(source);
    }
    for (const creditAmount of [0, 5]) {
      const seen = new Set<string>();
      for (let n = 0; n < 40 && seen.size < 2; n++) {
        const f = encounter(`spot-check-parameter-${n}`);
        withRewardParameters(f.state, f.source, {
          dieFaces: 6,
          creditOnResults: [2, 4, 6],
          creditAmount,
          drawAmount: 2,
        });
        const opened = roll(f.state),
          draws = !!opened.pendingChoice;
        const kind = draws ? "draw" : "credit";
        if (seen.has(kind)) continue;
        seen.add(kind);
        if (draws)
          for (const shown of [
            getPlayerView(opened, "corp"),
            buildMatchPlayerOffer(getPlayerView(opened, "corp")),
          ]) {
            const choice = shown.pendingChoice!;
            expect(
              choiceOptionPresentationLabel(
                choice,
                choice.options[1]!,
                locale,
                presentations,
              ),
            ).toMatch(/2 (Karten|cards|cartes)/);
          }
        expect(opened.corp.credits).toBe(f.state.corp.credits + (draws ? 0 : creditAmount));
        expect(opened.corp.hq.slice().sort()).toEqual(f.state.corp.hq.slice().sort());
        const ended = draws ? finishRun(choose(opened, "draw_2")) : opened;
        expect(ended.corp.hq).toHaveLength(opened.corp.hq.length + (draws ? 2 : 0));
        for (const id of ended.corp.hq.filter((id) => !opened.corp.hq.includes(id))) {
          expect(opened.corp.rd).toContain(id);
          expect(ended.corp.rd).not.toContain(id);
        }
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(ended, side).publicEvents.slice(
            f.state.eventLog.length,
          );
          const effect = getPlayerView(opened, side)
            .publicEvents.at(-1)!
            .publicPayload.resolvedEffects!.find(
              (e) => e.subroutineType === "roll_die_credit_or_optional_draw",
            )!;
          expect([2,4,6].includes(effect.dieRoll!)).toBe(!draws);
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
            if (draws) expect(text).toMatch(/2 (Karten|cards|cartes)/);
            else
              expect(text).toContain(
                translate("details.subroutineDieCredits", {
                  source,
                  number: 2,
                  roll: effect.dieRoll!,
                  amount: creditAmount,
                }).replace(/ (Credits|credits|crédits)/, ""),
              );
          }
        }
      }
      expect(seen.size).toBe(2);
    }
    for (const kind of ["damage", "credit"] as const) {
      const fixture = nativeRewardFixture(kind);
      const ended = roll(fixture.state);
      expect(ended.pendingChoice).toBeUndefined();
      expect(ended.runner.grip).toHaveLength(fixture.state.runner.grip.length - (kind === "damage" ? 2 : 0));
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(ended, side).publicEvents;
        const rez = events.find((event) => event.type === "rez_ice")!;
        expect(rez.publicPayload.creditChanges).toEqual([
          {
            side: "corp",
            before: fixture.before.corp.credits,
            after: fixture.state.corp.credits,
          },
        ]);
        const rezTitle = formatChronicleEvent(rez, side, {
          translate,
          cardPresentationsById: presentations,
        }).title;
        expect(rezTitle).toContain(source);
        const effect = events
          .at(-1)!
          .publicPayload.resolvedEffects!.find(
            (item) => item.subroutineType === "random_damage",
          )!;
        expect(effect.randomDamageApplied).toBe(kind === "damage");
        expect(effect.dieRoll! >= 4).toBe(kind === "damage");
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
              detailMode="full"
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const text = markupText(html);
        expect(text).toContain(rezTitle);
        expect(text).toContain(
          translate(
            kind === "damage"
              ? "details.subroutineRandomDamage"
              : "details.subroutineRandomMiss",
            {
              source,
              number: 1,
              roll: effect.dieRoll!,
              damage: translate("damageType.net"),
              amount: 2,
            },
          ),
        );
        expect(text).not.toContain(
          translate("details.subroutineDrawChoiceOpened", {
            source,
            amount: 1,
          }),
        );
      }
    }
    for (const kind of ["draw", "credit"] as const) {
      const e = legacyRewardFixture(kind),
        opened = roll(e.state);
      if (kind === "draw") {
        const view = getPlayerView(opened, "corp");
        for (const shown of [view, buildMatchPlayerOffer(view)]) {
          const c = shown.pendingChoice!;
          expect(choicePromptPresentationLabel(c, locale, presentations)).toBe(
            actionPresentationText(locale, "choicePromptPrintedDraw"),
          );
          expect(
            choiceOptionPresentationLabel(
              c,
              c.options[0]!,
              locale,
              presentations,
            ),
          ).toBe(actionPresentationText(locale, "choiceDeclineDraw"));
          expect(
            choiceOptionPresentationLabel(
              c,
              c.options[1]!,
              locale,
              presentations,
            ),
          ).toContain("1");
        }
      }
      for (const amount of kind === "draw" ? [0, 1] : [0]) {
        const after =
          kind === "draw" ? choose(opened, `draw_${amount}`) : opened;
        if (kind === "draw" && amount === 0) {
          expect(
            after.eventLog.at(-1)!.publicPayload.printedSubroutineDrawDeclined,
          ).toBe(true);
          expect(
            getPlayerView(after, "runner").publicEvents.at(-1)!.publicPayload
              .printedSubroutineDrawDeclined,
          ).toBe(true);
        }
        expect(after.corp.hq).toHaveLength(opened.corp.hq.length + (kind === "draw" ? amount : 0));
        const ended = finishRun(after);
        for (const side of ["corp", "runner"] as const) {
          const openEvent = getPlayerView(opened, side).publicEvents.at(-1)!;
          if (kind === "draw") {
            const openTitle = formatChronicleEvent(openEvent, side, {
              translate,
              cardPresentationsById: presentations,
            }).title;
            expect(openTitle).toContain(source);
          }
          const events = getPlayerView(ended, side).publicEvents.slice(
            e.state.eventLog.length,
          );
          const dieEffect = (
            openEvent.publicPayload.resolvedEffects as {
              subroutineType?: string;
              dieRoll?: number;
            }[]
          ).find(
            (x) => x.subroutineType === "roll_die_credit_or_optional_draw",
          )!;
          const dieText = translate(
            kind === "credit"
              ? "details.subroutineDieCredits"
              : "details.subroutineDieRoll",
            {
              source,
              number: 2,
              roll: dieEffect.dieRoll!,
              amount: 2,
            },
          );
          const declineText = translate("details.subroutineDrawDeclined", {
            source,
          });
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
            expect(text).toContain(source);
            expect(text).toContain(
              kind === "credit"
                ? dieText.replace(/ (Credits|credits|crédits)/, "")
                : dieText,
            );
            if (kind === "draw" && amount === 0)
              expect(text).toContain(declineText);
            if (kind === "draw" && amount === 1) expect(text).toMatch(/1/);
            if (kind === "draw")
              expect(text).toContain(
                translate("details.subroutineDrawChoiceOpened", {
                  source,
                  amount: 1,
                }),
              );
            expect(text).not.toMatch(
              /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
            );
            expect(text).toMatch(
              locale === "de"
                ? /Run.*beendet|beendet.*Run/
                : locale === "en"
                  ? /run.*end|end.*run/i
                  : /piratage|raid.*termin|termin.*raid/i,
            );
          }
        }
      }
    }
  },
);
