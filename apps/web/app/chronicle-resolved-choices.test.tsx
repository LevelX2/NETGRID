import { accessibleCreditText, markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  applyChoice,
  applyChoices,
  moveRunnerCardCopyToGrip,
  putRunnerCardOnTopOfStack,
  removeEverywhere,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { stackInspectionFixture } from "../../../packages/engine/src/test-fixtures/stack-inspection";
import * as catalogue from "../../../tests/maintenance-window/spare-parts-catalogue/fixture";
import * as works from "../../../tests/maintenance-window/prototype-works/fixture";
import * as reserve from "../../../tests/chrysalid-matrix/lady-butterfield/fixture";
import * as toll from "../../../tests/maintenance-window/identification-please/fixture";
import * as tab from "../../../tests/maintenance-window/an-open-tab/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleEventProjectionPlan } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const languages = (["de", "en", "fr"] as const).map((locale) => ({
  locale,
  messages: { de, en, fr }[locale],
  cards: Object.fromEntries(
    listPublicCardViews().map((c) => [
      c.cardDefinitionId,
      { title: c.localizations?.[locale]?.title ?? c.title },
    ]),
  ),
}));

function panel(
  events: PublicGameEvent[],
  side: Side,
  language: (typeof languages)[number],
  detailMode: "simple" | "full",
  tail = false,
) {
  const { locale, messages, cards } = language;
  const html = renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages}
      timeZone="UTC"
      onError={(e) => {
        throw e;
      }}
    >
      <ChroniclePanel
        events={tail ? events.slice(-1) : events}
        turnContextEvents={events}
        side={side}
        cardDetailsById={{}}
        cardPresentationsById={cards}
        displayMode="text-card"
        detailMode={detailMode}
        cardLanguage={locale}
        onFocusCard={() => {}}
      />
    </IntlProvider>,
  );
  const titles = [...html.matchAll(/<strong>([\s\S]*?)<\/strong>/g)].map((m) =>
    accessibleCreditText(m[1]!),
  );
  return { html, titles };
}

