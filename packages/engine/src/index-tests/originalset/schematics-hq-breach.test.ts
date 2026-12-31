import { describe, expect, it } from "vitest";
import { readCompleteChoiceBindings, type CardInstanceId } from "@netgrid/shared";

import {
  DEMO_DECKS,
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
  installRunnerHardwareForTest,
  installRunnerProgramForTest,
  moveCorpCardToHq,
  putCorpIceOnServer,
  putCorpRootInRemote,
  removeEverywhere,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { passRootRezWindowBeforeAccessIfOpen } from "../../test-fixtures/index-test-helpers";

const SCHEMATICS = 36;
const HQ_INTERFACE = 341;
const REVIEW = "schematics_search_engine_expose_installed_cards_review";
const FINISH = "schematics_search_engine_expose_installed_cards_finish";

describe("Schematics Search Engine HQ breach", () => {
  it("opens one review at breach start and never retriggers during root-first multiaccess", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "schematics-single-hq-breach-trigger",
        runnerDeck: {
          ...DEMO_DECKS.demo_runner_004,
          id: "schematics_multiaccess_runner",
          cards: [
            { id: SCHEMATICS, quantity: 1 },
            { id: HQ_INTERFACE, quantity: 1 },
            ...DEMO_DECKS.demo_runner_004.cards.filter(
              (entry) => entry.id !== SCHEMATICS && entry.id !== HQ_INTERFACE,
            ),
          ],
        },
        corpDeck: {
          ...DEMO_DECKS.demo_corp_004,
          id: "schematics_multiaccess_corp",
          cards: [
            { id: 606, quantity: 1 },
            { id: 594, quantity: 1 },
            { id: 589, quantity: 1 },
            ...DEMO_DECKS.demo_corp_004.cards.filter(
              (entry) =>
                entry.id !== 606 && entry.id !== 594 && entry.id !== 589,
            ),
          ],
        },
      }),
    );
    installRunnerProgramForTest(state, SCHEMATICS);
    installRunnerHardwareForTest(state, HQ_INTERFACE);
    const hqRootId = installCorpRootOnHq(state, 606);
    const remoteAssetId = putCorpRootInRemote(state, 594);
    const remoteIceId = putCorpIceOnServer(state, "r1", 589);
    state.runner.credits = 20;

    const initial = structuredClone(state);
    const replayStart = state.eventLog.length;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    state = passRootRezWindowBeforeAccessIfOpen(state);

    expect(state.run?.breach?.queue.map((entry) => entry.zone)).toEqual([
      "remote_root",
      "hq",
      "hq",
    ]);
    expect(state.pendingChoice).toMatchObject({
      side: "runner",
      prompt: "Installierte Korp-Karten ansehen",
      visibility: "hidden_info_barrier",
    });
    const exposedIds = [hqRootId, remoteAssetId, remoteIceId];
    expect(state.pendingChoice?.source).toContain(exposedIds.join("|"));
    expect(reviewEvents(state)).toHaveLength(1);
    expect(finishEvents(state)).toHaveLength(0);

    const runnerViewDuringReview = getPlayerView(state, "runner");
    expect(readCompleteChoiceBindings(runnerViewDuringReview.pendingChoice?.source,
      "p3_36.expose_installed_cards_review")?.targetCardIds).toEqual(
        exposedIds.map(id => state.cardInstances[id]!.publicInstallation),
      );
    for (const cardId of exposedIds) {
      expect(JSON.stringify(runnerViewDuringReview)).not.toContain(cardId);
      expect(
        visibleInstalledCard(runnerViewDuringReview, state.cardInstances[cardId]!.publicInstallation!),
      ).toMatchObject({ known: true });
    }
    const reviewPayload = reviewEvents(state)[0]!.publicPayload;
    expect(reviewPayload.effectSide).toBe("runner");
    expect(reviewPayload.sourceDefinitionId).toBe(SCHEMATICS);
    const positions = new Map([
      [hqRootId, ["hq", "root:0", "606"]],
      [remoteAssetId, ["r1", "root:0", "594"]],
      [remoteIceId, ["r1", "ice:0", "589"]],
    ]);
    expect(reviewPayload.exposedCardInstanceIds).toBe(
      exposedIds.map((id) => state.cardInstances[id]!.publicInstallation).join(","),
    );
    expect(reviewPayload.exposedServerIds).toBe(
      exposedIds.map((id) => positions.get(id)![0]).join(","),
    );
    expect(reviewPayload.exposedPositionKeys).toBe(
      exposedIds.map((id) => positions.get(id)![1]).join(","),
    );
    expect(reviewPayload.publicRevealDefinitionIds).toBe(
      exposedIds.map((id) => positions.get(id)![2]).join(","),
    );
    const hiddenHqCardIds =
      state.run?.breach?.queue
        .filter((entry) => entry.zone === "hq")
        .map((entry) => entry.cardInstanceId) ?? [];
    for (const hiddenHqCardId of hiddenHqCardIds) {
      expect(JSON.stringify(reviewPayload)).not.toContain(hiddenHqCardId);
    }

    const finishAction = getLegalActions(state, "runner").find(
      (action) => action.type === "resolve_choice",
    );
    expect(finishAction).toBeDefined();
    if (!finishAction) throw new Error("Missing Schematics finish action");
    const wrongSide = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: finishAction.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "schematics-wrong-side",
      selectedChoices: { selectedOptionIds: ["done"] },
    });
    expect(wrongSide.ok).toBe(false);
    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: finishAction.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
      idempotencyKey: "schematics-stale",
      selectedChoices: { selectedOptionIds: ["done"] },
    });
    expect(stale.ok).toBe(false);

    state = applyChoice(state, "runner", "done");
    expect(reviewEvents(state)).toHaveLength(1);
    expect(finishEvents(state)).toHaveLength(1);
    expect(finishEvents(state)[0]?.publicPayload).toMatchObject({
      serverId: "hq",
      breachId: state.run?.breach?.breachId,
      sourceDefinitionId: SCHEMATICS,
    });
    const runnerViewAfterReview = getPlayerView(state, "runner");
    const remoteAfterReview = runnerViewAfterReview.servers.find(
      (server) => server.id === "r1",
    );
    expect(remoteAfterReview?.root[0]).toMatchObject({
      known: true,
      definitionId: 594,
      rezzed: false,
    });
    expect(remoteAfterReview?.ice[0]).toMatchObject({
      known: true,
      definitionId: 589,
      rezzed: false,
    });

    let accessCount = 0;
    for (let guard = 0; state.run && guard < 12; guard += 1) {
      expect(state.pendingChoice).toBeUndefined();
      const actions = getLegalActions(state, "runner");
      const access = actions.find((action) => action.type === "access_card");
      const decline = actions.find((action) => action.type === "decline_trash");
      const steal = actions.find((action) => action.type === "steal_agenda");
      if (access) {
        state = apply(
          state,
          "runner",
          (action) => action.actionId === access.actionId,
        );
        accessCount += 1;
      } else if (decline) {
        state = apply(
          state,
          "runner",
          (action) => action.actionId === decline.actionId,
        );
      } else if (steal) {
        state = apply(
          state,
          "runner",
          (action) => action.actionId === steal.actionId,
        );
      } else {
        throw new Error("Unexpected Schematics multiaccess continuation");
      }
      expect(reviewEvents(state)).toHaveLength(1);
      expect(finishEvents(state)).toHaveLength(1);
    }

    expect(state.run).toBeUndefined();
    expect(accessCount).toBe(3);
    expect(validateGameState(state).ok).toBe(true);
    const replay = replayEvents(initial, state.eventLog.slice(replayStart));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  });

  it("does not retrigger when an HQ hand candidate is resolved before the root candidate", () => {
    let state = createSchematicsMultiaccessState(
      "schematics-hq-card-first-no-retrigger",
    );
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    state = passRootRezWindowBeforeAccessIfOpen(state);
    expect(reviewEvents(state)).toHaveLength(1);
    state = applyChoice(state, "runner", "done");

    const run = state.run;
    const breach = run?.breach;
    if (!run || !breach) throw new Error("Missing HQ breach");
    const hqEntries = breach.queue.filter((entry) => entry.zone === "hq");
    const rootEntries = breach.queue.filter(
      (entry) => entry.zone === "remote_root",
    );
    state.run = {
      ...run,
      breach: {
        ...breach,
        queue: [...hqEntries, ...rootEntries],
        currentIndex: 0,
      },
    };

    state = apply(state, "runner", (action) => action.type === "access_card");

    expect(reviewEvents(state)).toHaveLength(1);
    expect(finishEvents(state)).toHaveLength(1);
    expect(state.pendingChoice?.source ?? "").not.toContain(
      "p3_36.expose_installed_cards_review",
    );
  });
});

