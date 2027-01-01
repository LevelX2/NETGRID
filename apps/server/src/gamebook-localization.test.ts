import { describe, expect, it } from "vitest";
import {
  gamebookDownloadFilename,
  gamebookMessages,
  normalizeGamebookLocale,
} from "./gamebook-localization";

describe("gamebook localization contract", () => {
  it.each(["de", "en", "fr"] as const)(
    "accepts the supported locale %s",
    (locale) => {
      expect(normalizeGamebookLocale(locale)).toBe(locale);
    },
  );

  it.each([undefined, null, "", "es", "EN"])(
    "falls back to English for unsupported locale %s",
    (locale) => {
      const fallback = normalizeGamebookLocale(locale);
      expect(fallback).toBe("en");
      expect(gamebookMessages(fallback).title).toBe("Gamebook");
    },
  );

  it("uses a language-marked, locale-neutral download filename", () => {
    expect(gamebookDownloadFilename("match_123", "fr")).toBe(
      "netgrid-gamebook-fr-match_123.md",
    );
  });

  it.each([
    {
      locale: "de" as const,
      title: "Spielprotokoll",
      setup: "Spielvorbereitung",
      draw: "zieht eine Karte",
      drawVerb: "zieht",
      advance: "1 Fortschrittsmarker",
      multipleAdvance: "2 Fortschrittsmarker",
      runnerEffect: "Runner erhält 2 Credits",
      corpEffect: "Korp erhält 3 Credits",
    },
    {
      locale: "en" as const,
      title: "Gamebook",
      setup: "Game setup",
      draw: "draws a card",
      drawVerb: "draws",
      advance: "1 advancement counter",
      multipleAdvance: "2 advancement counters",
      runnerEffect: "Runner gains 2 credits",
      corpEffect: "Corp gains 3 credits",
    },
    {
      locale: "fr" as const,
      title: "Livre de jeu",
      setup: "Préparation de la partie",
      draw: "pioche une carte",
      drawVerb: "pioche",
      advance: "1 pion d'avancement",
      multipleAdvance: "2 pions d'avancement",
      runnerEffect: "Le Runner gagne 2 crédits",
      corpEffect: "La Corp gagne 3 crédits",
    },
  ])("provides complete dynamic copy for $locale", (expected) => {
    const messages = gamebookMessages(expected.locale);

    expect(messages.title).toBe(expected.title);
    expect(messages.setupHeading).toBe(expected.setup);
    expect(messages.draws("", [])).toContain(expected.draw);
    const draw = messages.draws("", ["Prism Gate", "Relay"]);
    expect(draw).toContain(expected.drawVerb);
    expect(draw).toContain("Prism Gate");
    expect(draw).toContain("Relay");
    expect(messages.advances("", 1, messages.unknownCard)).toContain(
      expected.advance,
    );
    const advance = messages.advances("", 2, "Prism Gate");
    expect(advance).toContain(expected.multipleAdvance);
    expect(advance).toContain("Prism Gate");
    expect(messages.gainsCredits("runner", 2)).toContain(expected.runnerEffect);
    expect(messages.gainsCredits("corp", 3)).toContain(expected.corpEffect);
    expect(messages.resultReason("agenda_points")).not.toBe("");
    expect(messages.resultReason("unknown")).not.toBe(
      messages.resultReason("draw"),
    );
    expect(messages.unknownEvent("", "custom_event")).toContain("custom_event");
  });
});
