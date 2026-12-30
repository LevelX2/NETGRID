import { expectDirectDecision, expectIndependentPlacement } from "../test-utils/chronicle-direct";
import { accessibleCreditText, markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { projectChronicleSequences, type GameState, type PublicGameEvent, type Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import type { ChoiceEvent } from "../features/chronicle/model/resolved-choices";
import { expect, it } from "vitest";
import {
  apply,
  applyChoice,
  applyChoices,
  moveRunnerCardCopyToGrip,
  putRunnerCardOnTopOfStack,
  removeEverywhere,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { stackInspectionFixture, inspectedStack } from "../../../packages/engine/src/test-fixtures/stack-inspection";
import * as catalogue from "../../../tests/maintenance-window/spare-parts-catalogue/fixture";
import * as works from "../../../tests/maintenance-window/prototype-works/fixture";
import * as reserve from "../../../tests/chrysalid-matrix/lady-butterfield/fixture";
import * as toll from "../../../tests/maintenance-window/identification-please/fixture";
import * as tab from "../../../tests/maintenance-window/an-open-tab/fixture";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleEventProjectionPlan, formatChronicleEffectItems } from "./chronicle";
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
    const search = events[0]!.publicPayload.revealedSearchInstall === true;
    if (search) {
      const plan = chronicleSequencePresentation(events, languages[0]!.cards, "de");
      expect(plan.diagnostics).toEqual([]);
      const lists = [...plan.resultLists.listsByAnchor.values()].flat()
        .filter(list => list.startId === 7);
      expect(lists).toHaveLength(1);
      expect(lists[0]!.steps.map(step => step.event.eventId)).toEqual(events.map(event => event.eventId));
      expect(lists[0]!.anchor.eventId).toBe(events[0]!.eventId);
    } else {
      expect(final.actionUseByEventId[events.at(-1)!.eventId]).toEqual(action);
    }
    for (const lang of languages)
      for (const mode of ["simple", "full"] as const) {
        const { html, titles: entries } = panel(events, side, lang, mode);
        // A withdrawal opens at the next turn's start. Preserve the previous turn's end.
        const crossesTurn = events[0]!.type === "end_turn";
        expect(entries, accessibleCreditText(html)).toHaveLength(crossesTurn ? 2 : 1);
        const titles = entries.filter((title) => title.includes(lang.cards[source]!.title));
        expect(titles).toHaveLength(1);
        expect(titles[0]!.split(lang.cards[source]!.title)).toHaveLength(2);
        expect(titles[0]).not.toMatch(
          /unbekannt|unknown|inconnu|undefined|Auswahl aufgelöst|Choice resolved|Choix résolu/i,
        );
        if (action)
          expect(html.match(/class="turnActionBadge /g)).toHaveLength(1);
        check(search ? accessibleCreditText(html) : titles[0]!, lang);
        const tail = panel(events, side, lang, mode, true);
        if (search) {
          expect(tail.titles).toHaveLength(1);
          expect(tail.titles[0]).toContain(lang.cards[source]!.title);
          const shuffled = events.some(event => event.publicPayload.shufflePerformed === true);
          const shuffleText = lang.messages.Chronicle.details.searchShuffled;
          if (length === 2 && shuffled) expect(accessibleCreditText(tail.html)).toContain(shuffleText);
          if (!shuffled) expect(accessibleCreditText(tail.html)).not.toContain(shuffleText);
          expect(accessibleCreditText(html).split(shuffleText)).toHaveLength(shuffled ? 2 : 1);
        } else if (source === toll.IDENTIFICATION) {
          // The run header supplies the fort only in the grouped view.
          const card = lang.cards[source]!.title;
          const { server, details } = lang.messages.Chronicle;
          const remote = `${server.remote} 1`;
          const atFort = details.cardAtFort
            .replace("{card}", card)
            .replace("{server}", remote);
          expect(markupText(html)).toContain(remote);
          expect(titles[0]).not.toContain(atFort);
          expect(tail.titles).toEqual([titles[0]!.replace(card, atFort)]);
        } else {
          expect(tail.titles).toEqual(titles);
        }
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

it("binds only the accepted native inspection effect and retains independent identical effects", () => {
  const { open, done } = search(363, 227);
  for (const side of ["corp", "runner"] as const) {
    const history = getPlayerView(done, side).publicEvents.slice(-2);
    const [opening, result] = history;
    const claim = opening!.publicPayload.chronicleParts!.find(p => p.receipt.kind === "stackInspection")!;
    if (claim.receipt.kind !== "stackInspection" || !("effectId" in claim.receipt))
      throw Error("missing native opening effect");
    const id = claim.receipt.effectId;
    const effect = opening!.publicPayload.resolvedEffects!.find(e => e.effectId === id)!;
    const original = structuredClone(history);
    const plan = chronicleEventProjectionPlan(history);
    expect(plan.suppressedEventIds.has(opening!.eventId)).toBe(true);
    expect(plan.actionUseByEventId[result!.eventId]).toEqual(
      chronicleEventProjectionPlan([opening!]).actionUseByEventId[opening!.eventId]);
    const openEvents = getPlayerView(open, side).publicEvents.slice(-1);
    expect(panel(openEvents, side, languages[0]!, "simple").titles).toHaveLength(1);
    expect(chronicleEventProjectionPlan(openEvents).suppressedEventIds.size).toBe(0);

    // Controlled synthetic independent receipt identical except for its effect slot.
    const extra = structuredClone(history);
    const extraId = Math.max(...extra[0]!.publicPayload.resolvedEffects!.map(e=>e.effectId)) + 1;
    extra[0]!.publicPayload.resolvedEffects!.push({ ...effect, effectId: extraId });
    const extraPlan = chronicleEventProjectionPlan(extra);
    expect(extraPlan.suppressedEventIds.has(opening!.eventId)).toBe(false);
    const display = (extraPlan.eventOverridesById[opening!.eventId] ?? extra[0]!) as ChoiceEvent;
    expect(display.primaryClaimedEffectIds).toEqual(new Set([id]));
    const lines = formatChronicleEffectItems(display, side, languages[0]!.cards, undefined, {eventItemSuppressed:false});
    expect(lines.map(line=>line.id)).toContain(`${opening!.eventId}:effect:${extraId}`);
    expect(lines.map(line=>line.id)).not.toContain(`${opening!.eventId}:effect:${id}`);
    const renderedExtra=panel(extra, side, languages[0]!, "simple");
    expect(renderedExtra.titles).toHaveLength(3);
    expect(renderedExtra.html.match(/class="turnActionBadge /g)).toHaveLength(1);

    // Controlled independent paid-action evidence on a result must not
    // be overwritten by transferring the earlier action badge.
    const extraAction = structuredClone(history);
    extraAction[1]!.publicPayload.actionCostClicks = 1;
    const paidPlan = chronicleEventProjectionPlan(extraAction);
    expect(paidPlan.suppressedEventIds.has(opening!.eventId)).toBe(false);
    expect(paidPlan.actionUseByEventId[opening!.eventId]).toBeDefined();
    expect(paidPlan.actionUseByEventId[result!.eventId]).toBeDefined();

    for (const variant of ["wrong-slot", "duplicate-claim", "missing-result-claim", "wrong-legacy-result", "wrong-shuffle-remainder"] as const) {
      const bad = structuredClone(history);
      const first = bad[0]!.publicPayload, last = bad[1]!.publicPayload;
      if (variant === "wrong-slot") {
        const part = first.chronicleParts!.find(p=>p.receipt.kind==="stackInspection")!;
        if ("effectId" in part.receipt) part.receipt.effectId = extraId;
      } else if (variant === "duplicate-claim") {
        first.chronicleParts!.push(structuredClone(first.chronicleParts![0]!));
      } else if (variant === "missing-result-claim") {
        delete last.chronicleParts;
      } else if (variant === "wrong-shuffle-remainder") {
        last.stackRemainderCount = 1;
        last.stackRemainderPending = true;
      } else last.paidCredits = (last.paidCredits as number) + 1;
      const rejected = chronicleEventProjectionPlan(bad);
      expect(rejected.suppressedEventIds.has(opening!.eventId)).toBe(false);
      if (variant === "wrong-shuffle-remainder")
        expect(chronicleSequencePresentation(bad).diagnostics.some(d => d.code === "invalid_receipt")).toBe(true);
      if (variant === "duplicate-claim" || variant === "wrong-slot") {
        expect((rejected.eventOverridesById[opening!.eventId] as ChoiceEvent | undefined)?.primaryClaimedEffectIds).toBeUndefined();
        expect(projectChronicleSequences(bad).diagnostics.length).toBeGreaterThan(0);
        const visible = formatChronicleEffectItems(bad[0]!, side, languages[0]!.cards, undefined, {eventItemSuppressed:false});
        expect(visible.map(line=>line.id)).toContain(`${opening!.eventId}:effect:${id}`);
      }
    }
    expect(history).toEqual(original);
  }
});

it("keeps the actual installed inspection open until private ordering finishes, and rejects a cut", () => {
  let {state,sourceId}=stackInspectionFixture("chronicle-inspection-claim-fold");
  inspectedStack(state,[591,602,227,381]);
  state=apply(state,"runner",a=>a.type==="install_card" && a.source===sourceId);
  const started=state;
  state=applyChoices(state,"runner",[]);
  const selected=state;
  expect(selected.pendingChoice).toBeDefined();
  const remaining=selected.pendingChoice!.options.length;
  state=applyChoices(state,"runner",selected.pendingChoice!.options.map(o=>o.id).reverse());
  expect(state.pendingChoice).toBeUndefined();
  singleResult(selected,2,1236,(title,lang)=>{
    expect(title).toContain(lang.messages.Chronicle.details.stackInspectionOrderPending.replace("{count}",String(remaining)));
  });
  singleResult(state,3,1236,(title,lang)=>{
    const t=createTranslator({locale:lang.locale,messages:lang.messages,namespace:"Chronicle"});
    expect(title).toContain(t("details.stackInspectionBottomDone",{count:remaining}));
  });
  for (const side of ["corp","runner"] as const) {
    const events=getPlayerView(state,side).publicEvents.slice(-3);
    const plan=chronicleEventProjectionPlan(events);
    expect(plan.suppressedEventIds.size).toBe(2);
    const cut=[events[0]!,events[2]!];
    expect(chronicleEventProjectionPlan(cut).suppressedEventIds.size).toBe(0);
    expect(projectChronicleSequences(cut).diagnostics.some(d=>d.code==="step_gap")).toBe(true);
    // Controlled corruption of CURRENT continuations; the valid opening survives.
    const missingBothContinuationProofs = structuredClone(events);
    for (const continuation of missingBothContinuationProofs.slice(1)) {
      delete continuation.publicPayload.chronicleParts;
      delete continuation.publicPayload.stackInspectionResults;
    }
    const unboundPlan = chronicleEventProjectionPlan(missingBothContinuationProofs);
    expect(unboundPlan.suppressedEventIds.has(events[1]!.eventId)).toBe(false);
    expect(unboundPlan.suppressedEventIds.has(events[0]!.eventId)).toBe(false);
    const unboundDiagnostics = chronicleSequencePresentation(missingBothContinuationProofs).diagnostics;
    for (const continuation of events.slice(1))
      expect(unboundDiagnostics.some(d => d.eventId === continuation.eventId && d.code === "invalid_part")).toBe(true);
    expect(panel(missingBothContinuationProofs, side, languages[0]!, "simple").html).toContain('data-chronicle-diagnostic="invalid_part"');
    // A valid isolated receipt at the display boundary remains a valid local fact.
    expect(chronicleSequencePresentation([events[2]!]).diagnostics.some(d => d.code === "invalid_part" || d.code === "invalid_receipt")).toBe(false);
    expect(unboundPlan.actionUseByEventId[events[0]!.eventId]).toBeDefined();
    expect(unboundPlan.actionUseByEventId[events[1]!.eventId]).toBeUndefined();
    expect(unboundPlan.actionUseByEventId[events[2]!.eventId]).toBeUndefined();
    const openingEffect = events[0]!.publicPayload.chronicleParts!.find(part => part.receipt.kind === "stackInspection")!.receipt;
    if (!("effectId" in openingEffect)) throw new Error("Expected the bound opening effect");
    expect((unboundPlan.eventOverridesById[events[0]!.eventId] as ChoiceEvent).primaryClaimedEffectIds).toEqual(new Set([openingEffect.effectId]));
    // Damage each field individually and together, in either continuation or both.
    for (const fields of [["chronicleParts"], ["stackInspectionResults"], ["chronicleParts", "stackInspectionResults"]] as const) {
      for (const positions of [[1], [2], [1, 2]] as const) {
        const damaged = structuredClone(events);
        for (const position of positions) for (const field of fields) delete damaged[position]!.publicPayload[field];
        const rejected = chronicleEventProjectionPlan(damaged);
        for (const position of positions)
          expect(rejected.suppressedEventIds.has(events[position - 1]!.eventId)).toBe(false);
        if (positions.some(position => position === 1)) {
          expect(rejected.suppressedEventIds.has(events[1]!.eventId)).toBe(false);
          expect(rejected.actionUseByEventId[events[0]!.eventId]).toBeDefined();
        }
      }
    }
    const open=getPlayerView(started,side).publicEvents.slice(-1);
    expect(panel(open,side,languages[0]!,"simple").titles).toHaveLength(1);
  }
});

it("retains the public reveal, shuffle and the exact installation decision", () => {
  const start = catalogue.play(catalogue.fixture(5)),
    offered = catalogue.choose(start, ["card_found"]);
  const installed = catalogue.choose(offered, [
    catalogue.installOption(offered, "found"),
  ]);
  for (const [state, length, pattern] of [
    [offered, 2, /möglich|may install|possible/],
    [installed, 3, /4 (Credits|credits|crédits)/],
    [catalogue.choose(offered, []), 3, /behalten|kept|gardée/],
    [
      catalogue.choose(catalogue.play(catalogue.fixture(1)), ["card_found"]),
      2,
      /nicht möglich|cannot install|impossible/,
    ],
  ] as const)
    singleResult(state, length, 1247, (title, lang) => {
      expect(title).toContain(lang.cards[351]!.title);
      expect(title).toMatch(/1 (Credit|credit|crédit)\b/);
      expect(title).toMatch(pattern);
      expect(title).toMatch(/gemischt|shuffled|mélangée/);
    });
  const events = getPlayerView(installed, "runner").publicEvents.slice(-3);
  const [first, second, last] = [events[0]!, events[1]!, events[2]!];
  for (const invalid of [
    { ...second, turnSerial: first.turnSerial! + 1 },
    { ...second, stateVersionBefore: first.stateVersionBefore },
    {
      ...second,
      publicPayload: { ...second.publicPayload, sourceDefinitionId: 311 },
    },
    {
      ...second,
      publicPayload: { ...second.publicPayload, actor: "corp" as const },
    },
  ])
    expect(
      chronicleEventProjectionPlan([first, invalid]).suppressedEventIds.size,
    ).toBe(0);
  const mismatch = {
    ...last,
    publicPayload: {
      ...last.publicPayload,
      drawInstallTargetDefinitionId: 668,
    },
  };
  expect(
    chronicleEventProjectionPlan([
      first,
      second,
      mismatch,
    ]).suppressedEventIds.has(second.eventId),
  ).toBe(false);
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
        if (lang.locale === "de") {
          expectDirectDecision(event, side, lang.cards);
          expectIndependentPlacement(event, side, lang.cards, 722);
        }
        const namedFort = new RegExp(
          `(?:Remote|Serveur distant|Außenfort) ${slot}\\b`,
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
          expect(titles).toEqual(overloads);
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
  const pending = toll.choose(toll.run(toll.fixture(5, 1, "new_remote", true)), "take_tag");
  expect(pending.runner.tags).toBe(1);
  const state = toll.choose(pending, "remove_1");
  expect(state.runner.tags).toBe(0);
  for (const side of ["runner", "corp"] as const) {
    const events = getPlayerView(state, side).publicEvents.slice(-3);
    expect([...chronicleEventProjectionPlan(events).suppressedEventIds]).toEqual(
      events.slice(0, -1).map((event) => event.eventId),
    );
    for (const lang of languages)
      for (const mode of ["simple", "full"] as const) {
        const { html } = panel(events, side, lang, mode);
        const text = accessibleCreditText(html);
        const removal = lang.messages.Chronicle.details.runTagReceiptRemovalPaid.replace(
          "{source}", lang.cards[678]!.title,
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
          expect(
            markupText(html),
          ).not.toContain(trash(source));
          expect(html).not.toContain('data-credit-amount="0"');
          if (source === 734)
            expect(titles.join(" ")).toMatch(/4 (Credits|credits|crédits)/);
        }
    }
  }
});
