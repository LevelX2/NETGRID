import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { accessibleCreditText } from "../test-utils/markup";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
} from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  preparedIceFixture,
  measureIce,
  finishMeasurementReview,
  encounterMeasuredIce,
} from "../../../packages/engine/src/test-fixtures/prepared-ice-fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpRootForTest,
  addRezzedCorpIceForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import {
  boardCardActionLabel,
  runAwareActionButtonLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const parameters = vi.hoisted(() => ({
  amount: -2,
  price: 1,
  exposeUnrezzed: true,
}));
vi.mock("@netgrid/cards/engine", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@netgrid/cards/engine")>();
  const abilities = (
    values:
      | NonNullable<
          ReturnType<typeof actual.engineCardByDefinitionId>
        >["engine"]["abilities"]
      | NonNullable<
          ReturnType<typeof actual.cardSpecImplementationById>
        >["abilities"],
  ) =>
    values?.map((a) =>
      a.kind !== "activated"
        ? a
        : {
            ...a,
            costs: a.costs.map((c) =>
              c.kind === "credit" ? { ...c, amount: parameters.price } : c,
            ),
            effects: [
              {
                kind: "prepare_ice_encounter_strength" as const,
                target: "chosen_installed_ice" as const,
                amount: parameters.amount,
                exposeUnrezzed: parameters.exposeUnrezzed,
                visibility: "public" as const,
              },
            ],
          },
    );
  return {
    ...actual,
    engineCardByDefinitionId: (
      id: Parameters<typeof actual.engineCardByDefinitionId>[0],
    ) => {
      const c = actual.engineCardByDefinitionId(id);
      return id !== 1232 || !c
        ? c
        : {
            ...c,
            engine: { ...c.engine, abilities: abilities(c.engine.abilities) },
          };
    },
    cardSpecImplementationById: (
      id: Parameters<typeof actual.cardSpecImplementationById>[0],
    ) => {
      const c = actual.cardSpecImplementationById(id);
      return id !== 1232 || !c
        ? c
        : { ...c, abilities: abilities(c.abilities) };
    },
  };
});
afterEach(() =>
  Object.assign(parameters, { amount: -2, price: 1, exposeUnrezzed: true }),
);
const messages = { de, en, fr };
const plain = (html: string) =>
  accessibleCreditText(html);

