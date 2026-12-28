import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { resource } from "../../../tests/chrysalid-matrix/headmaster/fixture";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { markupText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import {
  fixture,
  assertReplay,
  offer,
  apply,
  choose,
} from "../../../tests/chrysalid-matrix/little-blinking-light/fixture";
import { projectPrintedSubroutines } from "../../../packages/cards/src/engine/card-spec-engine-projections";
import { cardSpec } from "../../../packages/cards/src/specs/chrysalid-matrix/cm_c027_little-blinking-light.card-spec";
import * as printed from "../../../packages/engine/src/ability-engine/printed-subroutine-implementations";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
  counterDisplayBadgeView,
} from "./action-board-ui";
import { actionPresentationText } from "../i18n/action-presentation";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
afterEach(() => vi.restoreAllMocks());

it.each(["de", "en", "fr"] as const)(
  "renders the native and numbered target, source and real results in %s from both sides",
  (locale) => {
    const translate = createTranslator({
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
    const original = printed.printedSubroutinesForCardImplementation;
    for (const amount of [1, 2]) {
      const subroutines = projectPrintedSubroutines({
        ...cardSpec.engine,
        printedSubroutines: cardSpec.engine.printedSubroutines.map(
          (subroutine) =>
            subroutine.kind === "add_icebreaker_strength_penalty"
              ? { ...subroutine, amount }
              : subroutine,
        ),
      });
      const spy = vi
        .spyOn(printed, "printedSubroutinesForCardImplementation")
        .mockImplementation((definition) =>
          definition.id === 1027 ? subroutines : original(definition),
        );
      const f = fixture([266, 226]);
      const opened = apply(f.state, offer(f.state, "runner", "continue_run"));
      const target = opened.runner.rig.programs.find(
        (id) => opened.cardInstances[id]!.definitionId === 226,
      )!;
      const used = choose(opened, target);
      const other = opened.runner.rig.programs.find((id) => id !== target)!;
      expect(
        used.cardInstances[other]!.counters?.breaker_strength_penalty ?? 0,
      ).toBe(
        opened.cardInstances[other]!.counters?.breaker_strength_penalty ?? 0,
      );
      const ended = apply(used, offer(used, "runner", "continue_run"));
      const emptyFixture = fixture([]);
      const empty = apply(
        emptyFixture.state,
        offer(emptyFixture.state, "runner", "continue_run"),
      );
      expect(opened.runner.rig.programs).toEqual(
        expect.arrayContaining([target, other]),
      );
      const targetRef = publicInstallationOf(opened, target);
      const otherRef = publicInstallationOf(opened, other);
      expect(targetRef).not.toBe(otherRef);
      expect(publicInstallationOf(used, target)).toBe(targetRef);
      const native = getPlayerView(opened, "corp");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const choice = view.pendingChoice!;
        expect(choicePromptPresentationLabel(choice, locale)).toBe(
          actionPresentationText(
            locale,
            "choicePromptInstalledBreakerCounter",
            { amount },
          ),
        );
        expect(
          new Set(choice.options.map((option) => option.card?.instanceId)),
        ).toEqual(new Set([targetRef, otherRef]));
        for (const option of choice.options)
          expect(choiceOptionPresentationLabel(choice, option, locale)).toBe(
            titles[option.card!.definitionId!]!.title,
          );
      }
      for (const side of ["corp", "runner"] as const) {
        expect(getPlayerView(opened, side).pendingChoice !== undefined).toBe(
          side === "corp",
        );
        const actorTargetRef = side === "runner" ? target : targetRef;
        const card = (
          side === "runner"
            ? getPlayerView(used, side).own
            : getPlayerView(used, side).opponent
        ).rig!.find((c) => c.instanceId === actorTargetRef)!;
        const badge = counterDisplayBadgeView(
          card.counterDisplays!.find(
            (d) => d.counterType === "breaker_strength_penalty",
          )!,
          "penalty",
          locale,
        );
        expect(badge.label).toBe(
          `${amount} ${actionPresentationText(locale, "counterStrengthPenalty")}`,
        );
        expect(badge.tooltip).toBe(
          actionPresentationText(locale, "tooltipStrengthPenalty", { amount }),
        );
        for (const [state, expected] of [
          [
            opened,
            translate("details.breakerCounterChoice", {
              source: titles[1027]!.title,
              amount,
            }),
          ],
          [
            used,
            translate("details.breakerCounterResult", {
              source: titles[1027]!.title,
              target: titles[226]!.title,
              amount,
              total: amount,
            }),
          ],
          [
            empty,
            translate("details.breakerCounterNoTarget", {
              source: titles[1027]!.title,
            }),
          ],
        ] as const) {
          const event = getPlayerView(state, side).publicEvents.at(-1)!;
          if (state === used) {
            expect(JSON.stringify(event)).not.toContain(
              JSON.stringify(side === "corp" ? target : f.ice),
            );
            expect(event.publicPayload.resolvedEffects).toContainEqual(
              expect.objectContaining({
                kind: "counter_change",
                reason: "installed_breaker_counter_result",
                sourceDefinitionId: 1027,
                sourceCardInstanceId:
                  side === "corp" ? f.ice : publicInstallationOf(used, f.ice),
                targetCardInstanceId: actorTargetRef,
                cardDefinitionId: 226,
                amount,
                counterMutation: expect.objectContaining({
                  operation: "add",
                  amount,
                  after: amount,
                  scope: {
                    kind: "public_card",
                    side: "runner",
                    cardInstanceId: actorTargetRef,
                  },
                }),
              }),
            );
          }
          const items = [
            ...(!withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))
              ? [
                  formatChronicleEvent(event, side, {
                    translate,
                    cardPresentationsById: titles,
                  }),
                ]
              : []),
            ...withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, translate),
          ];
          expect(items.map((i) => i.title)).toContain(expected);
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={[event]}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={titles}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          expect(markupText(html)).toContain(expected);
          expect(html).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Pattel/,
          );
        }
        const endedEvent = getPlayerView(ended, side).publicEvents.at(-1)!;
        expect(
          withChroniclePresentationForTest(endedEvent, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, translate)
            .map((i) => i.title)
            .join(" "),
        ).toContain(titles[1027]!.title);
      }
      spy.mockRestore();
    }
  },
);

