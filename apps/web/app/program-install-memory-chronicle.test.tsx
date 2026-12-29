import { accessibleCreditText, markupAttributes } from "../test-utils/markup";
import { fixture as exchange, install, swap } from "../../../tests/maintenance-window/kestrel-m-2/fixture";
import assert from "node:assert/strict";
import { createGameAfterSetup, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { CardInstanceId, PublicGameEvent } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  chronicleEventProjectionPlan,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import {
  apply,
  applyChoices,
  MECHANIC_SMOKE_GAMES,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

function fixture(installedCount = 4) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "program-install-memory-chronicle",
      corpDeck: ONR_V1_1_2K_CORP_DECK,
      runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
    }),
  );
  state.runner.clicks = 10;
  state.runner.credits = 100;
  const installed: CardInstanceId[] = [];
  for (const definition of [218, 226, 252, 226].slice(0, installedCount)) {
    const id = moveRunnerCardCopyToGrip(state, definition);
    state = apply(
      state,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.source === id &&
        a.payload?.runnerProgramTrashBeforeInstall !== true,
    );
    installed.push(id);
  }
  expect(state.runner.memoryUsed).toBe(installedCount);
  const target = moveRunnerCardCopyToGrip(state, 228);
  const pending = apply(
    state,
    "runner",
    (a) =>
      a.type === "install_card" &&
      a.source === target &&
      a.payload?.runnerProgramTrashBeforeInstall === true,
  );
  return {
    pending,
    target,
    installed,
    finish(count: number) {
      return applyChoices(
        pending,
        "runner",
        installed.slice(0, count).map((id) => {
          const option = pending.pendingChoice!.options.find(
            (o) => o.value === id,
          );
          if (!option) throw Error("Missing native program trash option");
          return option.id;
        }),
      );
    },
  };
}

function presentation(locale: "de" | "en" | "fr") {
  const messages = { de, en, fr }[locale];
  const translate = createTranslator({
    locale,
    messages,
    namespace: "Chronicle",
    onError: (error) => {
      throw error;
    },
  }) as unknown as ChronicleTranslate;
  const titles = Object.fromEntries(
    listPublicCardViews().map((card) => [
      card.cardDefinitionId,
      { title: card.localizations?.[locale]?.title ?? card.title },
    ]),
  );
  return { messages, translate, titles };
}

function htmlText(html: string) {
  return accessibleCreditText(html);
}

