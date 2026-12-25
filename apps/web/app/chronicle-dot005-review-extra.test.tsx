import { getPlayerView } from "@netgrid/engine";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixtureInstalled,
  interfaceUpgrade,
} from "../../../tests/cards/interface-upgrade/fixture";
import { paid as prepareInsiderTrading } from "../../../tests/chrysalid-matrix/insider-trading/fixture";
import * as catalogue from "../../../tests/maintenance-window/spare-parts-catalogue/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { accessibleCreditText } from "../test-utils/markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { createTranslator } from "use-intl/core";
const locales = { de, en, fr };
const catalogueTitles = {
  de: "Ersatzteilkatalog",
  en: "Spare Parts Catalogue",
  fr: "Catalogue de pièces détachées",
} as const;
const insiderTitles = {
  de: "Insiderhandel",
  en: "Insider Trading",
  fr: "Délit d’initié",
} as const;
let insider: ReturnType<typeof prepareInsiderTrading> | undefined;
const insiderTrading = () => (insider ??= prepareInsiderTrading());
const interfaceTitles = {
  de: "F&E-Schnittstelle",
  en: "R&D Interface",
  fr: "Interface R&D",
} as const;

function titles(
  events: PublicGameEvent[],
  side: Side = "runner",
  mode: "simple" | "full" = "full",
  locale: keyof typeof locales = "de",
) {
  const html = renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={locales[locale]}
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
          1067: {
            title: insiderTitles[locale],
            displayTitle: insiderTitles[locale],
          },
          1266: { title: "Angel Gibson" },
          1270: { title: "Thane Kent" },
          1247: {
            title: catalogueTitles[locale],
            displayTitle: catalogueTitles[locale],
          },
          351: {
            title: interfaceTitles[locale],
            displayTitle: interfaceTitles[locale],
          },
          334: { title: "Artemis 2020" },
          1259: { title: "WuTech Memory Prototype" },
          1278: { title: "Interface Upgrade" },
        }}
        displayMode="text-card"
        detailMode={mode}
        cardLanguage={locale}
        onFocusCard={() => {}}
      />
    </IntlProvider>,
  );
  return [...html.matchAll(/<strong>([\s\S]*?)<\/strong>/g)].map((m) =>
    accessibleCreditText(m[1]!),
  );
}

const completedEvents = new Map<Side, PublicGameEvent[]>();
let completedCatalogue: ReturnType<typeof catalogue.choose> | undefined;
function finished(side: Side = "runner") {
  let events = completedEvents.get(side);
  if (!events) {
    if (!completedCatalogue) {
      const started = catalogue.play(catalogue.fixture(5));
      const offered = catalogue.choose(started, ["card_found"]);
      completedCatalogue = catalogue.choose(offered, [
        catalogue.installOption(offered, "found"),
      ]);
    }
    events = getPlayerView(completedCatalogue, side).publicEvents.slice(-3);
    completedEvents.set(side, events);
  }
  // Controlled supplements always mutate only an individual test's copy.
  return structuredClone(events);
}

