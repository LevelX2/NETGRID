import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import {
  accessibleCreditText,
  markupElementTexts,
  markupAttributes,
} from "../../test-utils/markup";
import { presentation } from "../../test-utils/chronicle-run-start";
import { publicInstallationOf } from "../../../../packages/engine/src/game/state/public-installation";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { PublicGameEvent } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import * as cycles from "../../../../tests/maintenance-window/cycles-for-lease/fixture";
import {
  chronicleEventProjectionPlan,
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import { compactTurnStartIncomeEntries } from "./turn-start-income";

const messages = { de, en, fr };
function freeze(value: unknown): void {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
}
function results(effects: PublicGameEvent["publicPayload"]["resolvedEffects"]) {
  return effects?.map(
    ({
      kind,
      side,
      visibility,
      sourceDefinitionId,
      sourceCardInstanceId,
      amount,
      removedCounterAmount,
      remainingCounters,
    }) => ({
      kind,
      side,
      visibility,
      sourceDefinitionId,
      sourceCardInstanceId,
      amount,
      removedCounterAmount,
      remainingCounters,
    }),
  );
}

it.each(["de", "en", "fr"] as const)(
  "renders actual independent income as one collapsed group with all individual sources in %s",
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
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const blocked of [false, true]) {
      const f = cycles.fixture([cycles.CARD, cycles.CARD, cycles.CARD]);
      let state = cycles.runnerTurn(f.state);
      if (blocked) state = cycles.run(state, f.servers[0]!);
      const before = state;
      state = cycles.endRunnerTurn(state);
      expect(state.pendingChoice).toBeUndefined();
      expect(state.corp.credits).toBe(before.corp.credits + (blocked ? 4 : 6));
      state = cycles.apply(
        state,
        cycles.offer(
          state,
          "corp",
          (action) => action.type === "mandatory_draw",
        ),
      );
      for (const [index, id] of f.sources.entries()) {
        expect(
          before.corp.servers.find((fort) => fort.id === f.servers[index])
            ?.root,
        ).toContain(id);
        expect(publicInstallationOf(state, id)).toBe(
          publicInstallationOf(before, id),
        );
      }
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(-2);
        const receipts = events[0]!.publicPayload.resolvedEffects!.filter(
          (e) =>
            e.sourceDefinitionId === cycles.CARD &&
            e.kind === "take_hosted_credits",
        );
        expect(events[0]!.publicPayload.nextTurnSide).toBe("corp");
        expect(receipts.every((effect) => effect.atTurnStart)).toBe(true);
        expect(
          receipts
            .map((e) => ({ id: e.sourceCardInstanceId, amount: e.amount }))
            .sort((a, b) => a.id!.localeCompare(b.id!)),
        ).toEqual(
          f.sources
            .slice(blocked ? 1 : 0)
            .map((id) => ({
              id: side === "corp" ? id : publicInstallationOf(before, id),
              amount: 2,
            }))
            .sort((a, b) => a.id.localeCompare(b.id)),
        );
        const effects = withChroniclePresentationForTest(events[0]!, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate).filter((item) => item.cardDefinitionId === cycles.CARD);
        expect(effects).toHaveLength(blocked ? 2 : 3);
        for (const server of f.servers.slice(blocked ? 1 : 0)) {
          const label = state.corp.servers.find(
            (fort) => fort.id === server,
          )!.label;
          expect(
            effects.filter((effect) => effect.title.includes(label)),
          ).toHaveLength(1);
        }
        for (const detailMode of ["simple", "full"] as const) {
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
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const details = markupElementTexts(html, "details", undefined, true);
          expect(details).toHaveLength(1);
          expect(markupAttributes(html, "details", "open")).toHaveLength(0);
          const visible = accessibleCreditText(html);
          const summary = translate("details.turnStartIncomeSummary", {
            source: presentations[cycles.CARD]!.title,
            count: blocked ? 2 : 3,
            amount: blocked ? 4 : 6,
          });
          expect(visible.split(summary)).toHaveLength(2);
          expect(details[0]).not.toContain(summary);
          for (const item of effects) expect(details[0]).toContain(item.title);
          expect(html).not.toMatch(
            /Nächsten Effekt|Choose the next effect|Choisir le prochain effet/u,
          );
          expect(visible).toContain(
            formatChronicleEvent(events[1]!, side, {
              translate,
              turnSide: "corp",
              omitTurnActorPrefix: true,
            }).title,
          );
        }
      }
    }
  },
);

