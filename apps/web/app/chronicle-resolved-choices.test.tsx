import { nextOpponentReveal } from "../features/actions/access-review-derivation";
import { expectDirectDecision, expectIndependentPlacement } from "../test-utils/chronicle-direct";
import { accessibleCreditText, markupText, markupElementTexts } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { toPublicEvent } from "../../../packages/engine/src/game/view/public-event-view";
import { projectChronicleSequences, readStackInspectionReceipt, type GameState, type PublicGameEvent, type PublicChroniclePart, type PublicStackInspectionFacts, type Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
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
import { formatChronicleResultList } from "../features/chronicle/model/result-list";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleEventProjectionPlan, formatChronicleEffectItems, formatChronicleEvent } from "./chronicle";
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
  side: Side | "observer",
  language: (typeof languages)[number],
  detailMode: "simple" | "medium" | "full",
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
    const inspection = events[0]!.publicPayload.chronicleParts?.find(part=>part.receipt.kind==="stackInspection");
    if (search || inspection) {
      const plan = chronicleSequencePresentation(events, languages[0]!.cards, "de");
      expect(plan.diagnostics).toEqual([]);
      const lists = [...plan.resultLists.listsByAnchor.values()].flat()
        .filter(list => list.startId === (inspection?.startId ?? 7));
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
        check(search || inspection ? accessibleCreditText(html) : titles[0]!, lang);
        const tail = panel(events, side, lang, mode, true);
        if (search) {
          expect(tail.titles).toHaveLength(1);
          expect(tail.titles[0]).toContain(lang.cards[source]!.title);
          const shuffled = events.some(event => event.publicPayload.shufflePerformed === true);
          const shuffleText = lang.messages.Chronicle.details.searchShuffled;
          if (length === 2 && shuffled) expect(accessibleCreditText(tail.html)).toContain(shuffleText);
          if (!shuffled) expect(accessibleCreditText(tail.html)).not.toContain(shuffleText);
          expect(accessibleCreditText(html).split(shuffleText)).toHaveLength(shuffled ? 2 : 1);
        } else if (inspection) {
          expect(tail.titles.some(title=>title.includes(lang.cards[source]!.title))).toBe(true);
          expect(tail.html).not.toContain('class="turnActionBadge ');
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
  let beforeInspection = state;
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
    beforeInspection = state;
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
  return { beforeInspection, open: state, done: applyChoice(state, "runner", selected.id) };
}

/** Actual recorded native transition and replay, then every locale/view/mode
 * on its own public projection (not a fabricated public event or JSON replay). */
function nativeInspectionMatrix(initial: GameState, state: GameState, source: number, target?: number) {
  const actual = state.eventLog.slice(initial.eventLog.length);
  const replay = replayEvents(initial, actual);
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
  for (const side of ["runner", "corp", "observer"] as const) {
    const view = (current: GameState) => side === "observer"
      ? current.eventLog.slice(-actual.length).map(toPublicEvent)
      : getPlayerView(current,side).publicEvents.slice(-actual.length);
    const events = view(state);
    const replayEventsForView = view(replay.state);
    expect(replayEventsForView).toEqual(events);
    const parts = events.map(event=>event.publicPayload.chronicleParts!.find(part=>part.receipt.kind==="stackInspection")!);
    expect(parts.every(part=>part.sourceDefinitionId===source)).toBe(true);
    const facts = events.map((event,index)=>readStackInspectionReceipt(event,parts[index]!)!);
    expect(facts.every(Boolean)).toBe(true);
    const snapshot=structuredClone(events);
    for (const lang of languages) for (const mode of ["simple","medium","full"] as const) {
      const t=createTranslator({locale:lang.locale,messages:lang.messages,namespace:"Chronicle"});
      const projected=chronicleSequencePresentation(events,lang.cards,lang.locale);
      expect(projected.diagnostics).toEqual([]);
      expect([...projected.resultLists.listsByAnchor.values()].flat().filter(list=>list.sourceDefinitionId===source).map(list=>list.steps.map(step=>step.event.eventId))).toEqual([events.map(event=>event.eventId)]);
      const live=panel(events,side,lang,mode);
      expect(panel(replayEventsForView,side,lang,mode).html).toBe(live.html);
      const text=accessibleCreditText(live.html);
      const sourceTitles=live.titles.filter(title=>title.includes(lang.cards[source]!.title));
      expect(sourceTitles).toHaveLength(1);
      expect(sourceTitles[0]!.split(lang.cards[source]!.title)).toHaveLength(2);
      if(target!==undefined && !facts.some(fact=>fact.phase==="selected" && fact.foundDefinitionIds.includes(target)))
        expect(text).not.toContain(lang.cards[target]!.title);
      expect(live.html.match(/class="turnActionBadge /g)).toHaveLength(1);
      expect(live.html.includes('data-result-status="open"')).toBe(parts.at(-1)!.status==="open");
      for (const fact of facts) {
        if(fact.phase==="opened") expect(text).toContain(t("resultList.inspectionLooked",{count:fact.lookedCount}));
        if(fact.phase==="empty") expect(text).toContain(t("resultList.inspectionEmpty"));
        if(fact.phase==="selected") {
          const count=fact.foundDefinitionIds.length;
          expect(text).toContain(count?t("details.stackInspectionAdded",{count,cards:fact.foundDefinitionIds.map(id=>lang.cards[id]!.title).join(", ")}):t("details.stackInspectionSkipped"));
          if(count) expect(text).toContain(t("resultList.paid",{amount:fact.paidCredits}));
          if(fact.remainder==="shuffled") expect(text).toContain(t("details.searchShuffled"));
          if(fact.remainder==="ordering" && parts.at(-1)!.status==="open") expect(text).toContain(t("details.stackInspectionOrderPending",{count:fact.remainderCount}));
        }
        if(fact.phase==="ordered") expect(text).toContain(t("details.stackInspectionBottomDone",{count:fact.remainderCount}));
      }
    }
    expect(events).toEqual(snapshot);
  }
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
    const { beforeInspection, open, done } = search(source, target);
    const inspection=[363,381,387].includes(source);
    const review = (state: GameState, side: "corp" | "runner") =>
      nextOpponentReveal(getPlayerView(state, side).publicEvents, [], {}, side);
    expect(review(open, "corp")).toBeNull();
    expect(review(done, "runner")).toBeNull();
    if ([299, 301, 311].includes(source)) expect(review(done, "corp")).toBeNull();
    else expect(review(done, "corp")).toMatchObject({
      description: { source: { definitionId: source } },
      revealedCards: [{ definitionId: target }],
    });
    if(inspection) {nativeInspectionMatrix(beforeInspection,open,source,target);nativeInspectionMatrix(beforeInspection,done,source,target);}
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
    if (open.pendingChoice!.minSelections === 0) {
      const declined=applyChoices(open,"runner",[]);
      if(inspection) nativeInspectionMatrix(beforeInspection,declined,source,target);
      singleResult(
        declined,
        2,
        source,
        (title, lang) => {
          expect(title).not.toContain(lang.cards[target]!.title);
          expect(title).toMatch(/keine Karte|no cards|aucune carte/i);
        },
      );
    }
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
    expect(plan.suppressedEventIds.has(opening!.eventId)).toBe(false);
    expect(plan.actionUseByEventId[opening!.eventId]).toEqual(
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
    const display = chronicleSequencePresentation(extra,languages[0]!.cards,"de").present(extra[0]!);
    expect(display.publicPayload.resolvedEffects?.some(e=>e.effectId===id)).toBe(false);
    const lines = formatChronicleEffectItems(display, side, languages[0]!.cards, undefined, {eventItemSuppressed:false});
    expect(lines.map(line=>line.id)).toContain(`${opening!.eventId}:effect:${extraId}`);
    expect(lines.map(line=>line.id)).not.toContain(`${opening!.eventId}:effect:${id}`);
    const renderedExtra=panel(extra, side, languages[0]!, "simple");
    expect(renderedExtra.html).toContain(`data-read-key="${opening!.eventId}:effect:${extraId}"`);
    expect(renderedExtra.html).not.toContain(`data-read-key="${opening!.eventId}:effect:${id}"`);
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
      const rejected = chronicleSequencePresentation(bad,languages[0]!.cards,"de");
      const lists=[...rejected.resultLists.listsByAnchor.values()].flat();
      const stepIds=lists.flatMap(list=>list.steps.map(step=>step.event.eventId));
      if(variant==="missing-result-claim") {
        expect(stepIds).toEqual([opening!.eventId]);
        expect(rejected.resultLists.claimsByEvent.get(opening!.eventId)?.inspectionPrimary).toBeDefined();
        expect(rejected.resultLists.claimsByEvent.get(result!.eventId)?.inspectionPrimary).toBeUndefined();
        expect(rejected.diagnostics.some(d=>d.eventId===result!.eventId&&d.code==="invalid_part")).toBe(true);
      } else if(variant==="wrong-legacy-result" || variant==="wrong-shuffle-remainder") {
        expect(stepIds).toContain(result!.eventId); // closed local receipt remains factual
        expect(rejected.resultLists.claimsByEvent.get(result!.eventId)?.inspectionPrimary).toBeUndefined();
        expect(rejected.diagnostics.some(d=>d.eventId===result!.eventId&&d.code==="invalid_receipt")).toBe(true);
      } else {
        expect(stepIds).not.toContain(opening!.eventId);
        expect(rejected.resultLists.claimsByEvent.get(opening!.eventId)?.inspectionPrimary).toBeUndefined();
      }
      if (variant === "wrong-shuffle-remainder")
        expect(chronicleSequencePresentation(bad).diagnostics.some(d => d.code === "invalid_receipt")).toBe(true);
      if (variant === "duplicate-claim" || variant === "wrong-slot") {
        expect(chronicleSequencePresentation(bad).present(bad[0]!).publicPayload.resolvedEffects?.some(e=>e.effectId===id)).toBe(true);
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
  const initial=state;
  state=apply(state,"runner",a=>a.type==="install_card" && a.source===sourceId);
  const started=state;
  state=applyChoices(state,"runner",[]);
  const selected=state;
  expect(selected.pendingChoice).toBeDefined();
  const remaining=selected.pendingChoice!.options.length;
  state=applyChoices(state,"runner",selected.pendingChoice!.options.map(o=>o.id).reverse());
  expect(state.pendingChoice).toBeUndefined();
  for(const native of [started,selected,state]) nativeInspectionMatrix(initial,native,1236);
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
    expect(plan.suppressedEventIds.size).toBe(0);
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
    expect(chronicleSequencePresentation(missingBothContinuationProofs).present(events[0]!).publicPayload.resolvedEffects?.some(e=>e.effectId===openingEffect.effectId)).toBe(false);
    // Damage each field individually and together, in either continuation or both.
    for (const fields of [["chronicleParts"], ["stackInspectionResults"], ["chronicleParts", "stackInspectionResults"]] as const) {
      for (const positions of [[1], [2], [1, 2]] as const) {
        const damaged = structuredClone(events);
        for (const position of positions) for (const field of fields) delete damaged[position]!.publicPayload[field];
        const rejected = chronicleSequencePresentation(damaged,languages[0]!.cards,"de");
        const adopted=[...rejected.resultLists.listsByAnchor.values()].flat().flatMap(list=>list.steps.map(step=>step.event.eventId));
        // Shared rejects the identifiable group when a claim survives without
        // its corresponding receipt; a genuinely missing claim can leave valid
        // local opening facts. Never manufacture a local step for rejected groups.
        const rejectedWholeGroup=fields.length===1 && fields[0]==="stackInspectionResults";
        if(rejectedWholeGroup) {
          expect(adopted).toEqual([]);
          expect(rejected.resultLists.claimsByEvent.get(events[0]!.eventId)?.inspectionPrimary).toBeUndefined();
        } else {
          expect(adopted).toContain(events[0]!.eventId);
          expect(rejected.resultLists.claimsByEvent.get(events[0]!.eventId)?.inspectionPrimary).toBeDefined();
        }
        for (const position of positions) {
          const id=events[position]!.eventId;
          expect(adopted).not.toContain(id);
          expect(rejected.resultLists.claimsByEvent.get(id)?.inspectionPrimary).toBeUndefined();
          expect(rejected.diagnostics.some(d=>d.eventId===id && (d.code==="invalid_part"||d.code==="invalid_receipt"))).toBe(true);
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

/** Controlled public receipts only; no private stack/choice data is constructed or executed. */
function inspectionPublicEvent(origin: number, facts: PublicStackInspectionFacts): PublicGameEvent {
  const opening = facts.phase === "opened" || facts.phase === "empty";
  const step = opening ? 0 : facts.phase === "selected" ? 1 : 2;
  const receipt: PublicChroniclePart["receipt"] =
    facts.phase === "opened" || facts.phase === "empty"
      ? {kind:"stackInspection",phase:facts.phase,effectId:0}
      : {kind:"stackInspection",phase:facts.phase};
  const sourceDefinitionId = 1236, startId = 32;
  const part: PublicChroniclePart = {originStateVersion:origin,startId,step,owner:"runner",sourceDefinitionId,
    status:facts.phase === "opened" || facts.phase === "selected" && facts.remainder === "ordering" ? "open":"completed",receipt};
  return {eventId:origin+step+1,stateVersionBefore:origin+step-1,stateVersionAfter:origin+step,
    turnSerial:4,type:opening?"install_card":"resolve_choice",publicPayload:{actor:"runner",
      chronicleParts:[part],stackInspectionResults:[{originStateVersion:origin,startId,sourceDefinitionId,facts}],
      ...(opening && {resolvedEffects:[{effectId:0,kind:"look_top_stack_take_matching",side:"runner",visibility:"public",
        sourceDefinitionId,amount:facts.lookedCount}]})}};
}
it.each(languages)("formats accepted synthetic public inspection result rows in $locale", ({locale,messages,cards}) => {
  const t = createTranslator({locale,messages,namespace:"Chronicle",onError:e=>{throw e;}}) as never as import("./chronicle").ChronicleTranslate;
  const format = (facts: PublicStackInspectionFacts[]) => {
    const events = facts.map(f=>inspectionPublicEvent(10,f));
    const accepted = projectChronicleSequences(events);
    expect(accepted.diagnostics).toEqual([]);
    const sequence = accepted.sequences[0]!;
    expect(sequence.condition).toBe("continuous");
    const result = formatChronicleResultList({sourceDefinitionId:1236,owner:"runner",anchor:events[0]!,
      startId:32,ownsAction:false,steps:sequence.steps.map(step=>({step,event:accepted.history.eventAt(step.event)!}))},cards,t);
    expect(result.title).toBe(t("resultList.source",{source:cards[1236]!.title}));
    expect(result.actionUse).toBeUndefined();
    return result.resultLines!;
  };
  const opened = {phase:"opened",lookedCount:4} as const;
  const selected = {phase:"selected",lookedCount:4,foundDefinitionIds:[602],paidCredits:2,remainderCount:3,remainder:"ordering"} as const;
  const paid = {...selected,foundDefinitionIds:[602]};
  expect(format([opened]).map(r=>[r.key,r.pending])).toEqual([["inspection:looked",undefined],["inspection:choice",true]]);
  const empty = format([{phase:"empty",lookedCount:0}]);
  expect(empty.map(r=>r.text)).toEqual([t("resultList.inspectionEmpty")]);
  const pending = format([opened,paid]);
  expect(pending.map(r=>[r.key,r.pending])).toEqual([["inspection:looked",undefined],["inspection:found",undefined],
    ["inspection:payment",undefined],["inspection:remainder",true]]);
  expect(pending[1]!.cardDefinitionIds).toEqual([602]);
  expect(pending[2]!.text).toBe(t("resultList.paid",{amount:2}));
  const ordered = format([opened,paid,{phase:"ordered",remainderCount:3}]);
  expect(ordered.filter(r=>r.pending)).toHaveLength(0);
  expect(ordered.at(-1)!.text).toBe(t("details.stackInspectionBottomDone",{count:3}));
  const declined = format([opened,{...paid,foundDefinitionIds:[],paidCredits:0,remainderCount:4,remainder:"shuffled"}]);
  expect(declined.map(r=>r.text)).toEqual([t("resultList.inspectionLooked",{count:4}),t("details.stackInspectionSkipped"),t("details.searchShuffled")]);
  const free = format([{phase:"opened",lookedCount:1},{...paid,lookedCount:1,paidCredits:0,remainderCount:0,remainder:"bottom"}]);
  expect(free[2]!.text).toBe(t("resultList.paid",{amount:0}));
  expect(free[3]!.text).toBe(t("resultList.inspectionNoRemainder"));
});

it.each(languages)("binds synthetic public inspection list and exact claims in $locale", (lang) => {
  const opening=inspectionPublicEvent(10,{phase:"opened",lookedCount:4});
  opening.type="activated_card_ability";
  Object.assign(opening.publicPayload,{sourceDefinitionId:1236,hiddenZoneAction:"p3_37_look_top_stack_take_matching",
    privateLookCount:4,actionCostClicks:1,turnActionOrdinalStart:1,turnActionOrdinalEnd:1});
  const result=inspectionPublicEvent(10,{phase:"selected",lookedCount:4,foundDefinitionIds:[602],
    paidCredits:2,remainderCount:3,remainder:"ordering"});
  Object.assign(result.publicPayload,{sourceDefinitionId:1236,hiddenZoneAction:"p3_37_look_top_stack_take_matching",
    privateLookCount:4,takenCardCount:1,paidCredits:2,publicRevealKind:"reveal",publicRevealDefinitionIds:"602",
    shufflePerformed:false,stackRemainderCount:3,stackRemainderPending:true});
  const ordered=inspectionPublicEvent(10,{phase:"ordered",remainderCount:3});
  Object.assign(ordered.publicPayload,{sourceDefinitionId:1236,hiddenZoneAction:"stack_inspection_remainder",
    shufflePerformed:false,stackRemainderCount:3,stackRemainderPending:false});
  // Independent public effect has the same nature and source but a different actual slot.
  opening.publicPayload.resolvedEffects!.push({...opening.publicPayload.resolvedEffects![0]!,effectId:1});
  opening.publicPayload.paidCredits=7; // independent opening payment, not a selected receipt
  const events=[opening,result,ordered], untouched=structuredClone(events);
  const model=chronicleSequencePresentation(events,lang.cards,lang.locale);
  expect(model.diagnostics).toEqual([]);
  const list=model.resultLists.listsByAnchor.get(opening.eventId)![0]!;
  expect(list.steps.map(s=>s.event.eventId)).toEqual(events.map(e=>e.eventId));
  expect(model.present(opening).publicPayload.resolvedEffects?.map(e=>e.effectId)).toEqual([1]);
  expect(model.present(opening).publicPayload.paidCredits).toBe(7);
  expect(model.present(result).publicPayload.hiddenZoneAction).toBeUndefined();
  expect(model.present(result).publicPayload.paidCredits).toBeUndefined();
  for (const side of ["runner","corp","observer"] as const) for(const mode of ["simple","medium","full"] as const) {
    const {html}=panel(events,side,lang,mode);
    expect(html.match(new RegExp(`data-read-key="${opening.eventId}:results:32"`,"g"))).toHaveLength(1);
    expect(html.match(new RegExp(`data-read-key="${opening.eventId}:effect:1"`,"g"))).toHaveLength(1);
    expect(html).not.toContain(`data-read-key="${opening.eventId}:effect:0"`);
    expect(html.match(/class="turnActionBadge /g)).toHaveLength(1);
    expect(html).not.toContain('data-result-status="open"');
    const clipped=panel([result,ordered],side,lang,mode);
    expect(clipped.html).toContain('data-chronicle-diagnostic="missing_start"');
    expect(clipped.html).not.toContain('class="turnActionBadge ');
    expect(clipped.html).toContain(`data-read-key="${result.eventId}:results:32"`);
    expect(clipped.html).toContain(`data-read-key="${ordered.eventId}:results:32"`);
  }
  expect(events).toEqual(untouched);
  const withIndependentMark=structuredClone(events);
  Object.assign(withIndependentMark[1]!.publicPayload,{actionCostClicks:1,turnActionOrdinalStart:2,turnActionOrdinalEnd:2});
  const renderedMark=panel(withIndependentMark,"observer",lang,"simple");
  expect(renderedMark.html.match(/class="turnActionBadge /g)).toHaveLength(2);
  const invalidIndependentMark=structuredClone(withIndependentMark);
  invalidIndependentMark[1]!.publicPayload.paidCredits=99;
  const renderedInvalidMark=panel(invalidIndependentMark,"observer",lang,"simple");
  expect(renderedInvalidMark.html.match(/class="turnActionBadge /g)).toHaveLength(2);
  const missingIndependentMark=structuredClone(withIndependentMark);
  delete missingIndependentMark[1]!.publicPayload.chronicleParts;
  const renderedMissingMark=panel(missingIndependentMark,"observer",lang,"simple");
  expect(renderedMissingMark.html.match(/class="turnActionBadge /g)).toHaveLength(2);
  const directContext={cardPresentationsById:lang.cards,translate:createTranslator({locale:lang.locale,messages:lang.messages,namespace:"Chronicle",onError(e){throw e;}}) as never as import("./chronicle").ChronicleTranslate};
  const expectedFee=directContext.translate("event.badPublicityResponseRez",{source:lang.cards[114]!.title,credits:3});
  // Controlled independent public action and outcome composition. These are
  // not native additional games: the same accepted inspection facts and its
  // neighboring action/fee/effect facts vary independently.
  for(const validity of ["valid","invalid","missing"] as const) for(const marked of [false,true] as const) for(const fee of [false,true] as const) {
    const history=structuredClone(marked?withIndependentMark:events);
    const event=history[1]!;
    if(validity==="invalid") event.publicPayload.paidCredits=99;
    if(validity==="missing") delete event.publicPayload.chronicleParts;
    if(fee) {
      Object.assign(event.publicPayload,{badPublicityResponseRezCredits:3,badPublicityResponseRezDefinitionId:114});
      event.publicPayload.resolvedEffects=[{effectId:5,kind:"gain_credits",amount:4,side:"runner",sourceDefinitionId:718,visibility:"public"}];
    }
    const before=structuredClone(history);
    const plan=chronicleSequencePresentation(history,lang.cards,lang.locale);
    expect(!!plan.resultLists.claimsByEvent.get(event.eventId)?.inspectionPrimary).toBe(validity==="valid");
    const adopted=[...plan.resultLists.listsByAnchor.values()].flat().flatMap(list=>list.steps.map(step=>step.event.eventId));
    expect(adopted.includes(event.eventId)).toBe(validity!=="missing");
    expect(adopted).toContain(opening.eventId);
    const diag=validity==="invalid"?"invalid_receipt":validity==="missing"?"invalid_part":undefined;
    if(diag) expect(plan.diagnostics.some(d=>d.eventId===event.eventId&&d.code===diag)).toBe(true);
    const display=panel(history,"observer",lang,"simple"), content=accessibleCreditText(display.html);
    expect(display.html.match(/class="turnActionBadge /g)).toHaveLength(marked?2:1);
    const actualBadges=markupElementTexts(display.html,"span",{name:"class",value:"turnActionBadge side-runner"});
    const expectedBadges=(marked?[1,2]:[1]).map(start=>`${start}${directContext.translate("actionUse.single",{start})}`);
    expect(actualBadges.sort()).toEqual(expectedBadges.sort());
    if(diag) expect(display.html).toContain(`data-chronicle-diagnostic="${diag}"`);
    expect(content).not.toContain(directContext.translate("resultList.paid",{amount:99}));
    if(fee) {
      expect(content.split(expectedFee)).toHaveLength(2);
      expect(display.html.match(new RegExp(`data-read-key="${event.eventId}:effect:5"`,"g"))).toHaveLength(1);
    }
    const direct=formatChronicleEvent(event,"observer",directContext);
    expect(direct.diagnostic).toBe(diag?"stack-inspection-invalid":undefined);
    if(marked) expect(direct.actionUse).toEqual({clicks:1,start:2,end:2,label:"2",title:directContext.translate("actionUse.single",{start:2})});
    else expect(direct.actionUse).toBeUndefined();
    expect(JSON.stringify(direct)).not.toContain(directContext.translate("resultList.paid",{amount:99}));
    if(fee) {
      expect([direct.title,direct.description].join(" ").split(expectedFee)).toHaveLength(2);
      const independent=formatChronicleEffectItems(plan.present(event),"observer",lang.cards,directContext.translate,{eventItemSuppressed:false});
      expect(independent.map(item=>item.id)).toContain(`${event.eventId}:effect:5`);
    }
    if(diag) expect(direct.resultLines?.some(row=>row.text===directContext.translate("resultList.paid",{amount:2}))??false).toBe(false);
    expect(history).toEqual(before);
  }
  // Neither a click count without ordinal, nor an inherited context badge,
  // is enough to fabricate a separately paid continuation.
  const incompleteMark=structuredClone(invalidIndependentMark);
  delete incompleteMark[1]!.publicPayload.turnActionOrdinalStart;
  delete incompleteMark[1]!.publicPayload.turnActionOrdinalEnd;
  expect(panel(incompleteMark,"observer",lang,"simple").html.match(/class="turnActionBadge /g)).toHaveLength(1);
  expect(formatChronicleEvent(incompleteMark[1]!,"observer",{...directContext,actionUse:{clicks:1,start:2,end:2,label:"2",title:"inherited"}}).actionUse).toBeUndefined();
  const inheritedContext={...directContext,actionUse:{clicks:1,start:9,end:9,label:"9",title:"inherited"}};
  const validWithoutLocalMark=formatChronicleEvent(result,"observer",inheritedContext);
  expect(validWithoutLocalMark.actionUse).toBeUndefined();
  expect(validWithoutLocalMark.diagnostic).toBeUndefined();
  const validWithLocalMark=formatChronicleEvent(withIndependentMark[1]!,"observer",inheritedContext);
  expect(validWithLocalMark.actionUse).toEqual({clicks:1,start:2,end:2,label:"2",title:directContext.translate("actionUse.single",{start:2})});
  expect(validWithLocalMark.actor).toBe("runner");
  expect(validWithLocalMark.diagnostic).toBeUndefined();
  for (const e of events) {
    const direct = formatChronicleEvent(e,"observer",{cardPresentationsById:lang.cards,
      translate:createTranslator({locale:lang.locale,messages:lang.messages,namespace:"Chronicle",onError(e){throw e;}}) as never as import("./chronicle").ChronicleTranslate});
    expect(direct.diagnostic).toBeUndefined();
    expect(direct.resultLines?.length).toBeGreaterThan(0);
  }

  const gapped=chronicleSequencePresentation([opening,ordered],lang.cards,lang.locale);
  expect(gapped.diagnostics.some(d=>d.code==="step_gap")).toBe(true);
  expect(gapped.resultLists.listsByAnchor.get(opening.eventId)?.[0]?.steps).toHaveLength(1);
  expect(gapped.resultLists.listsByAnchor.get(ordered.eventId)?.[0]?.steps).toHaveLength(1);

  const broken=structuredClone(events);
  broken[0]!.publicPayload.chronicleParts!.push(structuredClone(broken[0]!.publicPayload.chronicleParts![0]!));
  const rejected=chronicleSequencePresentation(broken,lang.cards,lang.locale);
  expect(rejected.diagnostics.some(d=>d.code==="duplicate_receipt")).toBe(true);
  expect(rejected.resultLists.listsByAnchor.size).toBe(0);
  expect(rejected.present(broken[0]!).publicPayload.resolvedEffects?.map(e=>e.effectId)).toEqual([0,1]);
  expect(rejected.present(broken[0]!).stackInspectionPrimaryHandled).toBe(true);
  expect(formatChronicleEvent(broken[0]!,"observer",{cardPresentationsById:lang.cards}).diagnostic).toBe("stack-inspection-invalid");

  const missing=structuredClone(events);
  delete missing[1]!.publicPayload.chronicleParts;
  const noClaim=chronicleSequencePresentation(missing,lang.cards,lang.locale);
  expect(noClaim.diagnostics.some(d=>d.eventId===result.eventId && d.code==="invalid_part")).toBe(true);
  expect(noClaim.resultLists.listsByAnchor.has(result.eventId)).toBe(false);

  const mismatch=structuredClone(events);
  mismatch[1]!.publicPayload.paidCredits=99;
  const badFlat=chronicleSequencePresentation(mismatch,lang.cards,lang.locale);
  expect(badFlat.diagnostics.some(d=>d.eventId===result.eventId && d.code==="invalid_receipt")).toBe(true);
  expect(badFlat.present(mismatch[1]!).publicPayload.paidCredits).toBe(99);
  // Controlled, unavailable public catalog title. The actual independent
  // public effect remains rendered; no guessed name or lost diagnostic.
  const unknown=structuredClone(events);
  const local=unknown[1]!.publicPayload.stackInspectionResults![0]!.facts;
  if (local.phase!=="selected") throw Error("expected synthetic selection");
  local.foundDefinitionIds=[999999];
  unknown[1]!.publicPayload.publicRevealDefinitionIds="999999";
  const unavailable=chronicleSequencePresentation(unknown,lang.cards,lang.locale);
  expect(unavailable.resultLists.listsByAnchor.size).toBe(0);
  expect(unavailable.diagnostics.some(d=>d.eventId===result.eventId && d.code==="invalid_receipt")).toBe(true);
  const unavailablePanel=panel(unknown,"observer",lang,"simple");
  expect(unavailablePanel.html).toContain('data-chronicle-diagnostic="invalid_receipt"');
  expect(unavailablePanel.html).toContain(`data-read-key="${opening.eventId}:effect:1"`);
  expect(unavailablePanel.html).not.toContain(`data-read-key="${opening.eventId}:results:32"`);
  expect(formatChronicleEvent(unknown[1]!,"observer",{cardPresentationsById:lang.cards}).diagnostic).toBe("stack-inspection-invalid");
});

it.each(languages)("keeps public inspection install, separate starts and accepted delivery in $locale", (lang)=>{
  const t=createTranslator({locale:lang.locale,messages:lang.messages,namespace:"Chronicle",onError(e){throw e;}}) as never as import("./chronicle").ChronicleTranslate;
  const install=inspectionPublicEvent(30,{phase:"opened",lookedCount:1});
  Object.assign(install.publicPayload,{sourceDefinitionId:1236,cardDefinitionId:1236,
    hiddenZoneAction:"p3_37_look_top_stack_take_matching",privateLookCount:1,
    actionCostClicks:1,turnActionOrdinalStart:1,turnActionOrdinalEnd:1,installCostPaid:0,
    runnerInstallNormalCreditsPaid:0,runnerInstallHostedCreditsPaid:0,runnerInstallRecurringCreditsPaid:0,runnerInstallTemporaryCreditsPaid:0});
  const skip=inspectionPublicEvent(30,{phase:"selected",lookedCount:1,foundDefinitionIds:[],paidCredits:0,remainderCount:1,remainder:"bottom"});
  Object.assign(skip.publicPayload,{sourceDefinitionId:1236,hiddenZoneAction:"p3_37_look_top_stack_take_matching",
    privateLookCount:1,takenCardCount:0,paidCredits:0,shufflePerformed:false,stackRemainderCount:1,stackRemainderPending:false});
  const one=chronicleSequencePresentation([install,skip],lang.cards,lang.locale);
  expect(one.diagnostics).toEqual([]);
  expect(one.resultLists.listsByAnchor.get(install.eventId)![0]!.ownsInstallation).toBe(true);
  for(const side of ["runner","corp","observer"] as const) for(const mode of ["simple","medium","full"] as const) {
    const rendered=panel([install,skip],side,lang,mode);
    expect(rendered.titles.filter(title=>title.includes(lang.cards[1236]!.title))).toHaveLength(1);
    expect(rendered.html.match(/class="turnActionBadge /g)).toHaveLength(1);
    expect(accessibleCreditText(rendered.html)).toContain(t("details.installCost",{total:0}));
    expect(accessibleCreditText(rendered.html)).toContain(t("details.stackInspectionSkipped"));
    expect(rendered.html).not.toContain('data-result-status="open"');
  }
  // Controlled, public-only closure of Slot 7 with separate automatic receipt.
  const sourceDefinitionId=1247, targetDefinitionId=1236;
  function searchStep(step:number,phase:"opened"|"offered"|"installed"):PublicGameEvent {
    const part:PublicChroniclePart={originStateVersion:40,startId:7,step,owner:"runner",sourceDefinitionId,
      status:phase==="installed"?"completed":"open",
      receipt:phase==="opened"?{kind:"revealedSearchInstall",phase}:{kind:"revealedSearchInstall",phase,foundDefinitionIds:[targetDefinitionId]}};
    const p:PublicGameEvent["publicPayload"]={actor:"runner",chronicleParts:[part],revealedSearchInstall:true};
    if(step===0) Object.assign(p,{sourceDefinitionId,cardDefinitionId:sourceDefinitionId,hiddenZoneBarrier:true,
      hiddenZoneAction:"p3_37_search_stack_to_grip",searchedZone:"runner_stack",shufflePerformed:false,normalCreditsSpent:1,
      actionCostClicks:1,turnActionOrdinalStart:1,turnActionOrdinalEnd:1});
    if(step===1) Object.assign(p,{sourceDefinitionId,hiddenZoneBarrier:true,hiddenZoneAction:"p3_37_search_stack_to_grip",
      searchedZone:"runner_stack",searchDestination:"runner_grip",shufflePerformed:true,selectedCount:1,movedCardCount:1,
      revealedCount:1,publicRevealKind:"reveal",publicRevealDefinitionId:targetDefinitionId});
    if(step>0) Object.assign(p,{drawInstallFromSearch:true,drawInstallSourceDefinitionId:sourceDefinitionId,
      drawInstallDrawnCount:0,drawInstallStatus:phase});
    if(step===2) Object.assign(p,{drawInstallTargetDefinitionId:targetDefinitionId,drawInstallCredits:0});
    return {eventId:41+step,stateVersionBefore:39+step,stateVersionAfter:40+step,turnSerial:4,
      type:step===0?"play_event":"resolve_choice",publicPayload:p};
  }
  const simultaneous=[searchStep(0,"opened"),searchStep(1,"offered"),searchStep(2,"installed")];
  const automatic=inspectionPublicEvent(42,{phase:"empty",lookedCount:0});
  const final=simultaneous[2]!;
  final.publicPayload.chronicleParts!.push(...automatic.publicPayload.chronicleParts!);
  final.publicPayload.stackInspectionResults=automatic.publicPayload.stackInspectionResults!;
  final.publicPayload.resolvedEffects=automatic.publicPayload.resolvedEffects!;
  const shared=chronicleSequencePresentation(simultaneous,lang.cards,lang.locale);
  expect(shared.diagnostics).toEqual([]);
  expect(shared.resultLists.listsByAnchor.get(simultaneous[0]!.eventId)?.[0]?.startId).toBe(7);
  expect(shared.resultLists.listsByAnchor.get(final.eventId)?.[0]?.startId).toBe(32);
  for(const side of ["runner","corp","observer"] as const) for(const mode of ["simple","medium","full"] as const) {
    const rendered=panel(simultaneous,side,lang,mode);
    expect(rendered.html).toContain(`data-read-key="${simultaneous[0]!.eventId}:results:7"`);
    expect(rendered.html).toContain(`data-read-key="${final.eventId}:results:32"`);
    expect(rendered.html.match(/class="turnActionBadge /g)).toHaveLength(1);
    expect(rendered.html).not.toContain(`data-read-key="${final.eventId}:effect:0"`);
    expect(accessibleCreditText(rendered.html)).toContain(t("resultList.inspectionEmpty"));
  }
  // Explicit controlled two-owner probe, not a played native transition.
  const dual=inspectionPublicEvent(50,{phase:"empty",lookedCount:0});
  dual.type="trigger_ability";
  const second=inspectionPublicEvent(50,{phase:"empty",lookedCount:0});
  const part=second.publicPayload.chronicleParts![0]!;
  part.startId=33;
  if(part.receipt.kind!=="stackInspection" || !("effectId" in part.receipt)) throw Error("expected synthetic empty");
  part.receipt.effectId=1;
  second.publicPayload.stackInspectionResults![0]!.startId=33;
  second.publicPayload.resolvedEffects![0]!.effectId=1;
  dual.publicPayload.chronicleParts!.push(part);
  dual.publicPayload.stackInspectionResults!.push(second.publicPayload.stackInspectionResults![0]!);
  dual.publicPayload.resolvedEffects!.push(second.publicPayload.resolvedEffects![0]!);
  const two=chronicleSequencePresentation([dual],lang.cards,lang.locale);
  expect(two.diagnostics).toEqual([]);
  expect(two.resultLists.listsByAnchor.get(dual.eventId)?.map(plan=>plan.startId)).toEqual([32,33]);
  expect(two.present(dual).publicPayload.resolvedEffects).toEqual([]);
  const renderedDual=panel([dual],"observer",lang,"simple");
  expect(renderedDual.html).toContain(`data-read-key="${dual.eventId}:results:32"`);
  expect(renderedDual.html).toContain(`data-read-key="${dual.eventId}:results:33"`);
  expect(renderedDual.html).not.toContain('class="turnActionBadge ');

  const repeated=panel([dual,structuredClone(dual)],"observer",lang,"simple");
  expect(repeated.html.match(new RegExp(`data-read-key="${dual.eventId}:results:32"`,"g"))).toHaveLength(1);
  expect(repeated.html.match(new RegExp(`data-read-key="${dual.eventId}:results:33"`,"g"))).toHaveLength(1);
  const fresh=structuredClone(dual);
  fresh.historyRevision=1;
  const conflict=panel([dual,fresh],"observer",lang,"simple");
  expect(conflict.html).toContain('data-chronicle-error="ambiguous_history"');
  const replaced=panel([fresh],"observer",lang,"simple");
  expect(replaced.html).toContain(`data-read-key="${fresh.eventId}:results:32"`);
  const afterUndo=panel([install],"observer",lang,"simple");
  expect(afterUndo.html).toContain('data-result-status="open"');
  expect(afterUndo.html).not.toContain(t("details.stackInspectionSkipped"));
  const serialized=JSON.parse(JSON.stringify(simultaneous)) as PublicGameEvent[];
  expect(panel(serialized,"observer",lang,"simple").html).toBe(panel(simultaneous,"observer",lang,"simple").html);
});
