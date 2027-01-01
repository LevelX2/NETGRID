import { expect, it } from "vitest";
import { localMaestroTrial } from "./ai-decision-worker";

it("keeps the normal policy outside a local trial", () => {
  expect(localMaestroTrial({})).toBe("A");
  expect(localMaestroTrial({ NETGRID_MAESTRO_TRIAL: "D" })).toBe("A");
  const local = { NETGRID_DEPLOYMENT_PROFILE: "local" };
  expect(localMaestroTrial(local)).toBe("A");
  for (const trial of ["A", "B", "C", "D"]) {
    expect(localMaestroTrial({ ...local, NETGRID_MAESTRO_TRIAL: trial })).toBe(trial);
  }
  expect(() => localMaestroTrial({ ...local, NETGRID_MAESTRO_TRIAL: "unknown" }))
    .toThrow("invalid_NETGRID_MAESTRO_TRIAL");
});
