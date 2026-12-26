import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  applyChoices,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  angelGibsonFixture,
  angelGibsonId,
} from "../../../../tests/cards/discard-price-hq-inspection/fixture";
import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import {
  aubreyFixture,
  aubreyActivate,
  aubreyLaunch,
  driveAubreyRun,
} from "../../../../tests/chrysalid-matrix/aubrey-apprentice-cowboy/fixture";
import {
  add,
  choose,
  fixture,
  installOption,
  play,
} from "../../../../tests/maintenance-window/spare-parts-catalogue/fixture";
import de from "../../messages/de.json";
import { ChroniclePanel } from "./ChroniclePanel";
import type { ChronicleTranslate } from "./model/types";
import { chronicleEventProjectionPlan } from "./model/projection";

function aubrey() {
  const f = aubreyFixture({ credits: 2, clicks: 0 });
  const first = driveAubreyRun(aubreyLaunch(aubreyActivate(f)));
  const after = driveAubreyRun(aubreyLaunch(first));
  expect(after.activeSide).toBe("corp");
  expect(
    after.eventLog
      .slice(f.state.eventLog.length)
      .filter(
        (event) => event.publicPayload.runnerEndRunPairRunSuccessful === true,
      ),
  ).toHaveLength(2);
  return { before: f.state, after };
}

function angel() {
  const { before } = angelGibsonFixture({ targetCards: [493, 432] });
  addRunnerHandCard(before, "thane", 1270);
  const choosing = apply(
    before,
    "runner",
    (a) => a.payload?.runnerDiscardPriceInspectionTarget === "thane",
  );
  const options = getPlayerView(choosing, "corp").pendingChoice!.options;
  const shown = applyChoices(
    choosing,
    "corp",
    options.map((o) => o.id),
  );
  expect(
    getPlayerView(shown, "runner").pendingChoice!.options.flatMap((option) =>
      option.card ? [option.card.definitionId] : [],
    ),
  ).toEqual([493, 432]);
  const after = applyChoices(shown, "runner", ["done"]);
  expect(after.pendingChoice).toBeUndefined();
  return { before, after };
}

function catalogue() {
  const before = fixture(2);
  add(before, 1236, "pico", "stack");
  const found = choose(play(before), ["card_pico", "card_found"]);
  const after = choose(found, [installOption(found, "pico")]);
  expect(after.runner.grip).toContain("found");
  expect(after.runner.credits).toBe(1);
  expect(after.runner.rig.hardware).toContain("pico");
  return { before, after };
}

function measure(run: () => unknown) {
  for (let i = 0; i < 5; i++) run();
  const times = Array.from({ length: 31 }, () => {
    const start = performance.now();
    run();
    return performance.now() - start;
  }).sort((a, b) => a - b);
  return [times[0]!, times[15]!, times[30]!].map((t) => t.toFixed(4));
}

const cards = Object.fromEntries(
  listPublicCardViews().map((c) => [
    c.cardDefinitionId,
    { ...c, title: c.localizations?.de?.title ?? c.title },
  ]),
);
const onError = (error: Error) => {
  throw error;
};
const translate = createTranslator({
  locale: "de",
  messages: de,
  namespace: "Chronicle",
  onError,
}) as unknown as ChronicleTranslate;

it.each([
  ["Aubrey", aubrey, 1058],
  ["Angel", angel, angelGibsonId],
  ["Katalog", catalogue, 1247],
] as const)(
  "replays and renders the native %s measurement sequence",
  (name, scenario, source) => {
    const { before, after } = scenario();
    const transitions = after.eventLog.slice(before.eventLog.length);
    expect(replayEvents(before, transitions).actualFinalStateHash).toBe(
      hashState(after),
    );
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(after, side).publicEvents.slice(
        before.eventLog.length,
      );
      const render = () =>
        renderToStaticMarkup(
          <IntlProvider
            locale="de"
            messages={de}
            timeZone="UTC"
            onError={onError}
          >
            <ChroniclePanel
              events={events}
              side={side}
              displayMode="text-card"
              detailMode="full"
              cardLanguage="de"
              cardDetailsById={{}}
              cardPresentationsById={cards}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
      expect(events.length).toBe(transitions.length);
      const html = render();
      expect(html).toContain(cards[source]!.title);
      if (process.env.NETGRID_CHRONICLE_MEASURE === "1") {
        console.info("CHR_PANEL", {
          name,
          side,
          events: events.length,
          jsonBytes: Buffer.byteLength(JSON.stringify(events)),
          planMs: measure(() =>
            chronicleEventProjectionPlan(events, translate),
          ),
          panelMs: measure(render),
        });
      }
    }
  },
);
