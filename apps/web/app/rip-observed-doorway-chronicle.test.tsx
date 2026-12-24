import { spacedMarkupText } from "../test-utils/markup";
import {
  gravekeeper,
  gravekeeperFixture,
} from "../../../tests/cards/gravekeeper/fixture";
import { electronsFixture } from "../../../tests/cards/rip-trace/electrons-fixture";
import { beagleTrace } from "../../../tests/cards/rip-trace/fixture";
import { ripRezFixture } from "../../../tests/cards/rip-rez/fixture";
import {
  patternDevelopmentSetup,
  simonGravesSetup,
  startRdAccess,
} from "../../../tests/cards/rip-access/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { observedDoorwayFixture } from "../../../tests/cards/observed-doorway/fixture";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { formatSemanticChronicleEffect } from "../features/chronicle/model/localized-effect";
import type { ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
const wording = [
  ["de", "Kein Icebreaker", "1 RIP-Marker auf"],
  ["en", "No icebreaker", "1 RIP counter on"],
  ["fr", "aucun brise-glace", "1 pion RIP sur"],
] as const;
it.each(
  [1131, 1132, 1135, 1137, 1129].flatMap((id) =>
    wording.map((entry) => [...entry, id] as const),
  ),
)(
  "shows missed conditional stop and awarded RIP marker in %s to both sides",
  (locale, continued, marker, id) => {
    const f = observedDoorwayFixture(false, id);
    let s = apply(
      f.encounter,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.breaker,
    );
    expect(s.cardInstances[f.breaker]?.counters?.rip ?? 0).toBe(0);
    s = apply(s, "runner", (a) => a.type === "continue_run");
    expect(s.cardInstances[f.breaker]?.counters?.rip).toBe(1);
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError(e) {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(s, side).publicEvents;
      const event = events.find((e) =>
        e.publicPayload.resolvedEffects?.some((x) => x.counterType === "rip"),
      )!;
      const counter = event.publicPayload.resolvedEffects!.find(
        (e) => e.counterType === "rip",
      )!;
      const conditional = event.publicPayload.resolvedEffects!.find(
        (e) => e.subroutineType === "end_the_run_if_runner_icebreaker_counter",
      )!;
      expect(conditional.endedRun).toBe(false);
      expect(counter.addedCounterAmount).toBe(1);
      const first = formatSemanticChronicleEffect(
        event,
        conditional,
        side,
        translate,
        titles,
      );
      expect(first.title).toContain(continued);
      expect(first.title).toContain(titles[id]!.title);
      const second = formatSemanticChronicleEffect(
        event,
        counter,
        side,
        translate,
        titles,
      );
      expect(second.title).toContain(marker);
      expect(second.title).toContain(titles[id === 1135 ? 248 : 226]!.title);
    }
  },
);

const mutationWording = [
  ["de", "1 RIP-Marker auf", "1 RIP-Marker von", "insgesamt 1", "0 übrig"],
  [
    "en",
    "placed 1 RIP counter on",
    "removed 1 RIP counter from",
    "1 in total",
    "0 remaining",
  ],
  [
    "fr",
    "1 pion RIP placé sur",
    "1 pion RIP retiré de",
    "1 au total",
    "reste : 0",
  ],
] as const;

it.each(
  [
    1131, 1132, 1135, 1137, 1129, 1116, 1134, 1118, 1114, 1120, 1141, 1117,
  ].flatMap((id) =>
    mutationWording.map(
      ([locale, ...words]) => [locale, id, ...words] as const,
    ),
  ),
)(
  "renders added and removed RIP counters in the actual %s chronicle for both sides (ICE %i)",
  (locale, id, added, removed, afterAdd, afterRemove) => {
    const breakerId = [1118, 1120, 1141].includes(id)
      ? 1180
      : [1114, 1117, 1134, 1135].includes(id)
        ? 248
        : 226;
    const f = observedDoorwayFixture(false, id, breakerId);
    const pumped = apply(
      f.encounter,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.breaker,
    );
    const marked = apply(pumped, "runner", (a) => a.type === "continue_run");
    const paid = observedDoorwayFixture(true, id, breakerId);
    const cleared = apply(
      paid.before,
      "runner",
      (a) =>
        a.payload?.runnerAbility === "remove_icebreaker_rip_counter" &&
        a.source === paid.breaker,
    );
    expect(pumped.cardInstances[f.breaker]?.counters?.rip ?? 0).toBe(0);
    expect(marked.cardInstances[f.breaker]?.counters?.rip).toBe(1);
    expect(paid.before.cardInstances[paid.breaker]?.counters?.rip).toBe(1);
    expect(cleared.cardInstances[paid.breaker]?.counters?.rip ?? 0).toBe(0);
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["runner", "corp"] as const) {
      for (const [state, operation, total] of [
        [marked, added, afterAdd],
        [cleared, removed, afterRemove],
      ] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={[event]}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={titles}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = spacedMarkupText(html);
          expect(text).toContain(operation);
          expect(text).toContain(total);
          expect(text).toContain(titles[breakerId]!.title);
          if (state === marked) {
            const source = titles[id]!.title;
            expect(text).toContain(source);
            if (id === 1141) {
              expect(text.replace(/\s+:/g, ":")).toContain(
                messages[locale].Chronicle.details.subroutineDamageEndsRun
                  .replace("{source}", source)
                  .replace("{number}", "3")
                  .replace("{amount}", "1")
                  .replace(
                    "{damage}",
                    messages[locale].Chronicle.damageType.core,
                  )
                  .replace(/\s+/g, " ")
                  .replace(/\s+:/g, ":"),
              );
            }
            if (id === 1114 || id === 1120) {
              expect(text.toLowerCase()).toContain(
                messages[locale].Chronicle.damageType.net.toLowerCase(),
              );
              expect(text.replace(/\s+:/g, ":")).toContain(
                messages[locale].Chronicle.effect.numberedEndRunSubroutine
                  .replace("{source}", source)
                  .replace("{number}", "2")
                  .replace(/\s+/g, " ")
                  .replace(/\s+:/g, ":"),
              );
            }
          }
          expect(text).not.toContain(
            messages[locale].Chronicle.details.counterUnknown,
          );
        }
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "renders Pattern Development access with named targets and an empty-rig result in %s",
  (locale) => {
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const withBreakers of [false, true]) {
      const f = patternDevelopmentSetup(withBreakers);
      const next = startRdAccess(f.state);
      for (const id of f.breakers)
        expect(next.cardInstances[id]?.counters?.rip ?? 0).toBe((f.state.cardInstances[id]?.counters?.rip ?? 0) + 1);
      expect(next.cardInstances[f.nonBreaker]?.counters?.rip ?? 0).toBe(0);
      expect(getPlayerView(next, "runner").publicEvents.at(-1)?.publicPayload.resolvedEffects?.filter(
        e => e.sourceDefinitionId === 1107 && (e.addedCounterAmount ?? 0) > 0,
      ) ?? []).toHaveLength(f.breakers.length);
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(next, side).publicEvents.slice(-1);
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={titles}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          expect(html).toContain(titles[1107]!.title);
          if (withBreakers) {
            for (const id of [226, 248])
              expect(html).toContain(titles[id]!.title);
            expect(html).not.toContain(
              messages[locale].Chronicle.details.counterUnknown,
            );
          } else {
            expect(html).toContain(
              messages[locale].Chronicle.details.ripAccessNoTargets
                .split(": ")
                .at(-1),
            );
          }
        }
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "renders Simon Graves markers only after the rezzed access (%s)",
  (locale) => {
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const rezzed of [false, true]) {
      const f = simonGravesSetup(rezzed);
      const next = startRdAccess(f.state, "r1");
      expect(f.state.cardInstances[f.breaker]?.counters?.rip ?? 0).toBe(0);
      expect(next.cardInstances[f.breaker]?.counters?.rip ?? 0).toBe(rezzed ? 1 : 0);
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(next, side).publicEvents.slice(-1);
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={titles}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          if (rezzed) {
            expect(html).toContain(titles[1177]!.title);
            expect(html).toContain(titles[226]!.title);
          } else {
            expect(html).not.toContain(titles[226]!.title);
          }
          expect(html).not.toContain(
            messages[locale].Chronicle.details.counterUnknown,
          );
        }
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "names both RIP rez discount sources in the rendered timeline (%s)",
  (locale) => {
    const { approach, ice } = ripRezFixture({ scored: true, region: true });
    const next = apply(
      approach,
      "corp",
      (a) => a.type === "rez_ice" && a.source === ice,
    );
    expect(approach.cardInstances[ice]?.rezzed).toBe(false);
    expect(next.cardInstances[ice]?.rezzed).toBe(true);
    expect(next.corp.credits).toBe(approach.corp.credits);
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(next, side).publicEvents.slice(-1);
      const sources = events[0]?.publicPayload.rezCostReductionSourceDefinitionIds;
      expect(typeof sources === "string" ? sources.split(",").sort() : []).toEqual(["1109", "1173"]);

      for (const detailMode of ["simple", "medium", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={titles}
              displayMode="text-card"
              detailMode={detailMode}
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        for (const id of [1109, 1173, 1116])
          expect(html).toContain(titles[id]!.title);
      }
    }
  },
);

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    [false, true].map((grave) => [locale, grave] as const),
  ),
)(
  "shows exact RIP choice and mutation to both sides (%s, Gravekeeper %s)",
  (locale, grave) => {
    const source = grave ? gravekeeper : 1169;
    const g = gravekeeperFixture();
    const f = simonGravesSetup(true, 1169);
    const access = grave ? g.access() : startRdAccess(f.state, "r1");
    const selected = grave ? g.targets[1]! : f.breaker;
    const unselected = grave ? g.targets[0]! : f.second!;
    const next = applyChoice(
      access,
      "corp",
      `card_${grave ? g.targets[1] : f.breaker}`,
    );
    expect(next.cardInstances[selected]?.counters?.rip ?? 0).toBe(
      (access.cardInstances[selected]?.counters?.rip ?? 0) + (grave ? 3 : 1),
    );
    expect(next.cardInstances[unselected]?.counters?.rip ?? 0).toBe(
      access.cardInstances[unselected]?.counters?.rip ?? 0,
    );
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(next, side).publicEvents.slice(-2);
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={titles}
              displayMode="text-card"
              detailMode={detailMode}
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html).toContain(titles[source]!.title);
        expect(html).toContain(titles[226]!.title);
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
        });
        expect(html).toContain(
          translate("details.ripAccessChooseTarget", {
            source: titles[source]!.title,
            amount: grave ? 3 : 1,
          })
            .split(": ")
            .at(-1),
        );
        expect(events.at(-1)?.publicPayload.resolvedEffects).toContainEqual(
          expect.objectContaining({
            sourceDefinitionId: source,
            addedCounterAmount: grave ? 3 : 1,
          }),
        );
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "shows Beagle trace and only its actual tag result to both sides (%s)",
  (locale) => {
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const bid of [0, 2]) {
      const f = beagleTrace(2, 1, bid);
      expect(f.runnerBid.runner.tags).toBe(f.encounter.runner.tags);
      expect(f.result.runner.tags).toBe(f.encounter.runner.tags + (bid > 0 ? 1 : 0));
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(f.result, side).publicEvents.slice(
          f.encounter.eventLog.length,
        );
        expect(events.at(-1)?.publicPayload.tagsAdded ?? 0).toBe(
          bid > 0 ? 1 : 0,
        );
        const t = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
        });
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={titles}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          expect(html).toContain(titles[1115]!.title);
          expect(html.toLowerCase()).toContain(
            messages[locale].Chronicle.trace.label.toLowerCase(),
          );
          expect(html).toContain(
            t(bid > 0 ? "trace.successful" : "trace.unsuccessful"),
          );
          if (bid > 0)
            expect(html).toContain(
              t(side === "runner" ? "trace.tagsYou" : "trace.tagsRunner", {
                amount: 1,
              }),
            );
        }
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "shows seed-derived Wall of Electrons roll, threshold and run outcome (%s)",
  (locale) => {
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const baseline = electronsFixture(0);
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
    });
    for (const delta of [0, 1]) {
      const threshold = baseline.dieRoll + delta;
      const f = electronsFixture(threshold);
      expect(f.dieRoll).toBe(baseline.dieRoll);
      expect(f.result.run === undefined).toBe(delta === 1);
      expect(f.receipt?.endedRun).toBe(delta === 1);
      expect(f.receipt?.amount).toBe(threshold);
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(f.result, side).publicEvents.slice(-1);
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={titles}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const plain = spacedMarkupText(html).replace(/\s+:/g, ":");
          const expected = t(
            delta ? "details.ripDieRunEnds" : "details.ripDieRunContinues",
            {
              source: titles[1144]!.title,
              number: 1,
              roll: baseline.dieRoll,
              threshold,
            },
          ).replace(/\s+:/g, ":");
          expect(plain).toContain(expected);
        }
      }
    }
  },
);
