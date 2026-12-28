import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { markupText } from "../../test-utils/markup";
import { testCardTitle } from "../../../../tests/fixtures/card-title";
import { listPublicCardViews } from "@netgrid/cards/server";
import { applyAction, getLegalActions, getPlayerView } from "@netgrid/engine";
import type { GameState, PublicGameEvent, Side } from "@netgrid/shared";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";

import {
  fortFixture,
  assertReplay,
  encounter,
} from "../../../../tests/maintenance-window/fort-strength-relay/fixture";
import {
  putCorpIceOnServer,
  removeEverywhere,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import { ChronicleCardTrigger } from "./ChronicleCardTrigger";
import { ChroniclePanel } from "./ChroniclePanel";
import { chronicleCounterMutationResult } from "./model/counter-detail";

vi.mock("./ChronicleCardTrigger", () => ({
  ChronicleCardTrigger: (
    props: ComponentProps<typeof ChronicleCardTrigger>,
  ) => (
    <button data-card-id={props.card?.catalogCardId}>{props.children}</button>
  ),
}));

const messages = { de, en, fr };
const cards = listPublicCardViews();
const cases = [
  { name: "one marker on rezzed ICE", rezzed: true, amount: 1 },
  { name: "several markers on rezzed ICE", rezzed: true, amount: 3 },
  { name: "unrezzed ICE", rezzed: false, amount: 2 },
];

function nativeRepair(rezzed: boolean, amount: number) {
  const f = fortFixture([], 622, [624]);
  const state = f.corpMainState;
  const otherIce = putCorpIceOnServer(state, "hq", 670);
  const fort = state.corp.servers.find((server) => server.id === "hq")!;
  fort.ice = [otherIce, f.ice];
  const source = installRegulator(state);
  Object.assign(state.cardInstances[f.ice]!, {
    rezzed,
    faceup: rezzed,
    counters: { strain: amount, mark: 1 },
  });
  state.cardInstances[otherIce]!.counters = { strain: 4 };
  const before = structuredClone(state);
  const action = getLegalActions(state, "corp").find(
    (candidate) =>
      candidate.type === "activated_card_ability" &&
      candidate.source === source &&
      candidate.payload?.targetCardId === f.ice,
  );
  if (!action) throw Error("Native local ICE repair offer missing");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.cardInstances[f.ice]!.counters).toEqual({ mark: 1 });
  expect(result.state.cardInstances[otherIce]!.counters).toEqual({ strain: 4 });
  expect(result.state.corp.clicks).toBe(before.corp.clicks - 1);
  expect(result.state.corp.credits).toBe(before.corp.credits - 1);
  assertReplay(before, result.state);
  return { state: result.state, targetId: f.ice };
}

function installRegulator(state: GameState) {
  const fort = state.corp.servers.find((server) => server.id === "hq")!;
  const source = Object.values(state.cardInstances).find(
    (card) => card.definitionId === 624,
  )!;
  removeEverywhere(state, source.instanceId);
  fort.root.push(source.instanceId);
  Object.assign(source, {
    rezzed: true,
    faceup: true,
    zone: { side: "corp", zone: "serverRoot", serverId: "hq" },
  });
  return source.instanceId;
}

function nativeBoost() {
  const f = fortFixture([], 622, [624]);
  const source = installRegulator(f.state);
  const state = encounter(f);
  const before = structuredClone(state);
  const action = getLegalActions(state, "corp").find(
    (candidate) =>
      candidate.type === "activated_card_ability" &&
      candidate.source === source,
  );
  if (!action) throw Error("Native encounter boost offer missing");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.run?.encounteredIceId).toBe(f.ice);
  const oldStrength = getPlayerView(before, "runner").run?.encounteredIce?.strength;
  expect(typeof oldStrength).toBe("number");
  expect(getPlayerView(result.state, "runner").run?.encounteredIce?.strength).toBe(oldStrength! + 4);
  expect(result.state.corp.clicks).toBe(before.corp.clicks);
  expect(result.state.corp.credits).toBe(before.corp.credits);
  assertReplay(before, result.state);
  return result.state;
}

