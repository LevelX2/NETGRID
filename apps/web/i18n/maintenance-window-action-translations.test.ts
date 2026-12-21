import { testCardTitle } from "../../../tests/fixtures/card-title";
import {
  canonicalCapabilityId,
  listPublicCardViews,
} from "@netgrid/cards/server";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
} from "@netgrid/engine";
import type { LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import {
  apply,
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  putCorpRootInRemote,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fixture as moduleSwapFixture,
  install,
  moveRunnerCardCopyToGrip,
} from "../../../tests/maintenance-window/module-swap/fixture";
import {
  actionButtonLabel,
  boardCardActionLabel,
  contextualCardActionLabel,
} from "../app/action-board-ui";
import {
  CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS,
  localizedCardCapabilityActionLabel,
} from "./card-capability-action-translations";

import { cardSpec as relay } from "../../../packages/cards/src/specs/maintenance-window/mw_c18_priority-relay.card-spec";
import { cardSpec as repo } from "../../../packages/cards/src/specs/maintenance-window/mw_c70_mika-noll-receiving-clerk.card-spec";
import {
  corpDrawDiscardFixture,
  activateCorpDrawDiscard,
  exactCorpHand,
} from "../../../packages/engine/src/test-fixtures/corp-draw-discard-fixture";
import { applyChoices } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

const cards = listPublicCardViews().filter((card) =>
  card.printings.some((printing) => printing.setId === "maintenance-window"),
);
const capabilities = cards.flatMap((card) =>
  (card.capabilityText ?? []).map((entry) => ({
    card,
    entry,
    capabilityId: canonicalCapabilityId(
      card.cardDefinitionId,
      entry.capabilityKey,
    ),
  })),
);

// Structured actions use the native presentation suites rather than another
// per-card dictionary row. Retain the explicit placement-language cases here.
const presentationCapabilities = capabilities.filter(
  ({ card, entry, capabilityId }) =>
    Object.values(CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS).some((catalog) =>
      Object.hasOwn(catalog, capabilityId),
    ) ||
    engineCardByDefinitionId(card.cardDefinitionId)?.engine.abilities?.some(
      (ability) =>
        ability.kind === "activated" &&
        ability.capabilityKey === entry.capabilityKey &&
        ability.effects.some(
          (effect) =>
            effect.kind === "distribute_advancement_counters" &&
            effect.distribution === "single_target",
        ),
    ),
);

describe("Maintenance Window action languages", () => {
  it("publishes a German author label for every exposed capability", () => {
    for (const { card, entry } of capabilities)
      expect(
        card.localizations?.de?.capabilityText?.find(
          (text) => text.capabilityKey === entry.capabilityKey,
        )?.actionLabel,
        `${card.title} / ${entry.capabilityKey}`,
      ).toBeTruthy();
  });

  it.each(presentationCapabilities)(
    "localizes registered $card.title / $entry.capabilityKey in the action list and card menu",
    ({ card, entry, capabilityId }) => {
      const german = card.localizations?.de?.capabilityText?.find(
        (text) => text.capabilityKey === entry.capabilityKey,
      )?.actionLabel;
      expect(
        german,
        `${card.title} must publish a German action label`,
      ).toBeTruthy();
      const ability = engineCardByDefinitionId(card.cardDefinitionId)
        ?.engine.abilities?.filter((ability) => ability.kind === "activated")
        .find((ability) => ability.capabilityKey === entry.capabilityKey);
      const draw =
        ability?.effects.length === 1 ? ability.effects[0] : undefined;
      if (
        draw?.kind === "draw_cards" &&
        (draw.recipient === "controller" || draw.recipient === card.side)
      ) {
        const source = `card:${card.cardDefinitionId}`;
        const overload = ability!.costs.some(
          (cost) => cost.kind === "enter_maintenance",
        );
        const action: LegalAction = {
          actionId: `capability:${capabilityId}`,
          side: card.side,
          type: "activated_card_ability",
          label: entry.actionLabel,
          source,
          timingPoint: "runner_action.main",
          costs: overload ? [{ maintenanceSourceCardId: source }] : [],
          targetRequirements: [],
          visibility: "public",
          expiresAtStateVersion: 7,
          abilityRef: {
            sourceCardInstanceId: source,
            sourceAbilityId: capabilityId,
          },
          payload: {
            cardImplementationAbilityId: capabilityId,
            cardImplementationEffectKind: "draw_cards",
            drawCardsRequestedAmount: draw.amount,
            drawCardsAmount: 0,
          },
        };
        const before = structuredClone(action);
        for (const [locale, prefix, label] of [
          [
            "de",
            "Überlasten: ",
            `Ziehe ${draw.amount} ${draw.amount === 1 ? "Karte" : "Karten"}`,
          ],
          [
            "en",
            "Overload: ",
            `Draw ${draw.amount} ${draw.amount === 1 ? "card" : "cards"}`,
          ],
          [
            "fr",
            "Surcharger: ",
            `Piocher ${draw.amount} ${draw.amount === 1 ? "carte" : "cartes"}`,
          ],
        ] as const) {
          const expected = (overload ? prefix : "") + label;
          expect(actionButtonLabel(action, undefined, locale)).toBe(expected);
          expect(contextualCardActionLabel(action, undefined, locale)).toBe(
            expected,
          );
        }
        expect(action).toEqual(before);
        expect(() =>
          localizedCardCapabilityActionLabel(
            {
              ...action,
              payload: {
                cardImplementationEffectKind: "draw_cards",
              },
            },
            "en",
          ),
        ).toThrow("card_action_draw_amount_missing");
        return;
      }
      const placement = ability?.effects.find(
        (effect) =>
          effect.kind === "distribute_advancement_counters" &&
          effect.distribution === "single_target",
      );
      if (placement?.kind === "distribute_advancement_counters") {
        // Structured effect labels do not require another per-card translation row.
        const source = `card:${card.cardDefinitionId}`;
        const overload = ability!.costs.some(
          (cost) => cost.kind === "enter_maintenance",
        );
        const action: LegalAction = {
          actionId: `capability:${capabilityId}`,
          side: card.side,
          type: "activated_card_ability",
          label: entry.actionLabel,
          source,
          timingPoint: "corp_action.main",
          costs: overload ? [{ maintenanceSourceCardId: source }] : [],
          targetRequirements: [],
          visibility: "public",
          expiresAtStateVersion: 7,
          abilityRef: {
            sourceCardInstanceId: source,
            sourceAbilityId: capabilityId,
          },
          payload: {
            cardImplementationAbilityId: capabilityId,
            cardImplementationEffectKind: placement.kind,
            advancementCounterChoiceMode: placement.distribution,
            advancementCounterAmount: placement.amount,
          },
        };
        const before = structuredClone(action);
        for (const [locale, prefix, label] of [
          [
            "de",
            "Überlasten: ",
            `${placement.amount} Entwicklungsmarker auf 1 Karte legen`,
          ],
          [
            "en",
            "Overload: ",
            `Place ${placement.amount} advancement counters on 1 card`,
          ],
          [
            "fr",
            "Surcharger: ",
            `Placer ${placement.amount} pions avancement sur 1 carte`,
          ],
        ] as const) {
          const expected = (overload ? prefix : "") + label;
          expect(actionButtonLabel(action, undefined, locale)).toBe(expected);
          expect(contextualCardActionLabel(action, undefined, locale)).toBe(
            expected,
          );
        }
        expect(action).toEqual(before);
        return;
      }
      expect(CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS.de[capabilityId]).toBe(
        german,
      );
      expect(CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS.en[capabilityId]).toBe(
        entry.actionLabel,
      );
      const french =
        CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS.fr[capabilityId];
      expect(
        french,
        `${card.title} must have a French action label`,
      ).toBeTruthy();
      expect(french).not.toBe(entry.actionLabel);

      const action: LegalAction = {
        actionId: `capability:${capabilityId}`,
        side: card.side,
        type: "activated_card_ability",
        label: entry.actionLabel,
        source: `card:${card.cardDefinitionId}`,
        timingPoint: "runner_action.main",
        costs: [],
        targetRequirements: [],
        visibility: "public",
        expiresAtStateVersion: 7,
        abilityRef: {
          sourceCardInstanceId: `card:${card.cardDefinitionId}`,
          sourceAbilityId: capabilityId,
        },
        payload: { cardImplementationAbilityId: capabilityId },
      };
      const original = structuredClone(action);
      for (const [locale, text] of [
        ["de", german],
        ["en", entry.actionLabel],
        ["fr", french],
      ] as const) {
        if (!text)
          throw new Error(`Missing ${locale} label for ${capabilityId}`);
        const label = localizedCardCapabilityActionLabel(action, locale);
        expect(label).toBeTruthy();
        expect(actionButtonLabel(action, undefined, locale)).toBe(label);
        const title = card.localizations?.[locale]?.title ?? card.title;
        const withoutSource = label!.startsWith(title)
          ? label!.replace(/^[^:]+:\s*/u, "")
          : label!;
        expect(contextualCardActionLabel(action, undefined, locale)).toBe(
          locale === "de"
            ? withoutSource.replace(/\bArchives\b/gu, "Archive")
            : withoutSource,
        );
      }
      expect(action).toEqual(original);
    },
  );

  it("localizes the actual and numbered ICE discard before the private choice and pays only on completion", () => {
    const { state, sourceId } = corpDrawDiscardFixture({
      source: repo.identity.cardDefinitionId,
    });
    const [other, ice] = exactCorpHand(state, [628, 635]);
    const amount = repo.engine.abilities[0]!.effects[0]!.gainCredits;
    const view = getPlayerView(state, "corp");
    for (const offer of [view, buildMatchPlayerOffer(view)]) {
      const actions = offer.legalActions.filter(
        (a) => a.source === sourceId && a.type === "activated_card_ability",
      );
      expect(actions).toHaveLength(1);
      for (const [locale, label] of [
        ["de", `Wirf 1 ICE aus HQ ab, um ${amount} Credits zu erhalten`],
        ["en", `Discard 1 piece of ice from HQ to gain ${amount} credits`],
        ["fr", `Défausser 1 glace du QG pour gagner ${amount} crédits`],
      ] as const) {
        expect(actionButtonLabel(actions[0]!, undefined, locale)).toBe(label);
        expect(
          boardCardActionLabel(offer, actions[0]!, undefined, locale),
        ).toBe(label);
      }
    }
    const pending = activateCorpDrawDiscard(state, sourceId);
    expect(pending.corp.credits).toBe(state.corp.credits);
    expect(pending.pendingChoice!.options.map((o) => o.value)).toEqual([ice]);
    expect(getPlayerView(pending, "runner").pendingChoice).toBeUndefined();
    const result = applyChoices(pending, "corp", [ice!]);
    expect(result.corp.hq).toEqual([other]);
    expect(result.corp.rd).toEqual(state.corp.rd);
    expect(result.corp.credits).toBe(state.corp.credits + amount);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(result, side).publicEvents.slice(
        state.eventLog.length,
      );
      expect(events.at(-1)!.publicPayload).toMatchObject({
        corpDiscardCreditsGained: amount,
        movedCount: 1,
      });
      expect(JSON.stringify(events)).not.toContain(ice!);
    }
  });

  it("uses the UI language for Helix R-4's real engine offer without changing it", () => {
    let state = createGameAfterSetup({
      seed: "priority-relay-action-language",
      runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
      corpDeck: {
        ...ONR_V1_1_2K_CORP_DECK,
        cards: [...ONR_V1_1_2K_CORP_DECK.cards, { id: 671, quantity: 1 }],
      },
    });
    state = apply(state, "corp", (action) => action.type === "mandatory_draw");
    state.corp.credits = 10;
    const relayId = putCorpRootInRemote(state, 671);
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "rez_card" && action.payload?.cardId === relayId,
    );
    const view = buildMatchPlayerOffer(getPlayerView(state, "corp"));
    const action = view.legalActions.find(
      (entry) =>
        entry.type === "activated_card_ability" && entry.source === relayId,
    );
    if (!action) throw new Error("Helix R-4's credit action was not offered");
    const original = structuredClone(view);
    const printed = relay.engine.abilities[0]!.effects[0]!.amount;
    expect(action.payload?.gainCreditsAmount).toBe(printed);
    for (const [locale, menu] of [
      ["de", `Erhalte ${printed} Credits`],
      ["en", `Gain ${printed} credits`],
      ["fr", `Gagner ${printed} crédits`],
    ] as const) {
      expect(actionButtonLabel(action, undefined, locale)).toBe(menu);
      expect(boardCardActionLabel(view, action, undefined, locale)).toBe(menu);
    }
    expect(view).toEqual(original);
  });

  it("keeps installation variants with the standard formatter", () => {
    const base: LegalAction = {
      actionId: "install-before-encounter",
      side: "runner",
      type: "install_card",
      label: "Hot-Plug Bay: Disintegrator installieren",
      source: "hot-plug-bay",
      timingPoint: "run.approach_ice",
      costs: [],
      targetRequirements: [],
      visibility: "public",
      expiresAtStateVersion: 7,
      abilityRef: {
        sourceCardInstanceId: "hot-plug-bay",
        sourceAbilityId: 758,
      },
      payload: {
        cardId: "program",
        cardTitle: "Disintegrator",
        cardImplementationAbilityId: 758,
        preEncounterInstallSourceId: "hot-plug-bay",
        preEncounterInstallCapabilityId: 758,
      },
    };
    for (const locale of ["de", "en", "fr"] as const) {
      expect(localizedCardCapabilityActionLabel(base, locale)).toBeNull();
    }
    for (const [locale, normal, replace] of [
      ["de", "Normal installieren", "Mit Programmtrash installieren"],
      ["en", "Install normally", "Install with program replacement"],
      ["fr", "Installer normalement", "Effacer des programmes et installer"],
    ] as const) {
      expect(contextualCardActionLabel(base, undefined, locale)).toBe(normal);
      expect(
        contextualCardActionLabel(
          {
            ...base,
            payload: { ...base.payload, runnerProgramTrashBeforeInstall: true },
          },
          undefined,
          locale,
        ),
      ).toBe(replace);
    }
  });

  it("keeps the engine-bound program-swap targets distinguishable without parsing author labels", () => {
    const fixture = moduleSwapFixture();
    const hostId = moveRunnerCardCopyToGrip(fixture.state, 245);
    fixture.state = install(fixture.state, hostId);
    const view = buildMatchPlayerOffer(getPlayerView(fixture.state, "runner"));
    const action = view.legalActions.find(
      (entry) =>
        entry.source === fixture.event &&
        entry.payload?.targetCardId === fixture.returned &&
        entry.payload?.secondTargetCardId === fixture.target &&
        entry.payload?.hostOnCardId === undefined &&
        entry.payload?.runnerProgramTrashBeforeInstall !== true,
    );
    if (!action) throw new Error("Module Swap's target pair was not offered");
    const original = structuredClone(view);
    for (const locale of ["de", "en", "fr"] as const) {
      const label = boardCardActionLabel(
        view,
        { ...action, label: "technical-label" },
        undefined,
        locale,
      );
      const hand = view.own.gripOrHq;
      const target = hand.find((card) => card.instanceId === fixture.target);
      if (!target?.known) throw new Error("Missing visible swap target");
      const copies = hand.filter(
        (card) => card.known && card.definitionId === target.definitionId,
      );
      expect(copies.length).toBeGreaterThan(1);
      for (const copy of copies) {
        const offer = view.legalActions.find(
          (entry) =>
            entry.source === fixture.event &&
            entry.payload?.targetCardId === fixture.returned &&
            entry.payload?.secondTargetCardId === copy.instanceId &&
            entry.payload?.hostOnCardId === undefined &&
            entry.payload?.runnerProgramTrashBeforeInstall !== true,
        );
        if (!offer)
          throw new Error("Missing swap offer for a duplicate program");
        const expected = `${CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS[locale][765]} (${testCardTitle(226, locale)} → ${testCardTitle(266, locale)} · ${hand.indexOf(copy) + 1})`;
        expect(
          boardCardActionLabel(
            view,
            { ...offer, label: "technical-label" },
            undefined,
            locale,
          ),
        ).toBe(expected);
        if (copy === target) expect(label).toBe(expected);
        const positions = hand.map((_, i) => (i + 1) % hand.length);
        const sorted = { ...view, cardOrders: { hand: { revision: 1, positions } } };
        expect(boardCardActionLabel(sorted, offer, undefined, locale)).toBe(
          expected.replace(`· ${hand.indexOf(copy) + 1})`, `· ${positions.indexOf(hand.indexOf(copy)) + 1})`),
        );
      }
      const anotherTarget = view.own.gripOrHq.find(
        (card) => card.known && card.title === "Disintegrator",
      );
      if (!anotherTarget) throw new Error("Missing alternative program target");
      expect(
        boardCardActionLabel(
          view,
          {
            ...action,
            payload: {
              ...action.payload,
              secondTargetCardId: anotherTarget.instanceId,
            },
          },
          undefined,
          locale,
        ),
      ).not.toBe(label);
      const hosted = view.legalActions.find(
        (entry) =>
          entry.source === fixture.event &&
          entry.payload?.targetCardId === fixture.returned &&
          entry.payload?.secondTargetCardId === fixture.target &&
          entry.payload?.hostOnCardId === hostId,
      );
      const host = view.own.rig?.find((card) => card.instanceId === hostId);
      if (!hosted || !host?.title)
        throw new Error("Missing hosted swap variant");
      const hostedLabel = boardCardActionLabel(
        view,
        { ...hosted, label: "technical-label" },
        undefined,
        locale,
      );
      expect(hostedLabel).toContain(testCardTitle(245, locale));
      expect(hostedLabel).not.toBe(label);
    }
    expect(() =>
      boardCardActionLabel(view, {
        ...action,
        payload: { ...action.payload, secondTargetCardId: "unavailable-card" },
      }),
    ).toThrow("card_action_program_swap_target_missing");
    expect(view).toEqual(original);
  });

  it("keeps each run event's bound server distinguishable in every language", () => {
    const base: LegalAction = {
      actionId: "crosswire-hq",
      side: "runner",
      type: "play_event",
      label: "Crosswire auf HQ",
      source: "crosswire",
      timingPoint: "runner_action.main",
      costs: [],
      targetRequirements: [],
      visibility: "public",
      expiresAtStateVersion: 7,
      abilityRef: { sourceCardInstanceId: "crosswire", sourceAbilityId: 783 },
      payload: {
        cardImplementationAbilityId: 783,
        serverId: "hq",
        runnerEventRun: true,
      },
    };
    for (const locale of ["de", "en", "fr"] as const) {
      const server = locale === "fr" ? "QG" : "HQ";
      const expected = `${CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS[locale][783]} (${server})`;
      expect(actionButtonLabel(base, undefined, locale)).toBe(expected);
      const prefix = { de: "Run auf", en: "Run on", fr: "Pirater" }[locale];
      expect(contextualCardActionLabel(base, undefined, locale)).toBe(
        `${prefix} ${server}`,
      );
      const rd = { ...base, payload: { ...base.payload, serverId: "rd" } };
      expect(contextualCardActionLabel(rd, undefined, locale)).toBe(
        `${prefix} ${locale === "de" ? "F&E" : "R&D"}`,
      );
    }
    expect(() =>
      contextualCardActionLabel({
        ...base,
        payload: { cardImplementationAbilityId: 783, runnerEventRun: true },
      }),
    ).toThrow("card_action_run_target_missing");
  });
});