function createSchematicsMultiaccessState(seed: string) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed,
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_004,
        id: `${seed}_runner`,
        cards: [
          { id: SCHEMATICS, quantity: 1 },
          { id: HQ_INTERFACE, quantity: 1 },
          ...DEMO_DECKS.demo_runner_004.cards.filter(
            (entry) => entry.id !== SCHEMATICS && entry.id !== HQ_INTERFACE,
          ),
        ],
      },
      corpDeck: {
        ...DEMO_DECKS.demo_corp_004,
        id: `${seed}_corp`,
        cards: [
          { id: 606, quantity: 1 },
          { id: 594, quantity: 1 },
          { id: 589, quantity: 1 },
          ...DEMO_DECKS.demo_corp_004.cards.filter(
            (entry) => entry.id !== 606 && entry.id !== 594 && entry.id !== 589,
          ),
        ],
      },
    }),
  );
  installRunnerProgramForTest(state, SCHEMATICS);
  installRunnerHardwareForTest(state, HQ_INTERFACE);
  installCorpRootOnHq(state, 606);
  putCorpRootInRemote(state, 594);
  putCorpIceOnServer(state, "r1", 589);
  state.runner.credits = 20;
  return state;
}

function installCorpRootOnHq(
  state: Parameters<typeof moveCorpCardToHq>[0],
  definitionId: number,
): CardInstanceId {
  const cardId = moveCorpCardToHq(state, definitionId);
  const hq = state.corp.servers.find((server) => server.id === "hq");
  if (!hq) throw new Error("Missing HQ server");
  removeEverywhere(state, cardId);
  hq.root.push(cardId);
  state.cardInstances[cardId] = {
    ...state.cardInstances[cardId]!,
    zone: { side: "corp", zone: "serverRoot", serverId: "hq" },
    faceup: false,
    rezzed: false,
  };
  return cardId;
}