it.each([1, 2])(
  "renders installation and %i trashed programs as one complete entry",
  (count) => {
    const f = fixture();
    const state = f.finish(count);
    const selected = f.installed.slice(0, count);
    expect(state.runner.rig.programs).toContain(f.target);
    for (const id of f.installed) {
      expect(state.runner.heap.includes(id)).toBe(selected.includes(id));
      expect(state.runner.rig.programs.includes(id)).toBe(
        !selected.includes(id),
      );
    }
    const journal = structuredClone(state.eventLog);
    for (const locale of ["de", "en", "fr"] as const) {
      const { messages, translate, titles } = presentation(locale);
      const cards = [218, 226]
        .slice(0, count)
        .map((id) => titles[id]!.title)
        .join(", ");
      const program = titles[228]!.title;
      const expected = translate("details.programInstalledAfterTrash", {
        subject: "",
        program,
        cards,
      })
        .replace(/^\s*:\s*/, "")
        .toLocaleLowerCase(locale);
      for (const side of ["runner", "corp"] as const) {
        const fullEvents = getPlayerView(state, side).publicEvents;
        const events = fullEvents.slice(-2);
        const original = structuredClone(events);
        const [progress, result] = events as [PublicGameEvent, PublicGameEvent];
        const plan = chronicleEventProjectionPlan(fullEvents, translate);
        expect(plan.suppressedEventIds.has(progress.eventId)).toBe(true);
        expect(plan.suppressedEventIds.has(result.eventId)).toBe(false);
        const actionUse = plan.actionUseByEventId[result.eventId]!;
        expect(plan.actionUseByEventId[progress.eventId]).toBeUndefined();
        expect(f.pending.runner.clicks - state.runner.clicks).toBe(1);
        expect(actionUse).toMatchObject({
          clicks: 1,
          start: f.installed.length + 1,
          end: f.installed.length + 1,
        });
        const item = formatChronicleEvent(result, side, {
          translate, cardPresentationsById: titles,
        });
        expect(item.title.toLocaleLowerCase(locale)).toContain(expected);
        const total = f.pending.runner.credits - state.runner.credits;
        expect(total).toBeGreaterThan(0);
        const cost = translate("details.installCost", { total });
        expect(item.title.split(cost)).toHaveLength(2);
        expect(item.description).toBe(translate("details.memoryAfter", {
          used: state.runner.memoryUsed, limit: 4,
        }));
        expect(item).toMatchObject({
          importance: "important", cardDefinitionId: 228, cardTitle: program,
        });
        if (locale === "de")
          expect(formatChronicleEvent(result, side, {
            cardPresentationsById: titles,
          })).toEqual(item);
        for (const detailMode of ["simple", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={events}
                turnContextEvents={fullEvents}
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
          // A single visible complete outcome and its single accessible
          // action label, independent of style classes and actor capitalization.
          expect(
            markupAttributes(html, "span", "aria-label").filter(
              (label) => label === actionUse.title,
            ),
          ).toHaveLength(1);
          const text = htmlText(html);
          expect(
            text.toLocaleLowerCase(locale).split(expected).length - 1,
          ).toBe(1);
          if (detailMode === "full")
            expect(text.split(`${state.runner.memoryUsed}/4`)).toHaveLength(2);
          expect(text).not.toMatch(
            /zur Installation gewählt|MU must be freed first|choisi pour installation|undefined/,
          );
        }
        expect(events).toEqual(original);
      }
    }
    expect(state.eventLog).toEqual(journal);
  },
);

it("keeps the selection visible while the MU choice is still open", () => {
  const { pending } = fixture();
  for (const locale of ["de", "en", "fr"] as const) {
    const { translate, titles } = presentation(locale);
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(pending, side).publicEvents.slice(-1);
      expect(chronicleEventProjectionPlan(events).suppressedEventIds.size).toBe(
        0,
      );
      const subject = translate(
        side === "runner" ? "actor.you" : "actor.runner",
      );
      const item = formatChronicleEvent(events[0]!, side, {
        translate, cardPresentationsById: titles,
      });
      if (locale === "de")
        expect(formatChronicleEvent(events[0]!, side, {
          cardPresentationsById: titles,
        })).toEqual(item);
      expect(item.title).toBe(
        translate("details.programPendingMu", {
          subject,
          program: titles[228]!.title,
        }),
      );
    }
  }
});

it.each(["cancelled", "no trash needed"])(
  "shows the actual outcome when %s",
  (mode) => {
    const f = fixture(mode === "cancelled" ? 4 : 3);
    const state = f.finish(0);
    for (const locale of ["de", "en", "fr"] as const) {
      const { translate, titles } = presentation(locale);
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(-2);
        const plan = chronicleEventProjectionPlan(events);
        expect(plan.suppressedEventIds.size).toBe(1);
        const subject = translate(
          side === "runner" ? "actor.you" : "actor.runner",
        );
        const item = formatChronicleEvent(events[1]!, side, {
          translate, cardPresentationsById: titles,
        });
        const cancelled = mode === "cancelled";
        const title = translate(cancelled
          ? "details.programInstallCancelled" : "details.programInstalledDirect",
          { subject, program: titles[228]!.title },
        );
        const total = f.pending.runner.credits - state.runner.credits;
        expect(item.title).toBe(cancelled ? title
          : [title, translate("details.installCost", { total })].join(" "));
        expect(item.importance).toBe(cancelled ? "normal" : "important");
        if (locale === "de")
          expect(formatChronicleEvent(events[1]!, side, {
            cardPresentationsById: titles,
          })).toEqual(item);
      }
    }
  },
);

it("preserves unrelated steps and rejects incomplete trash result bindings", () => {
  const state = fixture().finish(1);
  const events = getPlayerView(state, "runner").publicEvents.slice(-2);
  const [progress, result] = events as [PublicGameEvent, PublicGameEvent];
  assert.ok(result.turnSerial !== undefined);
  for (const unrelated of [
    { ...result, eventId: result.eventId + 1 },
    { ...result, stateVersionBefore: result.stateVersionBefore + 1 },
    { ...result, turnSerial: result.turnSerial + 1 },
    {
      ...result,
      publicPayload: { ...result.publicPayload, actor: "corp" as const },
    },
    {
      ...result,
      publicPayload: {
        ...result.publicPayload,
        installedProgramDefinitionId: 252,
      },
    },
  ])
    expect(
      chronicleEventProjectionPlan([progress, unrelated]).suppressedEventIds
        .size,
    ).toBe(0);
  expect(
    chronicleEventProjectionPlan([
      {
        ...progress,
        publicPayload: {
          ...progress.publicPayload,
          drawTaxDecision: "declined",
        },
      },
      result,
    ]).suppressedEventIds.size,
  ).toBe(0);
  const { translate, titles } = presentation("de");
  expect(() =>
    formatChronicleEvent(
      {
        ...result,
        publicPayload: {
          ...result.publicPayload,
          trashedCardDefinitionIds: "",
        },
      },
      "runner",
      { translate, cardPresentationsById: titles },
    ),
  ).toThrow("chronicle_runner_program_install_result_unbound");
});