function expected(
  locale: keyof typeof messages,
  rezzed: boolean,
  amount: number,
) {
  const location =
    locale === "de"
      ? "HQ, ICE 2"
      : locale === "en"
        ? "HQ, ice 2"
        : "QG, glace 2";
  const target = rezzed ? `${testCardTitle(622, locale)} (${location})` : location;
  if (locale === "de")
    return `Lastregler: ${amount} Verschleißmarker von ${target} entfernt; 0 übrig.`;
  if (locale === "en")
    return `Load Regulator: removed ${amount} wear counter${amount === 1 ? "" : "s"} from ${target}; 0 remaining.`;
  return `${testCardTitle(624, locale)} : ${amount} marqueur${amount === 1 ? "" : "s"} de tension retiré${amount === 1 ? "" : "s"} de ${target} ; reste : 0.`;
}

function publicEvent(
  state: ReturnType<typeof nativeRepair>["state"],
  side: Side,
  turnSide: Side = "corp",
): PublicGameEvent {
  const event = getPlayerView(state, side).publicEvents.at(-1)!;
  return {
    ...event,
    publicPayload: {
      ...event.publicPayload,
      chronicleTurnSide: turnSide,
      chronicleTurnNumber: 1,
    },
  };
}

describe.each(["de", "en", "fr"] as const)(
  "Load Regulator chronicle in %s",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const presentations = Object.fromEntries(
      cards.map((card) => [
        card.cardDefinitionId,
        {
          title: card.localizations?.[locale]?.title ?? card.title,
        },
      ]),
    );
    const details: ComponentProps<typeof ChroniclePanel>["cardDetailsById"] =
      Object.fromEntries(
        [624, 622].map((id) => [
          id,
          {
            catalogCardId: id,
            title: presentations[id]!.title,
            side: "corp",
            type: id === 624 ? "upgrade" : "ice",
            subtypes: [],
            setId: "maintenance-window",
            setName: "Maintenance Window",
            collectorNumber: id === 624 ? "MW-C21" : "MW-C01",
            text: "Fixture card detail.",
            numeric: {},
          },
        ]),
      );
    const context = {
      translate,
      cardPresentationsById: presentations,
      turnSide: "corp" as Side,
      omitTurnActorPrefix: true,
    };

    it("keeps the native encounter boost and its known target in one visible entry", () => {
      const state = nativeBoost();
      for (const viewer of ["corp", "runner"] as const) {
        const event = publicEvent(state, viewer, "runner");
        const item = formatChronicleEvent(event, viewer, {
          ...context,
          turnSide: "runner",
        });
        expect(item.title).toContain(presentations[624]!.title);
        expect(item.title).toContain(presentations[622]!.title);
        expect(item.title).toContain("4");
        expect(item.actionUse).toBeUndefined();
        expect(withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, presentations, translate).some(effect =>
          effect.title.includes(presentations[624]!.title) && effect.title.includes(presentations[622]!.title) && effect.title.includes("4"),
        )).toBe(false);
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={[event]}
              side={viewer}
              cardDetailsById={details}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const visible = markupText(html);
        expect(visible).toContain(presentations[624]!.title);
        expect(visible).toContain(presentations[622]!.title);
        expect(visible.split(item.title).length - 1).toBe(1);
      }
    });

    it.each(cases)(
      "renders $name as one native entry in both player views",
      ({ rezzed, amount }) => {
        const native = nativeRepair(rezzed, amount);
        for (const viewer of ["corp", "runner"] as const) {
          const event = publicEvent(native.state, viewer);
          const before = structuredClone(event);
          const result = formatChronicleEvent(event, viewer, context);
          expect(result.title).toBe(expected(locale, rezzed, amount));
          expect(result.actionUse?.clicks).toBe(1);
          expect(
            withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, presentations, translate),
          ).toEqual([]);
          const effects = event.publicPayload.resolvedEffects!;
          expect(effects).toHaveLength(1);
          expect(effects[0]).toMatchObject({
            kind: "counter_change",
            sourceDefinitionId: 624,
            reason: "card_resolver",
            counterMutation: {
              operation: "remove",
              counterType: "strain",
              amount,
              after: 0,
              scope: {
                kind: "installed_corp_card",
                serverId: "hq",
                area: "ice",
                positionKey: "ice:1",
              },
            },
          });
          expect(effects[0]!.cardDefinitionId).toBe(rezzed ? 622 : undefined);
          expect(JSON.stringify(event.publicPayload)).not.toContain(
            native.targetId,
          );
          for (const displayMode of ["compact", "text-card"] as const) {
            const html = renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
              >
                <ChroniclePanel
                  events={[event]}
                  side={viewer}
                  cardDetailsById={details}
                  cardPresentationsById={presentations}
                  displayMode={displayMode}
                  detailMode="simple"
                  cardLanguage={locale}
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            );
            expect(html.match(/class="chronicleEntry /g)).toHaveLength(1);
            expect(html).toContain('data-card-id="624"');
            expect(html.includes('data-card-id="622"')).toBe(rezzed);
            expect(html).toContain(
              locale === "de"
                ? "Verschleißmarker"
                : locale === "en"
                  ? "wear counter"
                  : "de tension",
            );
            expect(html).toContain(locationText(locale));
            expect(html).not.toMatch(
              /unbekannt|unknown|inconnu|aufgefrischt|refreshed|renouvelés/u,
            );
          }
          if (!rezzed)
            expect(JSON.stringify(event.publicPayload)).not.toContain("Boreas");
          expect(event).toEqual(before);
        }
      },
    );
  },
);

