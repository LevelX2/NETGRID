import {expect,it} from "vitest";
import {getLegalActions,getPlayerView} from "../../../packages/engine/src/index";
import {addCorpCardToHqForTest} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {toCorpTurnFromRunnerMain,toRunnerTurn} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {apply,assertReplay,beginProgramme,choose,finishRun,mainPosition,offer,programmeOffer,runOn,upkeepPosition,UPKEEP} from "./fixture";

it("pays A,A,[1] once and then restricts exactly three actions to distinct chosen forts",()=>{
  const f=mainPosition();
  const g=programmeOffer(f.state)!;
  expect(g.costs).toEqual([{clicks:2,credits:1}]);
  expect(g.abilityRef).toMatchObject({sourceCardInstanceId:f.source});
  let s=beginProgramme(f.state);
  expect(s.runner.clicks).toBe(2);
  expect(s.runner.credits).toBe(11);
  const known=new Set<string>();
  for (const [ordinal,fort] of ["archives","hq","rd"].entries()) {
    const current=getLegalActions(s,"runner");
    expect(current.every(a=>a.type==="start_run")).toBe(true);
    expect(current.every(a=>!known.has(String(a.payload?.serverId)))).toBe(true);
    const chosen=runOn(s,fort);
    expect(chosen.runner.clicks).toBe(2);
    expect(chosen.eventLog.at(-1)?.publicPayload).toMatchObject({
      distinctFortRunProgrammeStage:"run_started",distinctFortRunOrdinal:ordinal+1,distinctFortRunServerId:fort,
    });
    s=finishRun(chosen);
    known.add(fort);
  }
  expect(s.run).toBeUndefined();
  expect(s.runnerTurnFlags?.distinctFortRunSequence).toBeUndefined();
  expect(programmeOffer(s)).toBeUndefined();
  expect(getLegalActions(s,"runner").some(a=>a.type==="gain_credit")).toBe(true);
  assertReplay(f.state,s);
});

it("offers only current Connection sacrifices and pays after a real trash",()=>{
  const f=upkeepPosition();
  let s=toRunnerTurn(f.state);
  expect(s.pendingChoice?.source).toBe(UPKEEP);
  expect(s.pendingChoice?.options.map(o=>o.value).sort()).toEqual(
    ["take_tag",...f.connectionIds].sort(),
  );
  expect(s.pendingChoice?.options.some(o=>o.value===f.nonConnection)).toBe(false);
  const before=s.runner.credits;
  const sacrifice=s.pendingChoice!.options.find(o=>
    o.metadata?.optionKind==="trash_connection" &&
    o.metadata?.targetCardInstanceId===f.connectionIds[0],
  )!;
  s=choose(s,sacrifice.id);
  expect(s.runner.heap).toContain(f.connectionIds[0]);
  expect(s.runner.credits).toBe(before);
  expect(s.eventLog.at(-1)?.publicPayload).toMatchObject({
    runnerConnectionUpkeepMode:"trashed_connection",runnerConnectionUpkeepCount:1,
    runnerConnectionUpkeepIncome:0,runnerConnectionUpkeepTrashedDefinitionId:366,
  });
  assertReplay(f.state,s);
});

it("waits for ordinary prevention, then pays for the surviving pair once",()=>{
  const f=upkeepPosition(2,true);
  let s=toRunnerTurn(f.state);
  s=choose(s,"take_tag");
  expect(s.pendingAddTagContinuation?.kind).toBe("runner_connection_upkeep");
  const before=s.runner.credits;
  const prevent=s.pendingChoice?.options.find(o=>o.metadata?.optionKind==="prevent_tag");
  expect(prevent).toBeDefined();
  s=choose(s,prevent!.id);
  expect(s.runner.tags).toBe(0);
  expect(s.runner.credits).toBe(before+1);
  expect(s.pendingAddTagContinuation).toBeUndefined();
  expect(s.eventLog.at(-1)?.publicPayload).toMatchObject({
    runnerConnectionUpkeepCount:2,runnerConnectionUpkeepIncome:1,
  });
  assertReplay(f.state,s);
});

it("cannot buy the programme with fewer than three legal forts and forfeits an impossible remaining run without consuming general actions",()=>{
  const f=mainPosition("locked");
  const s=structuredClone(f.state);
  const restrict=(g:typeof s,serverId:"hq"|"rd"|"archives")=>{
    (g.turnServerRunRestrictions??=[]).push({
      serverId,turnSerial:g.turnSerial!,sourceCardInstanceId:f.source,sourceDefinitionId:1061,sourceAbilityId:"test_restriction",
    });
  };
  restrict(s,"rd");
  expect(programmeOffer(s)).toBeUndefined();
  let after=finishRun(runOn(beginProgramme(f.state),"archives"));
  restrict(after,"rd");
  restrict(after,"hq");
  const start=structuredClone(after);
  const legal=getLegalActions(after,"runner");
  expect(legal).toHaveLength(1);
  expect(legal[0]?.payload?.runnerAbility).toBe("runner_distinct_fort_run_programme_forfeit");
  after=apply(after,legal[0]!);
  expect(after.runner.clicks).toBe(start.runner.clicks);
  expect(after.runnerTurnFlags?.distinctFortRunSequence).toBeUndefined();
  expect(after.eventLog.at(-1)?.publicPayload.distinctFortRunForfeited).toBe(2);
  assertReplay(start,after);
});

it("uses the printed trash cost to prevent all actual meat damage",()=>{
  const f=mainPosition("meat");
  let s=toCorpTurnFromRunnerMain(f.state);
  if(s.timingPoint==="corp_draw.mandatory_draw")
    s=apply(s,offer(s,"corp",a=>a.type==="mandatory_draw"));
  s.runner.tags=1;
  s.corp.credits=12;
  const scorch=addCorpCardToHqForTest(s,514,"scorched_earth");
  const before=structuredClone(s);
  s=apply(s,offer(s,"corp",a=>a.type==="play_operation" && a.source===scorch));
  const prevention=s.pendingChoice?.options.find(o=>o.metadata?.sourceCardInstanceId===f.source);
  expect(prevention).toBeDefined();
  s=choose(s,prevention!.id);
  expect(s.runner.heap).toContain(f.source);
  expect(s.runner.grip).toEqual(before.runner.grip);
  expect(s.winner).toBeNull();
  assertReplay(before,s);
});