it.each([true, false])("keeps the public daemon on replacement (host already bound: %s)", bound => {
  let state = toRunnerTurn(MECHANIC_SMOKE_GAMES.programSubtypeHosting("chronik-imp-mu"));
  state.runner.credits = 40;
  state.runner.clicks = 12;
  const host = moveRunnerCardCopyToGrip(state, 245);
  state = apply(state, "runner", a => a.type === "install_card" && a.source === host &&
    !a.payload?.runnerProgramTrashBeforeInstall);
  const old = moveRunnerCardCopyToGrip(state, 216);
  state = apply(state, "runner", a => a.type === "install_card" && a.source === old &&
    a.payload?.hostOnCardId === host && !a.payload.runnerProgramTrashBeforeInstall);
  if (!bound) {
    for (const id of [215, 259, 262])
      state = install(state, moveRunnerCardCopyToGrip(state, id));
    expect(state.runner.memoryUsed).toBe(4);
  }
  const target = moveRunnerCardCopyToGrip(state, 247);
  const pending = apply(state, "runner", a => a.type === "install_card" && a.source === target &&
    a.payload?.hostOnCardId === (bound ? host : undefined) &&
    a.payload?.runnerProgramTrashBeforeInstall === true);
  const option = pending.pendingChoice!.options.find(o => o.value === old)!;
  for (const cancelled of bound ? [true, false] : [false]) {
    const after = applyChoices(pending, "runner", cancelled ? [] : [option.id]);
    expect(after.cardInstances[target]!.hostedOn).toBe(cancelled ? undefined : host);
    const replay = replayEvents(state, after.eventLog.slice(state.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(after, side).publicEvents.slice(-2);
      expect(getPlayerView(replay.state, side).publicEvents.slice(-2)).toEqual(events);
      const [opening, outcome] = events as [PublicGameEvent, PublicGameEvent];
      const plan = chronicleEventProjectionPlan(events);
      expect(plan.suppressedEventIds.has(opening.eventId)).toBe(true);
      expect(plan.actionUseByEventId[opening.eventId]).toBeUndefined();
      expect(state.runner.clicks - after.runner.clicks).toBe(cancelled ? 0 : 1);
      expect(plan.actionUseByEventId[outcome.eventId]?.clicks).toBe(cancelled ? undefined : 1);
      const shown = plan.eventOverridesById[outcome.eventId] ?? outcome;
      for (const locale of ["de", "en", "fr"] as const) {
        const { translate, titles } = presentation(locale);
        const context = { translate, cardPresentationsById: titles };
        const item = formatChronicleEvent(shown, side, context);
        for (const id of [245, 247]) expect(item.title.split(titles[id]!.title)).toHaveLength(2);
        expect(item.title.includes(titles[216]!.title)).toBe(!cancelled);
        expect(item.title.includes(translate("details.installCost", { total: 0 }))).toBe(!cancelled);
        expect(item.cardDefinitionId).toBe(247);
      }
      if (!bound) continue;
      const other = { ...outcome, publicPayload: { ...outcome.publicPayload, hostDefinitionId: 281 } };
      expect(chronicleEventProjectionPlan([opening, other]).suppressedEventIds.size).toBe(0);
    }
  }
});

it.each([true, false])("keeps both copies in a swap followed by a MU choice (hosted: %s)", hosted => {
  const target = hosted ? 266 : 35;
  const full = exchange(226, target);
  const host = hosted ? moveRunnerCardCopyToGrip(full.state, 245) : undefined;
  if (host) full.state = install(full.state, host);
  for (const id of hosted ? [226, 226] : [226, 226, 266, 266, 266])
    full.state = install(full.state, moveRunnerCardCopyToGrip(full.state, id), host);
  const pending = swap(full.state, full.source, full.returned, full.target,
    a => a.payload?.hostOnCardId === host && a.payload?.runnerProgramTrashBeforeInstall === true);
  const old = pending.pendingChoice!.options.find(o =>
    pending.cardInstances[String(o.value)]?.definitionId === 226)!;
  const after = applyChoices(pending, "runner", [old.id]);
  expect(after.runner.grip).toContain(full.returned);
  expect(after.runner.heap).toContain(old.value);
  expect(after.runner.rig.programs).toContain(full.target);
  expect(after.cardInstances[full.target]!.hostedOn).toBe(host);
  const cost = hosted ? 1 : 3;
  expect(full.state.runner.credits - after.runner.credits).toBe(cost);
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(after, side).publicEvents.slice(-2);
    const [opening, outcome] = events as [PublicGameEvent, PublicGameEvent];
    const plan = chronicleEventProjectionPlan(events);
    expect(plan.suppressedEventIds.has(opening.eventId)).toBe(true);
    for (const locale of ["de", "en", "fr"] as const) {
      const { translate: t, titles } = presentation(locale);
      const item = formatChronicleEvent(plan.eventOverridesById[outcome.eventId] ?? outcome,
        side, { translate: t, cardPresentationsById: titles });
      expect(item.title).toContain(t("details.programSwapCompleted", {
        subject: t(side === "runner" ? "actor.you" : "actor.runner"),
        source: titles[716]!.title, returned: titles[226]!.title,
        program: hosted
          ? t("details.accessRigHosted", { card: titles[target]!.title, host: titles[245]!.title })
          : titles[target]!.title,
        cost,
      }));
      expect(item.title).toContain(t("details.muTrashed", { count: 1, cards: titles[226]!.title }));
      expect(item.title).not.toContain(t("details.installCost", { total: cost }));
      if (hosted) expect(item.title).not.toMatch(/1 (?:Credits|credits|crédits)\b/u);
      expect(item.title.split(titles[226]!.title)).toHaveLength(3);
    }
  }
});

