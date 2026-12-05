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

describe("Maintenance Window action languages", () => {
  it.each(capabilities)(
    "localizes $card.title / $entry.capabilityKey in the action list and card menu",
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
        expect(actionButtonLabel(action, undefined, locale)).toBe(text);
        const withoutSource = text.replace(/^[^:]+:\s*/u, "");
        expect(contextualCardActionLabel(action, undefined, locale)).toBe(
          locale === "de"
            ? withoutSource.replace(/\bArchives\b/gu, "Archive")
            : withoutSource,
        );
      }
      expect(action).toEqual(original);
    },
  );

  it("uses the UI language for Priority Relay's real engine offer without changing it", () => {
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
    if (!action)
      throw new Error("Priority Relay's credit action was not offered");
    const original = structuredClone(view);
    for (const [locale, list, menu] of [
      ["de", "Vorrangrelais: Erhalte 2 Credits", "Erhalte 2 Credits"],
      ["en", "Priority Relay: Gain 2 credits", "Gain 2 credits"],
      ["fr", "Priority Relay : Gagner 2 crédits", "Gagner 2 crédits"],
    ] as const) {
      expect(actionButtonLabel(action, undefined, locale)).toBe(list);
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
      expect(label).toBe(
        `${CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS[locale][765]} (Codecracker → Raptor)`,
      );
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
      expect(hostedLabel).toContain(host.title);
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
      const server = "HQ";
      const expected = `${CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS[locale][783]} (${server})`;
      expect(actionButtonLabel(base, undefined, locale)).toBe(expected);
      expect(contextualCardActionLabel(base, undefined, locale)).toBe(expected);
      const rd = { ...base, payload: { ...base.payload, serverId: "rd" } };
      expect(contextualCardActionLabel(rd, undefined, locale)).not.toBe(
        expected,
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
