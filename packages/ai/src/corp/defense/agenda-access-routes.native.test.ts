import { it, expect } from "vitest";
import {
  compareRouteBranches,
  playVisibleAttack,
  visibleRoute,
} from "./agenda-access-routes.test-support";

for (const program of [274, 701] as const)
  it.each(["active", "direct", "none"] as const)(
    "binds the visible attack " +
      program +
      " to its own entry, access and inventory (%s)",
    (mode) => {
      const installed = mode !== "none";
      const scene = visibleRoute(program, installed);
      const { entry, hq, installs } = compareRouteBranches(scene);
      expect(entry).toEqual(
        installed && program === 274
          ? { threat: "terminal", accessServerIds: ["hq"] }
          : { threat: "none", accessServerIds: [] },
      );
      expect(hq?.maximumPoints).toBe(program === 701 && installed ? 4 : 2);
      expect(installs).toHaveLength(program === 274 ? 1 : 2);
      for (const { comparison } of installs) {
        const expected =
          program === 274 ? (installed ? 2 : 0) : installed ? 4 : 2;
        expect(comparison.before).toMatchObject({
          maximumAccessiblePoints: expected,
          conditionalPointExposure: expected,
          terminalAccessPossible: installed,
        });
        expect(comparison.disposition).toBe(
          installed
            ? "comparable_contested_window"
            : "increases_access_exposure",
        );
        expect(comparison.reservedScoreCredits).toBe(3);
        expect(comparison.after.maximumAccessiblePoints).toBe(
          program === 274 ? 2 : 4,
        );
        expect(comparison.after.terminalAccessPossible).toBe(true);
      }
      const actual = playVisibleAttack(scene, program, mode);
      if (mode === "active") expect(actual.points).toBe(8);
      else expect(actual.points).toBe(6);
    },
  );
