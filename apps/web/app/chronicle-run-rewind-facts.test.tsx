import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expectDirectDecision } from "../test-utils/chronicle-direct";
import { createTranslator } from "use-intl/core";
import {
  getPlayerView,
  toPublicEventForSide,
  replayEvents,
  hashState,
} from "@netgrid/engine";
import { toPublicEvent } from "../../../packages/engine/src/game/view/public-event-view";
import {
  apply,
  applyChoice,
  onrV1Game,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { nextRandom } from "../../../packages/engine/src/game/state/draw-random";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import { deriveEventPresentation, deriveOpponentActionCues } from "./action-cues";
import { readRunRewind } from "../features/chronicle/model/chronicle-run-rewind";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import { APP_LOCALES } from "../i18n/locale";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

// Native Engine transitions from a synthetic legal Dreff encounter, not
// manufactured public receipts or an original saved game.
function encounter(installed: boolean, hit: boolean) {
  for (let n = 0; n < 16; n++) {
    let state = toRunnerTurn(onrV1Game(`dreff-vacuum-native-${n}`));
    state.runner.credits = 20;
    state.corp.credits = 20;
    addRezzedCorpRootForTest(state, 570, "r1", "dreff");
    const source = addCorpCardToHqForTest(state, 487, "temporary");
    const outer = installed
      ? addRezzedCorpIceForTest(state, 589, "r1", "outer")
      : undefined;
    if (outer)
      Object.assign(state.cardInstances[outer]!, {
        rezzed: false,
        faceup: false,
      });
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    );
    if (outer) {
      state = apply(state, "corp", (a) => a.type === "decline_rez");
      for (let i = 0; i < 3 && !state.pendingChoice; i++)
        state = apply(state, "runner", (a) => a.type === "continue_run");
    }
    state = applyChoice(
      state,
      "corp",
      state.pendingChoice!.options.find((o) => o.value === source)!.id,
    );
    if (state.activeSide === "corp" && !state.pendingChoice)
      state = apply(state, "corp", (a) => a.type === "continue_run");
    const die =
      Math.floor(
        nextRandom(structuredClone(state), [17, state.run!.runId, source]) * 6,
      ) + 1;
    if (die <= 3 === hit) return { state, source, outer, die };
  }
  throw Error("No matching synthetic native encounter");
}
const messages = { de, en, fr };
const translations = APP_LOCALES.map(locale => [locale, messages[locale]] as const);
const catalog = { 487: { title: "Vacuum Link", type: "ice" as const } };
describe("native rewind receipt in the Chronicle", () => {
  it("reports choice separately from resolution and miss for all views and languages", () => {
    const f = encounter(true, true);
    const opened = apply(f.state, "runner", (a) => a.type === "continue_run");
    const repositioned = applyChoice(
      opened,
      "runner",
      "resume_from_rezzed_ice_back",
    );
    const empty = encounter(false, true);
    const emptyOpened = apply(
      empty.state,
      "runner",
      (a) => a.type === "continue_run",
    );
    const ended = applyChoice(emptyOpened, "runner", "jack_out");
    const continued = applyChoice(
      emptyOpened,
      "runner",
      "resume_from_rezzed_ice_back",
    );
    const miss = encounter(true, false);
    const missed = apply(
      miss.state,
      "runner",
      (a) => a.type === "continue_run",
    );
    const samples = [
      {
        before: f.state,
        after: opened,
        stage: "choice_opened",
        key: "rewindReceiptOpened",
      },
      {
        before: opened,
        after: repositioned,
        stage: "resolved",
        key: "rewindReceiptRepositioned",
      },
      {
        before: emptyOpened,
        after: ended,
        stage: "resolved",
        key: "rewindReceiptJackOut",
      },
      {
        before: emptyOpened,
        after: continued,
        stage: "resolved",
        key: "rewindReceiptContinued",
      },
      {
        before: miss.state,
        after: missed,
        stage: "miss",
        key: "rewindReceiptMiss",
      },
    ] as const;
    for (const sample of samples) {
      const native = sample.after.eventLog.at(-1)!;
      const replay = replayEvents(
        sample.before,
        sample.after.eventLog.slice(sample.before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(sample.after));
      for (const side of ["runner", "corp", "observer"] as const) {
        const event = JSON.parse(
          JSON.stringify(
            side === "observer"
              ? toPublicEvent(native)
              : toPublicEventForSide(native, side),
          ),
        );
        expectDirectDecision(event, side, catalog);
        const receipt = readRunRewind(event);
        expect(receipt, JSON.stringify({ source: event.publicPayload.sourceDefinitionId, server: event.publicPayload.serverId, run: event.publicPayload.runId, rewind: event.publicPayload.rezzedIceRewind })).toMatchObject({
          stage: sample.stage,
          sourceDefinitionId: 487,
          serverId: "r1",
        });
        expect(publicChronicleCardDefinitionIds(event)).toContain(487);
        expect(event.publicPayload.rezzedIceRewind).not.toHaveProperty(
          "target.definitionId",
        );
        for (const [locale, msg] of translations) {
          const t = createTranslator({
            locale,
            messages: msg,
            namespace: "Chronicle",
          }) as unknown as ChronicleTranslate;
          const item = formatChronicleEvent(event, side, {
            translate: t,
            cardPresentationsById: catalog,
          });
          expect(item.diagnostic).toBeUndefined();
          expect(item.cardDefinitionId).toBe(487);
          expect(item.title).toContain("Vacuum Link");
          if (!receipt || receipt === "invalid")
            throw Error("missing native receipt");
          const target =
            receipt.stage !== "miss" && receipt.target.kind === "installed"
              ? t("details.rewindIcePosition", {
                  position: receipt.target.iceIndex + 1,
                })
              : t("details.rewindNoInstalledIce");
          const expected = t(`details.${sample.key}`, {
            source: "Vacuum Link",
            server: `${t("server.remote")} 1`,
            sourcePosition: t("details.rewindTemporarySource"),
            roll: receipt.die,
            target,
          });
          expect(item.title).toContain(expected);
          const effects = formatChronicleEffectItems(event, side, catalog, t, {
            eventItemSuppressed: false,
          });
          expect(effects.filter((e) => e.title === item.title)).toHaveLength(0);
          for (const detailMode of ["simple", "full"] as const) {
            const html = renderToStaticMarkup(
              <IntlProvider locale={locale} messages={msg} timeZone="UTC">
                <ChroniclePanel
                  events={[event]}
                  side={side}
                  cardDetailsById={{}}
                  cardPresentationsById={catalog}
                  displayMode="text-card"
                  detailMode={detailMode}
                  cardLanguage="en"
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            );
            expect(html).toContain("Vacuum Link");
            expect(html).not.toContain("Simple Barrier ICE");
          }
          if (side !== "observer") {
            const input = {
              viewerSide: side,
              playerView: getPlayerView(sample.after, side),
              events: [event],
              translate: t,
              contextByEventId: {
                [event.eventId]: { cardPresentationsById: catalog },
              },
            };
            const cues = deriveOpponentActionCues(input);
            if (locale === "de") {
              const direct = deriveOpponentActionCues({
                viewerSide: side, playerView: getPlayerView(sample.after, side), events: [event],
                contextByEventId: { [event.eventId]: { cardPresentationsById: catalog } },
              });
              // Only the shared entry contract, not the cue's independent
              // actor-label wording, is in scope for the primary-entry change.
              const facts = (cue: typeof cues[number]) => ({
                eventId: cue.eventId, title: cue.title, description: cue.description,
                cardDefinitionId: cue.cardDefinitionId, cardTitle: cue.cardTitle,
                visibility: cue.visibility, highlight: cue.highlight, sound: cue.sound,
              });
              expect(direct.map(facts)).toEqual(cues.map(facts));
            }
            expect(cues.filter((c) => c.title === item.title)).toHaveLength(1);
            const expected = sample.key === "rewindReceiptJackOut" ? "jack_out" : undefined;
            expect(cues.find(c => c.title === item.title)?.sound).toBe(expected);
            for (const actionCuesEnabled of [true, false]) {
              const live = deriveEventPresentation(input, { actionCuesEnabled, matchEnded: false });
              expect(live.cues.some(cue => cue.sound)).toBe(false);
              expect(live.actionSound(event)?.sound).toBe(expected);
            }
          }
        }
      }
    }
    // Synthetic contradictory metadata must fail locally, not invent a result.
    const malformed = toPublicEvent(opened.eventLog.at(-1)!);
    malformed.publicPayload = { ...malformed.publicPayload, runId: 9999 };
    expect(
      formatChronicleEvent(malformed, "observer", {
        cardPresentationsById: catalog,
      }).diagnostic,
    ).toBe("rewind-receipt-invalid");
    expect(publicChronicleCardDefinitionIds(malformed)).toEqual([]);
    const complete = [
      toPublicEvent(opened.eventLog.at(-1)!),
      toPublicEvent(repositioned.eventLog.at(-1)!),
    ];
    for (const [locale, msg] of translations) {
      const t = createTranslator({
        locale,
        messages: msg,
        namespace: "Chronicle",
      }) as unknown as ChronicleTranslate;
      const entries = complete.map((event) =>
        formatChronicleEvent(event, "observer", {
          translate: t,
          cardPresentationsById: catalog,
        }),
      );
      expect(entries[0]?.title).toContain(
        t("details.rewindReceiptOpened", {
          source: "Vacuum Link",
          server: `${t("server.remote")} 1`,
          sourcePosition: t("details.rewindTemporarySource"),
          roll: f.die,
          target: t("details.rewindIcePosition", { position: 1 }),
        }),
      );
      expect(entries[1]?.title).toContain(
        t("details.rewindReceiptRepositioned", {
          source: "Vacuum Link",
          server: `${t("server.remote")} 1`,
          sourcePosition: t("details.rewindTemporarySource"),
          target: t("details.rewindIcePosition", { position: 1 }),
        }),
      );
      expect(entries[1]?.title).toBe(
        formatChronicleEvent(complete[1]!, "observer", {
          translate: t,
          cardPresentationsById: catalog,
        }).title,
      );
    }
    const missing = structuredClone(complete[0]!);
    delete missing.publicPayload.rezzedIceRewind;
    const wrongVersion = structuredClone(complete[0]!);
    if (wrongVersion.publicPayload.rezzedIceRewind?.stage === "choice_opened")
      wrongVersion.publicPayload.rezzedIceRewind.choiceStateVersion++;
    const falseOutcome = structuredClone(complete[0]!);
    falseOutcome.publicPayload.rezzedIceRewindApplied = true;
    for (const damaged of [missing, wrongVersion, falseOutcome]) {
      expectDirectDecision(damaged, "runner", catalog);
      expect(
        formatChronicleEvent(damaged, "runner", {
          cardPresentationsById: catalog,
        }).diagnostic,
      ).toBe("rewind-receipt-invalid");
      expect(
        deriveOpponentActionCues({
          viewerSide: "runner",
          playerView: getPlayerView(opened, "runner"),
          events: [damaged],
          contextByEventId: {
            [damaged.eventId]: { cardPresentationsById: catalog },
          },
        }),
      ).toEqual([]);
    }
  });
  it.each(["choice_opened", "resolved", "miss"] as const)("rejects synthetic source and fort contradictions in native %s receipts", (stage) => {
    const f = encounter(true, stage !== "miss");
    const opened = apply(f.state, "runner", (a) => a.type === "continue_run");
    const after = stage === "resolved" ? applyChoice(opened, "runner", "resume_from_rezzed_ice_back") : opened;
    const native = toPublicEvent(after.eventLog.at(-1)!);
    for (const field of ["sourceDefinitionId", "serverId"] as const) {
      // Deliberately contradict the specific native source or event fort.
      const damaged = structuredClone(native);
      if (field === "sourceDefinitionId") {
        if (!damaged.publicPayload.rezzedIceRewind) throw Error("missing native receipt");
        damaged.publicPayload.rezzedIceRewind.sourceDefinitionId = 488;
      } else damaged.publicPayload.serverId = "r2";
      expect(readRunRewind(damaged)).toBe("invalid");
      expect(publicChronicleCardDefinitionIds(damaged)).toEqual([]);
      for (const side of ["runner", "corp", "observer"] as const) {
        for (const [locale, msg] of translations) {
          const t = createTranslator({ locale, messages: msg, namespace: "Chronicle" }) as unknown as ChronicleTranslate;
          const item = formatChronicleEvent(damaged, side, { translate: t, cardPresentationsById: catalog });
          expect(item.diagnostic).toBe("rewind-receipt-invalid");
          expect(item.cardDefinitionId).toBeUndefined();
          expect(item.title).not.toContain("Vacuum Link");
          const html = renderToStaticMarkup(<IntlProvider locale={locale} messages={msg} timeZone="UTC"><ChroniclePanel events={[damaged]} side={side} cardDetailsById={{}} cardPresentationsById={catalog} displayMode="text-card" detailMode="simple" cardLanguage="en" onFocusCard={() => {}} /></IntlProvider>);
          expect(html).toContain('data-chronicle-diagnostic="rewind-receipt-invalid"');
          expect(html).not.toContain("Vacuum Link");
          if (side !== "observer") expect(deriveOpponentActionCues({ viewerSide: side, playerView: getPlayerView(after, side), events: [damaged], translate: t, contextByEventId: { [damaged.eventId]: { cardPresentationsById: catalog } } })).toEqual([]);
        }
      }
    }
  });

  it("diagnoses missing presentation of a natively known rewind target without substituting a name", () => {
    const f = encounter(true, true);
    // Controlled starting board with the existing installed target already public.
    f.state.cardInstances[f.outer!]!.faceup = true;
    f.state.cardInstances[f.outer!]!.rezzed = true;
    const opened = apply(f.state, "runner", (a) => a.type === "continue_run");
    const resolved = applyChoice(opened, "runner", "resume_from_rezzed_ice_back");
    const completeCatalog = { ...catalog, 589: { title: "Known target ICE", type: "ice" as const } };
    for (const after of [opened, resolved]) {
      const event = toPublicEvent(after.eventLog.at(-1)!);
      expect(event.publicPayload.rezzedIceRewind).toHaveProperty("target.definitionId", 589);
      for (const side of ["runner", "corp", "observer"] as const) for (const [locale, msg] of translations) {
        const t = createTranslator({ locale, messages: msg, namespace: "Chronicle" }) as unknown as ChronicleTranslate;
        const item = formatChronicleEvent(event, side, { translate: t, cardPresentationsById: catalog });
        expect(item.diagnostic).toBe("rewind-receipt-invalid");
        expect(item.title).not.toContain("Vacuum Link");
        const valid = formatChronicleEvent(event, side, { translate: t, cardPresentationsById: completeCatalog });
        expect(valid.diagnostic).toBeUndefined();
        expect(valid.title).toContain("Known target ICE");
        expect(valid.title).not.toContain(t("card.unknown"));
        if (side !== "observer") expect(deriveOpponentActionCues({ viewerSide: side, playerView: getPlayerView(after, side), events: [event], translate: t, contextByEventId: { [event.eventId]: { cardPresentationsById: catalog } } })).toEqual([]);
      }
    }
  });

});