it("shows the marker followed by the breaker loss once each", () => {
  const { state } = fixture([266, 226]);
  resource(state, 1059, "markus");
  const target = state.runner.rig.programs.find(id => state.cardInstances[id]!.definitionId === 226)!;
  const opened = apply(state, offer(state, "runner", "continue_run"));
  const used = choose(opened, target);
  expect(used.runner.heap).toContain(target);
  assertReplay(state, used);
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(used, side).publicEvents.at(-1)!;
    expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
    expect(event.publicPayload.resolvedEffects?.map(e => e.reason)).toEqual(expect.arrayContaining([
      "installed_breaker_counter_result", "negative_installed_breaker_trashed",
    ]));
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
      }) as unknown as ChronicleTranslate;
      const ids = publicChronicleCardDefinitionIds(event);
      const cards = Object.fromEntries(listPublicCardViews().filter(c => ids.includes(c.cardDefinitionId)).map(c => [
        c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title },
      ]));
      const marker = t("details.breakerCounterResult", {
        source: cards[1027]!.title, target: cards[226]!.title, amount: 1, total: 1,
      });
      const trash = t("details.negativeInstalledBreakerTrashed", {
        source: cards[1059]!.title, breaker: cards[226]!.title,
      });
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const text = markupText(renderToStaticMarkup(
          <IntlProvider messages={messages[locale]} locale={locale} timeZone="UTC" onError={e => { throw e; }}>
            <ChroniclePanel events={[event]} side={side} displayMode="text-card" detailMode={detailMode}
              cardLanguage={locale} cardDetailsById={{}} cardPresentationsById={cards} onFocusCard={() => {}} />
          </IntlProvider>,
        ));
        expect(text.split(marker), text).toHaveLength(2);
        expect(text.split(trash), text).toHaveLength(2);
        expect(text.indexOf(marker), text).toBeLessThan(text.indexOf(trash));
        expect(text).not.toMatch(/aufgefrischt|refreshed|renouvelés/iu);
      }
      const items = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, t);
      expect(items.map(i => i.title)).toEqual([marker]);
      expect(formatChronicleEvent(event, side, { translate: t, cardPresentationsById: cards }).title)
        .toContain(trash);
      // When the parent row is hidden, the effects must carry both results.
      const standalone = withChroniclePresentationForTest(
        event,
        p => formatChronicleEffectItems(p.event, p.side, p.cards, p.translate, p.context),
        side, cards, t, { eventItemSuppressed: true },
      );
      expect(standalone.map(i => i.title)).toEqual([marker, trash]);
      expect(standalone[1]?.cardDefinitionId).toBe(226);
    }
  }
});
