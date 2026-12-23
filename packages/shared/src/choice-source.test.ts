import { describe, expect, it } from "vitest";
import {
  CHOICE_SOURCE_KINDS,
  choiceSourceKind,
  isChoiceSource,
  isChoiceSourceOf,
} from "./choice-source";

describe("choice source", () => {
  it("reads every kind back exactly, with and without bindings", () => {
    expect(new Set(CHOICE_SOURCE_KINDS).size).toBe(CHOICE_SOURCE_KINDS.length);
    for (const kind of CHOICE_SOURCE_KINDS) {
      expect(kind).not.toContain(":");
      expect(choiceSourceKind(kind)).toBe(kind);
      expect(choiceSourceKind(`${kind}:card_1:7`)).toBe(kind);
    }
  });

  it("accepts only the named kinds", () => {
    expect(isChoiceSourceOf("trace:3", "trace")).toBe(true);
    expect(isChoiceSourceOf("trace_base_link:3", "trace")).toBe(false);
    expect(isChoiceSourceOf("discard_phase", "trace", "discard_phase")).toBe(
      true,
    );
    expect(isChoiceSourceOf("unknown:3", "trace")).toBe(false);
    expect(isChoiceSourceOf(undefined, "trace")).toBe(false);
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
});
