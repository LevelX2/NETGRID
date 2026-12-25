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
      const engine = structuredClone(cardSpec.engine);
      engine.printedSubroutines[0]!.amount = amount;
      const subroutines = projectPrintedSubroutines(engine);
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
            ...(!shouldSuppressChronicleEventItem(event)
              ? [
                  formatChronicleEvent(event, side, {
                    translate,
                    cardPresentationsById: titles,
                  }),
                ]
              : []),
            ...formatChronicleEffectItems(event, side, titles, translate),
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
          formatChronicleEffectItems(endedEvent, side, titles, translate)
            .map((i) => i.title)
            .join(" "),
        ).toContain(titles[1027]!.title);
      }
      spy.mockRestore();
    }
  },
);
