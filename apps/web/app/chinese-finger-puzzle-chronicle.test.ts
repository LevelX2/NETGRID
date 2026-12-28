import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { testCardTitle } from "../../../tests/fixtures/card-title";
import { createTranslator } from "use-intl/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as transferRules from "../../../packages/engine/src/ability-engine/strength-transfer-rule";
afterEach(() => vi.restoreAllMocks());
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  getPlayerView,
  buildMatchPlayerOffer,
  toPublicEventForSide,
  applyMatchActionOffer,
} from "@netgrid/engine";
import {
  fixture as sourceFixture,
  passed as passSource,
  strengthCounterCards,
  target,
  response,
  apply,
  offer,
  assertReplay,
} from "../../../tests/chrysalid-matrix/chinese-finger-puzzle/fixture";
import {
  encounterIce,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import {
  actionButtonLabel,
  runWindowActionButtonLabel,
  boardCardActionLabel,
  counterDisplayTooltipText,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
describe.each(strengthCounterCards)(
  "$title",
  ({ definitionId, counterType, counterLabel, breakerId, pumpBreakerId }) => {
    const fixture = () =>
      sourceFixture([breakerId, pumpBreakerId], definitionId);
    const passed = (state: Parameters<typeof passSource>[0]) =>
      passSource(state, breakerId);
    it.each(
      (["de", "en", "fr"] as const).flatMap((locale) =>
        [false, true].map((lastAction) => ({ locale, lastAction })),
      ),
    )(
      "publishes the fulfilled action debt once in $locale, across turn: $lastAction",
      ({ locale, lastAction }) => {
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError: (error) => {
            throw error;
          },
        }) as unknown as ChronicleTranslate;
        const titles = Object.fromEntries(
          listPublicCardViews().map((c) => [
            c.cardDefinitionId,
            { title: c.localizations?.[locale]?.title ?? c.title },
          ]),
        );
        const f = fixture();
        let s = f.state;
        if (lastAction) {
          s = f.before;
          s.runner.clicks = 1;
          s = encounterIce(s, "rd", definitionId);
        }
        s.cardInstances[f.ice]!.counters = { [counterType]: 1 };
        const before = structuredClone(s);
        s = response(target(passed(s)), "forgo");
        expect(s.cardInstances[f.ice]!.zone.zone).toBe("archives");
        const archiveIndex = s.corp.archives
          .filter((id) => s.cardInstances[id]!.faceup)
          .indexOf(f.ice);
        expect(archiveIndex).toBeGreaterThanOrEqual(0);
        const debtStart = s.eventLog.length;
        const beforeJackOutClicks = s.runner.clicks;
        s = apply(s, offer(s, "runner", "jack_out"));
        if (lastAction) {
          expect(
            s.eventLog
              .slice(debtStart)
              .flatMap((event) => event.publicPayload.resolvedEffects ?? [])
              .filter((effect) => effect.kind === "lose_actions"),
          ).toHaveLength(0);
          expect(s.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
          s = apply(s, offer(s, "runner", "end_turn"));
          s = apply(s, offer(s, "corp", "mandatory_draw"));
          s = toRunnerTurnFromCorpMain(s);
          expect(s.runner.clicks).toBe(3);
        } else {
          expect(s.runner.clicks).toBe(beforeJackOutClicks - 1);
        }
        expect(s.runnerTurnFlags?.futureActionDebtSources).toBeUndefined();
        expect(
          s.corp.archives
            .filter((id) => s.cardInstances[id]!.faceup)
            .indexOf(f.ice),
        ).toBe(archiveIndex);
        for (const viewer of ["corp", "runner"] as const) {
          const events = s.eventLog
            .slice(debtStart)
            .map((event) => toPublicEventForSide(event, viewer));
          const effects = events
            .flatMap((event) => event.publicPayload.resolvedEffects ?? [])
            .filter((effect) => effect.kind === "lose_actions");
          expect(effects).toMatchObject([
            {
              side: "runner",
              amount: 1,
              sourceDefinitionId: definitionId,
              sourceCardInstanceId:
                viewer === "corp" ? f.ice : `archives-${archiveIndex + 1}`,
            },
          ]);
          const items = events
            .flatMap((event) =>
              withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, titles, translate),
            )
            .filter((item) => item.title.includes(titles[definitionId]!.title));
          expect(items).toHaveLength(1);
          expect(items[0]!.title).toContain("1");
          expect(items[0]!.title).toContain(
            { de: "verloren", en: "lost", fr: "perdue" }[locale],
          );
        }
        assertReplay(before, s);
      },
    );
    it.each(
      (["de", "en", "fr"] as const).flatMap((locale) =>
        [0, 3, 5].map((price) => ({
          locale,
          price,
          amount: price === 5 ? 2 : 1,
        })),
      ),
    )(
      "presents native choices, numbered offers and actual outcomes in $locale at price $price from both sides",
      ({ locale, price, amount }) => {
        const expectedCounter =
          locale === "de"
            ? {
                puzzle: "Rätselmarker",
                acid: "Säuremarker",
                leech: "Egelmarker",
              }[counterType]
            : locale === "fr" && counterType === "leech"
              ? testCardTitle(1029, locale)
              : counterLabel;
        const original = transferRules.strengthTransferRule,
          rule = original(definitionId)!;
        vi.spyOn(transferRules, "strengthTransferRule").mockImplementation(
          (id) =>
            id === definitionId
              ? {
                  ...rule,
                  transferAmount: amount,
                  alternatives: { ...rule.alternatives, credits: price },
                }
              : original(id),
        );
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
        const context = { translate, cardPresentationsById: titles };
        const f = fixture();
        f.state.cardInstances[f.ice]!.counters = { [counterType]: 1 };
        const opened = passed(f.state),
          chosen = target(opened),
          view = getPlayerView(chosen, "runner");
        const numbered = buildMatchPlayerOffer(view);
        expect(numbered.legalActions).toHaveLength(3);
        expect(JSON.stringify(numbered)).not.toContain("runnerRunActionQuote");
        const labels = view.legalActions.map((a) =>
          actionButtonLabel(a, titles, locale),
        );
        expect(new Set(labels).size).toBe(3);
        for (const a of view.legalActions) {
          expect(runWindowActionButtonLabel(view, a, titles, locale)).toBe(
            actionButtonLabel(a, titles, locale),
          );
          expect(boardCardActionLabel(view, a, titles, locale)).toBe(
            actionButtonLabel(a, titles, locale),
          );
          if (a.payload?.decision === "pay")
            expect(actionButtonLabel(a, titles, locale)).toContain(
              String(price),
            );
          if (a.payload?.decision === "accept")
            expect(actionButtonLabel(a, titles, locale)).toContain(
              String(amount),
            );
          expect(actionButtonLabel(a, titles, locale)).toContain(
            titles[breakerId]!.title,
          );
        }
        const pay = numbered.legalActions.find(
          (a) => a.payload?.decision === "pay",
        )!;
        const paid = applyMatchActionOffer(chosen, {
          matchId: chosen.matchId,
          side: "runner",
          actionId: pay.actionId,
          clientKnownMatchVersion: 1,
          clientKnownStateVersion: chosen.stateVersion,
          idempotencyKey: "puzzle-payment",
        });
        expect(paid.ok).toBe(true);
        for (const decision of ["accept", "pay", "forgo"]) {
          const done = response(chosen, decision);
          for (const viewer of ["corp", "runner"] as const) {
            for (const state of [opened, chosen, done]) {
              const event = toPublicEventForSide(
                state.eventLog.at(-1)!,
                viewer,
              );
              expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
              const item = formatChronicleEvent(event, viewer, context);
              expect(item.title).toContain(titles[definitionId]!.title);
              expect(item.title).not.toMatch(
                /Aktion ausgeführt|Auswahl aufgelöst|details\./,
              );
              if (state === opened)
                expect(item.title).toContain(
                  translate("details.strengthTransferSelfTrash", {
                    source: titles[definitionId]!.title,
                  }),
                );
              else expect(item.title).toContain(titles[breakerId]!.title);
              if (state === done && decision === "pay")
                expect(item.title).toContain(String(price));
              if (state === done && decision === "accept")
                expect(item.title).toContain(String(amount));
            }
            const rez = f.state.eventLog.find((e) => e.type === "rez_ice")!;
            const effects = withChroniclePresentationForTest(toPublicEventForSide(rez, viewer), presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, titles, translate);
            expect(effects.map((i) => i.title).join(" ")).toContain(
              expectedCounter,
            );
          }
          if (decision === "accept") {
            const display = getPlayerView(done, "runner")
              .own.rig!.find((c) => c.definitionId === breakerId)!
              .counterDisplays!.find((c) => c.counterType === counterType)!;
            expect(counterDisplayTooltipText(display, locale)).toContain(
              expectedCounter,
            );
          }
        }
      },
    );
  },
);
