import {expect,it} from "vitest";
import {getPlayerView} from "../../../packages/engine/src/index";
import {assessKnownRezzedIcePath} from "../../../packages/ai/src/visible-run-analysis";
import {projectVisibleModalSubroutines} from "../../../packages/ai/src/run-analysis/visible-modal-subroutine";
import {creditsToBreakVisibleSubroutinesWithBreaker} from "../../../packages/ai/src/run-analysis/visible-run-breaker-path";
import {encounter} from "./fixture";

it("the known Iris path reserves only the stronger alternative, never both fees",()=>{
  const f=encounter(659,5),view=getPlayerView(f.state,"runner"),ice=view.servers.find(server=>server.id==="rd")!.ice[0]!;
  const assessment=assessKnownRezzedIcePath([ice],[],5);
  expect(assessment.blocked).toBe(false);expect(assessment.creditsAfterPath).toBe(1);
  expect(assessment.conditionalRiskReasons).toContain("visible_corp_exclusive_subroutine_mode");
});
it("the known Argus path preserves its possible tag and independent bounded cash loss",()=>{
  const f=encounter(658,5,{traceRulesProfile:"modern_open"}),view=getPlayerView(f.state,"runner"),ice=view.servers.find(server=>server.id==="rd")!.ice[0]!;
  const assessment=assessKnownRezzedIcePath([ice],[],5,[],20,{traceRulesProfile:"modern_open"});
  expect(assessment.creditsAfterPath).toBe(3);
  expect(assessment.visibleIceRunHazards?.some(hazard=>hazard.kind==="trace_tag")).toBe(true);
  expect(assessment.conditionalRiskReasons).toContain("visible_trace_success_bounded_cash_loss");
});
it("modal analysis keeps the original printed breakpoint and does not leave risk after a complete real breakpoint quote",()=>{
  const f=encounter(659,20,{breaker:629}),view=getPlayerView(f.state,"runner"),ice=view.servers.find(server=>server.id==="rd")!.ice[0]!,breaker=view.own.rig!.find(card=>card.instanceId===f.installed["629"])!;
  const original=ice.effectiveRunQuote!,projected=projectVisibleModalSubroutines(original);
  const a=creditsToBreakVisibleSubroutinesWithBreaker(breaker,ice,original.subroutines),b=creditsToBreakVisibleSubroutinesWithBreaker(breaker,ice,projected.subroutines);
  expect(a).toBeDefined();expect(b).toEqual(a);
  const assessment=assessKnownRezzedIcePath([ice],[breaker],20);
  expect(assessment.conditionalRiskReasons ?? []).not.toContain("visible_corp_exclusive_subroutine_mode");
});
