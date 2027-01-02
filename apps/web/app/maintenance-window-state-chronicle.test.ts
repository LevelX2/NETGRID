import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getLegalActions } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";

import {
  apply,
  assertReplay,
  fortFixture,
  offered,
} from "../../../tests/maintenance-window/fort-strength-relay/fixture";
import {
  encounter,
  openModes,
  choose,
  chooseValue,
} from "../../../tests/maintenance-window/modal-ice/fixture";
import {
  putCorpRootInRemote,
  removeEverywhere,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { fixture as hourglassFixture } from "../../../tests/maintenance-window/hourglass/fixture";
import { toPublicEventForSide } from "../../../packages/engine/src/game/view/public-event-view";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";

const cards = listPublicCardViews();
const setCards = cards.filter((card) =>
  card.printings.some((printing) => printing.setId === "maintenance-window"),
);
// Discover state actions independently of activated abilities: maintenance is
// available even while all of the source's printed abilities are inactive.
const maintenanceCards = setCards.filter(
  (card) => engineCardByDefinitionId(card.cardDefinitionId)?.engine.maintenance,
);
const modalCards = setCards.filter((card) =>
  engineCardByDefinitionId(
    card.cardDefinitionId,
  )?.engine.printedSubroutines?.some(
    (subroutine) => subroutine.kind === "choose_mode",
  ),
);
const messages = { de, en, fr };
const locales = ["de", "en", "fr"] as const;
function context(locale: keyof typeof messages) {
  return {
    translate: createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate,
    cardPresentationsById: Object.fromEntries(
      cards.map((card) => [
        card.cardDefinitionId,
        {
          title:
            locale === "en"
              ? card.title
              : (card.localizations?.[locale]?.title ?? card.title),
        },
      ]),
    ),
  };
}
function lastEvent(state: GameState) {
  return state.eventLog[state.eventLog.length - 1]!;
}
function maintenanceFixture(card: (typeof maintenanceCards)[number]) {
  const fixture = fortFixture(
    [],
    card.side === "corp" && card.cardType === "ice"
      ? card.cardDefinitionId
      : 658,
    card.side === "corp" ? [card.cardDefinitionId] : [],
    card.side === "runner" ? [card.cardDefinitionId] : [],
  );
  const state = card.side === "corp" ? fixture.corpMainState : fixture.state;
  let source: string;
  if (card.side === "corp") {
    source =
      card.cardType === "ice"
        ? fixture.ice
        : putCorpRootInRemote(state, card.cardDefinitionId);
  } else {
    source = Object.values(state.cardInstances).find(
      (c) => c.definitionId === card.cardDefinitionId,
    )!.instanceId;
    removeEverywhere(state, source);
    const rig =
      card.cardType === "program"
        ? state.runner.rig.programs
        : card.cardType === "hardware"
          ? state.runner.rig.hardware
          : state.runner.rig.resources;
    rig.push(source);
    state.cardInstances[source]!.zone = { side: "runner", zone: "rig" };
  }
  Object.assign(state.cardInstances[source]!, {
    maintenance: true,
    faceup: true,
    rezzed: true,
  });
  state[card.side].credits = 50;
  return { state, source };
}

describe("Maintenance Window state-action chronicle", () => {
  it("discovers the maintenance and modal action families from the registry", () => {
    // Known rules-backed representatives keep both discovery paths exercised.
    // New set cards are welcome; the parameterized native tests below will
    // cover their behaviors without freezing the current catalog or titles.
    const maintenanceIds = maintenanceCards.map(card => card.cardDefinitionId);
    const modalIds = modalCards.map(card => card.cardDefinitionId);
    expect(maintenanceIds).toEqual(expect.arrayContaining([658, 659, 705, 671, 676, 1219, 733]));
    expect(modalIds).toEqual(expect.arrayContaining([658, 659, 705]));
  });

  it.each(maintenanceCards)(
    "reports the actual overload removal from $title in all locales and perspectives",
    (card) => {
      const { state, source } = maintenanceFixture(card);
      const action = offered(
        state,
        card.side,
        (a) => a.type === "repair_card" && a.source === source,
      );
      const after = apply(state, action);
      expect(after.cardInstances[source]!.maintenance).toBeUndefined();
      assertReplay(state, after);
      for (const locale of locales) {
        const ctx = context(locale);
        for (const viewer of ["corp", "runner"] as const) {
          const event = toPublicEventForSide(lastEvent(after), viewer);
          const item = formatChronicleEvent(event, viewer, ctx);
          const amount = state[card.side].credits - after[card.side].credits;
          expect(event.publicPayload.normalMaintenancePayment).toEqual({
            poolCredits: amount, sources: [],
          });
          expect(item.title).toBe(
            ctx.translate("event.cardMaintained", {
              subject: ctx.translate(
                card.side === viewer ? "actor.you" : `actor.${card.side}`,
              ),
              card: ctx.cardPresentationsById[card.cardDefinitionId]!.title,
            }) + " " + ctx.translate("event.maintenancePaymentPool", { amount }),
          );
          expect(item.cardDefinitionId).toBe(card.cardDefinitionId);
          expect(item.category).toBe("card");
          expect(item.actionUse?.clicks).toBe(1);
          expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
          if (locale === "de")
            expect(
              formatChronicleEvent(event, viewer, {
                cardPresentationsById: ctx.cardPresentationsById,
              }).title,
            ).toContain(item.title.slice(item.title.indexOf(": ") + 2));
          const grouped = formatChronicleEvent(event, viewer, {
            ...ctx,
            omitTurnActorPrefix: true,
            turnSide: card.side,
          });
          expect(grouped.title).not.toContain(":");
          expect(grouped.title).toContain(
            ctx.cardPresentationsById[card.cardDefinitionId]!.title,
          );
        }
      }
      expect(after.cardInstances[source]!.rezzed).toBe(true);
      expect(
        getLegalActions(after, card.side).some(
          (a) => a.type === "repair_card" && a.source === source,
        ),
      ).toBe(false);
    },
  );

  it.each(maintenanceCards.filter((card) => card.side === "corp"))(
    "keeps the identity of a derezzed $title private while describing maintenance and its location",
    (card) => {
      const { state, source } = maintenanceFixture(card);
      Object.assign(state.cardInstances[source]!, {
        rezzed: false,
        faceup: false,
      });
      const after = apply(
        state,
        offered(
          state,
          "corp",
          (a) => a.type === "repair_card" && a.source === source,
        ),
      );
      assertReplay(state, after);
      for (const viewer of ["corp", "runner"] as const) {
        const event = toPublicEventForSide(lastEvent(after), viewer);
        expect(event.publicPayload).not.toHaveProperty("cardDefinitionId");
        expect(event.publicPayload).not.toHaveProperty("title");
        for (const locale of locales) {
          const ctx = context(locale);
          const item = formatChronicleEvent(event, viewer, {
            ...ctx,
            // Even a caller's private presentation must not leak into public narration.
            cardTitle: card.title,
          });
          expect(item.visibility).toBe("redacted");
          expect(item.cardDefinitionId).toBeUndefined();
          expect(item.cardTitle).toBeUndefined();
          expect(item.title).not.toContain(card.title);
          expect(item.title).toContain(ctx.translate("event.maintenancePaymentPool", {
            amount: state.corp.credits - after.corp.credits,
          }));
          expect(item.title).not.toBe(
            ctx.translate("event.actionResolved", {
              subject: ctx.translate("actor.you"),
            }),
          );
          expect(item.title).not.toMatch(/unbekannt|unknown|inconnue?/u);
          expect(item.title).toMatch(/Wartung|maintenance/u);
          expect(item.title).toContain(card.cardType === "ice" ? locale === "fr" ? "QG" : "HQ" : "1");
          if (locale === "de") {
            const plain = formatChronicleEvent(event, viewer, {
              cardTitle: card.title,
            });
            expect(plain.title).toContain(
              item.title.slice(item.title.indexOf(": ") + 2),
            );
            expect(plain.cardDefinitionId).toBeUndefined();
            expect(plain.cardTitle).toBeUndefined();
          }
        }
      }
      expect(after.cardInstances[source]!.rezzed).toBe(false);
    },
  );

  it.each(modalCards)(
    "describes $title's mode opening, both alternatives and subsequent payment or trace",
    (card) => {
      if (
        card.cardDefinitionId !== 658 &&
        card.cardDefinitionId !== 659 &&
        card.cardDefinitionId !== 705
      )
        throw new Error("Native modal Chronicle fixture required for new card");
      const { state } =
        card.cardDefinitionId === 705
          ? hourglassFixture()
          : encounter(card.cardDefinitionId, 5, {
              traceRulesProfile: "modern_open",
            });
      const opened = openModes(state);
      const normal = choose(opened, "normal");
      const overloaded = choose(opened, "maintenance");
      const completed =
        card.cardDefinitionId === 658
          ? chooseValue(chooseValue(overloaded, 0), 0)
          : card.cardDefinitionId === 659
            ? choose(overloaded, "pay")
            : overloaded;
      const declined =
        card.cardDefinitionId === 659
          ? choose(overloaded, "end_run")
          : undefined;
      for (const phase of [
        opened,
        normal,
        overloaded,
        completed,
        ...(declined ? [declined] : []),
      ]) {
        for (const viewer of ["corp", "runner"] as const) {
          for (const locale of locales) {
            const event = toPublicEventForSide(lastEvent(phase), viewer);
            const ctx = context(locale);
            const item = formatChronicleEvent(event, viewer, ctx);
            const source =
              ctx.cardPresentationsById[card.cardDefinitionId]!.title;
            const subject = ctx.translate(
              viewer === "corp" ? "actor.you" : "actor.corp",
            );
            expect(item.title, JSON.stringify(event.publicPayload)).not.toMatch(
              /Aktion ausgeführt|Auswahl aufgelöst|Subroutine wurde aufgelöst|action resolved|choice resolved|subroutine resolved|action résolue|choix résolu|routine.*résolue/iu,
            );
            expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
            if (phase !== completed || card.cardDefinitionId === 659)
              expect(item.title).toContain(
                ctx.cardPresentationsById[card.cardDefinitionId]!.title,
              );
            if (phase === completed && card.cardDefinitionId === 658) {
              const loss = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, ctx.cardPresentationsById, ctx.translate);
              expect(
                loss.some(
                  (item) =>
                    item.title.includes("2") &&
                    item.cardDefinitionId === card.cardDefinitionId,
                ),
              ).toBe(true);
            }
            if (phase === opened)
              expect(item.title).toBe(
                ctx.translate("details.subroutineModeChoiceOpened", {
                  source:
                    ctx.cardPresentationsById[card.cardDefinitionId]!.title,
                  number: card.cardDefinitionId === 705 ? 2 : 1,
                }),
              );
            if (phase === normal || phase === overloaded)
              expect(
                withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, ctx.cardPresentationsById, ctx.translate),
              ).toEqual([]);
            if (phase === normal)
              expect(item.title).toBe(
                ctx.translate("details.subroutineNormalChosen", {
                  subject,
                  source,
                  outcome: ctx.translate(
                    card.cardDefinitionId === 659
                      ? "details.modePaymentRequired"
                      : "details.modeCreditsLost",
                    { amount: card.cardDefinitionId === 705 ? 2 : 1 },
                  ),
                }),
              );
            if (phase === overloaded)
              expect(item.title).toBe(
                ctx.translate("details.subroutineOverloadChosen", {
                  subject,
                  source,
                  outcome:
                    card.cardDefinitionId === 658
                      ? ctx.translate("details.modeTraceStarted", {
                          strength: 4,
                        })
                      : card.cardDefinitionId === 705
                        ? ctx.translate("details.modeRunEnded")
                        : ctx.translate("details.modePaymentRequired", {
                            amount: 4,
                          }),
                }),
              );
            if (phase === completed && card.cardDefinitionId === 659)
              expect(item.title).toBe(
                ctx.translate("details.modePaymentPaid", {
                  subject: ctx.translate(
                    viewer === "runner" ? "actor.you" : "actor.runner",
                  ),
                  source: `${source} (${ctx.translate("effect.numberedSubroutineChip", { number: 1 })})`,
                  amount: 4,
                }),
              );
          }
        }
      }
      for (const phase of [
        normal,
        overloaded,
        completed,
        ...(declined ? [declined] : []),
      ])
        assertReplay(opened, phase);
    },
  );

  it("reports Argus' actual zero-credit loss instead of the printed one-credit amount", () => {
    const { state } = encounter(658, 0);
    const after = choose(openModes(state), "normal");
    const event = toPublicEventForSide(lastEvent(after), "runner");
    expect(event.publicPayload.resolvedEffects?.[0]?.amount).toBe(0);
    const item = formatChronicleEvent(event, "runner", context("de"));
    expect(item.title).toBe(
      "Die Korp: normale Variante von Argus gewählt · Runner verliert 0 Credits.",
    );
  });
});
