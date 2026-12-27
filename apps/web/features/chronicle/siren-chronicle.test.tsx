import { listPublicCardViews } from "@netgrid/cards/server";
import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import type { CardDefinitionId, PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  applyChoice,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { accessibleCreditText } from "../../test-utils/markup";
import { ChroniclePanel } from "./ChroniclePanel";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };
const catalog = listPublicCardViews();
const sirenDefinition = 132 as CardDefinitionId;

function fixture() {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "siren-chronicle",
      corpDeck: ONR_V1_1_2K_CORP_DECK,
      runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
    }),
  );
  state.corp.credits = 20;
  const source = addRezzedCorpRootForTest(
    state,
    sirenDefinition,
    "r1",
    "siren",
  );
  const ice = addRezzedCorpIceForTest(
    state,
    491 as CardDefinitionId,
    "r1",
    "hidden",
  );
  state.cardInstances[ice]!.faceup = false;
  state.cardInstances[ice]!.rezzed = false;
  const started = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  return { before: state, started, source, ice };
}

function presentation(locale: keyof typeof messages) {
  const cards = Object.fromEntries(
    catalog.map((card) => [
      card.cardDefinitionId,
      {
        ...card,
        title: card.localizations?.[locale]?.title ?? card.title,
      },
    ]),
  );
  return cards;
}

function render(
  events: PublicGameEvent[],
  side: Side,
  locale: keyof typeof messages,
  detailMode: "simple" | "medium" | "full",
) {
  const cards = presentation(locale);
  return accessibleCreditText(
    renderToStaticMarkup(
      <IntlProvider
        locale={locale}
        messages={messages[locale]}
        timeZone="Europe/Berlin"
        onError={(error) => {
          throw error;
        }}
      >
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
    ),
  );
}

it.each(["apply", "pass"] as const)(
  "shows Siren's native run-start decision: %s",
  (decision) => {
    const f = fixture();
    const option = f.started.pendingChoice!.options.find(
      (o) => o.value === f.source,
    )!;
    const price = option.metadata!.creditCost as number;
    const result = applyChoice(
      f.started,
      "corp",
      decision === "apply" ? option.id : "pass",
    );
    expect(result.corp.credits).toBe(
      f.started.corp.credits - (decision === "apply" ? price : 0),
    );
    expect(result.run?.attackedServerId).toBe(
      decision === "apply" ? "r1" : "hq",
    );
    for (const locale of ["de", "en", "fr"] as const) {
      const cards = presentation(locale);
      const source = cards[sirenDefinition]!.title;
      const origin = messages[locale].Chronicle.server.hq;
      const destination = `${messages[locale].Chronicle.server.remote} 1`;
      for (const side of ["corp", "runner"] as const) {
        const offeredEvent = getPlayerView(f.started, side).publicEvents.at(
          -1,
        )!;
        const resultEvent = getPlayerView(result, side).publicEvents.at(-1)!;
        for (const mode of ["simple", "medium", "full"] as const) {
          const opening = render([offeredEvent], side, locale, mode);
          expect(opening.split(origin), opening).toHaveLength(2);
          const combined = render([offeredEvent, resultEvent], side, locale, mode);
          expect(combined.split(origin), combined).toHaveLength(decision === "apply" ? 3 : 2);
          if (decision === "apply") {
            expect(combined.split(destination), combined).toHaveLength(2);
            expect(opening).toContain(source);
            expect(opening).toMatch(
              /Entscheidung steht noch aus|decision is pending|décision est en attente/u,
            );
          }
          const visible = render([resultEvent], side, locale, mode);
          expect(visible).toContain(source);
          expect(visible).toContain(origin);
          if (decision === "apply") {
            expect(visible.split(destination), visible).toHaveLength(2);
            expect(visible).toMatch(
              /lenkt den Run|redirected the run|redirigé le piratage/u,
            );
            expect(visible).toMatch(
              new RegExp(`${price}\\s+(?:Credits?|credits?|crédits?)`, "u"),
            );
          } else {
            expect(visible).toMatch(
              /abgelehnt|declined to redirect|renoncé à rediriger/u,
            );
          }
          expect(visible).not.toContain(cards[491]!.title);
        }
      }
    }
  },
);

it("keeps the redirect receipt independent of concealed destination ICE", () => {
  const f = fixture();
  const twin = structuredClone(f.before);
  twin.cardInstances[f.ice]!.definitionId = 490 as CardDefinitionId;
  const twinStarted = apply(
    twin,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const redirected = [f.started, twinStarted].map((state) =>
    applyChoice(
      state,
      "corp",
      state.pendingChoice!.options.find((o) => o.value === f.source)!.id,
    ),
  );
  for (const side of ["corp", "runner"] as const) {
    expect(
      getPlayerView(twinStarted, side).publicEvents.at(-1)!.publicPayload,
    ).toEqual(
      getPlayerView(f.started, side).publicEvents.at(-1)!.publicPayload,
    );
    expect(
      getPlayerView(redirected[0]!, side).publicEvents.at(-1)!.publicPayload,
    ).toEqual(
      getPlayerView(redirected[1]!, side).publicEvents.at(-1)!.publicPayload,
    );
  }
});
