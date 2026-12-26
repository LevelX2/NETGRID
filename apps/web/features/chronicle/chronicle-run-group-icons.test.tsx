import { freeBankSupport } from "../../test-utils/chronicle-support";
import { accessibleCreditText, markupAttributes, markupText } from "../../test-utils/markup";
import { createTranslator } from "use-intl/core";
import * as zone from "../game-board/ZoneFrame";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";

import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const targets = [
  ["hq", "HQ", "lucide-building-2"],
  ["rd", "R&D", "lucide-flask-conical"],
  ["archives", "Archives", "lucide-clipboard"],
  ["r7", "Remote 7", "lucide-shield"],
] as const;

function event(
  eventId: number,
  actionType: string,
  payload: Record<string, unknown> = {},
): PublicGameEvent {
  return {
    eventId,
    type: actionType,
    stateVersionBefore: eventId,
    stateVersionAfter: eventId + 1,
    publicPayload: {
      actor: "runner",
      chronicleTurnSide: "runner",
      chronicleTurnNumber: 3,
      actionType,
      ...payload,
    },
  };
}

function render(
  events: PublicGameEvent[],
  locale: keyof typeof messages,
  viewer: Side,
): string {
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="UTC"
      onError={(error) => {
        throw error;
      }}
    >
      <ChroniclePanel
        events={events}
        side={viewer}
        cardDetailsById={{}}
        displayMode="text-card"
        detailMode="simple"
        cardLanguage="en"
        onFocusCard={() => {}}
      />
    </IntlProvider>,
  );
}

