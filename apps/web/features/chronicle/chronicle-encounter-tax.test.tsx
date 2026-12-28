import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { deriveOpponentActionCues } from "../../app/action-cues";
import type { PublicGameEvent } from "@netgrid/shared";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  apply,
  installRunnerResourceForTest,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  reserveFixture,
  reservePayment,
} from "../../../../tests/cards/rez-reserves/fixture";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";

import { encounterTax } from "./model/run-credit-payment";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";

const messages = { de, en, fr };
const cards = listPublicCardViews();
const normalize = (text: string) =>
  text.replace(/\s+/gu, " ").replace(/\s+:/gu, ":").trim();

const cases = [
  "rezzed",
  "rez",
  "unpaid",
  "rezzedUnpaid",
  "bank",
  "reserve",
  "reserveBank",
  "reserveUnpaid",
  "badPublicity",
  "rezzedBadPublicity",
  "root",
  "rootBank",
  "rootSnapshot",
  "rezzedPass",
  "rezzedCopies",
  "rootUnpaid",
] as const;

it.each(cases)("binds the encounter tax to the Runner after %s", (mode) => {
  const snapshot = mode === "rootSnapshot";
  const autoPass = mode === "rezzedPass";
  const copies = mode === "rezzedCopies";
  const target = snapshot ? 1026 : autoPass ? 93 : 589;
  const foreign = mode.startsWith("root");
  const rezzed = foreign || mode.startsWith("rezzed");
  const station = mode.startsWith("reserve");
  const bank = mode.toLowerCase().endsWith("bank");
  const unpaid = mode.toLowerCase().endsWith("unpaid");
  const bp = mode.toLowerCase().endsWith("badpublicity") ? 1 : 0;
  const f = reserveFixture({
    main: true,
    iceTitle: snapshot ? "Juniper Samurai" : "Simple Barrier ICE",
    agendas: 0,
    cash: 20,
    station,
    extraCorpIds: foreign ? [434, 535] : autoPass ? [434, 93] : [434],
    extraRunnerIds: [191],
  });
  const enteredIce = autoPass ? putCorpIceOnServer(f.state, "hq", 93) : f.ice;
  const outer = putCorpIceOnServer(f.state, "hq", 434);
  if (copies) {
    // A second public copy in R&D cannot identify the cause of the HQ tax.
    const other = putCorpIceOnServer(f.state, "rd", 656);
    Object.assign(f.state.cardInstances[other]!, {
      definitionId: 434,
      faceup: true,
      rezzed: true,
    });
  }
  const root = foreign ? putCorpRootInRemote(f.state, 535) : undefined;
  if (rezzed)
    Object.assign(f.state.cardInstances[enteredIce]!, {
      rezzed: true,
      faceup: true,
    });
  const initial = toRunnerTurnFromCorpMain(f.state);
  // Controlled seed: Roadblock rolls a six at position 2 and is passed immediately.
  if (autoPass) initial.seed = "chr-road-7";
  initial.runner.credits = bank || unpaid ? 1 : 5;
  initial.corp.badPublicity = bp;
  if (bank) installRunnerResourceForTest(initial, 191);
  const started = apply(
    initial,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const outerRez = apply(
    started,
    "corp",
    (a) => a.type === "rez_ice" && a.source === outer,
  );
  function confirm(state: typeof initial, useStation: boolean) {
    const result = reservePayment(state, useStation ? [[f.station!, 1]] : []);
    if (!result.ok) throw Error(result.error.message);
    return result.state;
  }
  const outerEntered = foreign
    ? apply(outerRez, "corp", (a) => a.type === "decline_rez")
    : station
      ? confirm(outerRez, false)
      : outerRez;
  const passed = apply(
    outerEntered,
    "runner",
    (a) => a.type === "continue_run",
  );
  expect(passed.run?.encounterTaxForFutureIce).toBe(2);
  const approach = apply(passed, "runner", (a) => a.type === "continue_run");
  const selected = foreign
    ? apply(approach, "corp", (a) => a.type === "rez_card" && a.source === root)
    : rezzed
      ? approach
      : apply(
          approach,
          "corp",
          (a) => a.type === "rez_ice" && a.source === f.ice,
        );
  const first = station ? confirm(selected, true) : selected;
  if (station) {
    expect(selected.pendingChoice?.source).toBe("corp.ice_rez_payment");
    expect(
      selected.eventLog.at(-1)!.publicPayload.encounterTaxForFutureIce,
    ).toBeUndefined();
    expect(
      selected.eventLog.at(-1)!.publicPayload.runCreditPayments,
    ).toBeUndefined();
    expect(first.corp.credits).toBe(approach.corp.credits - 2);
    expect(first.cardInstances[f.station!]!.counters?.bit ?? 0).toBe(
      selected.cardInstances[f.station!]!.counters!.bit! - 1,
    );
  }
  if (bank) {
    expect(first.runner.credits).toBe(1);
    expect(first.run?.pendingEncounterEntryIceId).toBe(f.ice);
    expect(getLegalActions(first, "runner").map((a) => a.type)).toEqual([
      "activated_card_ability",
    ]);
  }
  const funded = bank
    ? apply(first, "runner", (a) => a.type === "activated_card_ability")
    : first;
  const result = bank
    ? apply(funded, "runner", (a) => a.type === "continue_run")
    : first;
  if (unpaid) expect(result.run).toBeUndefined();
  else if (autoPass) {
    expect(result.run?.phase).toBe("movement");
    expect(result.run?.approachedIceId).toBe(f.ice);
    expect(result.cardInstances[enteredIce]!.rezzed).toBe(false);
  } else expect(result.run?.encounteredIceId).toBe(enteredIce);
  expect(result.runner.credits).toBe(unpaid ? 1 : bank ? 2 : 3 + bp);
  expect(result.run?.badPublicityCredits ?? 0).toBe(0);
  const steps = result.eventLog.slice(initial.eventLog.length);
  const replay = replayEvents(initial, steps);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result));
  for (const side of ["runner", "corp", "observer"] as const) {
    const read = (state: typeof initial) =>
      side === "observer"
        ? state.eventLog
            .slice(-steps.length)
            .map((e) => spectatorEvent(projectEngineEventToPublicEvent(e)))
        : getPlayerView(state, side).publicEvents.slice(-steps.length);
    const events = read(result);
    expect(read(replay.state)).toEqual(events);
    const paid = events.at(-1)!;
    const p = paid.publicPayload;
    const opening = bank ? events.at(-3)! : undefined;
    if (foreign)
      expect((opening ?? paid).publicPayload).toMatchObject({
        actionType: "rez_card",
        cardDefinitionId: 535,
        serverId: "r1",
        encounterTaxServerId: "hq",
      });
    if (opening) {
      expect(opening.publicPayload).toMatchObject({
        actor: "corp",
        actionType: foreign ? "rez_card" : "rez_ice",
        runnerCostPenaltySupportWindowOpened: true,
        encounterTaxForFutureIce: 2,
        encounterTaxSource: 434,
        targetIceDefinitionId: target,
      });
      expect(encounterTax(opening)).toMatchObject({
        status: "pending",
        server: "hq",
        source: 434,
        ice: target,
        due: 2,
      });
      expect(opening.publicPayload.encounterTaxPaid).toBeUndefined();
      expect(opening.publicPayload.runCreditPayments).toBeUndefined();
      expect(p.runnerCostPenaltySupportWindowId).toBe(
        opening.publicPayload.runnerCostPenaltySupportWindowId,
      );
    }
    if (station)
      expect((opening ?? paid).publicPayload).toMatchObject({
        corpIceRezHostedCreditsPaid: 1,
        corpIceRezRegularCreditsPaid: 2,
        rezCostPaid: 3,
      });
    expect(p).toMatchObject({
      actor: bank || (rezzed && !foreign) ? "runner" : "corp",
      serverId: foreign && !bank ? "r1" : "hq",
      encounterTaxServerId: "hq",
      encounterTaxForFutureIce: 2,
      encounterTaxSource: 434,
      targetIceDefinitionId: target,
      encounterTaxPaid: unpaid ? 0 : 2,
      result: unpaid ? "ended" : "continued",
    });
    expect(publicChronicleCardDefinitionIds(paid)).toEqual(
      expect.arrayContaining([434, target]),
    );
    expect(encounterTax(paid)).toMatchObject({
      status: unpaid ? "unpaid" : "paid",
      source: 434,
      ice: target,
      server: "hq",
      due: 2,
      ...(!unpaid
        ? {
            payment: {
              payer: "runner",
              total: 2,
              poolCredits: 2 - bp,
              badPublicityCredits: bp,
            },
          }
        : {}),
    });
    if (mode === "reserve" && side === "runner") {
      const invalid = structuredClone(paid);
      delete invalid.publicPayload.encounterTaxServerId;
      expect(() => encounterTax(invalid)).toThrow(
        "chronicle_encounter_tax_context_invalid",
      );
      Object.assign(invalid.publicPayload, {
        encounterTaxServerId: "new_remote",
      });
      expect(() => encounterTax(invalid)).toThrow(
        "chronicle_encounter_tax_context_invalid",
      );
      const bad = structuredClone(paid);
      bad.publicPayload.runCreditPayments!.push(...p.runCreditPayments!);
      expect(() => encounterTax(bad)).toThrow(
        "chronicle_encounter_tax_payment_unbound",
      );
      delete bad.publicPayload.runCreditPayments;
      expect(() => encounterTax(bad)).toThrow(
        "chronicle_encounter_tax_payment_unbound",
      );
      delete bad.publicPayload.encounterTaxSource;
      expect(() => encounterTax(bad)).toThrow(
        "chronicle_encounter_tax_context_invalid",
      );
    }
    if (unpaid) expect(p.runCreditPayments).toBeUndefined();
    else
      expect(p.runCreditPayments).toEqual([
        {
          purpose: "encounterTax",
          runId: started.run!.runId,
          amount: 2,
          poolCredits: 2 - bp,
          hiddenHostedCredits: 0,
          temporaryCredits: 0,
          badPublicityCredits: bp,
          reserves: [],
        },
      ]);
    for (const locale of ["de", "en", "fr"] as const) {
      const translate = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
        onError(e) {
          throw e;
        },
      }) as unknown as ChronicleTranslate;
      const ids = events.flatMap(publicChronicleCardDefinitionIds);
      const cardPresentationsById = Object.fromEntries(
        cards
          .filter((c) => ids.includes(c.cardDefinitionId))
          .map((c) => [
            c.cardDefinitionId,
            { title: c.localizations?.[locale]?.title ?? c.title },
          ]),
      );
      const ctx = { cardPresentationsById, translate };
      const render = (
        window: PublicGameEvent[],
        detailMode: "simple" | "medium" | "full",
      ) =>
        normalize(
          accessibleCreditText(
            renderToStaticMarkup(
              <IntlProvider
                messages={messages[locale]}
                locale={locale}
                timeZone="UTC"
                onError={(e) => {
                  throw e;
                }}
              >
                <ChroniclePanel
                  events={window}
                  side={side}
                  cardPresentationsById={cardPresentationsById}
                  cardDetailsById={{}}
                  displayMode="text-card"
                  detailMode={detailMode}
                  cardLanguage={locale}
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            ),
          ),
        );
      const taxItem = (e: PublicGameEvent) =>
        withChroniclePresentationForTest(e, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cardPresentationsById, translate).find((i) => i.encounterTaxStatus)!;
      const cues = (
        e: PublicGameEvent,
        includeOwnActions = true,
        includeOwnCreditChanges = false,
      ) =>
        side === "observer"
          ? []
          : deriveOpponentActionCues({
              viewerSide: side,
              playerView: getPlayerView(e === opening ? first : result, side),
              events: [e],
              includeOwnActions,
              includeOwnCreditChanges,
              translate,
              contextByEventId: { [e.eventId]: ctx },
            });
      const server = translate("server.hq");
      const source = cardPresentationsById[434]!.title;
      const card = cardPresentationsById[target]!.title;
      const subject = translate(
        side === "runner" ? "actor.you" : "actor.runner",
      );
      const tokens = bp
        ? [
            translate("event.breakerPaymentPool", { amount: 1 }),
            translate("event.breakerPaymentBadPublicity", { amount: 1 }),
          ]
        : [translate("event.breakerPaymentPoolOnly", { amount: 2 })];
      const end = {
        de: "Der Run endet vor",
        en: "The run ends before",
        fr: "Le piratage prend fin devant",
      }[locale];
      const pending = {
        de: "Zahlung noch offen",
        en: "Payment pending",
        fr: "Paiement en attente",
      }[locale];
      const item = taxItem(paid);
      expect(item.actor).toBe("runner");
      expect(item.encounterTaxStatus).toBe(unpaid ? "unpaid" : "paid");
      expect(item.title.startsWith(subject)).toBe(true);
      for (const token of [card, source, server, ...(unpaid ? [end] : tokens)])
        expect(normalize(item.title)).toContain(normalize(token));
      if (side !== "observer") {
        const resultCues = cues(paid);
        if (snapshot) {
          expect(p.encounterInstalledCardValue).toBe(0);
          expect(resultCues[0]!.title).toContain(
            cardPresentationsById[535]!.title,
          );
          expect(resultCues[0]!.title).toContain(
            translate("server.remote") + " 1",
          );
        }
        if (autoPass) {
          expect(p.runDestinationIcePosition).toBe(1);
          expect(p.passedIcePosition).toBe(2);
          expect(item.title).toContain(
            translate("details.namedIcePosition", {
              server,
              card,
              position: 2,
            }),
          );
          expect(item.title).not.toContain(
            translate("details.namedIcePosition", {
              server,
              card,
              position: 1,
            }),
          );
          expect(
            resultCues.some((c) =>
              c.title.includes(
                translate("event.runContinuedToIce", {
                  server,
                  subject,
                  number: 1,
                }),
              ),
            ),
          ).toBe(true);
        }
        const effects = resultCues.filter((c) => c.title === item.title);
        expect(effects).toHaveLength(1);
        if (copies) {
          const seen = getPlayerView(result, side)
            .servers.flatMap((f) => f.ice)
            .filter((c) => c.known && c.definitionId === 434);
          expect(seen).toHaveLength(2);
          expect(effects[0]!.relatedCard).toBeUndefined();
          expect(effects[0]!.relatedCardPositionBadge).toBeUndefined();
        }
        expect(effects[0]!.actor).toBe("runner");
        const floating = cues(paid, false, true);
        for (const batch of [resultCues, floating]) {
          const changes = batch.flatMap((c) => c.creditChanges ?? []);
          expect(changes).toEqual(p.creditChanges ?? []);
          expect(changes.filter((c) => c.side === "runner")).toEqual(
            unpaid
              ? []
              : [
                  {
                    side: "runner",
                    before: bank ? 4 : 5,
                    after: result.runner.credits,
                  },
                ],
          );
          if (p.actionType === "continue_run")
            expect(batch[0]!.highlight).toMatchObject({
              kind: "run",
              serverId: "hq",
            });
        }
        if (p.actor === side)
          expect(cues(paid, false).map((c) => c.title)).toEqual([item.title]);
        if (
          !autoPass &&
          p.runDestination === "ice" &&
          p.actionType === "continue_run"
        )
          expect(item.title).toContain(
            translate("details.namedIcePosition", {
              server,
              card,
              position: 1,
            }),
          );
        expect(effects[0]!.sound).toBe(unpaid ? "run_stopped" : undefined);
        if (!autoPass && p.actionType === "continue_run")
          expect(resultCues).toHaveLength(1);
        if (opening) {
          expect(cues(opening).map((c) => c.title)).toContain(
            taxItem(opening).title,
          );
          expect(cues(opening).some((c) => c.sound === "run_stopped")).toBe(
            false,
          );
        }
      }
      const standalone = render([paid], "simple");
      expect(standalone).toContain(server);
      if (unpaid) {
        expect(standalone).not.toContain(normalize(tokens[0]!));
        expect(standalone).not.toMatch(
          /fortgesetzt|continued the run|poursuite du piratage/iu,
        );
      }
      if (opening) {
        expect(taxItem(opening).encounterTaxStatus).toBe("pending");
        expect(render([opening], "simple")).toContain(pending);
        expect(render([opening, paid], "simple")).toContain(pending);
        const mismatch = structuredClone(paid);
        mismatch.publicPayload.runnerCostPenaltySupportWindowId =
          p.runnerCostPenaltySupportWindowId! + 1;
        expect(render([...events.slice(0, -1), mismatch], "simple")).toContain(
          pending,
        );
        const another = structuredClone(opening);
        another.publicPayload.encounterTaxServerId = "rd";
        expect(render([another, ...events.slice(-2)], "simple")).toContain(
          pending,
        );
      }
      for (const detail of ["simple", "medium", "full"] as const) {
        const text = render(events, detail);
        expect(text, text).toContain(translate("group.run", { server }));
        expect(text.split(server), text).toHaveLength(2);
        expect(text).toContain(source);
        expect(text).toContain(card);
        expect(text).not.toContain(pending);
        for (const token of unpaid ? [end] : tokens)
          expect(text.split(normalize(token)), text).toHaveLength(2);
        if (foreign) {
          expect(text).toContain(cardPresentationsById[535]!.title);
          expect(
            text.split(translate("server.remote") + " 1"),
            text,
          ).toHaveLength(2);
        }
        if (snapshot)
          expect(
            text.split(
              normalize(
                translate("details.encounterInstalledCardSnapshot", {
                  source: card,
                  count: 0,
                  value: 0,
                }),
              ),
            ),
            text,
          ).toHaveLength(2);
        if (autoPass)
          expect(text).toContain(
            normalize(
              translate("event.groupedRunToIce", { subject, number: 1 }),
            ),
          );
        if (station) expect(text).toContain(cardPresentationsById[657]!.title);
        if (bank) expect(text).toContain(cardPresentationsById[191]!.title);
      }
      if (locale === "de" && mode === "root" && side === "runner") {
        expect(() =>
          withChroniclePresentationForTest(paid, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, {}, translate),
        ).toThrow("chronicle_encounter_tax_card_missing");
        expect(
          withChroniclePresentationForTest(paid, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cardPresentationsById, undefined)[0]!
            .title,
        ).toBe(item.title);
      }
    }
  }
});
