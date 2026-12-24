import { createTranslator } from "use-intl/core";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { accessibleCreditText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  enterShanghai,
  reachShanghaiPass,
  shanghaiRoll,
  shanghai,
} from "../../../tests/cards/shanghai-loop/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "shows both public die outcomes and the surcharge in %s",
  (locale, messages) => {
    const catalog = Object.fromEntries(
      listPublicCardViews().map((c) => [c.cardDefinitionId, c]),
    );
    const t = createTranslator({ locale, messages, namespace: "Chronicle" });
    const title =
      catalog[shanghai]!.localizations?.[locale]?.title ??
      catalog[shanghai]!.title;
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
    for (const die of [1, 2] as const) {
      const f = shanghaiRoll(die);
      const started = enterShanghai(f.state);
      const actual = reachShanghaiPass(started, 2);
      expect(actual.run?.runId).toBe(started.run?.runId);
      expect(actual.runner.credits).toBe(started.runner.credits);
      const surcharge = actual.run?.jackOutAdditionalCostForRun ?? 0;
      expect(surcharge).toBe(die === 1 ? 4 : 0);
      if (die === 1) {
        expect(actual.run?.position).toMatchObject({
          kind: "ice",
          serverId: "r1",
        });
        expect(actual.run?.approachedIceId).toBe(f.ice[1]);
        const leave = getLegalActions(actual, "runner").find(
          (a) => a.type === "jack_out",
        )!;
        expect(leave.costs[0]?.credits).toBe(4);
        const ended = apply(
          actual,
          "runner",
          (a) => a.actionId === leave.actionId,
        );
        expect(actual.runner.credits - ended.runner.credits).toBe(4);
        expect(ended.run).toBeUndefined();
      } else {
        expect(actual.run?.position).toMatchObject({
          kind: "server",
          serverId: "r1",
        });
      }
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(actual, side).publicEvents.filter((e) =>
          e.publicPayload.resolvedEffects?.some(
            (effect) => effect.reason === "corp_fort_last_ice_loop",
          ),
        );
        expect(events).toHaveLength(1);
        expect(
          events[0]?.publicPayload.resolvedEffects?.find(
            (effect) => effect.reason === "corp_fort_last_ice_loop",
          ),
        ).toMatchObject({
          sourceDefinitionId: shanghai,
          serverId: "r1",
          dieRoll: die,
          amount: surcharge,
          randomEffectOutcome: die === 1 ? "restart_outermost" : "none",
        });
        const markup = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={catalog}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const text = normalize(accessibleCreditText(markup));
        const fort = `${t("server.remote")} 1`;
        expect(text).toContain(
          normalize(
            die === 1
              ? t("details.fortLastIceLoopReturn", {
                  source: title,
                  fort,
                  die,
                  credits: surcharge,
                })
              : t("details.fortLastIceLoopMiss", { source: title, fort, die }),
          ),
        );
        expect(text).not.toContain(f.ice[1]);
        if (die === 2)
          expect(text).not.toContain(
            normalize(
              t("details.fortLastIceLoopReturn", {
                source: title,
                fort,
                die,
                credits: 4,
              }),
            ),
          );
      }
    }
  },
);