it("keeps only the currently open ordering and retains every result when it is superseded", () => {
  const f = cycles.fixture([cycles.CARD, cycles.CARD, 637]);
  const opening = cycles.endRunnerTurn(cycles.runnerTurn(f.state));
  const partial = cycles.choose(opening, "source_" + f.sources[0]);
  const complete = cycles.choose(partial, "source_" + f.sources[2]);
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(complete, side).publicEvents.slice(-3);
    freeze(events);
    const view = presentation(listPublicCardViews(), "de", side);
    const tail = getPlayerView(partial, side).publicEvents.slice(-1);
    const text = view.render(tail, "simple");
    expect(text).toContain(view.translate("group.partialTurn", { side: view.translate("side.corp") }));
    expect(text).toContain("Nächsten Effekt bei Zugbeginn wählen");
    expect(text).not.toMatch(/(?:Du|Die Korp): Nächsten Effekt/u);
    const partialPlan = chronicleEventProjectionPlan(events.slice(0, 2));
    expect(
      partialPlan.eventOverridesById[events[0]!.eventId]?.publicPayload
        .turnStartOrderOpened,
    ).toBeUndefined();
    expect(partialPlan.eventOverridesById[events[1]!.eventId]).toBeUndefined();
    const completePlan = chronicleEventProjectionPlan(events);
    expect(
      completePlan.eventOverridesById[events[1]!.eventId]?.publicPayload
        .turnStartOrderOpened,
    ).toBeUndefined();
    expect(
      results(
        completePlan.eventOverridesById[events[1]!.eventId]!.publicPayload
          .resolvedEffects,
      ),
    ).toEqual(results(events[1]!.publicPayload.resolvedEffects));
    // Synthetic mismatched receipt binding.
    const wrongBinding = {
      ...events[1]!,
      publicPayload: {
        ...events[1]!.publicPayload,
        turnStartOrderResolved: {
          side: "corp" as const,
          stateVersion: opening.stateVersion + 100,
        },
      },
    };
    expect(
      chronicleEventProjectionPlan([events[0]!, wrongBinding])
        .eventOverridesById[events[0]!.eventId],
    ).toBeUndefined();
  }
});

it("does not combine income across a payment, an event gap, another source, private income or a new turn", () => {
  const translate = createTranslator({
    locale: "de",
    messages: de,
    namespace: "Chronicle",
  }) as unknown as ChronicleTranslate;
  // Synthetic sequence boundaries, not replay data.
  const event = (
    id: number,
    patch: Partial<PublicGameEvent> = {},
  ): PublicGameEvent => ({
    eventId: id,
    type: "resolve_choice",
    stateVersionBefore: id - 1,
    stateVersionAfter: id,
    turnSerial: 3,
    publicPayload: {
      actor: "corp",
      actionType: "resolve_choice",
      turnStartOrderResolved: { side: "corp", stateVersion: id - 1 },
      resolvedEffects: [
        {
          effectId: 0,
          kind: "gain_credits",
          side: "corp",
          visibility: "public",
          amount: 2,
          reason: "start_of_turn",
          sourceDefinitionId: cycles.CARD,
          sourceCardInstanceId: `source_${id}`,
        },
      ],
    },
    ...patch,
  });
  const entry = (event: PublicGameEvent) => ({
    event,
    item: withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", {
        [cycles.CARD]: { title: "Rechenzeit" },
        637: { title: "Andere Quelle" },
      }, translate)[0]!,
    groupKind: "corp",
    turn: { key: "turn:corp:3" },
  });
  const first = entry(event(1));
  const next = entry(event(2));
  expect(
    compactTurnStartIncomeEntries([first, next], translate)[0]!.incomeDetails,
  ).toHaveLength(2);
  const payment = {
    ...next,
    event: {
      ...next.event,
      publicPayload: {
        actor: "corp" as const,
        actionType: "repair_card",
        paidCredits: 2,
      },
    },
    item: { ...next.item, id: "payment", title: "2 Credits bezahlt" },
  };
  expect(
    compactTurnStartIncomeEntries([first, payment, next], translate),
  ).toHaveLength(3);
  const withoutOrderingResolution = { ...event(2).publicPayload };
  delete withoutOrderingResolution.turnStartOrderResolved;
  for (const changed of [
    entry(event(4)),
    entry(event(2, { turnSerial: 4 })),
    { ...next, turn: { key: "turn:corp:5" } },
    entry(
      event(2, {
        publicPayload: {
          ...event(2).publicPayload,
          resolvedEffects: [
            {
              ...event(2).publicPayload.resolvedEffects![0]!,
              kind: "take_hosted_credits",
            },
          ],
        },
      }),
    ),
    entry(
      event(2, {
        publicPayload: withoutOrderingResolution,
      }),
    ),
    entry(
      event(2, {
        publicPayload: {
          ...event(2).publicPayload,
          resolvedEffects: [
            {
              ...event(2).publicPayload.resolvedEffects![0]!,
              sourceDefinitionId: 637,
            },
          ],
        },
      }),
    ),
    entry(
      event(2, {
        publicPayload: {
          ...event(2).publicPayload,
          resolvedEffects: [
            {
              ...event(2).publicPayload.resolvedEffects![0]!,
              visibility: "private_to_side",
            },
          ],
        },
      }),
    ),
    entry(
      event(2, {
        publicPayload: {
          ...event(2).publicPayload,
          resolvedEffects: [
            { ...event(2).publicPayload.resolvedEffects![0]!, amount: 0 },
          ],
        },
      }),
    ),
  ])
    expect(
      compactTurnStartIncomeEntries([first, changed], translate),
    ).toHaveLength(2);
});
