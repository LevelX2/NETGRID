import { getPlayerView } from "@netgrid/engine";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { angelGibsonFixture } from "../../../tests/cards/discard-price-hq-inspection/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRunnerHandCard } from "../../../tests/cards/electronic-interference/fixture";
import * as catalogue from "../../../tests/maintenance-window/spare-parts-catalogue/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { accessibleCreditText } from "../test-utils/markup";
import de from "../messages/de.json";

function titles(
  events: PublicGameEvent[],
  side: Side = "runner",
  mode: "simple" | "full" = "full",
) {
  const html = renderToStaticMarkup(
    <IntlProvider
      locale="de"
      messages={de}
      timeZone="UTC"
      onError={(e) => {
        throw e;
      }}
    >
      <ChroniclePanel
        events={events}
        turnContextEvents={events}
        side={side}
        cardDetailsById={{}}
        cardPresentationsById={{
          1266: { title: "Angel Gibson" },
          1270: { title: "Thane Kent" },
          1247: { title: "Ersatzteilkatalog" },
          351: { title: "R&D Interface" },
        }}
        displayMode="text-card"
        detailMode={mode}
        cardLanguage="de"
        onFocusCard={() => {}}
      />
    </IntlProvider>,
  );
  return [...html.matchAll(/<strong>([\s\S]*?)<\/strong>/g)].map((m) =>
    accessibleCreditText(m[1]!),
  );
}

function finished(side: Side = "runner") {
  const started = catalogue.play(catalogue.fixture(5));
  const offered = catalogue.choose(started, ["card_found"]);
  const done = catalogue.choose(offered, [
    catalogue.installOption(offered, "found"),
  ]);
  return getPlayerView(done, side).publicEvents.slice(-3);
}

it("keeps the original search payment single when its opening also carries an independent effect", () => {
  const events = structuredClone(finished());
  const before = titles(events);
  events[0]!.publicPayload.resolvedEffects = [
    {
      effectId: 99,
      kind: "gain_credits",
      visibility: "public",
      side: "corp",
      amount: 2,
    },
  ];
  events[0]!.publicPayload.creditChanges!.push({
    side: "corp",
    before: 4,
    after: 6,
  });
  const after = titles(events);
  expect(after.join(" ").match(/\b2 Credits\b/g)).toHaveLength(1);
  expect(after.some((title) => title.includes("installiert"))).toBe(true);
  expect(
    after.join(" ").match(/\b1 Credit\b/g)?.length ?? 0,
    JSON.stringify({ before, after }),
  ).toBe(before.join(" ").match(/\b1 Credit\b/g)?.length ?? 0);
});

it("keeps an independent pool payment and net credit change without narrating the replaced action", () => {
  const events = structuredClone(finished());
  const progress = events[1]!.publicPayload;
  progress.normalCreditsSpent = 2;
  progress.creditChanges = [
    { side: "runner", before: 4, after: 2 },
    { side: "corp", before: 4, after: 7 },
  ];
  const grouped = titles(events);
  expect(grouped).toHaveLength(2);
  const supplemental = grouped.find((title) => title.includes("Creditpool"))!;
  expect(supplemental).toMatch(/Creditpool bezahlt: 2 Credits/);
  expect(supplemental).toMatch(/3 Credits erhalten/);
  expect(supplemental).not.toMatch(
    /2 Credits verloren|vorgezeigt|auf die Hand genommen|gemischt/u,
  );
  const completed = grouped.find((title) => title.includes("installiert"))!;
  expect(completed).toMatch(/1 Credit.*4 Credits/u);
});

it("keeps the completed installation narration when the final step also carries an independent effect", () => {
  const events = structuredClone(finished());
  events[2]!.publicPayload.resolvedEffects = [
    {
      effectId: 99,
      kind: "gain_credits",
      visibility: "public",
      side: "corp",
      amount: 2,
    },
  ];
  const result = titles(events);
  expect(result.join(" "), JSON.stringify(result)).toContain("installiert");
  expect(result.join(" "), JSON.stringify(result)).toContain("4 Credits");
  expect(result.join(" "), JSON.stringify(result)).toContain("2 Credits");
});

it("keeps the HQ receipt when the same ability event also carries an independent effect", () => {
  const f = angelGibsonFixture({ targetCards: [] });
  addRunnerHandCard(f.before, "review-thane", 1270);
  const completed = apply(
    f.before,
    "runner",
    (action) =>
      action.payload?.runnerDiscardPriceInspectionTarget === "review-thane",
  );
  const events = getPlayerView(completed, "runner").publicEvents.slice(-1);
  const before = titles(events);
  expect(before.join(" ")).toContain("Thane Kent");
  events[0]!.publicPayload.resolvedEffects = [
    {
      effectId: 99,
      kind: "gain_credits",
      visibility: "public",
      side: "corp",
      amount: 2,
    },
  ];
  const after = titles(events);
  expect(after.join(" "), JSON.stringify({ before, after })).toContain(
    "Thane Kent",
  );
  expect(after.join(" "), JSON.stringify({ before, after })).toContain(
    "keine HQ-Karten",
  );
});

it.each([
  ["runner", "simple"],
  ["runner", "full"],
  ["corp", "simple"],
  ["corp", "full"],
] as const)(
  "preserves an independent public bug counter receipt (%s, %s)",
  (side, mode) => {
    const events = structuredClone(finished(side));
    events[1]!.publicPayload.counterMutations = [
      {
        schemaVersion: "public-counter-mutation-v1",
        operation: "add",
        counterType: "bug",
        scope: { kind: "server", serverId: "hq" },
        before: 0,
        amount: 2,
        after: 2,
      },
    ];
    const individual = titles([events[1]!], side, mode);
    expect(individual.join(" ")).toMatch(/2 Bugmarker.*HQ/u);
    const grouped = titles(events, side, mode);
    const receipts = grouped.filter((title) => /2 Bugmarker.*HQ/u.test(title));
    expect(receipts).toHaveLength(1);
    expect(receipts[0]).not.toMatch(/vorgezeigt|auf die Hand genommen/u);
    expect(grouped).toHaveLength(2);
    expect(
      grouped.filter((title) => title.includes("installiert")),
    ).toHaveLength(1);
    expect(grouped.join(" ")).toContain("4 Credits");
  },
);

it("retains a rendered supplemental outcome without needing a projection field entry", () => {
  const events = structuredClone(finished());
  Object.assign(events[1]!.publicPayload, {
    cardDefinitionId: 1247,
    runnerLastCorpScorePayout: true,
    runnerLastCorpScoredPoints: 1,
    runnerLastCorpScorePayoutCredits: 3,
  });
  const grouped = titles(events);
  expect(
    grouped.filter((title) => title.includes("Erhaltene Credits")),
  ).toHaveLength(1);
  expect(grouped.join(" ")).toMatch(/Erhaltene Credits:\s*3/u);
  expect(grouped.filter((title) => title.includes("installiert"))).toHaveLength(
    1,
  );
});
