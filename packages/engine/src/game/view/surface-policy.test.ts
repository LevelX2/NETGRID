import { describe, expect, it } from "vitest";
import {
  sanitizeChoiceViewForSurface,
  sanitizeEventPayloadForSurface,
  sanitizeForSurface,
  sanitizePayloadForSurface,
} from "./surface-policy";

describe("surface policy", () => {
  it("allows actor-private choice metadata on actor-private surfaces", () => {
    expect(
      sanitizeForSurface(
        {
          hiddenHqCardIds: "corp_card_1,corp_card_2",
          actorPrivateLabel: "Archer",
        },
        "actor_private",
      ),
    ).toEqual({
      hiddenHqCardIds: "corp_card_1,corp_card_2",
      actorPrivateLabel: "Archer",
    });
  });

  it.each(["opponent_view", "public_event", "replay_public"] as const)(
    "rejects hidden card lists on %s surfaces",
    (surfaceKind) => {
      expect(() =>
        sanitizeForSurface({ hiddenHqCardIds: "corp_card_1" }, surfaceKind),
      ).toThrow(/hidden card data/);
    },
  );

  it.each(["opponent_view", "public_event", "replay_public"] as const)(
    "rejects actor-private labels on %s surfaces",
    (surfaceKind) => {
      expect(() =>
        sanitizeForSurface({ actorPrivateLabel: "Archer" }, surfaceKind),
      ).toThrow(/actor-private labels/);
    },
  );

  it("allows developer trace to keep diagnostic primitive fields", () => {
    expect(
      sanitizeForSurface(
        {
          hiddenHqCardIds: "corp_card_1",
          actorPrivateLabel: "Archer",
          step: "select_hq_cards",
        },
        "developer_trace",
      ),
    ).toEqual({
      hiddenHqCardIds: "corp_card_1",
      actorPrivateLabel: "Archer",
      step: "select_hq_cards",
    });
  });

  it("allows event payload arrays while enforcing hidden key policy", () => {
    expect(
      sanitizeEventPayloadForSurface(
        {
          knownHqDefinitionIds: ["agenda_def"],
          knownHqCardCount: 1,
        },
        "public_event",
      ),
    ).toEqual({
      knownHqDefinitionIds: ["agenda_def"],
      knownHqCardCount: 1,
    });
    expect(() =>
      sanitizeEventPayloadForSurface(
        { hqCardIds: ["secret_card"] },
        "public_event",
      ),
    ).toThrow(/hidden card data/i);
  });

  it.each(["public_event", "replay_public"] as const)(
    "checks nested fields on %s while allowing public labels",
    (surfaceKind) => {
      const visible = { resolvedEffects: [{ label: "Public effect" }] };
      expect(sanitizeEventPayloadForSurface(visible, surfaceKind)).toEqual(visible);
      expect(() =>
        sanitizeEventPayloadForSurface(
          { resolvedEffects: [{ targets: { hiddenHqCardIds: ["hidden"] } }] },
          surfaceKind,
        ),
      ).toThrow(/hidden card data/);
      expect(() =>
        sanitizeEventPayloadForSurface(
          { resolvedEffects: [{ actorPrivateLabel: "Private effect" }] },
          surfaceKind,
        ),
      ).toThrow(/actor-private labels/);
    },
  );

  it("applies payload-family specific primitive contracts", () => {
    expect(
      sanitizePayloadForSurface(
        {
          revealedCount: 1,
          publicRevealDefinitionIds: "2521798093",
        },
        { surface: "public_event", family: "scored_agenda_sequence" },
      ),
    ).toEqual({
      revealedCount: 1,
      publicRevealDefinitionIds: "2521798093",
    });

    expect(() =>
      sanitizePayloadForSurface(
        {
          publicRevealDefinitionIds: ["ice_wall"],
        },
        { surface: "public_event", family: "scored_agenda_sequence" },
      ),
    ).toThrow(/unsupported value/);

    expect(
      sanitizePayloadForSurface(
        {
          knownHqDefinitionIds: ["agenda_def"],
          label: "Access",
        },
        { surface: "public_event", family: "access_event" },
      ),
    ).toEqual({
      knownHqDefinitionIds: ["agenda_def"],
      label: "Access",
    });

    expect(
      sanitizePayloadForSurface(
        {
          sourceDefinitionId: 127,
          targetServerId: "r1",
          removedCardCount: 2,
          replacementCardCount: 2,
        },
        { surface: "public_event", family: "run_window_sequence" },
      ),
    ).toEqual({
      sourceDefinitionId: 127,
      targetServerId: "r1",
      removedCardCount: 2,
      replacementCardCount: 2,
    });

    expect(() =>
      sanitizePayloadForSurface(
        {
          replacementCardIds: ["secret_card"],
        },
        { surface: "public_event", family: "run_window_sequence" },
      ),
    ).toThrow(/unsupported value/i);

    expect(() =>
      sanitizePayloadForSurface(
        {
          replacementCardIds: "secret_card",
        },
        { surface: "public_event", family: "run_window_sequence" },
      ),
    ).toThrow(/hidden card data/i);

    expect(
      sanitizePayloadForSurface(
        {
          hiddenHqCardIds: "corp_card_1",
          actorPrivateLabel: "debug",
        },
        { surface: "developer_trace", family: "developer_trace" },
      ),
    ).toEqual({
      hiddenHqCardIds: "corp_card_1",
      actorPrivateLabel: "debug",
    });
  });

  it.each([NaN, Infinity, -Infinity])(
    "rejects non-serializable number %s on primitive public and replay surfaces",
    (invalidNumber) => {
      for (const policy of [
        { surface: "public_event", family: "scored_agenda_sequence" },
        { surface: "public_event", family: "public_reveal" },
        { surface: "replay_public", family: "replay_public" },
      ] as const) {
        expect(() =>
          sanitizePayloadForSurface({ amount: invalidNumber }, policy),
        ).toThrow("runtime_non_serializable_surface_number");
      }
    },
  );

  it("keeps finite decimal values allowed by primitive surface contracts", () => {
    expect(
      sanitizePayloadForSurface(
        { ratio: 0.5 },
        { surface: "public_event", family: "public_reveal" },
      ),
    ).toEqual({ ratio: 0.5 });
  });

  it("rejects actor-private choice labels on public-like choice surfaces", () => {
    const choice = {
      choiceId: "choice_1",
      side: "corp",
      source: "setup.mulligan",
      prompt: "Test",
      kind: "select_option",
      options: [{ id: "secret", label: "Secret HQ card" }],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: 1,
      visibility: "hidden_info_barrier",
    } as NonNullable<import("@netgrid/shared").PlayerView["pendingChoice"]>;

    expect(() => sanitizeChoiceViewForSurface(choice, "opponent_view")).toThrow(
      /actor-private labels/i,
    );
    expect(sanitizeChoiceViewForSurface(choice, "actor_private")).toEqual(
      choice,
    );
  });
});
