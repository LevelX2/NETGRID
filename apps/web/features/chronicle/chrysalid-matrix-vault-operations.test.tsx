import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "../../../../packages/engine/src/index";
import { addRezzedCorpRootForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply, assertReplay, hostOperations, offer, playOffers, score, VAULT, vaultPosition,
} from "../../../../tests/chrysalid-matrix/contingency-plans-storage-vault/fixture";
import {
  chosenProgram, forcedRecallFixture, recall, singleHardware,
} from "../../../../tests/chrysalid-matrix/forced-recall/fixture";
import { presentation } from "../../test-utils/chronicle-run-start";
import { choiceOptionPresentationLabel } from "../../app/action-board/choice-option";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { accessibleCreditText } from "../../test-utils/markup";
import { ChroniclePanel } from "./ChroniclePanel";
import { formatChronicleEvent } from "./chronicle";

const messages = { de,en,fr };
const cards = {
  1003: { title:"Contingency Plans Storage Vault",type:"agenda",localizations:{de:{title:"Tresor für Notfallpläne",rulesText:""}} },
  500: { title:"Day Shift",type:"operation",localizations:{de:{title:"Tagschicht",rulesText:""}} },
  507: { title:"Night Shift",type:"operation",localizations:{de:{title:"Nachtschicht",rulesText:""}} },
};
const f=vaultPosition(6,"chronicle");
f.state.specialZoneHarness={actor:"corp",cardInstanceId:f.vault,removedFromGame:{visibility:"public"}};
const started=score(f.state,f.vault);
const stored=hostOperations(started,[f.hq,f.archives]);
const passed=hostOperations(started,[]);
const played=apply(stored,playOffers(stored,f.hq)[0]!);
const retired=apply(played,offer(played,"corp",a=>a.type==="move_to_removed_from_game" && a.payload?.cardId===f.vault));

it.each((["de","en","fr"] as const).flatMap(locale=>(["corp","runner"] as const).map(side=>({locale,side})) ))(
  "shows a real score, committed reveal, voluntary decline, paid play and host departure to $side in $locale",
  ({locale,side})=>{
    expect(stored.cardInstances[f.hq]?.hostedOn).toBe(f.vault);
    expect(stored.cardInstances[f.archives]?.hostedOn).toBe(f.vault);
    expect(passed.corp.hq).toContain(f.hq);
    expect(passed.corp.archives).toContain(f.archives);
    expect(played.corp.clicks).toBe(stored.corp.clicks - 1);
    expect(played.corp.credits).toBe(stored.corp.credits + 1);
    expect(played.corp.archives).toContain(f.hq);
    expect(retired.corp.archives.filter(id => id === f.archives)).toHaveLength(1);
    expect(retired.cardInstances[f.archives]?.hostedOn).toBeUndefined();
    const variants=[started,stored,passed,played,retired].map(state=>getPlayerView(state,side).publicEvents.at(-1)!);
    expect(variants[0]?.publicPayload).toMatchObject({scoredAgendaHostedOperationStage:"offered",scoredAgendaHostedOperationMaximum:2});
    expect(JSON.stringify(variants[0])).not.toContain(f.hq);
    expect(variants[1]?.publicPayload).toMatchObject({scoredAgendaHostedOperationStage:"stored",scoredAgendaHostedOperationDefinitionIds:"500,507"});
    expect(variants[2]?.publicPayload).toMatchObject({scoredAgendaHostedOperationStage:"declined",scoredAgendaHostedOperationCount:0});
    expect(variants[3]?.publicPayload).toMatchObject({corpOperationHostDefinitionId:1003,corpOperationHostPlayCredits:0,corpOperationHostPlayActions:1});
    expect(variants[4]?.publicPayload.retiredAgendaHostedOperations).toMatchObject([{agendaDefinitionId:1003,operationDefinitionId:507}]);
    const html=variants.map(event=>renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel events={[event]} side={side} cardDetailsById={{}} cardPresentationsById={cards}
         cardLanguage={locale==="de" ? "de":"en"} displayMode="text-card" detailMode="simple" onFocusCard={()=>{}}/>
      </IntlProvider>)).join("\n");
    const visible = accessibleCreditText(html).replace(/\s+/gu, " ");
    expect(visible).toContain(locale==="de" ? "Tresor für Notfallpläne":"Contingency Plans Storage Vault");
    expect(visible).toContain({de:"verdeckt gehostet",en:"hosted them face down",fr:"hébergées face cachée"}[locale]);
    expect(visible).toContain({de:"keine Operation ab",en:"did not store any Operations",fr:"stocké aucune opération"}[locale]);
    expect(visible).toContain({de:"kamen offen ins Archiv",en:"went to Archives face up",fr:"ont rejoint les Archives face visible"}[locale]);
    expect(visible).toContain({de:"1 Aktion",en:"1 action",fr:"1 action"}[locale]);
  },
);
it.each(["de","en","fr"] as const)("distinguishes the native HQ and Archives options in %s",locale=>{
  const view=getPlayerView(started,"corp"), choice=view.pendingChoice!;
  const label=(id:string)=>choiceOptionPresentationLabel(choice,choice.options.find(o=>o.value===id)!,locale,cards,view);
  expect(label(f.hq)).toMatch(/HQ|QG/);
  expect(label(f.archives)).toMatch(/Archiv|Archives/);
});