function singleResult(
  state: GameState,
  length: number,
  source: number,
  check: (title: string, language: (typeof languages)[number]) => void,
) {
  for (const side of ["runner", "corp"] as const) {
    const events = getPlayerView(state, side).publicEvents.slice(-length);
    const original = structuredClone(events);
    const action = chronicleEventProjectionPlan([events[0]!])
      .actionUseByEventId[events[0]!.eventId];
    const final = chronicleEventProjectionPlan(events);
    expect(final.actionUseByEventId[events.at(-1)!.eventId]).toEqual(action);
    for (const lang of languages)
      for (const mode of ["simple", "full"] as const) {
        const { html, titles } = panel(events, side, lang, mode);
        expect(titles, JSON.stringify({ source, locale: lang.locale, side, mode, titles })).toHaveLength(1);
        expect(titles[0]!.split(lang.cards[source]!.title)).toHaveLength(2);
        expect(titles[0]).not.toMatch(
          /unbekannt|unknown|inconnu|undefined|Auswahl aufgelöst|Choice resolved|Choix résolu/i,
        );
        if (action)
          expect(html.match(/class="turnActionBadge /g)).toHaveLength(1);
        check(titles[0]!, lang);
        expect(panel(events, side, lang, mode, true).titles).toEqual(titles);
      }
    expect(events).toEqual(original);
  }
}

function search(source: number, target: number) {
  const extras = [...new Set([source, target])].filter(
    (id) => ![227, 381].includes(id),
  );
  let { state } = stackInspectionFixture("chronicle-" + source, extras);
  const card = moveRunnerCardCopyToGrip(state, source);
  const wanted = putRunnerCardOnTopOfStack(state, target);
  if (source === 299 || source === 301) {
    removeEverywhere(state, wanted);
    state.runner.heap.push(wanted);
    state.cardInstances[wanted]!.zone = { side: "runner", zone: "heap" };
  }
  if ([299, 301, 311, 326].includes(source))
    state = apply(
      state,
      "runner",
      (a) => a.type === "play_event" && a.source === card,
    );
  else {
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === card,
    );
    state = apply(
      state,
      "runner",
      (a) =>
        a.type === "activated_card_ability" &&
        a.source === card &&
        (source !== 387 ||
          a.payload?.cardImplementationAbilityKey ===
            "abilities_activated_runner_main_look_top_stack_take_matching"),
    );
  }
  const selected = state.pendingChoice!.options.find(
    (o) => o.value === wanted,
  )!;
  return { open: state, done: applyChoice(state, "runner", selected.id) };
}

it.each([
  [363, 227],
  [381, 311],
  [387, 668],
  [661, 223],
  [311, 227],
  [299, 227],
  [301, 227],
  [326, 227],
  [389, 227],
] as const)(
  "summarizes the native search by %i with public target rules for %i",
  (source, target) => {
    const { open, done } = search(source, target);
    for (const lang of languages) {
      const { titles } = panel(
        getPlayerView(open, "corp").publicEvents.slice(-1),
        "corp",
        lang,
        "simple",
      );
      expect(titles).toHaveLength(1);
      expect(titles[0]).not.toMatch(/unbekannt|unknown|inconnu/i);
      expect(titles[0]).not.toContain(lang.cards[target]!.title);
    }
    singleResult(done, 2, source, (title, lang) => {
      if (source === 311)
        expect(title).not.toContain(lang.cards[target]!.title);
      else expect(title).toContain(lang.cards[target]!.title);
      if (![299, 301].includes(source))
        expect(title).toMatch(/gemischt|shuffled|mélangée/i);
      if ([363, 381, 387].includes(source))
        expect(title).toMatch(/1 (Credit|credit|crédit)\b/);
      if (source === 661) expect(title).toMatch(/getrasht|trashed|effacé/);
    });
    if (open.pendingChoice!.minSelections === 0)
      singleResult(
        applyChoices(open, "runner", []),
        2,
        source,
        (title, lang) => {
          expect(title).not.toContain(lang.cards[target]!.title);
          expect(title).toMatch(/keine Karte|no cards|aucune carte/i);
        },
      );
  },
);

it("retains the public reveal, shuffle and the exact installation decision", () => {
  const basis = catalogue.fixture(5);
  const start = catalogue.play(basis);
  const offered = catalogue.choose(start, ["card_found"]);
  const installed = catalogue.choose(offered, [
    catalogue.installOption(offered, "found"),
  ]);
  const kept = catalogue.choose(offered, []);
  const poor = catalogue.fixture(1);
  const unavailable = catalogue.choose(catalogue.play(poor), ["card_found"]);
  const empty = catalogue.choose(start, []);
  for (const [state, replayBase, length, phase, pattern] of [
    [offered, basis, 2, "offered", /möglich|may install|possible/],
    [installed, basis, 3, "installed", /4 (Credits|credits|crédits)/],
    [kept, basis, 3, "kept", /behalten|kept|gardée/],
    [
      unavailable,
      poor,
      2,
      "unavailable",
      /nicht möglich|cannot install|impossible/,
    ],
    [empty, basis, 2, "empty", /keine Karte|no cards|aucune carte/i],
  ] as const) {
    const replay = replayEvents(
      replayBase,
      state.eventLog.slice(replayBase.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (!replay.ok) throw Error("Spare Parts replay failed");
    expect(hashState(replay.state)).toBe(hashState(state));
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(state, side).publicEvents.slice(-length);
      expect(
        getPlayerView(replay.state, side).publicEvents.slice(-length),
      ).toEqual(events);
      const sequence = events.map(
        (event) => event.publicPayload.chronicleSequence,
      );
      expect(sequence.map((p) => p?.step)).toEqual(
        length === 3 ? [0, 1, 2] : [0, 1],
      );
      expect(new Set(sequence.map((p) => p?.originStateVersion))).toEqual(
        new Set([events[0]!.stateVersionAfter]),
      );
      expect(sequence[0]).toMatchObject({
        family: "revealed_search_install",
        status: "open",
        data: { phase: "searching", revealed: [], shuffled: false },
      });
      expect(sequence.at(-1)).toMatchObject({
        source: 1247,
        data: {
          phase,
          revealed: phase === "empty" ? [] : [351],
          shuffled: true,
        },
      });
      expect(JSON.stringify(sequence)).not.toContain("card_found");
      expect(
        chronicleEventProjectionPlan(events).sequences.diagnostics,
      ).toEqual([]);
    }
    singleResult(state, length, 1247, (title, lang) => {
      if (phase === "empty")
        expect(title).not.toContain(lang.cards[351]!.title);
      else expect(title).toContain(lang.cards[351]!.title);
      expect(title).toMatch(/1 (Credit|credit|crédit)\b/);
      expect(title).toMatch(pattern);
      expect(title).toMatch(/gemischt|shuffled|mélangée/);
    });
  }
  expect(basis.runner.credits - start.runner.credits).toBe(1);
  expect(offered.runner.credits - installed.runner.credits).toBe(4);
  expect(kept.runner.credits).toBe(offered.runner.credits);
  expect(unavailable.runner.credits).toBe(0);
  expect(unavailable.runner.grip).toContain("found");
  expect(
    getPlayerView(installed, "corp").publicEvents.at(-1)?.publicPayload
      .chronicleSequence,
  ).toMatchObject({
    status: "completed",
    data: { installed: { target: 351, credits: 4 } },
  });

  const events = getPlayerView(installed, "runner").publicEvents.slice(-3);
  const [first, second, last] = [events[0]!, events[1]!, events[2]!];
  expect(
    chronicleEventProjectionPlan([first, second, second, last]).sequences,
  ).toEqual(chronicleEventProjectionPlan(events).sequences);
  expect(
    chronicleEventProjectionPlan([second, last]).sequences
      .presentationByEventId[last.eventId],
  ).toBe("incomplete");
  expect(
    chronicleEventProjectionPlan([first, last]).sequences.diagnostics,
  ).toContainEqual({ eventId: last.eventId, code: "step_gap" });
  const mismatch = structuredClone(last);
  const bad = mismatch.publicPayload.chronicleSequence!;
  if (bad.family !== "revealed_search_install")
    throw Error("wrong test family");
  bad.data.revealed = [668];
  bad.data.installed!.target = 668;
  const rejected = chronicleEventProjectionPlan([
    first,
    second,
    mismatch,
  ]).sequences;
  expect(rejected.diagnostics).toContainEqual({
    eventId: last.eventId,
    code: "binding_mismatch",
  });
  expect(rejected.replacedActionEventIds.size).toBe(0);
});

it.each([
  { target: "agenda", other: "bank", fort: "r2", slot: 2 },
  { target: "bank", other: "agenda", fort: "r3", slot: 3 },
] as const)(
  "reports the paid advancement on $fort without naming the unrezzed card",
  ({ target, other, fort, slot }) => {
    const f = works.fixture();
    const open = works.openNextCorpTurn(f.state);
    const result = works.place(open, f[target]);
    // The card's paid branch spends 2 credits and the first action; only
    // the chosen unrezzed card gets 2 advancement counters.
    expect(result.corp.credits).toBe(open.corp.credits - 2);
    expect(result.corp.clicks).toBe(open.corp.clicks - 1);
    expect(result.cardInstances[f.source]!.maintenance).toBe(true);
    expect(result.cardInstances[f[target]]!.advancementCounters).toBe(
      open.cardInstances[f[target]]!.advancementCounters + 2,
    );
    expect(result.cardInstances[f[other]]!.advancementCounters).toBe(
      open.cardInstances[f[other]]!.advancementCounters,
    );

    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(result, side).publicEvents.filter(
        (event) => event.stateVersionBefore >= open.stateVersion,
      );
      const payment = events.filter(
        (event) =>
          event.publicPayload.actionType === "resolve_choice" &&
          event.publicPayload.corpStartOverloadAdvancePaid === true,
      );
      expect(payment).toHaveLength(1);
      const event = payment[0]!;
      expect(event.publicPayload).toMatchObject({
        sourceDefinitionId: 721,
        paidCredits: 2,
      });
      const effects = event.publicPayload.resolvedEffects ?? [];
      expect(
        effects.filter((effect) => effect.kind === "lose_actions"),
      ).toEqual([
        expect.objectContaining({
          sourceDefinitionId: 721,
          side: "corp",
          amount: 1,
        }),
      ]);
      expect(
        effects.filter((effect) => effect.kind === "counter_change"),
      ).toEqual([
        expect.objectContaining({
          sourceDefinitionId: 721,
          counterMutation: expect.objectContaining({
            counterType: "advancement",
            amount: 2,
            scope: expect.objectContaining({ serverId: fort, area: "root" }),
          }),
        }),
      ]);
      if (side === "runner") {
        const publicResult = JSON.stringify(event.publicPayload);
        expect(publicResult).not.toContain(f.agenda);
        expect(publicResult).not.toContain(f.bank);
      }

      for (const lang of languages) {
        const namedFort = new RegExp(
          `(?:Remote|À distance|Außenfort) ${slot}\\b`,
          "u",
        );
        const counterWords = /\b2 (?:auf|on|sur)\b/u;
        const paymentWords = {
          de: /2 Credits/u,
          en: /2 credits/u,
          fr: /2 crédits/u,
        }[lang.locale];
        for (const mode of ["simple", "full"] as const) {
          const { titles } = panel([event], side, lang, mode);
          const overloads = titles.filter(
            (title) =>
              /überlastet|overloaded|surchargée/i.test(title) &&
              /erste Aktion|first action|première action/.test(title),
          );
          expect(overloads).toHaveLength(1);
          expect(overloads[0]).toContain(lang.cards[721]!.title);
          expect(overloads[0]).toMatch(namedFort);
          expect(overloads[0]).toMatch(counterWords);
          expect(overloads[0]).toMatch(paymentWords);
          expect(overloads[0]).not.toContain(lang.cards[432]!.title);
          expect(overloads[0]).not.toContain(lang.cards[546]!.title);
          expect(panel([event], side, lang, mode, true).titles).toEqual(titles);
        }
      }
    }
  },
);

it.each([0, 2])(
  "reports the withdrawal of %i only once across the turn boundary",
  (amount) => {
    const f = reserve.fixture(10);
    const loaded = reserve.apply(f.state, reserve.load(f.state, f.source));
    const pending = reserve.startNextCorpTurn(loaded);
    singleResult(
      reserve.withdraw(pending, amount),
      2,
      reserve.CARD,
      (title) => {
        expect(title).toContain(String(2 - amount));
        expect(title).toContain(String(pending.corp.credits + amount));
        if (!amount)
          expect(title).toMatch(/keine Entnahme|no withdrawal|aucun retrait/);
      },
    );
  },
);

it("preserves separate tag decisions without duplicate gains", () => {
  const start = toll.run(toll.fixture(5, 1, "new_remote", false));
  singleResult(
    toll.choose(start, "take_tag"),
    2,
    toll.IDENTIFICATION,
    (title) => expect(title).toMatch(/1 tag/i),
  );
  singleResult(toll.choose(start, "pay"), 2, toll.IDENTIFICATION, (title) =>
    expect(title).toMatch(/2 (Credits|credits|crédits)/),
  );
  const offer = tab.advance(tab.start(tab.fixture()));
  singleResult(tab.choose(offer, "take_tags"), 2, 734, (title) =>
    expect(title).toMatch(/4 (Credits|credits|crédits)/),
  );
  singleResult(tab.choose(offer, "decline"), 2, 734, (title) =>
    expect(title).toMatch(/verzichtet|declines|renonce/),
  );
});

it("reports the settled Toll receipt and R22 removal once and under their own public card titles", () => {
  const pending = toll.choose(
    toll.run(toll.fixture(5, 1, "new_remote", true)),
    "take_tag",
  );
  expect(pending.runner.tags).toBe(1);
  const state = toll.choose(pending, "remove_1");
  expect(state.runner.tags).toBe(0);
  for (const side of ["runner", "corp"] as const) {
    const events = getPlayerView(state, side).publicEvents.slice(-3);
    expect([
      ...chronicleEventProjectionPlan(events).suppressedEventIds,
    ]).toEqual(events.slice(0, -1).map((event) => event.eventId));
    for (const lang of languages)
      for (const mode of ["simple", "full"] as const) {
        const { html } = panel(events, side, lang, mode);
        const text = accessibleCreditText(html);
        const removal =
          lang.messages.Chronicle.details.runTagReceiptRemovalPaid.replace(
            "{source}",
            lang.cards[678]!.title,
          );
        expect(text).toContain(lang.cards[toll.IDENTIFICATION]!.title);
        expect(text).toContain(removal);
        expect(html).not.toContain('data-credit-amount="0"');
      }
  }
});

it("attributes tag avoidance to the trashed reaction and preserves the next copy", () => {
  const pendingToll = toll.choose(
    toll.run(toll.fixture(5, 1, "new_remote", true, true, 373)),
    "take_tag",
  );
  const tollGuard = pendingToll.pendingChoice!.options.find((o) =>
    o.id.startsWith("card_implementation_avoid_tag_"),
  )!;
  const pendingTab = tab.choose(
    tab.advance(tab.start(tab.fixture(2, true))),
    "take_tags",
  );
  const tabGuard = pendingTab.pendingChoice!.options.find(
    (o) => o.metadata?.optionKind === "prevent_tag",
  )!;
  for (const [state, length, source, guard] of [
    [toll.choose(pendingToll, tollGuard.id), 3, toll.IDENTIFICATION, 373],
    [tab.choose(tab.choose(pendingTab, tabGuard.id), "take_tags"), 4, 734, 373],
  ] as const) {
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(state, side).publicEvents.slice(-length);
      for (const lang of languages)
        for (const mode of ["simple", "full"] as const) {
          const { html, titles } = panel(events, side, lang, mode);
          expect(titles).toHaveLength(length - 2);
          const trash = (id: number) =>
            lang.messages.Chronicle.details.sourceTrashed.replace(
              "{source}",
              lang.cards[id]!.title,
            );
          expect(titles.join(" ")).toContain(trash(guard));
          expect(markupText(html)).not.toContain(trash(source));
          expect(html).not.toContain('data-credit-amount="0"');
          if (source === 734)
            expect(titles.join(" ")).toMatch(/4 (Credits|credits|crédits)/);
        }
    }
  }
});