function locationText(locale: keyof typeof messages) {
  return locale === "de"
    ? "HQ, ICE 2"
    : locale === "en"
      ? "HQ, ice 2"
      : "QG, glace 2";
}

it("keeps canonical counter outcomes visible in the default German formatter", () => {
  const native = nativeRepair(true, 3);
  const event = publicEvent(native.state, "corp");
  const item = formatChronicleEvent(event, "corp");
  expect(item.title).toContain(
    "3 Verschleißmarker von Boreas (HQ, ICE 2) entfernt; 0 übrig",
  );
  expect(withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, undefined)).toEqual([]);
});

it("keeps another source's counter result separate from the activation", () => {
  const native = nativeRepair(true, 1);
  const event = publicEvent(native.state, "corp");
  event.publicPayload.resolvedEffects![0]!.sourceDefinitionId = 622;
  event.publicPayload.resolvedEffects![0]!.sourceTitle = "Boreas";
  const translate = createTranslator({
    locale: "de",
    messages: de,
    namespace: "Chronicle",
  }) as unknown as ChronicleTranslate;
  const item = formatChronicleEvent(event, "corp", { translate });
  const effects = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", undefined, translate);
  expect(item.title).not.toContain("Verschleißmarker");
  expect(effects).toHaveLength(1);
  expect(effects[0]!.title).toContain("Boreas");
  expect(effects[0]!.title).toContain("1 Verschleißmarker");
});

it("rejects missing counter facts and malformed historical positions", () => {
  const native = nativeRepair(true, 1);
  const effect = publicEvent(native.state, "corp").publicPayload
    .resolvedEffects![0]!;
  const { counterMutation: _counterMutation, ...missing } = effect;
  expect(() => chronicleCounterMutationResult(missing)).toThrow(
    "chronicle_counter_mutation_missing",
  );
  effect.counterMutation!.scope = {
    kind: "installed_corp_card",
    area: "ice",
    serverId: "hq",
    positionKey: "ice:unknown",
  };
  expect(() => chronicleCounterMutationResult(effect)).toThrow(
    "chronicle_counter_position_invalid",
  );
});
