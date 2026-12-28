import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import type {
  PublicGameEvent,
  PublicResolvedGameEffect,
  Side,
} from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";

import {
  apply,
  MECHANIC_SMOKE_DECKS,
  moveCorpCardToHq,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { accessibleCreditText, markupText } from "../../test-utils/markup";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = { 493: { title: "Accounts Receivable" } };

function nativeOperation(): PublicGameEvent {
  let state = createGameAfterSetup({
    seed: "chronicle-accounts-receivable",
    runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
    corpDeck: {
      ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
      cards: [
        { id: 493, quantity: 1 },
        ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards,
      ],
    },
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  state.corp.credits = 10;
  const card = moveCorpCardToHq(state, 493);
  state = apply(
    state,
    "corp",
    (action) => action.type === "play_operation" && action.source === card,
  );
  const operation = getPlayerView(state, "runner").publicEvents.find(
    (entry) => entry.publicPayload.actionType === "play_operation",
  );
  if (!operation) throw new Error("Accounts Receivable play event missing");
  return {
    ...operation,
    publicPayload: {
      ...operation.publicPayload,
      chronicleTurnSide: "corp",
      chronicleTurnNumber: 16,
    },
  };
}

function effect(
  overrides: Partial<PublicResolvedGameEffect> = {},
): PublicResolvedGameEffect {
  return {
    effectId: 0,
    kind: "gain_credits",
    visibility: "public",
    side: "corp",
    sourceDefinitionId: 493,
    sourceTitle: "Accounts Receivable",
    amount: 9,
    reason: "card_resolver",
    ...overrides,
  };
}

describe.each(["de", "en", "fr"] as const)(
  "merged chronicle outcomes in %s",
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
      cardPresentationsById: presentations,
      turnSide: "corp" as Side,
      omitTurnActorPrefix: true,
    };
    const operation = nativeOperation();
    const withEffects = (effects: PublicResolvedGameEffect[]) => ({
      ...operation,
      publicPayload: { ...operation.publicPayload, resolvedEffects: effects },
    });

    it.each(["corp", "runner"] as const)(
      "renders the real reported operation once for viewer %s",
      (viewer) => {
        const before = structuredClone(operation);
        const item = formatChronicleEvent(operation, viewer, context);
        expect(item.title.split("Accounts Receivable")).toHaveLength(2);
        expect(item.title).toContain(t("details.compactGain", { amount: 9 }));
        expect(
          withChroniclePresentationForTest(operation, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, presentations, t),
        ).toEqual([]);

        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={[operation]}
              side={viewer}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(markupText(html).split("Accounts Receivable")).toHaveLength(2);
        expect(accessibleCreditText(html).split(t("details.compactGain", { amount: 9 }))).toHaveLength(2);
        expect(operation).toEqual(before);
      },
    );

    it.each(["corp", "runner"] as const)(
      "keeps the action label outside its own turn for viewer %s",
      (viewer) => {
        const aiOperation = {
          ...operation,
          publicPayload: {
            ...operation.publicPayload,
            aiReasonCode: "economy",
          },
        };
        const item = formatChronicleEvent(aiOperation, viewer, {
          ...context,
          turnSide: "runner",
        });
        expect(item.title).toContain(
          t(viewer === "corp" ? "actor.you" : "actor.corpAi"),
        );
        expect(item.title.toLocaleLowerCase()).toContain(
          t("details.compactGain", { amount: 9 }).toLocaleLowerCase(),
        );
        expect(item.title.split("Accounts Receivable")).toHaveLength(2);
      },
    );

    it("keeps the recipient explicit when the effect affects the other side", () => {
      const entry = withEffects([
        effect({ kind: "lose_credits", side: "runner", amount: 2 }),
      ]);
      for (const viewer of ["corp", "runner"] as const) {
        const item = formatChronicleEvent(entry, viewer, context);
        expect(item.title).toContain(
          t("details.compactForSide", {
            subject: t(viewer === "runner" ? "actor.you" : "side.runner"),
            result: t("details.compactLose", { amount: 2 }),
          }),
        );
        expect(item.title.split("Accounts Receivable")).toHaveLength(2);
      }
    });

    it("composes multiple actual outcomes without repeating the source or side", () => {
      const item = formatChronicleEvent(
        withEffects([
          effect(),
          effect({ effectId: 1, kind: "draw_cards", amount: 2 }),
        ]),
        "runner",
        context,
      );
      expect(item.title).toContain(t("details.compactGain", { amount: 9 }));
      expect(item.title).toContain(t("details.compactDraw", { amount: 2 }));
      expect(item.title.split("Accounts Receivable")).toHaveLength(2);
      expect(item.title).not.toContain(t("side.corp"));
    });

    it.each([
      "gain_actions",
      "damage",
      "add_tags",
      "add_hosted_credits",
      "take_hosted_credits",
      "trash_source",
      "trash_source_when_empty",
    ] as const)("retains the %s result with one source reference", (kind) => {
      const item = formatChronicleEvent(
        withEffects([effect({ kind, amount: 2, damageType: "net" })]),
        "runner",
        context,
      );
      expect(item.title.split("Accounts Receivable")).toHaveLength(2);
      expect(item.title).not.toMatch(/undefined|Chronicle\./u);
      if (kind.startsWith("trash_source")) {
        expect(item.title).toContain(t("details.compactSourceTrashed"));
      } else {
        const resultKey = {
          gain_actions: "details.compactActions",
          damage: "details.compactDamage",
          add_tags: "details.compactTags",
          add_hosted_credits: "details.compactHosted",
          take_hosted_credits: "details.compactTakeHosted",
          trash_source: "details.compactSourceTrashed",
          trash_source_when_empty: "details.compactSourceTrashed",
        }[kind];
        expect(item.title).toContain(t(resultKey, { amount: 2, damage: t("damageType.net") }));
      }
      if (kind === "damage") {
        expect(item.title).toContain(t("damageType.net"));
      }
    });

    it("uses definition bindings even when the displayed source name differs", () => {
      const item = formatChronicleEvent(operation, "runner", {
        ...context,
        cardTitle: "Öffentliche Kartenübersetzung",
      });
      expect(item.title.split("Öffentliche Kartenübersetzung")).toHaveLength(2);
      expect(item.title).not.toContain("Accounts Receivable");
      expect(item.title).toContain(t("details.compactGain", { amount: 9 }));
    });

    it("keeps other sources in their own explicit effect entry", () => {
      const entry = withEffects([
        effect({
          sourceDefinitionId: 649,
          sourceTitle: "Switch It On, Please",
        }),
      ]);
      const item = formatChronicleEvent(entry, "runner", context);
      const effects = withChroniclePresentationForTest(entry, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", {}, t);
      expect(item.title).not.toContain(t("details.compactGain", { amount: 9 }));
      expect(effects).toHaveLength(1);
      expect(effects[0]?.cardDefinitionId).toBe(649);
      expect(effects[0]?.title).toContain("Switch It On, Please");
    });

    it("does not infer a source binding from matching card names", () => {
      const unboundEffect = effect();
      delete unboundEffect.sourceDefinitionId;
      const entry: PublicGameEvent = withEffects([unboundEffect]);
      delete entry.publicPayload.cardDefinitionId;
      delete entry.publicPayload.sourceDefinitionId;
      const item = formatChronicleEvent(entry, "runner", {
        ...context,
        cardTitle: "Accounts Receivable",
      });
      expect(item.title).toContain(
        t("details.mergedGain", {
          subject: t("side.corp"),
          source: "Accounts Receivable",
          amount: 9,
        }),
      );
    });

    it("does not shorten hidden results or standalone action hints", () => {
      const hidden = formatChronicleEvent(
        withEffects([effect({ visibility: "private_to_side" })]),
        "runner",
        context,
      );
      expect(hidden.title).not.toContain("9");
      const standalone = formatChronicleEvent(operation, "runner", {
        ...context,
        omitTurnActorPrefix: false,
      });
      expect(standalone.title).toContain(t("actor.corp"));
      expect(standalone.title).toContain(
        t("details.mergedGain", {
          subject: t("side.corp"),
          source: "Accounts Receivable",
          amount: 9,
        }),
      );
    });
  },
);
