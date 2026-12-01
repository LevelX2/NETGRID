import { describe, expect, it } from "vitest";
import {
  buildMatchPlayerOffer,
  CARD_DEFINITIONS_BY_ID,
  createGameAfterSetup,
  getPlayerView,
  hashState,
} from "../../index";
import {
  choiceRequest,
  putCorpIceOnServer,
} from "../../test-fixtures/mechanic-smoke-fixtures";

describe("choice references to cards already known to the actor", () => {
  it.each(["corp", "runner"] as const)(
    "keeps %s private hand identities bound through plain and compound option values",
    (side) => {
      for (const reference of ["value", "source", "target"] as const) {
        const state = createGameAfterSetup({
          seed: `choice-visible-${side}-${reference}`,
        });
        const cardId =
          side === "corp" ? state.corp.hq[0]! : state.runner.grip[0]!;
        const definitionId = state.cardInstances[cardId]!.definitionId;
        state.pendingChoice = {
          ...choiceRequest(state, side),
          presentationKey: "generic_select_cards",
          kind: "select_cards",
          options: [
            {
              id: "named_option",
              label: "original printed title",
              value: reference === "value" ? cardId : "compound_choice",
              ...(reference === "source"
                ? { metadata: { sourceCardInstanceId: cardId } }
                : {}),
              ...(reference === "target"
                ? {
                    metadata: {
                      targetCardInstanceId: cardId,
                      targetDefinitionId: definitionId,
                    },
                  }
                : {}),
            },
          ],
        };
        const before = hashState(state);
        const native = getPlayerView(state, side);
        expect(native.pendingChoice!.options[0]!.card).toMatchObject({
          instanceId: cardId,
          definitionId,
          known: true,
        });
        expect(
          buildMatchPlayerOffer(native).pendingChoice!.options[0]!.card,
        ).toEqual(native.pendingChoice!.options[0]!.card);
        expect(
          getPlayerView(state, side === "corp" ? "runner" : "corp")
            .pendingChoice,
        ).toBeUndefined();
        expect(hashState(state)).toBe(before);
        expect(JSON.stringify(native.publicEvents)).not.toContain(cardId);
      }
    },
  );

  it.each(["own_deck", "opponent_hand", "unknown_ice"] as const)(
    "does not turn a %s reference into a known card",
    (zone) => {
      const state = createGameAfterSetup({ seed: `choice-hidden-${zone}` });
      const side = zone === "own_deck" ? "corp" : "runner";
      const cardId =
        zone === "own_deck"
          ? state.corp.rd[0]!
          : zone === "opponent_hand"
            ? state.corp.hq[0]!
            : putCorpIceOnServer(
                state,
                "hq",
                Object.values(state.cardInstances).find(
                  (card) =>
                    card.owner === "corp" &&
                    CARD_DEFINITIONS_BY_ID[card.definitionId]!.type === "ice",
                )!.definitionId,
              );
      if (zone === "unknown_ice")
        Object.assign(state.cardInstances[cardId]!, {
          faceup: false,
          rezzed: false,
        });
      state.pendingChoice = {
        ...choiceRequest(state, side),
        presentationKey: "generic_select_cards",
        kind: "select_cards",
        options: [
          {
            id: "target",
            label: "Unknown target",
            value: cardId,
            metadata: {
              targetCardInstanceId: cardId,
              targetDefinitionId: state.cardInstances[cardId]!.definitionId,
            },
          },
        ],
      };
      const view = getPlayerView(state, side);
      expect(view.pendingChoice!.options[0]!.card).toBeUndefined();
      expect(
        buildMatchPlayerOffer(view).pendingChoice!.options[0]!.card,
      ).toBeUndefined();
    },
  );

  it("rejects conflicting definition facts for an explicit visible target", () => {
    const state = createGameAfterSetup({
      seed: "choice-conflicting-reference",
    });
    const target = state.corp.hq[0]!;
    state.pendingChoice = {
      ...choiceRequest(state, "corp"),
      options: [
        {
          id: "target",
          label: "Wrong title",
          value: target,
          metadata: { targetCardInstanceId: target, targetDefinitionId: 684 },
        },
      ],
    };
    expect(() => getPlayerView(state, "corp")).toThrow(
      "CHOICE_VIEW_TARGET_DEFINITION_MISMATCH",
    );
  });
});