function runHeadings(html: string): string[] {
  return (
    html.match(/<button class="chronicleGroup run\b[^>]*>[\s\S]*?<\/button>/gu) ??
    []
  );
}

describe.each(["de", "en", "fr"] as const)(
  "chronicle run fort icons in %s",
  (locale) => {
    it.each(["runner", "corp"] as const)(
      "keeps all four fort types on a run group for viewer %s",
      (viewer) => {
        // Synthetic events deliberately exercise each public fort binding.
        const t = createTranslator({ locale, messages: messages[locale], namespace: "Chronicle" });
        const zoneT = createTranslator({ locale, messages: messages[locale], namespace: "Board.zone" });
        for (const [serverId, serverLabel] of targets) {
          const events = [
            event(1, "gain_credit", { gainedCredits: 1 }),
            event(2, "start_run", { serverId, serverLabel }),
            event(3, "jack_out", { jackOutBeforeAccess: true }),
          ];
          const runIdentity = () => ({ id: events[1]!.eventId, serverId: events[1]!.publicPayload.serverId });
          const original = runIdentity();
          const spy = vi.spyOn(zone, "ZoneIdentityIcon");
          try {
            const html = render(events, locale, viewer);
            const expectedKind = serverId === "r7" ? "remote" : serverId;
            const expectedLabel = serverId === "r7" ? `${t("server.remote")} 7` : t(`server.${serverId}`);
            const group = t("group.run", { server: expectedLabel });
            const icons = spy.mock.calls.map(([props]) => props).filter(props => props.label === group);
            expect(icons.map(props => props.kind)).toEqual([expectedKind]);
            expect(markupAttributes(html, "button", "aria-label").filter(label => label === t("panel.collapseGroup", { group }))).toHaveLength(1);
            expect(markupAttributes(html, "span", "aria-label").filter(label => label === zoneT("icon", { label: group }))).toHaveLength(1);
            expect(runIdentity()).toEqual(original);
            expect(markupText(html).split(expectedLabel)).toHaveLength(2);
            const foreign = serverId === "hq" ? "rd" : "hq";
            const unrelated = event(3, "jack_out", {
              serverId: foreign, jackOutBeforeAccess: true,
            });
            expect(markupText(render([events[1]!, unrelated], locale, viewer)))
              .toContain(t(`server.${foreign}`));
          } finally {
            spy.mockRestore();
          }
        }
      },
    );

    it("uses the selected fort after a redirect without changing earlier groups", () => {
      const events = [
        event(1, "start_run", { serverId: "hq", serverLabel: "HQ" }),
        event(2, "resolve_choice", {
          actor: "corp",
          classicDeflector: true,
          deflectedRun: true,
          sourceDefinitionId: 14,
          serverId: "hq",
          serverLabel: "HQ",
          selectedServerId: "rd",
          selectedServerLabel: "R&D",
          paidCredits: 2,
          redirectedToRezzedIce: true,
          choiceVisibility: "public",
          resolvedEffects: [{
            effectId: 0, kind: "resolve_subroutine", visibility: "public",
            side: "runner", reason: "ice_subroutine", sourceDefinitionId: 14,
            sourceTitle: "Entrapment", subroutineIndex: 0,
            subroutineType: "deflect_run", paidCredits: 2,
          }],
        }),
        event(3, "jack_out", { jackOutBeforeAccess: true }),
      ];
      for (const viewer of ["runner", "corp"] as const) {
        const headings = runHeadings(render(events, locale, viewer));
        expect(headings).toHaveLength(2);
        expect(headings[0]).toContain("lucide-flask-conical");
        expect(headings[1]).toContain("lucide-building-2");
        const excerpt = structuredClone(events);
        for (const e of excerpt) {
          delete e.publicPayload.chronicleTurnSide;
          delete e.publicPayload.chronicleTurnNumber;
        }
        const partial = render(excerpt, locale, viewer);
        expect(runHeadings(partial)).toHaveLength(2);
        expect(markupText(partial)).toContain("Entrapment");
        const t = createTranslator({ locale, messages: messages[locale], namespace: "Chronicle" });
        const who = t(viewer === "corp" ? "actor.you" : "actor.corp");
        expect(accessibleCreditText(partial).replace(/\s+/gu, " ")).toContain(t("details.groupedRedirectDecision", {
          subject: who, number: 1, source: "Entrapment", paid: 2,
        }).replace(/\s+/gu, " "));
        const turnButton = (side: "runner" | "corp") =>
          t("panel.collapseGroup", {
            group: t("group.partialTurn", { side: t(`side.${side}`) }),
          });
        const labels = markupAttributes(partial, "button", "aria-label");
        expect(labels).toContain(turnButton("runner"));
        expect(labels).not.toContain(turnButton("corp"));
        // An isolated Corp redirect establishes the new target, not a turn owner.
        const tail = render(excerpt.slice(1), locale, viewer);
        expect(runHeadings(tail)).toHaveLength(1);
        expect(markupText(tail)).toContain("Entrapment");
        for (const owner of ["runner", "corp"] as const)
          expect(markupAttributes(tail, "button", "aria-label")).not.toContain(turnButton(owner));
      }
    });

    it("keeps icons on event runs and runs started by a target choice", () => {
      for (const start of [
        event(1, "play_event", {
          runnerEventRun: true,
          serverId: "rd",
          serverLabel: "R&D",
        }),
        event(1, "resolve_choice", {
          socialEngineeringRun: true,
          serverId: "rd",
          serverLabel: "R&D",
        }),
      ]) {
        const headings = runHeadings(
          render(
            [start, event(2, "jack_out", { jackOutBeforeAccess: true })],
            locale,
            "runner",
          ),
        );
        expect(headings).toHaveLength(1);
        expect(headings[0]).toContain("lucide-flask-conical");
      }
    });

    it("keeps preceding payment support in the following run group", () => {
      const headings = runHeadings(
        render(
          [
            event(1, "activated_card_ability", freeBankSupport()),
            event(2, "start_run", {
              serverId: "archives",
              serverLabel: "Archives",
            }),
          ],
          locale,
          "runner",
        ),
      );
      expect(headings).toHaveLength(1);
      expect(headings[0]).toContain("lucide-clipboard");
    });

    it("does not infer an unknown fort type from a displayed label", () => {
      const html = render(
        [event(1, "start_run", { serverLabel: "HQ" })],
        locale,
        "runner",
      );
      expect(runHeadings(html)).toHaveLength(1);
      expect(html).not.toContain("chronicleRunServerIcon");
    });

    it("rejects an invalid fort binding instead of showing a remote icon", () => {
      expect(() =>
        render(
          [event(1, "start_run", { serverId: "invalid", serverLabel: "HQ" })],
          locale,
          "runner",
        ),
      ).toThrow("chronicle_run_server_binding_invalid");
    });
  },
);
