import { expect, it } from "vitest";
import { createChronicleFlowCursor, reportChronicleFlowCursor } from "../../mechanics/chronicle-flow-cursor";

it("reports one step per actual transition and skips unreported support transitions", () => {
  const cursor = createChronicleFlowCursor({ stateVersion: 9 }, 1);
  const opening = reportChronicleFlowCursor({ stateVersion: 9 }, cursor);
  expect(opening).toEqual({ originStateVersion: 10, startId: 1, step: 0, lastReportedStateVersion: 10 });
  expect(reportChronicleFlowCursor({ stateVersion: 9 }, cursor)).toEqual(opening);
  const resumed = reportChronicleFlowCursor({ stateVersion: 14 }, cursor);
  expect(resumed).toEqual({ ...opening, step: 1, lastReportedStateVersion: 15 });
  expect(reportChronicleFlowCursor({ stateVersion: 14 }, cursor)).toEqual(resumed);
  expect(opening.step).toBe(0);
});

it("rejects a missing opening and a backwards report", () => {
  const cursor = createChronicleFlowCursor({ stateVersion: 9 }, 1);
  expect(() => reportChronicleFlowCursor({ stateVersion: 10 }, cursor)).toThrow("chronicle_flow_opening_not_reported");
  reportChronicleFlowCursor({ stateVersion: 9 }, cursor);
  expect(() => reportChronicleFlowCursor({ stateVersion: 8 }, cursor)).toThrow("chronicle_flow_report_version_invalid");
});
