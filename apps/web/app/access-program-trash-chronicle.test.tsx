import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { markupText } from "../test-utils/markup";
import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  applyChoices,
  installRunnerProgramForTest,
  MECHANIC_SMOKE_DECKS,
  putCorpRootInRemote,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { passRootRezWindowBeforeAccessIfOpen } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

function accessedAmbush(programs: number[], counters: number) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "chronicle-experimental-ai",
      runnerDeck: {
        ...MECHANIC_SMOKE_DECKS.agendaScoring.runner,
        cards: [
          ...MECHANIC_SMOKE_DECKS.agendaScoring.runner.cards.filter(
            (c) => ![630, 219].includes(c.id),
          ),
          { id: 630, quantity: 1 },
          { id: 219, quantity: 1 },
        ],
      },
      corpDeck: MECHANIC_SMOKE_DECKS.agendaScoring.corp,
    }),
  );
  state.runner.credits = 20;
  state.corp.credits = 4;
  const installed = programs.map((id) =>
    installRunnerProgramForTest(state, id),
  );
  const source = putCorpRootInRemote(state, 535);
  state.cardInstances[source]!.advancementCounters = counters;
  const initial = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  state = apply(state, "runner", (a) => a.type === "continue_run");
  state = apply(
    state,
    "corp",
    (a) => a.type === "rez_card" && a.source === source,
  );
  const rezzed = state;
  state = passRootRezWindowBeforeAccessIfOpen(state);
  state = apply(state, "runner", (a) => a.type === "access_card");
  const opened = state;
  if (state.pendingChoice) {
    const targets = programs.slice(0, counters);
    const options = state.pendingChoice.options
      .filter((o) =>
        targets.includes(state.cardInstances[String(o.value)]!.definitionId),
      )
      .map((o) => o.id);
    state = applyChoices(state, "corp", options);
  }
  const resolved = state;
  state = apply(state, "runner", (a) => a.type === "trash_accessed_card");
  return { initial, rezzed, opened, resolved, finished: state, installed };
}

it.each(["de", "en", "fr"] as const)(
  "keeps native access-ambush targets visible after the Runner trashes the source in %s",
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
    const source = presentations[535]!.title;
    for (const [programs, counters] of [
      [[630, 219], 1], // Corp chooses one of two installed programs.
      [[630], 1], // The only eligible program is trashed automatically.
      [[630, 219], 2],
      [[], 1],
    ] as const) {
      const f = accessedAmbush([...programs], counters);
      const before = hashState(f.finished);
      const replay = replayEvents(
        f.initial,
        f.finished.eventLog.slice(f.initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(before);
      const trashedIds = f.resolved.runner.heap.map(
        (id) => f.resolved.cardInstances[id]!.definitionId,
      );
      const expectedTrashed = f.installed.slice(0, counters);
      expect(f.resolved.runner.heap).toHaveLength(expectedTrashed.length);
      for (const id of f.installed) {
        expect(f.resolved.runner.heap.includes(id)).toBe(
          expectedTrashed.includes(id),
        );
        expect(f.resolved.runner.rig.programs.includes(id)).toBe(
          !expectedTrashed.includes(id),
        );
      }
      expect(f.rezzed.runner.heap).toHaveLength(0);
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(f.resolved, side).publicEvents.at(-1)!;
        expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
        });
        expect(item.title).toContain(source);
        if (trashedIds.length > 0) {
          expect(item.title).toContain(
            translate("details.accessTrashCounters", { count: counters }),
          );
          expect(item.title).toContain(
            translate("details.accessTrashTargets_program", {
              count: trashedIds.length,
            }),
          );
        }
        for (const id of programs.filter((id) => !trashedIds.includes(id))) {
          expect(item.title).not.toContain(presentations[id]!.title);
        }
        for (const id of trashedIds) {
          expect(publicChronicleCardDefinitionIds(event)).toContain(id);
          expect(item.title).toContain(presentations[id]!.title);
        }
        if (trashedIds.length === 2) {
          const incomplete = structuredClone(event);
          delete incomplete.publicPayload.trashedCardDefinitionIds;
          expect(() =>
            formatChronicleEvent(incomplete, side, {
              translate,
              cardPresentationsById: presentations,
            }),
          ).toThrow("chronicle_access_trash_targets_incomplete");
        }
        if (f.opened.pendingChoice) {
          const opening = getPlayerView(f.opened, side).publicEvents.at(-1)!;
          const text = formatChronicleEvent(opening, side, {
            translate,
            cardPresentationsById: presentations,
          }).title;
          expect(text).toContain(source);
          expect(text).toContain(String(counters));
        }
        for (const snapshot of [f.opened, f.finished]) {
          for (const detailMode of ["simple", "full"] as const) {
            const events = getPlayerView(snapshot, side).publicEvents;
            const original = structuredClone(events);
            const html = renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
                onError={(e) => {
                  throw e;
                }}
              >
                <ChroniclePanel
                  events={events}
                  side={side}
                  cardDetailsById={{}}
                  cardPresentationsById={presentations}
                  displayMode="text-card"
                  detailMode={detailMode}
                  cardLanguage={locale}
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            );
            const visible = markupText(html);
            if (snapshot.pendingChoice) {
              const opening = formatChronicleEvent(events.at(-1)!, side, {
                translate,
                cardPresentationsById: presentations,
              });
              expect(visible).toContain(opening.title);
              expect(visible).not.toContain(item.title);
            } else if (trashedIds.length) {
              // Check the rendered semantic entry, not its heading tag.
              expect(visible.split(item.title).length - 1).toBe(1);
            }
            expect(events).toEqual(original);
          }
        }
      }
      expect(hashState(f.finished)).toBe(before);
    }
  },
);
