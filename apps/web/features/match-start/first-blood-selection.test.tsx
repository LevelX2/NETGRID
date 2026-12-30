import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import type { DeckFormatReport } from "@netgrid/decks";
import {
  deckFingerprint,
  deckStrategyProfileFingerprint,
} from "../decks/deck-table-model";
import { standardDeckPlans } from "../decks/standard-deck-plans.generated";
import { randomStandardSnapshotForSlot } from "../decks/deck-slot-selection";
import { AdviceText, DeckAdvice, loadAdvice } from "./DeckAdvice";
import {
  adviceSelections,
  type AdviceContext,
  type AdviceResult,
} from "./first-blood-selection";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { standardDeckName } from "../../i18n/standard-deck-names";

const messages = { de, en, fr };
const fixer = "standard_runner_trq14_a5_2",
  express = "standard_corp_express_shutdown";
const formatReports = [
  { rulesFormatId: "unlimited", playable: true, aiPlayable: true },
] as DeckFormatReport[];
function snapshot(id: string) {
  return {
    sourceDeckId: id,
    deckSnapshotId: "standard_" + id + "_1.0.0",
    standardDeckVersion: "1.0.0",
    name: id,
    formatReports,
  };
}
function slot(id: string) {
  return {
    source: "snapshot" as const,
    selectedSnapshotId: snapshot(id).deckSnapshotId,
    selectedLocalDeckId: "",
  };
}
function setup(): AdviceContext {
  const primary = { runner: slot(fixer), corp: slot(express) };
  return {
    playMode: "human_vs_ai",
    matchFormat: "rules_match",
    aiDeckPolicy: "selected",
    humanSide: "corp",
    primary,
    secondary: structuredClone(primary),
    snapshots: { runner: [snapshot(fixer)], corp: [snapshot(express)] },
    localDecks: [],
    savedFingerprints: {},
    corpAiVariant: "oldboy",
    rules: {
      format: "unlimited",
      traceRules: "modern_open",
      pool: "originalset_proteus",
      agendaPointsToWin: 7,
    },
  };
}
describe("visible First Blood selections", () => {
  it("hides the same standard list chosen by seed and never queries a human or server policy", () => {
    const input = setup();
    expect(adviceSelections(input)).toHaveLength(1);
    expect(
      randomStandardSnapshotForSlot({
        snapshots: input.snapshots.runner,
        seed: "same",
        slotKey: "participant_a:runner",
      })?.sourceDeckId,
    ).toBe(fixer);
    input.primary.runner.source = "random_standard";
    expect(adviceSelections(input)).toEqual([]);
    expect(renderToStaticMarkup(<DeckAdvice {...input} />)).toBe("");
    for (const aiDeckPolicy of ["fixed", "seeded_random"] as const)
      expect(adviceSelections({ ...setup(), aiDeckPolicy })).toEqual([]);
    expect(
      adviceSelections({ ...setup(), playMode: "human_vs_human" }),
    ).toEqual([]);
  });
  it("keeps technical playability separate from strategic advice", () => {
    const input = setup();
    input.snapshots.runner[0]!.formatReports = [
      { ...formatReports[0]!, aiPlayable: false },
    ];
    expect(adviceSelections(input)).toEqual([]);
  });
  it("tracks human seat, fixed repeat, swapped pairs and variant without borrowing a slot", () => {
    const input = setup();
    input.humanSide = "runner";
    input.corpAiVariant = "maestro";
    expect(adviceSelections(input).map((a) => a.request.variant)).toEqual([
      "maestro",
    ]);
    input.humanSide = "random";
    expect(adviceSelections(input).map((a) => a.conditional)).toEqual([
      true,
      true,
    ]);
    input.secondary.corp.source = "random_standard";
    input.matchFormat = "fixed_pairing_repeat";
    input.humanSide = "runner";
    expect(adviceSelections(input)).toEqual([]);
    input.matchFormat = "two_game_side_swap";
    expect(adviceSelections(input).map((a) => a.request.side)).toEqual([
      "runner",
    ]);
    input.playMode = "ai_vs_ai";
    expect(
      adviceSelections(input).map((a) => [a.pair, a.request.side]),
    ).toEqual([
      ["A", "runner"],
      ["A", "corp"],
      ["B", "runner"],
    ]);
    input.aiDeckPolicy = "same_as_participant_a";
    expect(adviceSelections(input)).toHaveLength(2);
  });
  it("only sends the saved personal list and resets on the same ID with changed quantities", () => {
    const input = setup();
    const deck = {
      deckId: "mine",
      deckVersion: "1",
      name: "Mine",
      notes: "secret notes",
      side: "runner" as const,
      identityCardId: 587,
      cardPoolSnapshotId: "s",
      formatProfileId: "unlimited",
      cards: [{ cardId: 166, quantity: 12 }],
      createdAt: "now",
      updatedAt: "now",
      formatReports,
    };
    input.localDecks = [deck];
    input.primary.runner = {
      source: "local",
      selectedSnapshotId: "",
      selectedLocalDeckId: "mine",
    };
    expect(adviceSelections(input)).toEqual([]);
    input.savedFingerprints = { mine: deckFingerprint(deck) };
    const before = adviceSelections(input)[0]!;
    const key = deckStrategyProfileFingerprint(deck);
    expect(
      deckStrategyProfileFingerprint({ ...deck, deckVersion: "2" }),
    ).not.toBe(key);
    expect(
      deckStrategyProfileFingerprint({
        ...deck,
        cards: [{ cardId: 166, quantity: 12.5 }],
      }),
    ).not.toBe(key);
    expect(before.body).not.toContain("secret notes");
    expect(before.body).not.toContain(express);
    deck.cards[0]!.quantity = 11;
    expect(adviceSelections(input)).toEqual([]);
    input.savedFingerprints = { mine: deckFingerprint(deck) };
    expect(adviceSelections(input)[0]!.key).not.toBe(before.key);
  });
  it("drops late results even if the request completes after abort", async () => {
    const signal = new AbortController();
    const show = vi.fn();
    const sent = loadAdvice("{}", signal.signal, show, async () =>
      Response.json({ status: "ready", warnings: [] }),
    );
    signal.abort();
    await sent;
    expect(show).not.toHaveBeenCalled();
    await loadAdvice(
      "{}",
      new AbortController().signal,
      show,
      async () => new Response(null, { status: 500 }),
    );
    expect(show).toHaveBeenCalledWith({ status: "unavailable" });
  });
  it.each(["de", "en", "fr"] as const)(
    "explains the four support levels without blocking play and keeps mixed routes in %s",
    (locale) => {
      const context = setup();
      const render = (result: AdviceResult, selected = context) =>
        renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="Europe/Berlin"
          >
            <AdviceText
              selection={adviceSelections(selected)[0]!}
              result={result}
            />
          </IntlProvider>,
        );
      const text = messages[locale].Decks;
      const runner = {
        status: "ready",
        plan: standardDeckPlans[fixer]!,
        support: [
          {
            goal: "bad_publicity" as const,
            method: "runner_direct_publicity" as const,
            level: "unverified" as const,
          },
        ],
        warnings: [],
      } satisfies AdviceResult;
      const alpha = "standard_runner_trq14_a5_1";
      const reference = setup();
      reference.primary.runner = slot(alpha);
      reference.snapshots.runner = [
        { ...snapshot(alpha), name: standardDeckName(alpha, locale) },
      ];
      const direct = render(
        {
          ...runner,
          plan: standardDeckPlans[alpha]!,
          support: [
            {
              ...runner.support[0]!,
              level: "unverified",
              scope: "immediateHit",
            },
          ],
        },
        reference,
      );
      expect(direct).toContain(text.advice.unverified);
      expect(direct).toContain(text.advice.technical);
      expect(direct).toContain("<details><summary>");
      expect(direct.split("</summary>")[0]).toContain(text.advice.unverified);
      expect(direct).toContain(text.advice.immediateHitUnknown);
      expect(direct).toContain(text.advice.immediateHit);
      expect(direct).toContain(text.advice.immediateHitScope);
      expect(direct).toContain(`<summary>${text.advice.evidence}</summary>`);
      expect(direct).not.toContain(text.advice.partial);
      expect(direct).toContain(standardDeckName(alpha, locale));
      expect(direct).not.toContain(text.advice.missedHit);
      expect(direct).not.toContain("disabled");
      const unknown = render(runner);
      expect(unknown).toContain(text.advice.unverified);
      expect(unknown).toContain(text.advice.publicityUnknown);
      expect(unknown).not.toContain(text.advice.immediateHit);
      expect(unknown).not.toContain("Faked Hit");
      const unavailable = render({ status: "unavailable" });
      expect(unavailable).toContain(text.advice.unavailable);
      expect(unavailable).not.toContain(text.advice.technical);
      expect(unavailable).not.toContain("data-support");
      expect(render({ ...runner, support: [] })).toContain(
        text.purpose.plan.open,
      );
      const hit = render({
        ...runner,
        warnings: [
          {
            method: "runner_direct_publicity",
            reason: "missedHit",
            secondary: false,
          },
        ],
      });
      expect(hit).toContain(text.advice.missedHit);
      expect(hit).not.toContain("disabled");
      context.humanSide = "runner";
      const warning = {
        method: "corp_tag_and_bag",
        reason: "finish",
        secondary: false,
      } as const;
      const result = {
        status: "ready" as const,
        plan: standardDeckPlans[express]!,
        support: [
          {
            method: "corp_agenda_scoring",
            goal: "agenda_points",
            level: "supported",
          },
          {
            method: "corp_tag_and_bag",
            goal: "flatline",
            level: "unsupported",
          },
        ],
        warnings: [warning],
      } satisfies AdviceResult;
      const markup = render(result);
      expect(markup).toContain(standardDeckName(express, locale));
      expect(markup).not.toContain(express);
      expect(render({ status: "unavailable" })).toContain(
        standardDeckName(express, locale),
      );
      expect(markup).toContain(text.advice.supported);
      expect(markup).toContain(text.advice.supportedExplanation);
      expect(markup).toContain(text.advice.unsupported);
      expect(markup).toContain(text.advice.blocked);
      expect(markup).toContain(text.advice.finish);
      const limited = render({
        ...result,
        support: [{ ...result.support[1]!, level: "partial" }],
      });
      expect(limited).toContain(text.advice.partial);
      expect(limited).toContain(text.advice.limited);
      expect(limited).toContain(text.advice.finish);
      expect(limited).not.toContain("disabled");
      expect(markup).not.toContain("disabled");
      expect(markup).toContain(text.purpose.plan.goals.agenda_points);
      expect(markup).toContain(text.purpose.plan.goals.flatline);
      expect(markup.split("</details>").at(-1)).toContain(text.advice.finish);
      const secondary = render({ ...result, warnings: [{ ...warning, secondary: true }] });
      expect(secondary.split("</details>").at(-1)).toContain(text.advice.secondary);
      expect(secondary.split("</details>").at(-1)).toContain(text.advice.finish);
    },
  );
});
