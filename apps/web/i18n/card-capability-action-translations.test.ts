import {
  canonicalCapabilityId,
  listPublicCardViews,
} from "@netgrid/cards/server";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { cardSpecDefinitionById } from "@netgrid/cards/engine";
import { activatedAbilityBindingsForDefinition } from "../../../packages/engine/src/ability-engine/card-capability-binding";
import { activatedAbilityPayload } from "../../../packages/engine/src/ability-engine/card-implementation-runtime-activated-targets";
import type { LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import {
  apply,
  MECHANIC_SMOKE_GAMES,
  moveRunnerCardToGrip,
  putCorpRootInRemote,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  actionButtonLabel,
  boardCardActionLabel,
  contextualCardActionLabel,
} from "../app/action-board-ui";
import {
  CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS,
  cardCapabilityIdForAction,
  localizedCardCapabilityActionLabel,
} from "./card-capability-action-translations";

const MINIMUM_MULTI_CAPABILITY_CARD_COUNT = 23;
const MINIMUM_MULTI_CAPABILITY_LABEL_COUNT = 50;

describe("card capability action translations", () => {
  it.each([0, 1, 2, 5])(
    "localizes a structured fixed credit gain of %s without a card-specific label",
    (amount) => {
      const action = {
        type: "activated_card_ability" as const,
        source: "income_source",
        costs: [{ clicks: 1 }],
        payload: {
          cardImplementationEffectKind: "gain_credits",
          gainCreditsAmount: amount,
        },
      };
      for (const [locale, label] of [
        ["de", `Erhalte ${amount} ${amount === 1 ? "Credit" : "Credits"}`],
        ["en", `Gain ${amount} ${amount === 1 ? "credit" : "credits"}`],
        ["fr", `Gagner ${amount} ${amount === 1 ? "crédit" : "crédits"}`],
      ] as const) {
        expect(localizedCardCapabilityActionLabel(action, locale)).toBe(label);
        const selfTrashLabel = {
          de: `Diese Karte trashen: ${amount} ${amount === 1 ? "Credit" : "Credits"} erhalten`,
          en: `Trash this card: gain ${amount} ${amount === 1 ? "credit" : "credits"}`,
          fr: `Effacer cette carte : gagner ${amount} ${amount === 1 ? "crédit" : "crédits"}`,
        }[locale];
        expect(
          localizedCardCapabilityActionLabel(
            {
              ...action,
              payload: {
                effectKind: "gain_credits",
                gainCreditsAmount: amount,
                cardImplementationTrashSourceCost: true,
              },
            },
            locale,
          ),
        ).toBe(selfTrashLabel);
        if (amount > 0)
          expect(
            localizedCardCapabilityActionLabel(
              {
                ...action,
                type: "play_operation",
                payload: { ...action.payload, onPlaySelection: true },
              },
              locale,
            ),
          ).toBe(label);
        expect(() =>
          localizedCardCapabilityActionLabel(
            {
              ...action,
              payload: { cardImplementationEffectKind: "gain_credits" },
            },
            locale,
          ),
        ).toThrow("card_action_credit_gain_amount_missing");
      }
    },
  );

  it.each(["chrysalid-matrix", "repeat-intrusion-patterns"])(
    "keeps static DE and FR action labels aligned with %s cards",
    (setId) => {
      const cards = listPublicCardViews().filter((card) =>
        card.printings.some((printing) => printing.setId === setId),
      );
      let checked = 0;
      for (const card of cards) {
        for (const { capabilityKey } of card.capabilityText ?? []) {
          const id = canonicalCapabilityId(card.cardDefinitionId, capabilityKey);
          const catalogs = CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS;
          // Structured offers generate their labels from the action payload.
          if (!catalogs.de[id] && !catalogs.fr[id]) continue;
          for (const locale of ["de", "fr"] as const) {
            const label = card.localizations?.[locale]?.capabilityText?.find(
              (entry) => entry.capabilityKey === capabilityKey,
            )?.actionLabel;
            const source = [card.title, capabilityKey, locale].join("/");
            expect(label?.trim(), source).toBeTruthy();
            expect(catalogs[locale][id], source).toBe(label);
          }
          checked++;
        }
      }
      expect(checked).toBeGreaterThan(0);
    },
  );

  it("binds every authored German capability label to its canonical translation", () => {
    const differences: {
      card: string;
      capabilityId: number;
      source: string | undefined;
      translated: string | undefined;
    }[] = [];
    for (const card of listPublicCardViews()) {
      for (const entry of card.capabilityText ?? []) {
        const capabilityId = canonicalCapabilityId(
          card.cardDefinitionId,
          entry.capabilityKey,
        );
        const source = card.localizations?.de.capabilityText?.find(
          (text) => text.capabilityKey === entry.capabilityKey,
        )?.actionLabel;
        const ability = planningCardByDefinitionId(
          card.cardDefinitionId,
        )?.engine.abilities?.find(
          (a) => a.capabilityKey === entry.capabilityKey,
        );
        const gain =
          ability?.effects.length === 1 &&
          ability.effects[0]?.kind === "gain_credits"
            ? ability.effects[0]
            : undefined;
        if (
          ability?.kind === "activated" &&
          gain &&
          ability.costs.some((c) => c.kind === "trash_source")
        ) {
          // Parameterized effects use the shared action presentation, not a
          // second per-capability text registry. Native offers are covered below.
          for (const locale of ["de", "en", "fr"] as const) {
            const label = localizedCardCapabilityActionLabel(
              {
                type: "activated_card_ability",
                source: "source",
                costs: [],
                payload: {
                  effectKind: "gain_credits",
                  gainCreditsAmount: gain.amount,
                  cardImplementationTrashSourceCost: true,
                },
              },
              locale,
            );
            expect(label).toContain(String(gain.amount));
            expect(label).toMatch(/trash|effacer/i);
          }
          continue;
        }
        let translated =
          CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS.de[capabilityId];
        if (translated === undefined) {
          const definition = cardSpecDefinitionById(card.cardDefinitionId)!;
          const binding = activatedAbilityBindingsForDefinition(
            definition,
          ).find((candidate) => candidate.sourceAbilityId === capabilityId);
          if (binding) {
            const payload = activatedAbilityPayload(
              "capability-source",
              binding.ability,
              binding,
            );
            const preparation = binding.ability.effects.find(
              (effect) => effect.kind === "prepare_ice_encounter_strength",
            );
            if (preparation?.kind === "prepare_ice_encounter_strength")
              payload.preparedIceEncounterAmount = preparation.amount;
            if (payload.hostedCreditTakeMode === "chosen_up_to_amount") {
              payload.hostedCreditTakeAmount = 0;
              payload.gainCreditsAmount = 0;
            }
            const structuredAction = {
              type: "activated_card_ability" as const,
              source: "capability-source",
              costs: [],
              payload,
            };
            const structured = localizedCardCapabilityActionLabel(
              structuredAction,
              "de",
            );
            if (structured !== null) {
              // Variable offers and compound effects belong to the shared
              // formatter. Their authored short labels are not exact UI text.
              // Native/numbered parameter variants are tested by the matching
              // presentation scenarios, including Reserve Trade.
              for (const locale of ["de", "en", "fr"] as const) {
                const label = localizedCardCapabilityActionLabel(
                  structuredAction,
                  locale,
                );
                expect(label).toBeTruthy();
                expect(label).not.toContain(card.title);
                for (const parameter of [
                  payload.drawCardsRequestedAmount,
                  payload.discardCardsRequestedAmount,
                  payload.gainCreditsAmount,
                  payload.iceDiscardCreditBonus,
                  payload.hostedCreditTakeAmount,
                  payload.preparedIceEncounterAmount,
                ])
                  if (typeof parameter === "number")
                    expect(label).toContain(String(Math.abs(parameter)));
              }
              if (payload.cardImplementationEffectKind !== "gain_credits")
                continue;
              translated = structured;
            }
          }
        }
        if (!source || translated !== source)
          differences.push({
            card: card.title,
            capabilityId,
            source,
            translated,
          });
      }
    }
    expect(differences).toEqual([]);
  });

  // The preceding test makes the German catalog complete for every published
  // card, so equal keys carry that guarantee over to the other languages.
  it.each(["en", "fr"] as const)(
    "covers every German capability label in the %s catalog",
    (locale) => {
      const translations: Readonly<Record<string, string | undefined>> =
        CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS[locale];
      const missing = Object.keys(
        CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS.de,
      ).filter((capabilityId) => !translations[capabilityId]?.trim());
      expect(missing).toEqual([]);
    },
  );

  it("names the native Short-Term Contract payout in every interface language", () => {
    let state = toRunnerTurn(
      MECHANIC_SMOKE_GAMES.traceTags("short-term-contract-action-language"),
    );
    state.runner.credits = 5;
    const contractId = moveRunnerCardToGrip(state, 390);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" && action.payload?.cardId === contractId,
    );
    const view = buildMatchPlayerOffer(getPlayerView(state, "runner"));
    const action = view.legalActions.find(
      (entry) =>
        entry.type === "activated_card_ability" && entry.source === contractId,
    )!;
    for (const [locale, text] of [
      ["de", "Bis zu 2 gehostete Credits nehmen"],
      ["en", "Take up to 2 stored credits"],
      ["fr", "Prendre jusqu’à 2 crédits stockés"],
    ] as const) {
      expect(boardCardActionLabel(view, action, undefined, locale)).toBe(text);
      expect(actionButtonLabel(action, undefined, locale)).toBe(text);
    }
  });

  it("uses the German capability texts of the completed expansion cards in menus and action lists", () => {
    let checked = 0;
    for (const card of listPublicCardViews().filter((card) =>
      [5, 8, 28, 121, 122, 125, 129].includes(card.cardDefinitionId),
    )) {
      for (const entry of card.capabilityText ?? []) {
        const id = canonicalCapabilityId(
          card.cardDefinitionId,
          entry.capabilityKey,
        );
        const localized = card.localizations?.de.capabilityText?.find(
          (text) => text.capabilityKey === entry.capabilityKey,
        );
        expect(localized).toBeDefined();
        const action: LegalAction = {
          actionId: `localized:${id}`,
          side: "corp",
          type: "activated_card_ability",
          label: entry.actionLabel,
          source: `card:${card.cardDefinitionId}`,
          timingPoint: "corp_action.main",
          costs: [],
          targetRequirements: [],
          visibility: "public",
          expiresAtStateVersion: 1,
          abilityRef: {
            sourceCardInstanceId: `card:${card.cardDefinitionId}`,
            sourceAbilityId: id,
          },
          payload: { cardImplementationAbilityId: id },
        };
        const original = structuredClone(action);
        expect(actionButtonLabel(action, undefined, "de")).toBe(
          localized!.actionLabel,
        );
        expect(contextualCardActionLabel(action, undefined, "de")).toBe(
          localized!.actionLabel,
        );
        expect(localized!.actionLabel).not.toContain(card.title);
        expect(action).toEqual(original);
        checked++;
      }
    }
    expect(checked).toBe(8);
  });

  it.each([
    [
      14,
      "2 Credits von der Karte nehmen",
      "Take 2 credits from this card",
      "Prendre 2 crédits sur cette carte",
    ],
    [
      1,
      "1 Credit von der Karte nehmen",
      "Take 1 credit from this card",
      "Prendre 1 crédit sur cette carte",
    ],
  ] as const)(
    "shows the offered payout with %i credits on BBS in the card menu and action list",
    (balance, de, en, fr) => {
      let state = MECHANIC_SMOKE_GAMES.assetNodeEffects("bbs-action-menu");
      state = apply(
        state,
        "corp",
        (action) => action.type === "mandatory_draw",
      );
      const bbsId = putCorpRootInRemote(state, 521);
      state = apply(
        state,
        "corp",
        (action) =>
          action.type === "rez_card" && action.payload?.cardId === bbsId,
      );
      state.cardInstances[bbsId]!.counters = { bit: balance };
      const view = buildMatchPlayerOffer(getPlayerView(state, "corp"));
      const action = view.legalActions.find(
        (entry) =>
          entry.type === "activated_card_ability" && entry.source === bbsId,
      )!;
      expect(action.costs).toEqual([{ clicks: 1 }]);
      for (const [locale, text] of [
        ["de", de],
        ["en", en],
        ["fr", fr],
      ] as const) {
        expect(boardCardActionLabel(view, action, undefined, locale)).toBe(
          text,
        );
        expect(actionButtonLabel(action, undefined, locale)).toBe(
          `${locale === "fr" ? "Campagne de chuchotements BBS :" : "BBS Whispering Campaign:"} ${text}`,
        );
      }
    },
  );

  it("names Data Fort Remapping and its run-ending effect without needing a catalog lookup", () => {
    const capabilityId = 4;
    const action: LegalAction = {
      actionId: "remap_action",
      side: "corp",
      type: "activated_card_ability",
      label: "Data Fort Remapping: Run beenden",
      source: "remap_agenda",
      timingPoint: "run.approach_ice",
      costs: [],
      targetRequirements: [],
      visibility: "public",
      expiresAtStateVersion: 5,
      abilityRef: {
        sourceCardInstanceId: "remap_agenda",
        sourceAbilityId: capabilityId,
      },
      payload: {
        cardId: "remap_agenda",
        cardImplementationAbilityId: capabilityId,
      },
    };
    const original = structuredClone(action);
    expect(actionButtonLabel(action, undefined, "de")).toBe("Run beenden");
    expect(actionButtonLabel(action, undefined, "en")).toBe(
      "Data Fort Remapping: End the run",
    );
    expect(actionButtonLabel(action, undefined, "fr")).toBe(
      "Reconfiguration des forts : Mettre fin au piratage",
    );
    expect(contextualCardActionLabel(action, undefined, "en")).toBe(
      "End the run",
    );
    expect(action).toEqual(original);
  });

  it.each([
    [71, "déposer des crédits"],
    [72, "retirer des crédits"],
  ] as const)(
    "uses the French title of Protected Resources for action %i",
    (id, label) => {
      const action = {
        type: "activated_card_ability" as const,
        source: "protected_resources",
        costs: [],
        payload: { cardImplementationAbilityId: id },
      };
      expect(localizedCardCapabilityActionLabel(action, "fr")).toBe(
        `Réserves protégées : ${label}`,
      );
    },
  );

  it("covers every public card with multiple capability authoring labels", () => {
    const multiCapabilityCards = listPublicCardViews().filter(
      (card) => (card.capabilityText?.length ?? 0) > 1,
    );
    const capabilityLabelCount = multiCapabilityCards.reduce(
      (sum, card) => sum + (card.capabilityText?.length ?? 0),
      0,
    );

    expect(multiCapabilityCards.length).toBeGreaterThanOrEqual(
      MINIMUM_MULTI_CAPABILITY_CARD_COUNT,
    );
    expect(capabilityLabelCount).toBeGreaterThanOrEqual(
      MINIMUM_MULTI_CAPABILITY_LABEL_COUNT,
    );

    for (const card of multiCapabilityCards) {
      const sourceLabels = card.capabilityText ?? [];
      for (const entry of sourceLabels) {
        const capabilityId = canonicalCapabilityId(
          card.cardDefinitionId,
          entry.capabilityKey,
        );
        expect(
          CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS.en[capabilityId],
          `${capabilityId} must have an English execution label`,
        ).toBeTruthy();
        expect(
          CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS.fr[capabilityId],
          `${capabilityId} must have a French execution label`,
        ).toBeTruthy();
      }

      const distinctGermanLabels = new Set(
        sourceLabels.map((entry) => entry.actionLabel),
      );
      if (distinctGermanLabels.size < 2) continue;
      for (const locale of ["en", "fr"] as const) {
        const localizedLabels = new Set(
          sourceLabels.map(
            (entry) =>
              CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS[locale][
                canonicalCapabilityId(
                  card.cardDefinitionId,
                  entry.capabilityKey,
                )
              ],
          ),
        );
        expect(
          localizedLabels.size,
          `${card.cardDefinitionId} must keep its distinct ${locale} actions`,
        ).toBe(distinctGermanLabels.size);
      }
    }
  });

  it("renders Broker store and cash-out actions distinctly in every locale", () => {
    const store = brokerAction("store_credits", "Store 3 credits");
    const withdraw = brokerAction(
      "withdraw_credits",
      "Withdraw all stored credits",
    );

    expect(
      [store, withdraw].map((action) => actionButtonLabel(action)),
    ).toEqual(["3 Credits hinterlegen", "Alle hinterlegten Credits nehmen"]);
    expect(
      [store, withdraw].map((action) =>
        contextualCardActionLabel(action, undefined, "de"),
      ),
    ).toEqual(["3 Credits hinterlegen", "Alle hinterlegten Credits nehmen"]);
    expect(
      [store, withdraw].map((action) =>
        actionButtonLabel(action, undefined, "en"),
      ),
    ).toEqual([
      "Broker: place 3 credits on Broker",
      "Broker: take all credits from Broker",
    ]);
    expect(
      [store, withdraw].map((action) =>
        actionButtonLabel(action, undefined, "fr"),
      ),
    ).toEqual([
      "Courtier : placer 3 crédits sur cette carte",
      "Courtier : prendre tous les crédits de cette carte",
    ]);
    expect(
      [store, withdraw].map((action) =>
        contextualCardActionLabel(action, undefined, "en"),
      ),
    ).toEqual(["place 3 credits on Broker", "take all credits from Broker"]);
  });

  it.each([
    {
      cardId: 624,
      de: [
        "Lastregler: +4 Stärke für diese Begegnung",
        "Lastregler: allen Verschleiß eines örtlichen ICE entfernen",
      ],
      en: [
        "Load Regulator: +4 strength for this encounter",
        "Load Regulator: remove all wear from one local ice",
      ],
      fr: [
        "Régulateur de charge : +4 de force pour cette rencontre",
        "Régulateur de charge : retirer tous les marqueurs de tension d’une glace locale",
      ],
      contextual: {
        de: [
          "+4 Stärke für diese Begegnung",
          "allen Verschleiß eines örtlichen ICE entfernen",
        ],
        en: [
          "+4 strength for this encounter",
          "remove all wear from one local ice",
        ],
        fr: [
          "+4 de force pour cette rencontre",
          "retirer tous les marqueurs de tension d’une glace locale",
        ],
      },
    },
    {
      cardId: 651,
      de: ["Erhalte 2 Credits", "Erhalte 4 Credits und beginne einen Run"],
      en: ["Gain 2 credits", "Gain 4 credits and initiate a run"],
      fr: ["Gagner 2 crédits", "Gagner 4 crédits et lancer un piratage"],
    },
    {
      cardId: 679,
      de: ["Ungerezztes ICE exposen", "Bis zu zwei ICE beim Runstart exposen"],
      en: [
        "Expose an unrezzed piece of ice",
        "Expose up to two ice at run start",
      ],
      fr: [
        "Exposer une glace non activée",
        "Exposer jusqu’à deux glaces au début du piratage",
      ],
    },
    {
      cardId: 726,
      de: [
        "Erhalte 2 Credits",
        "Überlastung für +3 Basisstärke beim Aufspürversuch",
      ],
      en: ["Gain 2 credits", "Overload for +3 trace base strength"],
      fr: [
        "Gagner 2 crédits",
        "Surcharger pour +3 à la force de base de la Trace",
      ],
    },
    {
      cardId: 1232,
      de: ["ICE vermessen"],
      en: ["Measure ice"],
      fr: ["Mesurer la glace"],
    },
    {
      cardId: 1244,
      de: ["2 Karten ziehen, 1 Karte abwerfen und 1 Credit erhalten"],
      en: ["Draw 2 cards, discard 1 card and gain 1 credit"],
      fr: ["Piocher 2 cartes, défausser 1 carte et gagner 1 crédit"],
    },
    {
      cardId: 1245,
      de: ["Wirf 1 ICE aus HQ ab, um 3 Credits zu erhalten"],
      en: ["Discard 1 piece of ice from HQ to gain 3 credits"],
      fr: ["Défausser 1 glace du QG pour gagner 3 crédits"],
    },
    {
      cardId: 1183,
      de: ["Basis-Link 2 verwenden", "Link um 1 erhöhen"],
      en: ["Use base link 2", "Increase link by 1"],
      fr: ["Utiliser un Lien de base de 2", "Augmenter le Lien de 1"],
    },
  ])(
    "keeps card $cardId's published capabilities distinct in DE/EN/FR",
    (expected) => {
      const card = listPublicCardViews().find(
        (entry) => entry.cardDefinitionId === expected.cardId,
      );
      if (!card?.capabilityText)
        throw new Error("Missing public capabilities.");
      const actions = card.capabilityText.map((entry): LegalAction => {
        const capabilityId = canonicalCapabilityId(
          card.cardDefinitionId,
          entry.capabilityKey,
        );
        return {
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
      });
      const original = structuredClone(actions);
      expect(
        card.localizations?.de.capabilityText?.map(
          (entry) => entry.actionLabel,
        ),
      ).toEqual(expected.de);
      for (const locale of ["de", "en", "fr"] as const) {
        expect(
          actions.map((action) => actionButtonLabel(action, undefined, locale)),
        ).toEqual(expected[locale]);
        expect(
          actions.map((action) =>
            contextualCardActionLabel(action, undefined, locale),
          ),
        ).toEqual(expected.contextual?.[locale] ?? expected[locale]);
      }
      expect(actions).toEqual(original);
    },
  );

  it("uses only a consistent canonical binding and leaves action identity unchanged", () => {
    const action = brokerAction(
      "store_credits",
      "Broker: 3 Credits auf Broker legen",
    );
    const original = structuredClone(action);

    expect(cardCapabilityIdForAction(action)).toBe(440);
    expect(actionButtonLabel(action, undefined, "en")).toBe(
      "Broker: place 3 credits on Broker",
    );
    expect(action).toEqual(original);

    const mismatched = {
      ...action,
      payload: {
        ...action.payload,
        cardImplementationAbilityId: 441,
      },
    } satisfies LegalAction;
    expect(cardCapabilityIdForAction(mismatched)).toBeNull();
  });
});

function brokerAction(
  capabilityKey: "store_credits" | "withdraw_credits",
  label: string,
): LegalAction {
  const sourceAbilityId = capabilityKey === "store_credits" ? 440 : 441;
  return {
    actionId: `action:${capabilityKey}`,
    side: "runner",
    type: "activated_card_ability",
    label,
    source: "broker_1",
    timingPoint: "runner_action.main",
    costs: [{ clicks: 1 }],
    targetRequirements: [],
    abilityRef: {
      sourceCardInstanceId: "broker_1",
      sourceAbilityId,
    },
    visibility: "public",
    expiresAtStateVersion: 7,
    payload: {
      cardId: "broker_1",
      cardImplementationAbility: "activated",
      cardImplementationAbilityKey: capabilityKey,
      cardImplementationAbilityId: sourceAbilityId,
    },
  };
}