function addPayout(event: PublicGameEvent) {
  Object.assign(event.publicPayload, {
    cardDefinitionId: 1247,
    runnerLastCorpScorePayout: true,
    runnerLastCorpScoredPoints: 1,
    runnerLastCorpScorePayoutCredits: 3,
  });
}
function addBug(event: PublicGameEvent) {
  event.publicPayload.counterMutations = [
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
}

it("review control: payout and bug outcomes are each supported individually", () => {
  for (const kind of ["payout", "bug"] as const) {
    const events = structuredClone(finished());
    if (kind === "payout") addPayout(events[1]!);
    else addBug(events[1]!);
    expect(titles(events).join(" ")).toMatch(
      kind === "payout" ? /Erhaltene Credits:\s*3/u : /2 Bugmarker.*HQ/u,
    );
  }
});

it.each(["runner", "corp"] as const)(
  "review: keeps both independent outcomes on one replaced step (%s)",
  (side) => {
    const events = structuredClone(finished(side));
    addPayout(events[1]!);
    addBug(events[1]!);
    const text = titles(events, side).join(" ");
    expect(text).toMatch(/Erhaltene Credits:\s*3/u);
    expect(text).toMatch(/2 Bugmarker.*HQ/u);
    expect(text).toContain("installiert");
  },
);

it.each(["runner", "corp"] as const)(
  "review: preserves independent net credits on terminal step (%s)",
  (side) => {
    const events = structuredClone(finished(side));
    events[2]!.publicPayload.creditChanges!.push({
      side: "corp",
      before: 4,
      after: 7,
    });
    const text = titles(events, side).join(" ");
    expect(text).toMatch(/3 Credits erhalten/u);
    expect(text).toContain("installiert");
  },
);

it("review control: same independent credit receipt is retained on an intermediate step", () => {
  const events = structuredClone(finished());
  events[1]!.publicPayload.creditChanges = [
    { side: "corp", before: 4, after: 7 },
  ];
  expect(titles(events).join(" ")).toMatch(/3 Credits erhalten/u);
});

// Native sequence, intentionally synthetic independent outcomes; no claim that
// the catalogue itself triggers these mechanics.
const views = (["de", "en", "fr"] as const).flatMap((locale) =>
  (["runner", "corp"] as const).flatMap((side) =>
    (["simple", "full"] as const).map((mode) => ({ locale, side, mode })),
  ),
);
const examples = ([0, 1, 2, "ordinary"] as const).flatMap((position) =>
  views.map((v) => ({ ...v, position })),
);
const normalize = (text: string) => text.replace(/\s+/gu, " ").trim();
const find = (text: string, value: string) =>
  normalize(text).split(normalize(value).replace(/\.$/u, "")).length - 1;
const bugPattern = {
  de: /2 Bugmarker.*?HQ/gu,
  en: /2 Bug counters?.*?HQ/giu,
  fr: /2 pions? Bug.*?QG/giu,
} as const;
function publicity(event: PublicGameEvent) {
  Object.assign(event.publicPayload, {
    badPublicityTradeResolved: true,
    badPublicityTradeMode: "runner_credits",
    badPublicityTradeSourceDefinitionId: 351,
    badPublicityTradeRemoved: 2,
    badPublicityTradeAgendaPaid: 0,
    badPublicityTradeCreditsGained: 4,
  });
}
it.each(examples)(
  "synthetic D1 combines outcomes ($position/$locale/$side/$mode)",
  ({ locale, side, mode, position }) => {
    const t = createTranslator({
      locale,
      messages: locales[locale],
      namespace: "Chronicle",
    });
    const expected = {
      payout: t("details.runnerLastCorpScorePayout", {
        source: catalogueTitles[locale],
        points: 1,
        gained: 3,
      }),
      publicity: t("details.runnerBadPublicityCreditSwap", {
        source: interfaceTitles[locale],
        amount: 2,
        gained: 4,
      }),
    };
    for (const pair of [
      ["payout", "bug"],
      ["publicity", "bug"],
      ["payout", "publicity"],
    ] as const) {
      const events = structuredClone(finished(side));
      const event = events[position === "ordinary" ? 2 : position]!;
      if (position === "ordinary") delete event.publicPayload.chronicleSequence;
      for (const key of pair)
        ({ payout: addPayout, bug: addBug, publicity })[key](event);
      const text = titles(
        position === "ordinary" ? [event] : events,
        side,
        mode,
        locale,
      ).join(" ");
      for (const key of pair) {
        expect(
          key === "bug"
            ? [...text.matchAll(bugPattern[locale])].length
            : find(text, expected[key]),
          key,
        ).toBe(1);
      }
    }
  },
);
it.each(examples.filter((x) => x.position !== "ordinary"))(
  "synthetic C1 preserves earlier and later owned facts ($position/$locale/$side/$mode)",
  ({ locale, side, mode, position }) => {
    const events = structuredClone(finished(side));
    const t = createTranslator({
      locale,
      messages: locales[locale],
      namespace: "Chronicle",
    });
    Object.assign(events[Number(position)]!.publicPayload, {
      runnerTrashRewardCreditsGained: 2,
      runnerTrashRewardTrashCount: 1,
      runnerTrashRewardTriggerCount: 1,
      runnerTrashRewardCreditsAfter: 7,
      runnerTrashRewardSourceDefinitionIds: "351",
      corpDrawFromBottom: true,
    });
    const text = titles(events, side, mode, locale).join(" ");
    expect(
      find(
        text,
        t("details.runnerTrashReward", {
          source: interfaceTitles[locale],
          credits: 2,
          count: 1,
          triggers: 1,
          remaining: 7,
        }),
      ),
    ).toBe(1);
    expect(find(text, t("details.corpDrawFromBottom"))).toBe(1);
  },
);
it.each(examples.filter((x) => x.position !== "ordinary"))(
  "synthetic D2 preserves independent public credits ($position/$locale/$side/$mode)",
  ({ locale, side, mode, position }) => {
    const events = structuredClone(finished(side));
    const t = createTranslator({
      locale,
      messages: locales[locale],
      namespace: "Chronicle",
    });
    const payload = events[Number(position)]!.publicPayload;
    payload.creditChanges = [
      ...(payload.creditChanges ?? []),
      { side: "corp", before: 4, after: 7 },
    ];
    const text = titles(events, side, mode, locale).join(" ");
    expect(find(text, t("details.compactGain", { amount: 3 }))).toBe(1);
  },
);

type NativeInstallKind = "pool" | "credit";
const installedNatively = new Map<
  NativeInstallKind,
  ReturnType<typeof catalogue.choose>
>();
function playedNative(kind: NativeInstallKind) {
  const prior = installedNatively.get(kind);
  if (prior) return prior;
  const initial = catalogue.fixture(kind === "pool" ? 9 : 20);
  initial.cardInstances.found!.definitionId = kind === "pool" ? 334 : 1259;
  if (kind === "pool") {
    const source = fixtureInstalled(
      initial,
      "interface-upgrade",
      interfaceUpgrade,
    );
    initial.cardInstances[source]!.counters = { bit: 2 };
  }
  const offer = catalogue.choose(catalogue.play(initial), ["card_found"]);
  const done = catalogue.choose(offer, [
    catalogue.installOption(offer, "found"),
  ]);
  catalogue.assertReplay(initial, done);
  installedNatively.set(kind, done);
  return done;
}
it.each(views)(
  "native D2 actual installation settlement ($locale/$side/$mode)",
  ({ locale, side, mode }) => {
    const t = createTranslator({
      locale,
      messages: locales[locale],
      namespace: "Chronicle",
    });
    const pool = getPlayerView(playedNative("pool"), side).publicEvents.slice(
      -3,
    );
    const poolPayload = pool.at(-1)!.publicPayload;
    expect(poolPayload.chronicleSequence).toMatchObject({
      data: { installed: { target: 334, credits: 10 } },
    });
    expect(poolPayload.runnerInstallNormalCreditsPaid).toBe(8);
    expect(poolPayload.runnerInstallHostedCreditsPaid).toBe(2);
    expect(poolPayload.creditChanges).toContainEqual({
      side: "runner",
      before: 8,
      after: 0,
    });
    const poolText = titles(pool, side, mode, locale).join(" ");
    expect(poolText).toContain("Artemis 2020");
    expect(find(poolText, t("details.compactGain", { amount: 2 }))).toBe(0);
    expect(find(poolText, t("details.compactLose", { amount: 8 }))).toBe(0);

    const plus = getPlayerView(playedNative("credit"), side).publicEvents.slice(
      -3,
    );
    const p = plus.at(-1)!.publicPayload;
    expect(p.chronicleSequence).toMatchObject({
      data: { installed: { target: 1259, credits: 0 } },
    });
    expect(p.creditChanges).toContainEqual({
      side: "runner",
      before: 19,
      after: 20,
    });
    const plusText = titles(plus, side, mode, locale).join(" ");
    expect(plusText).toContain(
      {
        de: "WuTech-Speicherprototyp",
        en: "WuTech Memory Prototype",
        fr: "Prototype de mémoire WuTech",
      }[locale],
    );
    // The actual public gain may be a separate effect row; its placement is
    // not part of this test, only that it is visible exactly once.
    const creditGain = {
      de: /1 Credit durch WuTech-Speicherprototyp erhalten|1 Credit erhalten/giu,
      en: /gained 1 credit|gains 1 credit/giu,
      fr: /gain de 1 crédit|1 crédit (?:gagné|obtenu)|gagne 1 crédit/giu,
    }[locale];
    expect([...plusText.matchAll(creditGain)]).toHaveLength(1);
  },
);

// Guard against echoing the specialized payout through the ordinary
// resolved-effect formatter after both are handled by the single collector.
it.each(views)(
  "native D1 renders the one bound Insider Trading payout once ($locale/$side/$mode)",
  ({ locale, side, mode }) => {
    const event = getPlayerView(insiderTrading().after, side).publicEvents.find(
      (e) => e.publicPayload.runnerLastCorpScorePayout === true,
    )!;
    expect(event.publicPayload.resolvedEffects).toContainEqual(
      expect.objectContaining({
        kind: "gain_credits",
        side: "runner",
        amount: 12,
        sourceDefinitionId: 1067,
        reason: "card_resolver",
        visibility: "public",
      }),
    );
    const t = createTranslator({
      locale,
      messages: locales[locale],
      namespace: "Chronicle",
    });
    const text = titles([event], side, mode, locale).join(" ");
    expect(
      find(
        text,
        t("details.runnerLastCorpScorePayout", {
          source: insiderTitles[locale],
          points: 4,
          gained: 12,
        }),
      ),
    ).toBe(1);
    expect(find(text, t("details.compactGain", { amount: 12 }))).toBe(0);
    expect(
      find(
        text,
        t("details.abilityGain", {
          subject: side === "runner" ? t("actor.you") : t("side.runner"),
          source: insiderTitles[locale],
          amount: 12,
        }),
      ),
    ).toBe(0);
  },
);
