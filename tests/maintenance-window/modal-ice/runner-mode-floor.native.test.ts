import { expect, it } from "vitest";
import { getPlayerView } from "../../../packages/engine/src/index";
import { assessKnownRezzedIcePath } from "../../../packages/ai/src/visible-run-analysis";
import { encounter } from "./fixture";

it("a free trace response does not erase Argus' exclusive ordinary credit loss", () => {
  const { state } = encounter(658, 5, { traceRulesProfile: "classic_blind" });
  state.corp.credits = 0;
  const view = getPlayerView(state, "runner"),
    ice = view.servers.find((s) => s.id === "rd")!.ice[0]!;
  const runnerTraceSupportQuote = view.own.runnerTraceSupportQuote;
  if (!runnerTraceSupportQuote)
    throw Error("modal_native_runner_trace_support_quote_missing");
  const path = assessKnownRezzedIcePath([ice], [], 5, [], 0, {
    traceRulesProfile: "classic_blind",
    runnerTraceSupportQuote,
  });
  expect(path.blocked).toBe(false);
  expect(path.creditsAfterPath).toBe(4);
  expect(path.conditionalRiskReasons).toContain(
    "visible_corp_exclusive_ordinary_credit_loss",
  );
  expect(path.conditionalRiskReasons).not.toContain(
    "visible_trace_success_bounded_cash_loss",
  );
});
