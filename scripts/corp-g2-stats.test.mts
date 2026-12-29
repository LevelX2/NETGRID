import assert from 'node:assert/strict';
import test from 'node:test';
import {aggregateG2Evaluation, assessG2Pilot, g2Distribution, planG2Budget, type G2EvaluationRow,
  type G2PilotRow} from './corp-g2-stats.mts';

test('pilot enforces evidence and selects a second alternative only on both precommitted criteria',()=>{
  const rows:G2PilotRow[]=Array.from({length:80},(_,i)=>({originId:String(i),assignedAlternatives:i<40?1:2,
    validPair:true,informative:i<5 || (i>=40&&i<46),technicalLock:false,noFreeAlternative:false,
    secondAlternativeExecutable:i>=40&&i<56,workerSeconds:200}));
  assert.equal(assessG2Pilot(rows,false).eligible,true);
  assert.equal(assessG2Pilot(rows,false).selectedAlternatives,2);
  assert.equal(assessG2Pilot(rows.map((r,i)=>i===40?{...r,secondAlternativeExecutable:false}:r),false).selectedAlternatives,1);
  assert.equal(assessG2Pilot(rows,true).eligible,false);
  assert.equal(assessG2Pilot(rows.slice(0,79),false).eligible,false);
  assert.throws(()=>assessG2Pilot([...rows,rows[0]!],false),/inconsistent/);
});
test('budget caps never expand; independent design is protected before rolling training back',()=>{
  const inputs={spentWorkerSeconds:6000,pilotMainSeconds:[200,200],pilotEvalGameSeconds:[200,200],
    reserveWorkerSeconds:5000,controlWorkerSeconds:4000};
  const full=planG2Budget(inputs);
  assert.equal(full.status,'ready');
  if (full.status==='ready') {
    assert.equal(full.mainStarts,720);
    assert.deepEqual(full.evalStrata, {
      "known-known": 48,
      "new-known": 48,
      "known-new": 48,
      "new-new": 96,
    });
  }
  const mainReduced=planG2Budget({...inputs,capWorkerSeconds:235000});
  assert.equal(mainReduced.status,'ready');
  if (mainReduced.status==='ready') {
    assert.equal(mainReduced.mainStarts,360);
    assert.equal(mainReduced.evalStarts,240);
  }
  const bothReduced=planG2Budget({...inputs,capWorkerSeconds:159000});
  assert.equal(bothReduced.status,'ready');
  if (bothReduced.status==='ready') {
    assert.equal(bothReduced.mainStarts,360);
    assert.equal(bothReduced.evalStarts,120);
    assert.deepEqual(bothReduced.evalStrata, {
      "known-known": 24,
      "new-known": 24,
      "known-new": 24,
      "new-new": 48,
    });
    assert.equal(bothReduced.totalWorkerSeconds,159000);
  }
  assert.equal(planG2Budget({...inputs,capWorkerSeconds:158999}).status,'blocked');
  assert.equal(planG2Budget({...inputs,pilotEvalGameSeconds:[]}).status,'blocked');
  assert.throws(()=>planG2Budget({...inputs,capWorkerSeconds:360001}),/invalid/);
});
const v = (winner:'corp'|'runner')=>({status:'valid' as const,winner,workerSeconds:1});
const one:G2EvaluationRow={originId:'first',corpFamily:'c1',runnerFamily:'r1',corpKnown:true,runnerKnown:true,
  lanes:{A:v('runner'),B:v('runner'),C:v('corp')},comparable:{AB:true,BC:true,AC:true},addedDecisionMs:[1,3]};
const two:G2EvaluationRow={originId:'second',corpFamily:'c2',runnerFamily:'r2',corpKnown:false,runnerKnown:false,
  lanes:{A:{status:'timeout',workerSeconds:42,reason:'timeout'},B:v('corp'),C:v('runner')},
  comparable:{AB:false,BC:true,AC:false},addedDecisionMs:[2,4],modelOpportunities:10,modelInterventions:2};
test('paired results keep contrast denominators apart and require all three verdicts for triads',()=>{
  const three:G2EvaluationRow={...two,originId:'third',lanes:{A:v('corp'),B:v('corp'),C:v('corp')},
    comparable:{AB:true,BC:true}};
  const out=aggregateG2Evaluation([one,two,three],{samples:200,seed:1});
  assert.equal(out.overall.completeTriads,1);
  assert.equal(out.overall.contrasts.BC.eligibleOrigins,3);
  assert.equal(out.overall.contrasts.BC.gained,1);
  assert.equal(out.overall.contrasts.BC.lost,1);
  assert.equal(out.overall.contrasts.BC.unchanged,1);
  assert.equal(out.overall.contrasts.BC.differencePp,0);
  assert.equal(out.overall.contrasts.AC.eligibleOrigins,1);
  assert.equal(out.overall.triadContrasts.BC.differencePp,100);
  assert.equal(out.strata['new-new'].lanes.A.timeout,1);
  assert.equal(out.strata['new-new'].lanes.A.workerSeconds,43);
  assert.equal(out.strata['new-new'].contrasts.BC.intervals.corp95,null);
  assert.equal(out.strata['new-new'].contrasts.BC.intervals.conservativeLowerPp,null);
  assert.equal(out.overall.modelInterventions.count,4);
  assert.equal(out.overall.addedDecisionMs.count,6);
  assert.equal(out.primaryEvidenceEligible,false);
});
test('bootstrap is invariant to file order, keeps pairs intact and reports distinct independent unit counts',()=>{
  const extra:G2EvaluationRow={...one,originId:'third',runnerFamily:'r3'};
  const all=[one,two,extra];
  const options={samples:200,seed:5};
  const saved=aggregateG2Evaluation(all,options);
  assert.deepEqual(saved,aggregateG2Evaluation([...all].reverse(),options));
  const stats=saved.overall.contrasts.BC;
  assert.equal(stats.intervals.origin95?.units,3);
  assert.equal(stats.intervals.corp95?.units,2);
  assert.equal(stats.intervals.runner95?.units,3);
  assert.equal(stats.intervals.conservativeLowerPp,Math.min(stats.intervals.origin95!.lowerPp,
    stats.intervals.corp95!.lowerPp,stats.intervals.runner95!.lowerPp));
  assert.equal(stats.equalFamilyPp.corp,0);
  assert.equal(stats.equalFamilyPp.runner,100/3);
});
test('aggregate refuses duplicate origins, inconsistent transfer identity and impossible lane receipts',()=>{
  assert.throws(()=>aggregateG2Evaluation([one,one]),/duplicate/);
  assert.throws(()=>aggregateG2Evaluation([one,{...two,corpFamily:one.corpFamily}]),/mixed/);
  assert.throws(()=>aggregateG2Evaluation([{...one,lanes:{A:{status:'timeout',winner:'corp'}}}]),/receipt/);
  assert.deepEqual(g2Distribution([1,3]),{count:2,median:2,p95:2.9});
  assert.deepEqual(g2Distribution([]),{count:0,median:null,p95:null});
});