it.each(["de", "en", "fr"] as const)(
  "binds the MU checkpoint to the public programs, preserving copies (%s)",
  (locale) => {
    const { translate, titles } = presentation(locale);
    // Synthetic public bindings isolate single-card links and identical copies.
    for (const ids of [[218], [226, 226], [218, 226], [1221]]) {
      const returned = ids.includes(1221);
      const count = ids.length;
      const checkpoint: PublicGameEvent = {
        eventId: 1, type: "resolve_choice", stateVersionBefore: 1, stateVersionAfter: 2,
        publicPayload: {
          actor: "runner", actionType: "resolve_choice",
          runnerMemoryCheckpointResolved: true, memoryFreed: count,
          runnerMemoryUsedAfter: 4, runnerMemoryLimitAfter: 4,
          trashedProgramCount: count, trashedCardDefinitionIds: ids.join(","),
          ...(returned && { programReserveChanges: [{
            status: "returned" as const, sourceDefinitionId: 1221, targetDefinitionId: 227,
          }] }),
        },
      };
      const cards = ids.map((id) => titles[id]!.title);
      for (const side of ["runner", "corp", "observer"] as const) {
        const options = { translate, cardPresentationsById: titles, runGroupServerId: "r1" };
        const item = formatChronicleEvent(checkpoint, side, options);
        expect(item).toMatchObject({
          title: translate("details.memoryCheckpoint", {
            subject: translate(side === "runner" ? "actor.you" : "actor.runner"),
            cards: cards.join(", "), count,
          }) + (returned ? " · " + translate("details.programReserve_returned", {
            source: titles[1221]!.title, target: titles[227]!.title,
          }) : ""),
          description: [
            translate("details.memoryAfter", { used: 4, limit: 4 }),
            translate("details.memoryFreed", { amount: count }),
          ].join(" "),
          category: "run", visibility: "public", importance: "important",
        });
        expect(item.cardDefinitionId).toBe(count === 1 ? ids[0] : undefined);
        expect(item.cardTitle).toBe(count === 1 ? cards[0] : undefined);
        expect(formatChronicleEvent(checkpoint, side, {
          ...options, runGroupServerId: null,
        }).category).toBe("card");
        if (locale === "de")
          expect(formatChronicleEvent(checkpoint, side, {
            cardPresentationsById: titles, runGroupServerId: "r1",
          })).toEqual(item);
        if (!returned)
          expect(() => formatChronicleEvent(checkpoint, side, {
            ...options, cardPresentationsById: {},
          })).toThrow("chronicle_runner_memory_checkpoint_unbound");
      }
    }
  },
);
