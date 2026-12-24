import { listPublicCardViews } from "@netgrid/cards/server";
import { accessibleCreditText } from "../test-utils/markup";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { insideInformationFixture, preventSubroutine } from "../../../tests/cards/inside-information/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Interna", "ohne sie zu brechen"],
  ["en", en, "Inside Information", "without breaking it"],
  ["fr", fr, "Informations privilégiées", "sans la briser"],
] as const)("shows prevention distinct from break on both sides in %s", (locale, messages, title, expected) => {
  const f = insideInformationFixture({ copies: 2 });
  const offer = getLegalActions(f.encountered, "runner").find(a => a.source === f.resource && a.payload?.runnerAbility === preventSubroutine)!;
  const index = Number(offer.payload?.insideInformationSubroutineIndex);
  const used = apply(f.encountered, "runner", (a) => a.actionId === offer.actionId);
  expect(used.runner.credits).toBe(f.encountered.runner.credits - 2);
  expect(used.runner.heap).toContain(f.resource);
  expect(used.runner.rig.resources).toContain(f.resources[1]);
  expect(used.cardInstances[f.resources[1]!]?.faceup).toBe(false);
  expect(used.run?.ignoredSubroutineIndexes).toContain(index);
  expect(used.run?.brokenSubroutineIndexes ?? []).not.toContain(index);
  const catalog = Object.fromEntries(listPublicCardViews().map((c) => [c.cardDefinitionId, c]));
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(used, side).publicEvents.filter((e) => e.publicPayload.resolvedEffects?.some(
      (effect) => effect.kind === "prevent_ice_subroutine",
    ));
    expect(events).toHaveLength(1);
    expect(events[0]!.publicPayload.resolvedEffects).toContainEqual(expect.objectContaining({
      kind: "prevent_ice_subroutine", sourceDefinitionId: 1314, targetCardDefinitionId: 1312,
      subroutineType: "initiate_trace", subroutineIndex: index, paidCredits: 2,
    }));
    const markup = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages} timeZone="UTC">
        <ChroniclePanel events={events} side={side} cardDetailsById={{}} cardPresentationsById={catalog}
          displayMode="text-card" detailMode="full" cardLanguage={locale} onFocusCard={() => {}} />
      </IntlProvider>,
    );
    const html = markup.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
    expect(html).toContain(title);
    expect(html).toContain(expected);
    expect(accessibleCreditText(markup)).toMatch(/2 [Cc]r[eé]dit[s]?/u);
    expect(markup).not.toContain(f.resources[1]!);
  }
});