function reviewEvents(state: Parameters<typeof getPlayerView>[0]) {
  return state.eventLog.filter(
    (event) => event.publicPayload.hiddenZoneAction === REVIEW,
  );
}

function finishEvents(state: Parameters<typeof getPlayerView>[0]) {
  return state.eventLog.filter(
    (event) => event.publicPayload.hiddenZoneAction === FINISH,
  );
}

function visibleInstalledCard(
  view: ReturnType<typeof getPlayerView>,
  cardId: CardInstanceId,
) {
  return view.servers
    .flatMap((server) => [...server.root, ...server.ice])
    .find((card) => card.instanceId === cardId);
}

import { hqBreachExposureFixture, enterHqBreachExposure, closeHqBreachExposure } from "../../test-fixtures/hq-breach-exposure";
import { bindChoiceSource, projectChronicleSequences, readChosenExposureReceipt } from "@netgrid/shared";
it("HQ exposure binds actual review continuation and native replay, not prior same-definition source or changed breach/target",()=>{
  const f=hqBreachExposureFixture("hq-receipt-owner");
  // Synthetic second installed same-definition candidate; the sorted current
  // native source must remain the originating source, not a second candidate.
  const second=f.sourceIds.find(id=>!f.state.runner.rig.programs.includes(id))!;
  removeEverywhere(f.state,second);
  f.state.runner.rig.programs.push(second);f.state.runner.memoryUsed++;
  f.state.cardInstances[second]={...f.state.cardInstances[second]!,zone:{side:"runner",zone:"rig"},faceup:true,rezzed:true};
  const started=enterHqBreachExposure(f.state);
  const original=readCompleteChoiceBindings(started.pendingChoice?.source,"p3_36.expose_installed_cards_review")!;
  const other=f.sourceIds.find(id=>id!==original.sourceCardId)!;
  const event=getPlayerView(started,"runner").publicEvents.find(e=>e.publicPayload.hiddenZoneAction===REVIEW)!;
  const part=event.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="exposure")!;
  expect(readChosenExposureReceipt(event,part)).toMatchObject({phase:"breachReview",targets:[
    {definitionId:606,serverId:"hq",area:"root",index:0},
    {definitionId:594,serverId:"r1",area:"root",index:0},
    {definitionId:589,serverId:"r1",area:"ice",index:0},
    {definitionId:589,serverId:"r1",area:"ice",index:1},
  ]});
  const old=structuredClone(started); delete old.pendingChoice!.hqBreachExposure;delete old.pendingChoice!.exposureChronicle;
  expect(hashState(old)).toBe(hashState(started));
  expect(getPlayerView(old,"runner").pendingChoice).toEqual(getPlayerView(started,"runner").pendingChoice);
  expect(getLegalActions(old,"runner")).toEqual(getLegalActions(started,"runner"));
  // All controlled mutations submit the actual current option and Choice-ID,
  // then prove rejection at the native owner, not the input validator.
  const submit=(s:typeof started)=>{
    const choice=s.pendingChoice!;
    const offer=getLegalActions(s,"runner").find(a=>a.type==="resolve_choice")!;
    expect(choice.options.map(o=>o.id)).toEqual(["done"]);
    return applyAction(s,{matchId:s.matchId,side:"runner",actionId:offer.actionId,clientKnownStateVersion:s.stateVersion,idempotencyKey:"invalid-hq-review",selectedChoices:{choiceId:choice.choiceId,selectedOptionIds:["done"]}});
  };
  expect(submit(structuredClone(started)).ok).toBe(true);
  for (const change of [
    (s:typeof started)=>{s.pendingChoice!.source=bindChoiceSource("p3_36.expose_installed_cards_review",{...original,sourceCardId:other});},
    (s:typeof started)=>{s.pendingChoice!.source=bindChoiceSource("p3_36.expose_installed_cards_review",{...original,targetCardIds:original.targetCardIds.slice(1)});},
    (s:typeof started)=>{s.pendingChoice!.source=bindChoiceSource("p3_36.expose_installed_cards_review",{...original,stateVersion:s.stateVersion-1});},
    (s:typeof started)=>{s.pendingChoice!.hqBreachExposure!.breachId="invalid";},
    (s:typeof started)=>{delete s.pendingChoice!.hqBreachExposure;delete s.pendingChoice!.exposureChronicle;},
  ]) {
    const s=structuredClone(started);change(s);
    const snapshot=structuredClone(s);
    const result=submit(s);
    expect(result.ok).toBe(false);
    if(result.ok) throw Error("counterprobe_invalid_acceptance");
    expect(result.error).toEqual({code:"ERR_INVALID_TARGET",message:"hq_breach_exposure_origin_invalid"});
    expect(s).toEqual(snapshot);
    expect(result.state).toEqual(snapshot);
    for(const side of ["runner","corp"] as const){
      expect(getPlayerView(s,side)).toEqual(getPlayerView(snapshot,side));
      expect(getPlayerView(result.state,side)).toEqual(getPlayerView(snapshot,side));
    }
  }
  const ended=closeHqBreachExposure(JSON.parse(JSON.stringify(started)));
  const events=getPlayerView(ended,"runner").publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion);
  expect(projectChronicleSequences(events).diagnostics).toEqual([]);
  const final=events.find(e=>e.publicPayload.hiddenZoneAction===FINISH)!;
  expect(final.publicPayload.chronicleParts?.find(p=>p.receipt.kind==="exposure")?.receipt).toMatchObject({phase:"breachClosed"});
  expect(final.publicPayload.revealedCount).toBeUndefined();
  expect(ended.randomCounter).toBe(started.randomCounter);
  expect(ended.randomDrawRecords).toEqual(started.randomDrawRecords);
  const replay=replayEvents(f.state,ended.eventLog.slice(f.state.eventLog.length));
  expect(replay.ok).toBe(true);expect(replay.actualFinalStateHash).toBe(hashState(ended));
});
it("HQ receipt absent without actual source, targets, or HQ breach",()=>{
  for (const [source,targets,server] of [[false,true,"hq"],[true,false,"hq"],[true,true,"rd"]] as const) {
    const f=hqBreachExposureFixture("hq-none-"+source+targets+server,source,targets);
    const s=enterHqBreachExposure(f.state,server);
    expect(s.eventLog.some(e=>e.publicPayload.exposureChroniclePhase==="breachReview"||e.publicPayload.exposureChroniclePhase==="breachObserved")).toBe(false);
  }
});

