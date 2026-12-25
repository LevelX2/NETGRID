import { createTranslator } from "use-intl/core";
import { markupAttributes, markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, getLegalActions } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  choose,
  fixture,
  look,
  offer,
  reachWindow,
  start,
} from "../../../tests/maintenance-window/the-walls-have-ears/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { cardSpec as walls } from "../../../packages/cards/src/specs/maintenance-window/mw_r38_the-walls-have-ears.card-spec";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each(["de", "en", "fr"] as const)(
  "shows just the final access decision with the run action number in %s",
  (locale) => {
    const titles = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const before = fixture();
    const opened = reachWindow(start(before));
    const accepted = look(opened);
    const completed = choose(accepted, "done");
    const declined = apply(
      opened,
      offer(opened, "runner", (a) => a.type === "continue_run"),
    );
    const empty = fixture();
    for (const id of empty.corp.hq) {
      empty.corp.rd.push(id);
      empty.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    empty.corp.hq = [];
    const emptyOpened = reachWindow(start(empty));
    const immediate = look(emptyOpened);
    const gain = walls.engine.abilities[0]!.effects.find((effect) => effect.kind === "gain_credits")!.amount;
    expect(opened.run?.attackedServerId).toBe("archives");
    expect(opened.run?.hiddenRunnerResourceAccessStartServerId).toBe("archives");
    expect(opened.run?.breach).toBeUndefined();
    expect(accepted.pendingChoice?.sourceCardInstanceId).toBe("walls_0");
    expect(accepted.run?.breach).toBeUndefined();
    const nativeInspected = accepted.pendingChoice!.options.filter(
      (o) => o.id !== "done",
    );
    const nativeIds = nativeInspected.map((o) => {
      if (typeof o.value !== "string") throw Error("Inspection card missing");
      return o.value;
    });
    expect([...nativeIds].sort()).toEqual(
      opened.corp.hq.slice().sort(),
    );
    const choice = getPlayerView(accepted, "runner").pendingChoice!;
    const inspected = choice.options.filter((o) => o.card);
    expect(
      inspected.map((o) => ({
        ref: o.card!.instanceId,
        definition: o.card!.definitionId,
      })),
    ).toEqual(
      nativeIds.map((id, index) => ({
        ref: `inspection-${index + 1}`,
        definition: accepted.cardInstances[id]!.definitionId,
      })),
    );
    for (const id of opened.corp.hq)
      expect(JSON.stringify(choice)).not.toContain(id);
    expect(getPlayerView(accepted,"corp").pendingChoice).toBeUndefined();
    expect(completed.run).toBeUndefined();
    expect(completed.corp.hq).toEqual(opened.corp.hq);
    expect(completed.runner.credits).toBe(opened.runner.credits + gain);
    expect(declined.runner.credits).toBe(opened.runner.credits);
    expect(immediate.runner.credits).toBe(emptyOpened.runner.credits + gain);
    expect(immediate.run).toBeUndefined();
    const wrongFort = reachWindow(start(fixture(),"hq"));
    expect(getLegalActions(wrongFort,"runner").some((a) => a.source === "walls_0")).toBe(false);
    const t = createTranslator({ locale, messages: { de, en, fr }[locale], namespace: "Chronicle" });
    const expected = {
      de: [
        "HQ-Karten privat angesehen. Auf alle Zugriffe verzichtet.",
        "Reguläre Zugriffe gewählt.",
        "HQ war leer. Auf alle Zugriffe verzichtet.",
      ],
      en: [
        "cards in HQ. Gave up all accesses.",
        "Chose normal accesses.",
        "HQ was empty. Gave up all accesses.",
      ],
      fr: [
        "cartes de HQ consultées en privé.",
        "Accès normaux choisis.",
        "HQ était vide.",
      ],
    }[locale];
    for (const [state, result] of [
      [opened, null],
      [accepted, null],
      [completed, expected[0]],
      [declined, expected[1]],
      [immediate, expected[2]],
    ] as const) {
      for (const side of ["runner", "corp"] as const) {
        const context = getPlayerView(state, side).publicEvents;
        const events = context.filter(
          (event) => event.eventId > before.eventLog.at(-1)!.eventId,
        );
        for (const detailMode of ["simple", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={{ de, en, fr }[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                turnContextEvents={context}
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
          expect(markupAttributes(html, "div", "data-read-key")).toHaveLength(result ? 1 : 0);
          if (!result) continue;
          expect(markupAttributes(html, "span", "aria-label").filter((label) => label === t("actionUse.single", { start: 2 }))).toHaveLength(1);
          const text = markupText(html);
          expect(text).toContain(titles[698]!.title);
          expect(text).toContain(result.replace(/\.$/u, ""));
          expect(markupAttributes(html, "span", "data-credit-amount").filter((amount) => amount === String(gain)).length).toBe(
            state === declined ? 0 : 1,
          );
        }
      }
    }
  },
);
