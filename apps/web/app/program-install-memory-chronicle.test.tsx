import assert from "node:assert/strict";
import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { CardInstanceId, PublicGameEvent } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { accessibleCreditMarkup } from "../test-utils/credit-markup";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  chronicleEventProjectionPlan,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import {
  apply,
  applyChoices,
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
  return accessibleCreditMarkup(html)
    .replace(/<[^>]*>/g, "")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

it.each([1, 2])(
  "renders installation and %i trashed programs as one complete entry",
  (count) => {
    const f = fixture();
    const state = f.finish(count);
    const journal = structuredClone(state.eventLog);
    for (const locale of ["de", "en", "fr"] as const) {
      const { messages, translate, titles } = presentation(locale);
      const cards = [218, 226]
        .slice(0, count)
        .map((id) => titles[id]!.title)
        .join(", ");
      const program = titles[228]!.title;
      const expected = {
        de: `${program} im Rig installiert und dafür ${cards} getrasht, um genügend MU freizumachen.`,
        en: `installed ${program} in the rig and trashed ${cards} to free enough MU.`,
        fr: `${program} installé dans la station après avoir effacé ${cards} pour libérer suffisamment d’UM.`,
      }[locale];
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(-2);
        const original = structuredClone(events);
        const [progress, result] = events as [PublicGameEvent, PublicGameEvent];
        const plan = chronicleEventProjectionPlan(events, translate);
        expect(plan.suppressedEventIds).toEqual(new Set([progress.eventId]));
        expect(plan.actionUseByEventId[result.eventId]).toEqual(
          plan.actionUseByEventId[progress.eventId],
        );
        expect(
          formatChronicleEvent(result, side, {
            translate,
            cardPresentationsById: titles,
          }).title,
        ).toContain(expected);
        for (const detailMode of ["simple", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={events}
                turnContextEvents={getPlayerView(state, side).publicEvents}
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
          expect(html.match(/class="chronicleEntry /g)).toHaveLength(1);
          expect(html.match(/class="turnActionBadge /g)).toHaveLength(1);
          const text = htmlText(html);
          // The turn group omits the actor and capitalizes the English verb.
          expect(text).toContain(
            locale === "en" ? `Installed${expected.slice(9)}` : expected,
          );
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
      expect(
        formatChronicleEvent(events[0]!, side, {
          translate,
          cardPresentationsById: titles,
        }).title,
      ).toBe(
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
    const state = fixture(mode === "cancelled" ? 4 : 3).finish(0);
    for (const locale of ["de", "en", "fr"] as const) {
      const { translate, titles } = presentation(locale);
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(-2);
        const plan = chronicleEventProjectionPlan(events);
        expect(plan.suppressedEventIds.size).toBe(1);
        const subject = translate(
          side === "runner" ? "actor.you" : "actor.runner",
        );
        expect(
          formatChronicleEvent(events[1]!, side, {
            translate,
            cardPresentationsById: titles,
          }).title,
        ).toBe(
          translate(
            mode === "cancelled"
              ? "details.programInstallCancelled"
              : "details.programInstalledDirect",
            { subject, program: titles[228]!.title },
          ),
        );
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
