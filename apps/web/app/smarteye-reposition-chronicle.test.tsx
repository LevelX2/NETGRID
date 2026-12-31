import { listPublicCardViews } from "@netgrid/cards/server";
import {
  getPlayerView,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { PublicGameEvent } from "@netgrid/shared";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { walkingWallSmarteyeFixture } from "../../../packages/engine/src/test-fixtures/smarteye-reposition";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { formatChronicleEvent } from "../features/chronicle/model/event";
import type { ChronicleTranslate } from "../features/chronicle/model/types";
import { accessibleCreditText } from "../test-utils/markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each([
  ["de", "runner"],
  ["de", "corp"],
  ["en", "runner"],
  ["en", "corp"],
  ["fr", "runner"],
  ["fr", "corp"],
] as const)("Smarteye movement and public exposure (%s/%s)", (locale, side) => {
  const f = walkingWallSmarteyeFixture({ outerRezzed: false });
  const moved = apply(
    f.state,
    "corp",
    (a) => a.source === f.wall && a.payload?.targetIceIndex === 0,
  );
  expect(
    getLegalActions(moved, "runner").some(
      (a) =>
        a.source === f.smart &&
        a.payload?.approachIceExposeDecision === "expose",
    ),
  ).toBe(true);
  const exposed = apply(
    moved,
    "runner",
    (a) =>
      a.source === f.smart && a.payload?.approachIceExposeDecision === "expose",
  );
  const declined = apply(
    moved,
    "runner",
    (a) => a.payload?.approachIceExposeDecision === "decline",
  );
  const finished = apply(
    exposed,
    "runner",
    (a) => a.payload?.approachIceExposeViewDecision === "finish",
  );
  const rezzed = apply(finished, "corp", (a) => a.type === "rez_ice");
  const jacked = apply(exposed, "runner", (a) => a.type === "jack_out");
  expect(moved.corp.credits).toBe(19);
  expect(exposed.corp.credits).toBe(19);
  expect(declined.corp.credits).toBe(19);
  expect(finished.corp.credits).toBe(19);
  expect(rezzed.corp.credits).toBe(8);
  expect(finished.activeSide).toBe("corp");
  expect(declined.activeSide).toBe("corp");
  expect(rezzed.cardInstances[f.inner]!.rezzed).toBe(true);
  expect(rezzed.run?.phase).toBe("encounter_ice");
  expect(jacked.run).toBeUndefined();
  expect(exposed.cardInstances[f.inner]!.rezzed).toBe(false);
  expect(declined.cardInstances[f.inner]!.rezzed).toBe(false);
  const cards = Object.fromEntries(
    listPublicCardViews().map((card) => [
      card.cardDefinitionId,
      { title: card.localizations?.[locale]?.title ?? card.title },
    ]),
  );
  const t = createTranslator({
    locale,
    messages: messages[locale],
    namespace: "Chronicle",
    onError: (error) => {
      throw error;
    },
  }) as unknown as ChronicleTranslate;
  const view = (state: typeof moved) =>
    getPlayerView(state, side).publicEvents.filter(
      (event) => event.stateVersionAfter > f.state.stateVersion,
    );
  const before = view(moved),
    after = view(exposed);
  const move = before.at(-1)!,
    exposure = after.at(-1)!;
  const render = (
    events: PublicGameEvent[],
    detailMode: "simple" | "medium" | "full",
  ) =>
    renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={events}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={cards}
          displayMode="text-card"
          detailMode={detailMode}
          cardLanguage={locale}
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    );
  const declineEvents = view(declined),
    finishedEvents = view(finished),
    rezEvents = view(rezzed),
    jackEvents = view(jacked);
  const decline = declineEvents.at(-1)!,
    finish = finishedEvents.at(-1)!,
    rez = rezEvents.at(-1)!,
    jack = jackEvents.at(-1)!;
  const direct = (event: PublicGameEvent) =>
    formatChronicleEvent(event, side, {
      translate: t,
      cardPresentationsById: cards,
    });
  const normalize = (text: string) =>
    text.replace(/\s+/gu, " ").replace(/\s+:/gu, ":").trim();
  const subject = t(side === "runner" ? "actor.you" : "actor.runner");
  const card = cards[439]!.title;
  const independent = {
    de: [
      `${subject}: ${card} vor der Rez-Entscheidung aufgedeckt.`,
      `${subject}: Aufdecken des angenäherten ICE übersprungen.`,
      `${subject}: Aufdeckfenster geschlossen. Der Run wird zur Rez-Entscheidung fortgesetzt.`,
    ],
    en: [
      `${subject}: exposed ${card} before the rez decision.`,
      `${subject}: skipped exposing the approached ICE.`,
      `${subject}: closed the exposure window. The run continues to the rez decision.`,
    ],
    fr: [
      `${subject} : ${card} exposée avant la décision de rezz.`,
      `${subject} : a renoncé à exposer la glace approchée.`,
      `${subject} : a fermé la fenêtre d’exposition. Le piratage se poursuit jusqu’à la décision de rezz.`,
    ],
  }[locale].map(normalize);
  const [revealLine, declineLine, finishLine] = independent;
  expect(move.publicPayload).toMatchObject({
    sourceDefinitionId: 102,
    creditChanges: [{ side: "corp", before: 20, after: 19 }],
    amounts: {
      movedIceCount: 1,
      sourceIceIndex: 1,
      targetIceIndex: 0,
      newApproachIceIndex: 1,
    },
  });
  expect(exposure.publicPayload).toMatchObject({
    hiddenZoneAction: "approach_ice_expose",
    revealKind: "expose",
    publicRevealKind: "expose",
    publicRevealDefinitionId: 439,
    cardDefinitionId: 439,
  });
  expect(exposure.publicPayload.sourceDefinitionId).toBeUndefined();
  expect(decline.publicPayload.hiddenZoneAction).toBe(
    "approach_ice_expose_decline",
  );
  expect(finish.publicPayload.hiddenZoneAction).toBe(
    "approach_ice_expose_finish",
  );
  for (const event of [decline, finish]) {
    expect(event.publicPayload.publicRevealDefinitionId).toBeUndefined();
    expect(event.publicPayload.cardDefinitionId).toBeUndefined();
    expect(event.publicPayload.sourceDefinitionId).toBeUndefined();
    expect(event.publicPayload.creditChanges).toBeUndefined();
  }
  expect(exposure.publicPayload.creditChanges).toBeUndefined();
  expect(rez.publicPayload).toMatchObject({
    cardDefinitionId: 439,
    creditChanges: [{ side: "corp", before: 19, after: 8 }],
  });
  expect(jack.publicPayload).toMatchObject({
    jackOutIcePosition: 2,
    serverId: "hq",
  });
  for (const event of [move, exposure, decline, finish, rez, jack])
    expect(JSON.stringify(event.publicPayload)).not.toContain(f.inner);
  expect(direct(move).title).toContain(cards[102]!.title);
  expect(normalize(direct(exposure).title)).toBe(revealLine);
  expect(direct(exposure).cardDefinitionId).toBe(439);
  expect(normalize(direct(decline).title)).toBe(declineLine);
  expect(normalize(direct(finish).title)).toBe(finishLine);
  expect(direct(decline).cardDefinitionId).toBeUndefined();
  expect(direct(finish).cardDefinitionId).toBeUndefined();
  // Source label is not a structurally identified source on this public
  // event. The target must never be treated as the source, nor guessed.
  expect(direct(exposure).title).not.toContain(cards[277]!.title);
  expect(direct(decline).title).not.toContain(cards[277]!.title);
  expect(direct(finish).title).not.toContain(cards[277]!.title);
  const moveLine = normalize(direct(move).title);
  const rezLine = normalize(
    t("event.cardRezzed", {
      subject: t(side === "corp" ? "actor.you" : "actor.corp"),
      card,
    }),
  );
  const jackLines = [
    normalize(
      t("event.runJackedOutBeforeIce", { subject, server: locale === "fr" ? "QG" : "HQ", number: 2 }),
    ),
    normalize(
      t("event.groupedJackOutBeforeIce", { subject, server: locale === "fr" ? "QG" : "HQ", number: 2 }),
    ),
  ];
  for (const [state, events] of [
    [moved, before],
    [exposed, after],
    [declined, declineEvents],
    [finished, finishedEvents],
    [rezzed, rezEvents],
    [jacked, jackEvents],
  ] as const) {
    const re = replayEvents(
      f.initial,
      state.eventLog.slice(f.initial.eventLog.length),
    );
    expect(re).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(state),
    });
    expect(view(re.state)).toEqual(events);
    expect(
      events.reduce(
        (sum, e) =>
          sum +
          (e.publicPayload.creditChanges ?? []).reduce(
            (n, c) => n + (c.side === "corp" ? c.before - c.after : 0),
            0,
          ),
        0,
      ),
    ).toBe(state === rezzed ? 12 : 1);
    for (const mode of ["simple", "medium", "full"] as const) {
      const html = render(events, mode);
      expect(render(view(re.state), mode)).toBe(html);
      const text = normalize(accessibleCreditText(html));
      expect(text.split(moveLine), text).toHaveLength(2);
      if (state === moved || state === declined) {
        expect(text).not.toContain(card);
        expect(text).not.toContain(revealLine!);
      } else expect(text.split(revealLine!), text).toHaveLength(2);
      expect(text.split(declineLine!), text).toHaveLength(
        state === declined ? 2 : 1,
      );
      expect(text.split(finishLine!), text).toHaveLength(
        state === finished || state === rezzed ? 2 : 1,
      );
      if (state === rezzed) expect(text.split(rezLine), text).toHaveLength(2);
      if (state === jacked)
        expect(
          jackLines.some((line) => text.split(line).length === 2),
          text,
        ).toBe(true);
      expect(text).not.toContain(cards[277]!.title);
    }
  }
});
