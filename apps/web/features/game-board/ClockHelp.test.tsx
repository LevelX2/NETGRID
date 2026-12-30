import { spacedMarkupText } from "../../test-utils/markup";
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
  return spacedMarkupText(renderToStaticMarkup(
    <IntlProvider locale="de" messages={de} timeZone="UTC">
      <ClockDetails snapshot={snapshot} side={side} nowMs={nowMs} />
    </IntlProvider>,
  ));
}

test("distinguishes match duration, current decision and the selected side's time", () => {
  const active = details(timed, "runner", 300_000);
  expect(active).toContain("Partiedauer 04:59");
  expect(active).toContain("Runner entscheidet 00:03");
  expect(active).toContain("Zeitkonto 10:00");
  expect(active).toContain("Verbraucht 0:58");
  expect(active).toContain("Restzeit 9:02");
  expect(active).toContain("Restliche Kulanz 0:07");
  expect(active).toContain("Bis zum Zeitablauf 9:09");
  const other = details(timed, "corp", 300_000);
  expect(other).toContain("Runner entscheidet 00:03");
  expect(other).toContain("Verbraucht 0:23");
  expect(other).toContain("Restzeit 9:37");
  expect(other).not.toContain("Kulanz");
});

test("uses the live budget after grace and freezes a paused decision", () => {
  const live = details(timed, "runner", 317_000);
  expect(live).toContain("Verbraucht 1:08");
  expect(live).toContain("Restzeit 8:52");
  const paused = details({ ...timed, paused: true }, "runner", 317_000);
  expect(paused).toContain("Partiedauer 05:16");
  expect(paused).toContain("Runner entscheidet 00:02");
  expect(paused).toContain("Restzeit 9:02");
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
  expect(finished).toContain("Partiedauer 04:57");
  expect(finished).toContain("Korp");
  expect(finished).toContain("Verbraucht 1:10");
  expect(finished).not.toMatch(/Restzeit|Zeitkonto|Kulanz|Zeitablauf|entscheidet/);
});