it("native R&D-to-HQ pile shunt retains actual breach fort and closes the same review",()=>{
  const f=hqBreachExposureFixture("hq-shunt-owner",true,true,true);
  const started=enterHqBreachExposure(f.state,"rd");
  expect(started.run?.breach).toMatchObject({serverId:"rd",pileServerId:"hq"});
  const ended=closeHqBreachExposure(started);
  const closing=getPlayerView(ended,"runner").publicEvents.find(e=>e.publicPayload.hiddenZoneAction===FINISH)!;
  expect(closing.publicPayload).toMatchObject({serverId:"rd",accessServerId:"hq",breachId:started.run!.breach!.breachId});
  expect(projectChronicleSequences(getPlayerView(ended,"runner").publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion)).diagnostics).toEqual([]);
  expect(replayEvents(f.state,ended.eventLog.slice(f.state.eventLog.length)).actualFinalStateHash).toBe(hashState(ended));
});

it("two separate real HQ breaches carry distinct origins and no hidden HQ candidate into public results",()=>{
  const f=hqBreachExposureFixture("hq-repeated",true,true,false,false);
  const a=f.state,b=structuredClone(a);
  // Controlled initial hidden candidate swap: identical public game, same RNG.
  const h=b.corp.hq[0]!,r=b.corp.rd.find(id=>b.cardInstances[id]!.definitionId!==b.cardInstances[h]!.definitionId)!;
  const ri=b.corp.rd.indexOf(r); b.corp.hq[0]=r;b.corp.rd[ri]=h;
  b.cardInstances[h]!.zone={side:"corp",zone:"rd"}; b.cardInstances[r]!.zone={side:"corp",zone:"hq"};
  const first=closeHqBreachExposure(enterHqBreachExposure(a));
  const twin=closeHqBreachExposure(enterHqBreachExposure(b));
  const views=(s:typeof first,side:"runner"|"corp")=>getPlayerView(s,side).publicEvents.filter(e=>e.stateVersionAfter>a.stateVersion);
  for(const side of ["runner","corp"] as const) expect(views(first,side)).toEqual(views(twin,side));
  let state=first;
  for(let n=0;state.run&&n<20;n++){
    const offer=getLegalActions(state,state.activeSide).find(a=>["access_card","decline_access","decline_trash","continue_run","decline_rez","steal_agenda"].includes(a.type));
    if(!offer)throw Error("fixture_access_completion_missing");
    state=apply(state,offer.side,a=>a.actionId===offer.actionId);
  }
  expect(state.run).toBeUndefined();
  const second=closeHqBreachExposure(enterHqBreachExposure(state));
  const events=views(second,"runner");
  const reviews=events.filter(e=>e.publicPayload.exposureChroniclePhase==="breachReview");
  expect(reviews).toHaveLength(2); expect(new Set(reviews.map(e=>e.publicPayload.breachId)).size).toBe(2);
  expect(events.filter(e=>e.publicPayload.exposureChroniclePhase==="breachClosed")).toHaveLength(2);
  expect(projectChronicleSequences(events).diagnostics).toEqual([]);
  const replay=replayEvents(a,second.eventLog.slice(a.eventLog.length));
  expect(replay.ok).toBe(true);expect(replay.actualFinalStateHash).toBe(hashState(second));
});

