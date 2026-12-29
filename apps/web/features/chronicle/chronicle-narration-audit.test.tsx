import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";

import {
  apply,
  MECHANIC_SMOKE_DECKS,
  putCorpRootInRemote,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chronicleCorpusTitles } from "../../../../tests/fixtures/card-title";
import corpus from "../../app/__fixtures__/chronicle-localization-corpus.json";
import {
  chronicleStartTurnEffectGroupFromEvent,
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleContext,
  type ChronicleTranslate,
} from "./chronicle";
import type { PublicCardPresentationsById } from "../cards/public-card-presentation";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };

function event(payload: Record<string, unknown>): PublicGameEvent {
  return {
    eventId: 1,
    type: String(payload.actionType),
    stateVersionBefore: 1,
    stateVersionAfter: 2,
    publicPayload: payload,
  };
}

describe.each(["de", "en", "fr"] as const)(
  "complete chronicle narration in %s",
  (locale) => {
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const context = {
      translate: t,
      turnSide: "corp" as Side,
      omitTurnActorPrefix: true,
      cardPresentationsById: { 594: { title: "Simple Economy Asset" } },
    };

    it("checks every existing event and effect without losing hidden-info boundaries", () => {
      for (const row of corpus.cases) {
        const entry = event(row.payload);
        const settings = {
          ...row.context,
          translate: t,
          turnSide: row.payload.actor,
          omitTurnActorPrefix: true,
          cardPresentationsById: {
            ...chronicleCorpusTitles(locale),
            ...corpus.catalogs[row.catalog],
          },
        } as unknown as Omit<ChronicleContext, "side">;
        // The negative twin of 139 deliberately omits the trashed program.
        if (row.id === 140) {
          expect(() => formatChronicleEvent(entry, row.side as Side, settings))
            .toThrow("chronicle_access_trash_targets_incomplete");
          continue;
        }
        const items =
          row.kind === "event"
            ? [formatChronicleEvent(entry, row.side as Side, settings)]
            : withChroniclePresentationForTest(entry, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), row.side as Side, settings.cardPresentationsById, t, settings);
        // The corpus explicitly includes concealed install/advance cases
        // and a private automatic movement. Derive their visibility from the
        // input contract, not from the rendered item's own visibility flag.
        const concealedInstall =
          row.side === "runner" && row.payload.actor === "corp" &&
          row.payload.redactedKind === "installed_card";
        const privateMovement = (entry.publicPayload.resolvedEffects ?? []).find(
          effect => effect.visibility === "hidden_info_barrier" && effect.redactedKind === "region_replacement",
        );
        if (concealedInstall || privateMovement) {
          expect(items.length, `case ${row.id}`).toBeGreaterThan(0);
          const secrets = [
            ...(concealedInstall ? [row.context.cardTitle, row.context.cardText, row.payload.title] : []),
            ...(privateMovement ? [privateMovement.cardTitle, privateMovement.sourceTitle] : []),
          ].filter((secret): secret is string => typeof secret === "string" && secret.length > 0);
          for (const item of items) {
            expect(item.visibility, `case ${row.id}`).toBe("redacted");
            expect(item.cardDefinitionId).toBeUndefined();
            const visible = [item.title, item.description, item.cardTitle, item.cardText, ...item.chips, ...item.cardDetailLines].join(" ");
            for (const secret of secrets) expect(visible, `case ${row.id}`).not.toContain(secret);
          }
        }
        for (const item of items) {
          expect(item.title, `case ${row.id}`).not.toMatch(
            /Chronicle\.|undefined|\bNaN\b/u,
          );
          const turnSide =
            row.kind === "effects"
              ? (chronicleStartTurnEffectGroupFromEvent(
                  entry,
                  settings.turnNumber,
                  item,
                  t,
                )?.kind ?? settings.turnSide)
              : settings.turnSide;
          if (
            item.actor &&
            item.actor === turnSide &&
            item.visibility !== "system"
          ) {
            const subject = t(
              item.actor === row.side ? "actor.you" : `actor.${item.actor}`,
            );
            expect(item.title.startsWith(`${subject}:`), `case ${row.id}`).toBe(
              false,
            );
            expect(
              item.title.startsWith(`${subject} :`),
              `case ${row.id}`,
            ).toBe(false);
          }
          if (item.visibility === "redacted") {
            expect(item.cardDefinitionId).toBeUndefined();
            expect(item.cardTitle).toBeUndefined();
          }
        }
      }
    });

    it.each(["corp", "runner"] as const)(
      "names a compound card ability once for viewer %s",
      (viewer) => {
        const entry = event({
          actor: "corp",
          actionType: "activated_card_ability",
          cardDefinitionId: 594,
          cardImplementationAbility: "activated",
          resolvedEffects: [
            { effectId: 0, kind: "gain_credits", side: "corp", amount: 2 },
            { effectId: 1, kind: "draw_cards", side: "corp", amount: 1 },
            { effectId: 2, kind: "trash_source", side: "corp", amount: 1 },
          ].map((effect) => ({
            ...effect,
            sourceDefinitionId: 594,
            visibility: "public",
            reason: "card_resolver",
          })),
        });
        const item = formatChronicleEvent(entry, viewer, context);
        expect(item.title.split("Simple Economy Asset")).toHaveLength(2);
        expect(item.title).toContain(t("details.compactGain", { amount: 2 }));
        expect(item.title).toContain(t("details.compactDraw", { amount: 1 }));
        expect(item.title).toContain(t("details.compactSourceTrashed"));
        expect(item.title).not.toContain(
          t(viewer === "corp" ? "actor.you" : "actor.corp"),
        );
        const outside = formatChronicleEvent(entry, viewer, {
          ...context,
          turnSide: "runner",
        });
        expect(outside.title).toContain(
          t(viewer === "corp" ? "actor.you" : "actor.corp"),
        );
        expect(outside.title.split("Simple Economy Asset")).toHaveLength(2);
      },
    );

    it("uses the new turn for automatic start-of-turn credits", () => {
      const entry = event({
        actor: "runner",
        actionType: "end_turn",
        nextTurnSide: "corp",
        resolvedEffects: [
          {
            atTurnStart: true,
            effectId: 0,
            kind: "gain_credits",
            visibility: "public",
            side: "corp",
            amount: 1,
            reason: "installed_economy_start_of_corp_turn",
            sourceDefinitionId: 594,
          },
        ],
      });
      const [item] = withChroniclePresentationForTest(entry, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", context.cardPresentationsById, t, { ...context, turnSide: "runner" });
      expect(item).toBeDefined();
      expect(item!.title).not.toContain(t("actor.corp"));
      expect(
        chronicleStartTurnEffectGroupFromEvent(entry, 19, item!, t)?.kind,
      ).toBe("corp");
    });

    it("keeps automatic out-of-turn recipients and distinct sources explicit", () => {
      const entry = event({
        actor: "corp",
        actionType: "gain_credit",
        resolvedEffects: [
          {
            effectId: 0,
            kind: "gain_credits",
            visibility: "public",
            side: "runner",
            amount: 2,
            sourceDefinitionId: 594,
          },
        ],
      });
      const [item] = withChroniclePresentationForTest(entry, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", context.cardPresentationsById, t, context);
      expect(item?.title).toContain(t("actor.you"));
      expect(item?.title).toContain("Simple Economy Asset");
    });

    it("does not repeat a counter recipient as its own target", () => {
      const row = corpus.cases.find((row) => row.id === 138)!;
      const [item] = withChroniclePresentationForTest(event(row.payload), presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", corpus.catalogs[row.catalog] as unknown as PublicCardPresentationsById, t, context);
      expect(item?.title.split(t("actor.you"))).toHaveLength(2);
      expect(item?.title).toContain("Doppelganger Antibody");
    });

    it("does not repeat a program as its own installation source", () => {
      const row = corpus.cases.find((row) => row.id === 132)!;
      const item = formatChronicleEvent(event(row.payload), "corp", {
        ...context,
        turnSide: "runner",
        cardPresentationsById: corpus.catalogs[
          row.catalog
        ] as unknown as PublicCardPresentationsById,
      });
      expect(item.title.split("Loony Goon")).toHaveLength(2);
      expect(item.title.split("Invisibility")).toHaveLength(2);
      expect(item.description).toBe(t("details.memoryAfter", { used: 4, limit: 4 }));
      expect(item.title.split(t("details.installCost", { total: 4 }))).toHaveLength(2);
    });

    it("keeps lowercase card names intact", () => {
      const card = formatChronicleEvent(
        event({
          actor: "runner",
          actionType: "play_event",
          cardDefinitionId: 594,
        }),
        "runner",
        {
          ...context,
          turnSide: "runner",
          cardPresentationsById: { 594: { title: "e3 Feedback Filter" } },
        },
      );
      expect(card.title).toContain("e3 Feedback Filter");
      expect(card.title).not.toContain("E3 Feedback Filter");
    });

    it("distinguishes a single regular draw from the mandatory draw without the turn prefix", () => {
      const regular = event({ actor: "corp", actionType: "draw_card", amount: 1 });
      const mandatory = event({
        actor: "corp", actionType: "mandatory_draw", corpMandatoryDraw: true, corpMandatoryDrawCompleted: true,
        corpMandatoryCardCount: 1, corpMandatoryTotalBaseDrawCount: 1, corpRdDrawnToHqCount: 1,
      });
      const expected = {
        de: { regular: "1 Karte gezogen.", mandatory: "Ihre Pflichtkarte gezogen." },
        en: { regular: "Drew 1 card.", mandatory: "Drew its mandatory card." },
        fr: { regular: "1 carte piochée.", mandatory: "Sa carte obligatoire piochée." },
      }[locale];
      expect(formatChronicleEvent(regular, "runner", context).title).toBe(expected.regular);
      expect(formatChronicleEvent(mandatory, "runner", context).title).toBe(expected.mandatory);
    });

    it("keeps the public location of a real hidden advancement in the main title", () => {
      let state = createGameAfterSetup({
        seed: "chronicle-hidden-advancement",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
      });
      state = apply(
        state,
        "corp",
        (action) => action.type === "mandatory_draw",
      );
      const card = putCorpRootInRemote(state, 588);
      state = apply(
        state,
        "corp",
        (action) => action.type === "advance_card" && action.source === card,
      );
      const entry = getPlayerView(state, "runner").publicEvents.find(
        (entry) => entry.publicPayload.actionType === "advance_card",
      )!;
      expect(entry.publicPayload).toMatchObject({
        serverId: "r1",
        installPlacement: "root",
      });
      const item = formatChronicleEvent(entry, "runner", {
        ...context,
        cardPresentationsById: { 588: { title: "Private Agenda" } },
      });
      expect(item.title).toContain(`${t("server.remote")} 1`);
      expect(item.title).not.toContain("Private Agenda");
      const reported: PublicGameEvent = {
        ...entry,
        publicPayload: {
          ...entry.publicPayload,
          serverId: "r5",
          serverLabel: "Remote 5",
          chronicleTurnSide: "corp",
          chronicleTurnNumber: 19,
        },
      };
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={[reported]}
            side="runner"
            cardDetailsById={{}}
            displayMode="text-card"
            detailMode="simple"
            cardLanguage="en"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      expect(html).toContain(`${t("server.remote")} 5`);
      expect(html).not.toContain("Private Agenda");
      expect(html).not.toContain("Chronicle.");
      if (locale === "de")
        expect(html).toContain(
          "Eine verdeckte Karte im Root von Remote 5 entwickelt.",
        );
    });
  },
);
