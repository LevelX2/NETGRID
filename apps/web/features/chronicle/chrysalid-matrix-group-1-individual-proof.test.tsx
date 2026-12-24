import { markupText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../../packages/engine/src/index";
import type { GameState, Side } from "../../../../packages/shared/src/index";
import {
  apply,
  choose,
  offer,
  prevent,
} from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import {
  fixture as obsolete,
  accessSource,
} from "../../../../tests/chrysalid-matrix/targeted-obsolescence/fixture";
import {
  encounterFixture,
  enter,
} from "../../../../tests/chrysalid-matrix/ai-template/fixture";
import {
  fixture as martyr,
  finish,
} from "../../../../tests/chrysalid-matrix/martyr/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const localizations = { de, en, fr };
const cards = {
  1006: {
    title: "Targeted Obsolescence",
    type: "asset",
    localizations: { de: { title: "Gezielte Obsoleszenz", rulesText: "" } },
  },
  1038: {
    title: "AI Template",
    type: "program",
    localizations: { de: { title: "KI-Vorlage", rulesText: "" } },
  },
  1047: {
    title: "Martyr",
    type: "program",
    localizations: { de: { title: "Märtyrer", rulesText: "" } },
  },
};

function chronology(state: GameState, locale: "de" | "en" | "fr", side: Side) {
  const events = getPlayerView(state, side).publicEvents;
  const viewed = markupText(renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={localizations[locale]}
      timeZone="UTC"
    >
      <ChroniclePanel
        events={events}
        side={side}
        cardDetailsById={{}}
        cardPresentationsById={cards}
        cardLanguage={locale === "de" ? "de" : "en"}
        displayMode="text-card"
        detailMode="full"
        onFocusCard={() => {}}
      />
    </IntlProvider>,
  )).replace(/\s+/gu, " ");
  return { events, viewed };
}
const matrix = (["de", "en", "fr"] as const).flatMap((locale) =>
  (["runner", "corp"] as const).map((side) => ({ locale, side })),
);

it.each(matrix)(
  "C006 records the paid Obsolescence counter to $side in $locale",
  ({ side, locale }) => {
    const f = obsolete("hq", "hq");
    f.state.corp.credits = 2;
    const before = accessSource(f);
    const state = choose(before, "pay");
    expect(before.corp.credits - state.corp.credits).toBe(2);
    expect(
      state.cardInstances[state.runner.identity]?.counters?.obsolescence,
    ).toBe(1);
    expect(state.corp.credits).toBe(0);
    const { events, viewed } = chronology(state, locale, side);
    const payment = events.find((e) =>
      e.publicPayload.resolvedEffects?.some(
        (effect) =>
          effect.sourceDefinitionId === 1006 &&
          effect.counterType === "obsolescence",
      ),
    );
    const counter = payment?.publicPayload.resolvedEffects?.find(
      (effect) =>
        effect.sourceDefinitionId === 1006 &&
        effect.counterType === "obsolescence",
    );
    expect(counter).toMatchObject({
      kind: "counter_change",
      side: "runner",
      addedCounterAmount: 1,
      remainingCounters: 1,
      counterMutation: {
        operation: "add",
        amount: 1,
        before: 0,
        after: 1,
        scope: { kind: "side", side: "runner" },
      },
    });
    expect(viewed).toContain(
      locale === "de" ? "Gezielte Obsoleszenz" : "Targeted Obsolescence",
    );
    expect(viewed).toMatch(
      {
        de: /Obsoleszenzmarker/i,
        en: /Obsolescence counter/i,
        fr: /Obsolescence/i,
      }[locale],
    );
  },
);

it.each(matrix)(
  "R001 records the actual AI Template payment and passage to $side in $locale",
  ({ side, locale }) => {
    const f = encounterFixture(true);
    const before = enter(f.initial, f.ice);
    const action = getLegalActions(before, "runner").find(
      (a) =>
        a.source === f.program && a.payload?.sacrificeCardId === f.targets[0],
    )!;
    const state = apply(before, action);
    expect(state.specialZones?.removedFromGame).toContain(f.program);
    expect(state.runner.heap).toContain(f.targets[0]);
    expect(state.run?.fullyBrokenIceIds ?? []).not.toContain(f.ice);
    const { events, viewed } = chronology(state, locale, side);
    expect(events.at(-1)?.publicPayload.actor).toBe("runner");
    expect(viewed).toContain(locale === "de" ? "KI-Vorlage" : "AI Template");
    expect(viewed).toMatch(
      { de: /als Kosten getrasht/i, en: /as a cost/i, fr: /comme coût/i }[
        locale
      ],
    );
  },
);

it.each(matrix)(
  "R010 records actual prevented brain damage and the lasting penalty to $side in $locale",
  ({ side, locale }) => {
    const f = martyr();
    f.s.cardInstances[f.s.runner.identity]!.counters = { yank: 1 };
    const run = apply(
      f.s,
      offer(
        f.s,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "archives",
      ),
    );
    const after = finish(prevent(run, f.martyr, 0, 1));
    expect(after.runner.coreDamage).toBe(0);
    expect(
      after.cardInstances[f.martyr]?.counters?.breaker_strength_penalty,
    ).toBe(1);
    const { events, viewed } = chronology(after, locale, side);
    expect(
      events.some((e) =>
        e.publicPayload.counterMutations?.some(
          (o) => o.counterType === "breaker_strength_penalty",
        ),
      ),
    ).toBe(true);
    expect(viewed).toContain(locale === "de" ? "Märtyrer" : "Martyr");
    expect(viewed).toMatch(
      {
        de: /Stärkemarker|Stärke.*−1/i,
        en: /strength counter|−1 strength/i,
        fr: /pions de force|force −1/i,
      }[locale],
    );
  },
);