it("Codex bound counterprobe: HQ breach rejects a changed attacked fort after real shunt (synthetic current state mutation)",()=>{
  const f=hqBreachExposureFixture("codex-hq-shunt-bound-pair",true,true,true);
  const started=enterHqBreachExposure(f.state,"rd");
  expect(started.run?.breach).toMatchObject({serverId:"rd",pileServerId:"hq"});
  const submit=(state:typeof started)=>{
    const offer=getLegalActions(state,"runner").find(a=>a.type==="resolve_choice");
    expect(offer).toBeDefined();
    if(!offer||!state.pendingChoice) throw Error("counterprobe_review_action_missing");
    return applyAction(state,{
      matchId:state.matchId,side:"runner",actionId:offer.actionId,
      clientKnownStateVersion:state.stateVersion,idempotencyKey:"codex-bound-attacked-fort",
      selectedChoices:{choiceId:state.pendingChoice.choiceId,selectedOptionIds:["done"]},
    });
  };
  expect(submit(started).ok).toBe(true);
  const old=structuredClone(started);
  delete old.pendingChoice!.hqBreachExposure;
  delete old.pendingChoice!.exposureChronicle;
  expect(hashState(old)).toBe(hashState(started));
  expect(getPlayerView(old,"runner").pendingChoice).toEqual(getPlayerView(started,"runner").pendingChoice);
  expect(getLegalActions(old,"runner")).toEqual(getLegalActions(started,"runner"));
  for (const change of [
    (s:typeof started)=>{s.run!.breach!.serverId="archives";},
    (s:typeof started)=>{s.run!.breach!.serverId="hq";delete s.run!.breach!.pileServerId;},
    (s:typeof started)=>{s.pendingChoice!.hqBreachExposure!.serverId="archives";},
    (s:typeof started)=>{s.pendingChoice!.hqBreachExposure!.pileServerId="rd";},
  ]){
    const changed=structuredClone(started);change(changed);
    const snapshot=structuredClone(changed);
    const without=structuredClone(changed);delete without.pendingChoice!.hqBreachExposure;
    expect(hashState(changed)).not.toBe(hashState(without));
    const result=submit(changed);
    expect(result.ok).toBe(false);
    if(result.ok) throw Error("counterprobe_invalid_acceptance");
    expect(result.error).toEqual({code:"ERR_INVALID_TARGET",message:"hq_breach_exposure_origin_invalid"});
    expect(changed).toEqual(snapshot);
    expect(result.state).toEqual(snapshot);
    for(const side of ["runner","corp"] as const){
      expect(getPlayerView(changed,side)).toEqual(getPlayerView(snapshot,side));
      expect(getPlayerView(result.state,side)).toEqual(getPlayerView(snapshot,side));
    }
  }
});
