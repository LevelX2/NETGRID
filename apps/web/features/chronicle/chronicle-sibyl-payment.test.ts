import { RunPaymentScope } from "./model/run-credit-payment";
import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { toPublicEventForSide, validateGameState, replayEvents, hashState } from "@netgrid/engine";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import {
  apply,
  sibylEncounter,
} from "../../../../tests/maintenance-window/paystop-tag/fixture";
import { getLegalActions } from "@netgrid/engine";
import type { GameEvent, PublicGameEvent, PublicRunCreditPayment, PublicResolvedGameEffect } from "@netgrid/shared";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { encounter, openModes, choose, offer, apply as applyModal } from "../../../../tests/maintenance-window/modal-ice/fixture";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };
const presentations = { 642: { title: "Sibyl" }, 659: { title: "Iris" }, 210: { title: "Bank" }, 223: { title: "Cloak" } };
const viewers = ["runner", "corp", "observer"] as const;
const publicEvent = (e: GameEvent, side: typeof viewers[number]) =>
  side === "observer" ? spectatorEvent(projectEngineEventToPublicEvent(e)) : toPublicEventForSide(e, side);
const languages = ["de", "en", "fr"] as const;
const translator = (locale: typeof languages[number]) => createTranslator({
  locale, messages: messages[locale], namespace: "Chronicle", onError: error => { throw error; },
}) as unknown as ChronicleTranslate;
function rendered(event: PublicGameEvent, side: typeof viewers[number], translate: ChronicleTranslate, runPayments = new RunPaymentScope()) {
  const item = formatChronicleEvent(event, side, { translate, cardPresentationsById: presentations, runPayments });
  const eventItemSuppressed = !item.diagnostic && shouldSuppressChronicleEventItem(event, undefined, item.hasProjectedOutcome);
  const effects = formatChronicleEffectItems(event, side, presentations, translate, { eventItemSuppressed, runPayments });
  return [...(eventItemSuppressed ? [] : [item]), ...effects];
}

describe("ordinary Sibyl payment in the chronicle", () => {
  it.each(["pay", "decline"] as const)(
    "renders the actual %s result from both player perspectives in every locale",
    (branch) => {
      const before = sibylEncounter(5);
      const action = getLegalActions(before, "runner").find(
        (candidate) =>
          candidate.type === "continue_run" &&
          (branch === "pay"
            ? candidate.payload?.payOrEndRunSubroutinePayment === 2
            : candidate.payload?.encounterWillEndRun === true),
      )!;
      const after = apply(before, action);
      expect(validateGameState(after).ok).toBe(true);
      expect(after.runner.credits).toBe(branch === "pay" ? 3 : 5);
      expect(Boolean(after.run)).toBe(branch === "pay");
      expect(after.corp.credits).toBe(before.corp.credits);
      if (branch === "pay") expect(after.run?.runId).toBe(before.run?.runId);
      const replay = replayEvents(before, after.eventLog.slice(before.eventLog.length));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(after));
      const receipt = { purpose: "subroutine", runId: before.run!.runId, sourceDefinitionId: 642, subroutineIndexes: [0],
        amount: 2, poolCredits: 2, temporaryCredits: 0, badPublicityCredits: 0, hiddenHostedCredits: 0, reserves: [] };
      expect(after.eventLog.at(-1)!.publicPayload.runCreditPayments).toEqual(branch === "pay" ? [receipt] : undefined);
      expect(after.eventLog.at(-1)!.publicPayload.subroutinePaymentRunId).toBe(branch === "pay" ? before.run!.runId : undefined);
      expect(replay.state.eventLog.at(-1)!.publicPayload.runCreditPayments).toEqual(branch === "pay" ? [receipt] : undefined);
      for (const locale of ["de", "en", "fr"] as const) {
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError: (error) => {
            throw error;
          },
        }) as unknown as ChronicleTranslate;
        for (const side of viewers) {
          const event = publicEvent(after.eventLog.at(-1)!, side);
          expect(event.publicPayload.runCreditPayments).toEqual(branch === "pay" ? [receipt] : undefined);
          const result = event.publicPayload.resolvedEffects?.find(
            (effect) => effect.kind === "resolve_subroutine",
          );
          expect(result).toMatchObject({
            sourceDefinitionId: 642,
            side: "runner",
            subroutineIndex: 0, amount: 2,
            paidCredits: branch === "pay" ? 2 : 0,
            endedRun: branch === "decline",
          });
          const context = { translate, cardPresentationsById: presentations };
          const primary = withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))
            ? []
            : [formatChronicleEvent(event, side, context)];
          const effects = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate, context);
          const titles = [...primary, ...effects]
            .map((item) => item.title)
            .join("\n");
          expect(titles).toContain(
            translate(
              branch === "pay"
                ? "effect.runnerPaidToPassIce"
                : "effect.runnerDidNotPayToPassIce",
              {
                subject: translate(
                  side === "runner" ? "actor.you" : "actor.runner",
                ),
                source: "Sibyl",
                amount: 2, subroutine: translate("effect.numberedSubroutineChip", { number: 1 }),
              },
            ),
          );
          expect(titles).toContain(translate("effect.numberedSubroutineChip", { number: 1 }));
          expect(titles).toContain("2");
          expect(titles).not.toMatch(/Chronicle\.|missing|undefined/);
        }
      }
    },
  );
});