it.each(["de", "en", "fr"] as const)(
  "keeps the host and one payment for an operation with its own cost breakdown in %s",
  locale => {
    const { state, source } = forcedRecallFixture();
    const vault = addRezzedCorpRootForTest(state, VAULT, "r1", "vault");
    Object.assign(state.cardInstances[vault]!, { advancementCounters: 5, faceup: false, rezzed: false });
    const ready = hostOperations(score(state, vault), [source]);
    const cards = listPublicCardViews();
    for (const id of [chosenProgram, singleHardware]) {
      const result = apply(ready, offer(ready, "corp", a =>
        a.type === "play_operation" && a.source === source && a.payload?.runnerTitleRecallTargetDefinitionId === id));
      assertReplay(state, result);
      const count = id === chosenProgram ? 2 : 0;
      for (const side of ["corp", "runner"] as const) {
        const { translate: t, cardPresentationsById: names, renderMarkup } = presentation(cards, locale, side);
        const event = getPlayerView(result, side).publicEvents.at(-1)!;
        const html = renderMarkup([event], "simple");
        const text = accessibleCreditText(html);
        const card = names[recall]!.title, host = names[VAULT]!.title;
        expect(text.split(host)).toHaveLength(2);
        expect(text.split(card)).toHaveLength(2);
        expect(text.split(String(5 + count))).toHaveLength(2);
        expect(html.match(/class="turnActionBadge /g)).toHaveLength(1);
        expect(text).toContain(t(count ? "details.runnerTitleRecallResolved" : "details.runnerTitleRecallNone", {
          source: t("details.scoreHostOperationsSource", { card, host, actions: 1 }),
          target: names[id]!.title, count, additional: count, total: 5 + count,
        }));
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "keeps the hosted play, draw and open allocation until the actual payout in %s",
  locale => {
    const source = vaultPosition(6);
    addRezzedCorpRootForTest(source.state, 541, "r2", "firm");
    const fromHand = apply(source.state, offer(source.state, "corp",
      a => a.type === "play_operation" && a.source === source.hq));
    assertReplay(source.state, fromHand);
    const hosted = hostOperations(score(source.state, source.vault), [source.hq]);
    const open = apply(hosted, playOffers(hosted, source.hq)[0]!);
    const cards = listPublicCardViews();
    for (const redirect of [0, 1]) {
      const paid = apply(open, offer(open, "corp", a => a.type === "resolve_choice"), {
        choiceId: open.pendingChoice!.choiceId, selectedOptionIds: [`redirect_${redirect}`],
      });
      assertReplay(source.state, paid);
      for (const side of ["corp", "runner"] as const) {
        const { translate: t, cardPresentationsById: names, renderMarkup, show } = presentation(cards, locale, side);
        const card = names[500]!.title, host = names[1003]!.title, target = names[541]!.title;
        const play = t("details.scoreHostOperationsPlayed", { card, host, credits: 0, actions: 1 });
        const draw = t("details.compactDraw", { amount: 2 });
        const question = t("details.creditGainChoiceOpened", {
          subject: t(side === "corp" ? "actor.you" : "actor.corp"), sourceKnown: "no", source: card, target, amount: 1,
        });
        const receipt = t(redirect ? "details.creditGainRedirected" : "details.creditGainKept", {
          subject: t(side === "corp" ? "actor.you" : "actor.corp"), sourceKnown: "yes",
          source: card, target, pool: 1 - redirect, redirected: redirect, hosted: 2 * redirect,
        });
        if (redirect === 0) {
          const hand = getPlayerView(fromHand, side).publicEvents.at(-1)!;
          const text = accessibleCreditText(renderMarkup([hand], "simple"));
          expect(text).not.toContain(host);
          expect(text.split(card)).toHaveLength(2);
          expect(text).toContain(draw);
          expect(text.indexOf(card)).toBeLessThan(text.indexOf(draw));
          expect(text.indexOf(draw)).toBeLessThan(text.indexOf(question));
        }
        const event = getPlayerView(open, side).publicEvents.at(-1)!;
        expect(show(event).title).toContain(question);
        if (locale === "de")
          expect(formatChronicleEvent(event, side, { cardPresentationsById: names }).title).toBe(show(event).title);
        for (const pending of [true, false]) {
          const events = pending ? [event] : getPlayerView(paid, side).publicEvents.slice(-2);
          const html = renderMarkup(events, "simple");
          const text = accessibleCreditText(html);
          expect(html.match(/class="turnActionBadge /g)).toHaveLength(1);
          expect(text.split(play.replace(/\.$/u, ""))).toHaveLength(2);
          expect(text.split(draw)).toHaveLength(2);
          expect(text.indexOf(host)).toBeLessThan(text.indexOf(draw));
          if (pending) expect(text.indexOf(draw)).toBeLessThan(text.indexOf(question));
          expect(text.split(question)).toHaveLength(pending ? 2 : 1);
          expect(text.split(receipt)).toHaveLength(pending ? 1 : 2);
          expect(text.split(card)).toHaveLength(pending ? 2 : 3);
          expect(text).not.toContain(source.hq);
        }
      }
    }
  },
);
