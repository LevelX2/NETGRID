import { markupText } from "../../test-utils/markup";
import type { ApiPlayerClockSnapshot, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, test } from "vitest";
import de from "../../messages/de.json";
import { ClockDetails } from "./ClockHelp";

const timed: ApiPlayerClockSnapshot = {
  schemaVersion: "player-clock-v1",
  mode: "player_clock",
  matchStartedAtMs: 1_000,
  serverNowMs: 299_000,
  decisionOwnerSide: "runner",
  activityStartedAtMs: 297_000,
  elapsedActivityMs: 2_000,
  startingTimeMs: 600_000,
  remainingMs: { runner: 542_000, corp: 577_000 },
  gracePeriodMs: 10_000,
  warningLevel: "grace",
};

function details(snapshot: ApiPlayerClockSnapshot, side: Side, nowMs: number) {
  return markupText(renderToStaticMarkup(
    <IntlProvider locale="de" messages={de} timeZone="UTC">
      <ClockDetails snapshot={snapshot} side={side} nowMs={nowMs} />
    </IntlProvider>,
  ));
}

test("distinguishes match duration, current decision and the selected side's time", () => {
  const active = details(timed, "runner", 300_000);
  expect(active).toContain("Matchdauer04:59Runner entscheidet00:03");
  expect(active).toContain("Zeitkonto10:00Verbraucht0:58Restzeit9:02");
  expect(active).toContain("Restliche Kulanz0:07Bis zum Zeitablauf9:09");
  const other = details(timed, "corp", 300_000);
  expect(other).toContain("Runner entscheidet00:03");
  expect(other).toContain("Verbraucht0:23Restzeit9:37");
  expect(other).not.toContain("Kulanz");
});

test("uses the live budget after grace and freezes a paused decision", () => {
  expect(details(timed, "runner", 317_000)).toContain(
    "Verbraucht1:08Restzeit8:52",
  );
  const paused = details({ ...timed, paused: true }, "runner", 317_000);
  expect(paused).toContain("Matchdauer05:16Runner entscheidet00:02");
  expect(paused).toContain("Restzeit9:02");
  expect(paused).toContain("Spieleruhr pausiert");
});

test("unlimited clocks do not show a deadline and match duration stops at the result", () => {
  const finished = details(
    {
      schemaVersion: "player-clock-v1",
      mode: "none",
      matchStartedAtMs: 1_000,
      matchFinishedAtMs: 298_000,
      serverNowMs: 400_000,
      consumedMs: { runner: 53_000, corp: 70_000 },
      warningLevel: "none",
    },
    "corp",
    406_000,
  );
  expect(finished).toBe("Matchdauer04:57KorpVerbraucht1:10");
});