it("renders mixed native funding and one controlled aggregate without allocating sources to subroutines", () => {
  // Controlled fund balances on the established native encounter fixture.
  // The actual debit and receipt are produced by an ordinary legal action.
  const before = sibylEncounter(5);
  before.run!.badPublicityCredits = 1;
  before.run!.runnerRunTemporaryCredits = {sourceDefinitionId:1044,remaining:1,returnUnusedAtRunEnd:true};
  const action = getLegalActions(before,"runner").find(a => a.type === "continue_run" && a.payload?.payOrEndRunSubroutinePayment === 2)!;
  const after = apply(before,action);
  expect(after.runner.credits).toBe(5);
  expect(after.run?.badPublicityCredits).toBe(0);
  expect(after.run?.runnerRunTemporaryCredits?.remaining).toBe(0);
  const replay = replayEvents(before,after.eventLog.slice(before.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
  const split = { purpose:"subroutine", runId:before.run!.runId,sourceDefinitionId:642,subroutineIndexes:[0],
    amount:2,poolCredits:0,temporaryCredits:1,badPublicityCredits:1,hiddenHostedCredits:0,reserves:[] } satisfies PublicRunCreditPayment;
  for (const side of viewers) {
    const event=publicEvent(after.eventLog.at(-1)!,side);
    expect(event.publicPayload.runCreditPayments).toEqual([split]);
    expect(publicEvent(replay.state.eventLog.at(-1)!,side)).toEqual(event);
    const paid=event.publicPayload.resolvedEffects!.find(e=>e.kind==="resolve_subroutine")!;
    // Controlled presentation comparison: current native Continue resolves
    // one pay decision at a time. This is not a second actual native event.
    const extra:PublicResolvedGameEffect={...paid,effectId:paid.effectId+1,subroutineIndex:1,
      subroutineType:"trash_installed_program_unless_runner_pays",amount:3,paidCredits:3,cardsTrashed:0};
    const declined:PublicResolvedGameEffect={...paid,effectId:paid.effectId+2,subroutineIndex:2,paidCredits:0,endedRun:true};
    const aggregate={...split,amount:5,subroutineIndexes:[0,1],poolCredits:1,hiddenHostedCredits:1,
      reserves:[{sourceDefinitionId:223,amount:1,remaining:2,counterType:"bit" as const}]} satisfies PublicRunCreditPayment;
    const combined:PublicGameEvent={...event,publicPayload:{...event.publicPayload,resolvedEffects:[paid,extra,declined],runCreditPayments:[aggregate]}};
    const separate:PublicRunCreditPayment={...aggregate,subroutineIndexes:[1],amount:3,temporaryCredits:0,badPublicityCredits:0};
    for (const locale of languages) {
      const t=translator(locale),subject=t(side==="runner"?"actor.you":"actor.runner");
      const number=(index:number)=>t("effect.numberedSubroutineChip",{number:index+1});
      const first=t("effect.runnerPaidToPassIce",{subject,source:"Sibyl",amount:2,subroutine:number(0)});
      const second=t("effect.subroutineProgramTrashPaid",{subject,source:"Sibyl",amount:3,subroutine:number(1),card:""});
      const refused=t("effect.runnerDidNotPayToPassIce",{subject,source:"Sibyl",amount:2,subroutine:number(2)});
      const temporary=t("event.breakerPaymentTemporary",{amount:1}),bad=t("event.breakerPaymentBadPublicity",{amount:1});
      const native=rendered(event,side,t);
      expect(native.map(i=>i.title)).toEqual([first+` (${temporary}, ${bad})`]);
      const reserve=t("event.breakerPaymentSource",{amount:1,source:"Cloak"})+` (${t("event.breakerReserveLeft",{remaining:2})})`;
      const hidden=t("event.breakerPaymentHidden",{amount:1}),pool=t("event.breakerPaymentPool",{amount:1});
      const funding=t("event.breakerPayment",{amount:5,sources:[reserve,hidden,pool,temporary,bad].join(", ")});
      if (side==="runner" && locale==="de") {
        let evaluations=0;
        // Test-only observer: non-enumerable getter counts readPayment,
        // not recursive Object.entries in the independent card collector.
        // This copy is never serialized or used as native game input.
        const observed=Object.defineProperty({...aggregate},"poolCredits",{
          enumerable:false,get(){evaluations++;return aggregate.poolCredits;},
        });
        const observedEvent={...combined,publicPayload:{...combined.publicPayload,runCreditPayments:[observed]}};
        const runPayments=new RunPaymentScope();
        expect(publicChronicleCardDefinitionIds(observedEvent,runPayments)).toContain(223);
        const preload=evaluations;
        const primary=formatChronicleEvent(observedEvent,side,{translate:t,cardPresentationsById:presentations,runPayments});
        const afterPrimary=evaluations;
        const eventItemSuppressed=!primary.diagnostic && shouldSuppressChronicleEventItem(observedEvent,undefined,primary.hasProjectedOutcome);
        const effects=formatChronicleEffectItems(observedEvent,side,presentations,t,{eventItemSuppressed,runPayments});
        const afterEffects=evaluations;
        const observedItems=[...(eventItemSuppressed?[]:[primary]),...effects];
        for(const _item of observedItems) expect(publicChronicleCardDefinitionIds(observedEvent,runPayments)).toContain(223);
        expect(observedItems.map(i=>i.title)).toEqual([first,second+` · Sibyl (${number(0)}, ${number(1)}): ${funding}`,refused]);
        console.log("CHR-05a.7 complete reads (preload, primary, effects, references; cumulative)",preload,afterPrimary,afterEffects,evaluations);
        expect([preload,afterPrimary,afterEffects,evaluations]).toEqual([1,1,1,1]);

        // Same number, both a fresh projected object and a different
        // history revision. Neither can inherit the earlier valid result.
        const invalidReceipt=Object.defineProperty({...aggregate,hiddenHostedCredits:2},"poolCredits",{
          enumerable:false,get(){evaluations++;return aggregate.poolCredits;},
        });
        const projected={...observedEvent,publicPayload:{...observedEvent.publicPayload,runCreditPayments:[invalidReceipt]}};
        const revised={...projected,historyRevision:(projected.historyRevision??0)+1};
        for(const [index,changed] of [projected,revised].entries()) {
          expect(publicChronicleCardDefinitionIds(changed,runPayments)).toEqual([]);
          expect(rendered(changed,side,t,runPayments).map(i=>[i.diagnostic,i.title,i.visibility]))
            .toEqual([["subroutine-payment-invalid",t("panel.sequenceInvalid",{eventId:changed.eventId}),"redacted"]]);
          expect(publicChronicleCardDefinitionIds(changed,runPayments)).toEqual([]);
          expect(evaluations).toBe(index+2);
        }
        // A truly independent request does not share the scoped lookup.
        expect(publicChronicleCardDefinitionIds(observedEvent)).toContain(223);
        expect(evaluations).toBe(4);
        expect(publicChronicleCardDefinitionIds(observedEvent,runPayments)).toContain(223);
        expect(evaluations).toBe(4);
        console.log("CHR-05a.7 distinct projection, revision, independent consumer each adds one read:",evaluations);
      }
      const combinedItems=rendered(combined,side,t);
      expect(combinedItems.map(i=>i.title)).toEqual([first,second+` · Sibyl (${number(0)}, ${number(1)}): ${funding}`,refused]);
      expect(publicChronicleCardDefinitionIds(combined)).toContain(223);
      const separately=rendered({...combined,publicPayload:{...combined.publicPayload,runCreditPayments:[split,separate]}},side,t);
      expect(separately.map(i=>i.title)).toEqual([first+` (${temporary}, ${bad})`,second+` (${reserve}, ${hidden}, ${pool})`,refused]);
      // Another controlled combination: true separate payments with a
      // pure pool debit, a mixed debit and an unrelated refusal.
      const poolOnly:PublicRunCreditPayment={...split,poolCredits:2,temporaryCredits:0,badPublicityCredits:0};
      const pooled={...combined,publicPayload:{...combined.publicPayload,runCreditPayments:[poolOnly,separate]}};
      const pooledScope=new RunPaymentScope();
      expect(rendered(pooled,side,t,pooledScope).map(i=>i.title)).toEqual([first,second+` (${reserve}, ${hidden}, ${pool})`,refused]);
      expect(publicChronicleCardDefinitionIds(pooled,pooledScope)).toContain(223);
      const {runCreditPayments: _missing, ...withoutReceipt} = combined.publicPayload;
      const forgedReserve = {...aggregate.reserves[0]!,sourceCardInstanceId:"private-forged"};
      const corrupt:PublicGameEvent[] = [
        {...combined,publicPayload:withoutReceipt},
        {...combined,publicPayload:{...combined.publicPayload,resolvedEffects:[paid,extra,{...declined,subroutineIndex:0}]}},
        {...combined,publicPayload:{...combined.publicPayload,runCreditPayments:[aggregate,aggregate]}},
        {...combined,publicPayload:{...combined.publicPayload,runCreditPayments:[{...aggregate,runId:aggregate.runId+1}]}},
        {...combined,publicPayload:{...combined.publicPayload,actor:"corp"}},
        {...combined,publicPayload:{...combined.publicPayload,runCreditPayments:[{...aggregate,reserves:[forgedReserve]}]}},
        {...combined,publicPayload:{...combined.publicPayload,runCreditPayments:[{...aggregate,subroutineIndexes:[0,2]}]}},
        {...combined,publicPayload:{...combined.publicPayload,runCreditPayments:[{...aggregate,sourceDefinitionId:1033}]}},
        {...combined,publicPayload:{...combined.publicPayload,runCreditPayments:[{...aggregate,hiddenHostedCredits:2}]}},
      ];
      for (const e of corrupt) {
        const items=rendered(e,side,t);
        expect(items.map(i=>[i.diagnostic,i.title,i.visibility])).toEqual([["subroutine-payment-invalid",t("panel.sequenceInvalid",{eventId:e.eventId}),"redacted"]]);
        expect(publicChronicleCardDefinitionIds(e)).toEqual([]);
      }
    }
  }
});

it("renders actual modal payment only after the funded Iris choice and never on refusal",()=>{
  const f=encounter(659,2,{support:210}),before=f.state;
  const offered=openModes(before);
  const choice=choose(offered,"maintenance");
  const pending=choose(choice,"pay");
  expect(pending.runnerCostPenaltySupportWindow?.amountDue).toBe(4);
  const funded=applyModal(pending,offer(pending,"runner","activated_card_ability",a=>a.source===f.installed["210"]));
  const after=choose(funded,"pay");
  const declineStart=encounter(659,5).state;
  const decline=choose(choose(openModes(declineStart),"maintenance"),"end_run");
  const replay=replayEvents(before,after.eventLog.slice(before.eventLog.length));
  expect(replay.ok).toBe(true);expect(hashState(replay.state)).toBe(hashState(after));
  const refusalReplay=replayEvents(declineStart,decline.eventLog.slice(declineStart.eventLog.length));
  expect(refusalReplay.ok).toBe(true);expect(hashState(refusalReplay.state)).toBe(hashState(decline));
  const brokenFixture=encounter(659,20,{breaker:629});
  let broken=brokenFixture.state;
  const breaker=brokenFixture.installed["629"];
  for(let n=0;n<4&&!getLegalActions(broken,"runner").some(a=>a.type==="break_subroutine"&&a.source===breaker);n++)
    broken=applyModal(broken,offer(broken,"runner","pump_breaker",a=>a.source===breaker));
  broken=applyModal(broken,offer(broken,"runner","break_subroutine",a=>a.source===breaker&&a.payload?.subroutineIndex===0));
  expect(broken.run!.brokenSubroutineIndexes).toContain(0);
  const passed=openModes(broken);
  expect(passed.pendingChoice).toBeUndefined();
  expect(passed.eventLog.slice(brokenFixture.state.eventLog.length).flatMap(e=>e.publicPayload.runCreditPayments??[])).toEqual([]);
  const brokenReplay=replayEvents(brokenFixture.state,passed.eventLog.slice(brokenFixture.state.eventLog.length));
  expect(brokenReplay.ok).toBe(true);expect(hashState(brokenReplay.state)).toBe(hashState(passed));
  const receipt={purpose:"subroutine",runId:before.run!.runId,sourceDefinitionId:659,subroutineIndexes:[0],amount:4,
    poolCredits:4,temporaryCredits:0,badPublicityCredits:0,hiddenHostedCredits:0,reserves:[]} satisfies PublicRunCreditPayment;
  for(const side of viewers) {
    const offerEvent=publicEvent(offered.eventLog.at(-1)!,side),open=publicEvent(choice.eventLog.at(-1)!,side),waiting=publicEvent(pending.eventLog.at(-1)!,side),
      support=publicEvent(funded.eventLog.at(-1)!,side),settled=publicEvent(after.eventLog.at(-1)!,side),
      refused=publicEvent(decline.eventLog.at(-1)!,side);
    expect(waiting.publicPayload.runnerCostPenaltySupportWindowOpened).toBe(true);
    for(const e of [offerEvent,open,waiting,support,refused]) expect(e.publicPayload.runCreditPayments).toBeUndefined();
    expect(settled.publicPayload.runCreditPayments).toEqual([receipt]);
    expect(publicEvent(replay.state.eventLog.at(-1)!,side)).toEqual(settled);
    expect(publicEvent(refusalReplay.state.eventLog.at(-1)!,side)).toEqual(refused);
    for(const locale of languages) {
      const t=translator(locale),subject=t(side==="runner"?"actor.you":"actor.runner");
      // Independent visible titles: the simple view hides chips.
      const expected = {
        de: [`${subject}: 4 Credits für Iris (Subroutine 1) bezahlt · Run läuft weiter.`, `${subject}: Zahlung für Iris (Subroutine 1) abgelehnt · Run beendet.`],
        en: [`${subject}: paid 4 credits for Iris (Subroutine 1) · the run continues.`, `${subject}: declined payment for Iris (Subroutine 1) · ended the run.`],
        fr: [`${subject} : 4 crédits payés pour Iris (Sous-programme 1) · le piratage continue.`, `${subject} : paiement pour Iris (Sous-programme 1) refusé · piratage terminé.`],
      }[locale];
      const [paid,declined]=expected;
      const settledItems=rendered(settled,side,t);
      expect(settledItems.map(i=>i.title)).toEqual([paid]);
      expect(settledItems[0]!.chips).not.toContain(t("effect.numberedSubroutineChip",{number:1}));
      expect(rendered(refused,side,t).map(i=>i.title)).toEqual([declined]);
      expect(formatChronicleEvent(offerEvent,side,{translate:t,cardPresentationsById:presentations}).title)
        .toBe(t("details.subroutineModeChoiceOpened",{source:"Iris",number:1}));
      for(const e of [offerEvent,open,waiting,support,refused]) expect(rendered(e,side,t).every(i=>!i.diagnostic)).toBe(true);
      expect(rendered(open,side,t).some(i=>i.title.includes(t("details.modePaymentRequired",{amount:4})))).toBe(true);
      for(const e of [waiting,support]) expect(rendered(e,side,t).every(i=>!i.title.includes(paid!))).toBe(true);
      // Controlled corruptions of the real terminal receipt, not native events.
      const p=settled.publicPayload;
      const {payOrEndRunSubroutinePayment: _price, runCreditPayments: _receipt,
        subroutinePaymentRunId: _run, ...withoutPayment}=p;
      const contradictoryRefusal:PublicResolvedGameEffect={
        effectId:Math.max(0,...(p.resolvedEffects??[]).map(e=>e.effectId))+1,
        kind:"resolve_subroutine", visibility:"public", reason:"ice_subroutine",
        side:"runner", sourceDefinitionId:659, subroutineIndex:0,
        subroutineType:"end_the_run_unless_runner_pays", amount:4, paidCredits:0, endedRun:true,
      };
      const corrupt:PublicGameEvent[]=[
        {...settled,publicPayload:{...p,resolvedEffects:[...(p.resolvedEffects??[]),contradictoryRefusal]}},
        {...refused,publicPayload:{...refused.publicPayload,resolvedEffects:[contradictoryRefusal]}},
        {...settled,publicPayload:{...p,runCreditPayments:[{...receipt,subroutineIndexes:[1]}]}},
        {...settled,publicPayload:{...p,subroutineModeChoiceOpened:true}},
        {...settled,publicPayload:{...p,subroutineModeSelected:"maintenance",subroutinePaymentRequired:4}},
        {...settled,publicPayload:{...p,targets:{...p.targets,subroutineModeChoiceOpened:true}}},
        {...settled,publicPayload:{...p,targets:{...p.targets,subroutineModeSelected:"maintenance"},amounts:{...p.amounts,subroutinePaymentRequired:4}}},
        {...settled,publicPayload:{...withoutPayment,amounts:{...p.amounts,payOrEndRunSubroutinePayment:4}}},
        {...settled,publicPayload:{...p,amounts:{...p.amounts,payOrEndRunSubroutinePayment:5}}},
        {...settled,publicPayload:{...p,amounts:{...p.amounts,subroutineIndex:1}}},
        {...settled,publicPayload:{...p,amounts:{...p.amounts,paidCredits:5}}},
        {...settled,publicPayload:{...p,targets:{...p.targets,sourceDefinitionId:642}}},
        {...settled,publicPayload:{...p,targets:{...p.targets,endedRun:true}}},
        {...refused,publicPayload:{...refused.publicPayload,subroutineModeChoiceOpened:true}},
        {...refused,publicPayload:{...refused.publicPayload,runnerCostPenaltySupportWindowOpened:true}},
        {...settled,publicPayload:{...p,targets:{...p.targets,runnerCostPenaltySupportWindowOpened:true}}},
      ];
      for(const e of corrupt) {
        expect(rendered(e,side,t).map(i=>[i.diagnostic,i.title,i.visibility])).toEqual([["subroutine-payment-invalid",t("panel.sequenceInvalid",{eventId:e.eventId}),"redacted"]]);
        expect(publicChronicleCardDefinitionIds(e)).toEqual([]);
      }
    }
  }
});
