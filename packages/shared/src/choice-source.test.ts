import { describe, expect, it } from "vitest";
import {
  CHOICE_SOURCE_KINDS,
  choiceSource,
  choiceSourceKind,
  isChoiceSource,
} from "./choice-source";

describe("choice source", () => {
  it("reads every kind back exactly, with and without bindings", () => {
    expect(new Set(CHOICE_SOURCE_KINDS).size).toBe(CHOICE_SOURCE_KINDS.length);
    for (const kind of CHOICE_SOURCE_KINDS) {
      expect(kind).not.toContain(":");
      expect(choiceSourceKind(choiceSource(kind))).toBe(kind);
      expect(choiceSourceKind(choiceSource(kind, "card_1", 7))).toBe(kind);
    }
  });

  it("separates kinds that share a prefix", () => {
    expect(choiceSourceKind("p3_36.expose_installed_cards:a")).toBe(
      "p3_36.expose_installed_cards",
    );
    expect(choiceSourceKind("p3_36.expose_installed_cards_review:a")).toBe(
      "p3_36.expose_installed_cards_review",
    );
    expect(isChoiceSource("p3_36.expose_installed_cards_later:a")).toBe(false);
    expect(isChoiceSource("")).toBe(false);
  });

  it("keeps the wire format used by StateHash and replays", () => {
    expect(choiceSource("trace", 3, "corp_payment")).toBe(
      "trace:3:corp_payment",
    );
    expect(choiceSource("discard_phase")).toBe("discard_phase");
  });
});