it.each(["de", "en", "fr"] as const)(
  "presents native/numbered measurement targets and real lifecycle chronicles in %s from both sides",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const f = preparedIceFixture();
    const trader = addRezzedCorpRootForTest(
      f.state,
      134,
      "rd",
      "measurement_trader",
    );
    const other = addRezzedCorpIceForTest(
      f.state,
      12,
      "rd",
      "unseen_measurement",
    );
    f.state.cardInstances[other]!.rezzed = false;
    f.state.cardInstances[other]!.faceup = false;
    for (const numbered of [false, true]) {
      const native = getPlayerView(f.state, "runner");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const actions = view.legalActions.filter((a) => a.source === f.source);
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, presentations, locale),
      );
      expect(new Set(labels).size).toBe(2);
      actions.forEach((action, i) => {
        expect(labels[i]).not.toContain(presentations[1232]!.title);
        expect(labels[i]).toMatch(/ICE 1/);
        expect(labels[i]).toContain("−2");
        if (action.payload?.targetServerId === "hq")
          expect(labels[i]).toContain(presentations[465]!.title);
        else expect(labels[i]).not.toContain(presentations[12]!.title);
        expect(
          runAwareActionButtonLabel(view, action, presentations, locale),
        ).toBe(labels[i]);
      });
      const html = plain(
        renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <CatalogCardPresentationsProvider value={presentations}>
              <CardImagePreferenceContext.Provider
                value={{
                  cardImageSourcePreference: "netgrid",
                  cardLanguage: locale,
                  showSetBadges: false,
                }}
              >
                <CardActionsPopover
                  actions={actions}
                  anchorRef={{ current: null }}
                  disabled={false}
                  onAction={() => {}}
                  actionLabelForAction={(a) =>
                    boardCardActionLabel(view, a, presentations, locale)
                  }
                />
              </CardImagePreferenceContext.Provider>
            </CatalogCardPresentationsProvider>
          </IntlProvider>,
        ),
      );
      for (const label of labels) expect(html).toContain(label);
    }
    const offer = buildMatchPlayerOffer(getPlayerView(f.state, "runner"));
    const offered = offer.legalActions.find(
      (a) => a.source === f.source && a.payload?.targetServerId === "rd",
    )!;
    const result = applyMatchActionOffer(f.state, {
      matchId: f.state.matchId,
      side: "runner",
      actionId: offered.actionId,
      clientKnownStateVersion: f.state.stateVersion,
      clientKnownMatchVersion: 0,
      idempotencyKey: "measurement",
    });
    expect(result.ok).toBe(true);
    let state = result.state;
    const prepared = state;
    expect(prepared.preparedIceEncounters?.[0]?.sourceCardInstanceId).toBe(f.source);
    expect(prepared.preparedIceEncounters?.[0]?.targetIceId).toBe(other);
    expect(prepared.preparedIceEncounters?.[0]?.runId).toBeNull();
    expect(prepared.cardInstances[other]!.rezzed).toBe(false);
    state = finishMeasurementReview(state);
    const review = state;
    expect(review.preparedIceEncounters?.[0]?.targetIceId).toBe(other);
    expect(review.runner.credits).toBe(prepared.runner.credits);
    state = measureIce(state);
    const replaced = state;
    expect(replaced.preparedIceEncounters).toHaveLength(1);
    expect(replaced.preparedIceEncounters?.[0]?.targetIceId).toBe(f.ice);
    state = encounterMeasuredIce(state);
    const consumed = state;
    expect(consumed.run?.encounteredIceId).toBe(f.ice);
    expect(consumed.preparedIceEncounters).toBeUndefined();
    expect(consumed.run?.encounterIceStrengthBonuses?.find((bonus) => bonus.targetIceId === f.ice)?.amount).toBe(-2);
    let ended = measureIce(f.state);
    ended = apply(
      ended,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    ended = apply(ended, "corp", (a) => a.type === "decline_rez");
    ended = apply(ended, "runner", (a) => a.type === "jack_out");
    let lost = measureIce(f.state);
    lost = apply(lost, "runner", (a) => a.type === "end_turn");
    lost = apply(lost, "corp", (a) => a.type === "mandatory_draw");
    lost = apply(
      lost,
      "corp",
      (a) => a.source === trader && a.payload?.targetCardId === f.ice,
    );
    expect(ended.preparedIceEncounters).toBeUndefined();
    expect(lost.preparedIceEncounters).toBeUndefined();
    expect(lost.corp.archives).toContain(f.ice);
    for (const side of ["runner", "corp"] as const)
      for (const current of [
        prepared,
        review,
        replaced,
        consumed,
        ended,
        lost,
      ]) {
        const event = getPlayerView(current, side).publicEvents.at(-1)!;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
        });
        expect(item.title).toContain(presentations[1232]!.title);
        if (current === review)
          expect(item.title).toContain(presentations[12]!.title);
        expect(item.title).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
        );
        if (current !== review) {
          const status = current === prepared ? "prepared" : current === replaced ? "replaced" : current === consumed ? "consumed" : current === ended ? "run_ended" : "target_left";
          const receipt = event.publicPayload.iceMeasurementChanges?.find((change) => change.status === status);
          expect(current.runner.rig.hardware).toContain(f.source);
          const sourceRef = side === "runner" ? f.source : publicInstallationOf(current, f.source);
          expect(receipt?.sourceCardInstanceId).toBe(sourceRef);
          expect(receipt?.serverId).toBe(current === prepared ? "rd" : "hq");
          expect(receipt?.iceIndex).toBe(0);
          expect(receipt?.amount).toBe(-2);
          expect(publicChronicleCardDefinitionIds(event)).toContain(1232);
          expect(item.title).toMatch(/ICE 1|ice 1|glace 1/);
        }
        const rendered = plain(
          renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={[event]}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          ),
        );
        if (current === prepared) {
          expect(rendered).toContain(translate("resultList.activated", { source:presentations[1232]!.title }));
          expect(rendered).toContain(translate("resultList.paid", {amount:1}));
          expect(rendered).toContain(presentations[12]!.title);
          expect(rendered).toContain("−2");
        } else expect(rendered).toContain(item.title);
        for (const id of side === "runner"
          ? [...current.corp.hq, ...current.corp.rd]
          : current.runner.grip)
          expect(JSON.stringify(event)).not.toContain('"' + id + '"');
      }
  },
);

it.each(["de", "en", "fr"] as const)(
  "keeps free/paid signed parameter variants through numbered execution and chronicle in %s",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    for (const [amount, price] of [
      [-4, 0],
      [3, 2],
    ]) {
      Object.assign(parameters, { amount, price, exposeUnrezzed: false });
      const f = preparedIceFixture(),
        offer = buildMatchPlayerOffer(getPlayerView(f.state, "runner"));
      const action = offer.legalActions.find((a) => a.source === f.source && a.payload?.targetServerId === "hq" && a.payload?.targetIceIndex === 0)!;
      const label = boardCardActionLabel(offer, action, presentations, locale);
      const signed = amount! > 0 ? "+" + amount : "−" + Math.abs(amount!);
      expect(label).toContain(signed);
      const result = applyMatchActionOffer(f.state, {
        matchId: f.state.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: f.state.stateVersion,
        clientKnownMatchVersion: 0,
        idempotencyKey: "variant",
      });
      expect(result.ok).toBe(true);
      expect(result.state.runner.credits).toBe(12 - price!);
      expect(result.state.preparedIceEncounters?.[0]?.targetIceId).toBe(f.ice);
      const state = encounterMeasuredIce(result.state);
      expect(state.run?.encounteredIceId).toBe(f.ice);
      expect(state.preparedIceEncounters).toBeUndefined();
      expect(state.run?.encounterIceStrengthBonuses?.find((bonus) => bonus.targetIceId === f.ice)?.amount).toBe(amount);
      for (const side of ["runner", "corp"] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
        });
        expect(item.title).toContain(signed);
        expect(state.runner.rig.hardware).toContain(f.source);
        const sourceRef = side === "runner" ? f.source : publicInstallationOf(state, f.source);
        const measurement = event.publicPayload.iceMeasurementChanges?.find((change) => change.status === "consumed" && change.sourceCardInstanceId === sourceRef);
        expect(measurement?.serverId).toBe("hq");
        expect(measurement?.iceIndex).toBe(0);
        expect(measurement?.amount).toBe(amount);
      }
    }
  },
);
