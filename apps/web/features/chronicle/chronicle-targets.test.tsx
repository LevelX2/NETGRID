import type { PublicGameEvent } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  formatChronicleEvent,
  type ChronicleTranslate,
} from "../../app/chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChronicleEntry } from "./ChronicleEntry";

const messages = { de, en, fr };

function event(
  actionType: string,
  payload: Record<string, unknown>,
): PublicGameEvent {
  return {
    eventId: 1,
    type: actionType,
    stateVersionBefore: 1,
    stateVersionAfter: 2,
    stateHashAfter: "fnv1a:chronicle-targets",
    publicPayload: { actionType, actor: "runner", ...payload },
  };
}

describe.each(["de", "en", "fr"] as const)(
  "chronicle targets in %s",
  (locale) => {
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const format = (entry: PublicGameEvent) =>
      formatChronicleEvent(entry, "corp", { translate: t });

    it.each([
      ["hq", "HQ", "HQ"],
      ["r7", "Remote 7", `${t("server.remote")} 7`],
      ["archives", "Archives", t("server.archives")],
    ])(
      "names Restrictive Net Zoning's %s target in the title",
      (selectedServerId, selectedServerLabel, expectedServer) => {
        const item = format(
          event("install_card", {
            cardDefinitionId: 385,
            title: "Restrictive Net Zoning",
            aiReasonCode: "plan_first.runner.setup",
            selectedServerId,
            selectedServerLabel,
          }),
        );
        expect(item.title).toContain("Restrictive Net Zoning");
        expect(item.title).toContain(t("actor.runnerAi"));
        expect(item.title).toContain(
          t("details.selectedServer", { server: expectedServer }),
        );
        expect(item.description ?? "").not.toContain(
          t("details.selectedServer", { server: expectedServer }),
        );
      },
    );

    it.each(["simple", "medium", "full"] as const)(
      "renders the target in %s mode",
      (detailMode) => {
        const item = format(
          event("install_card", {
            title: "Restrictive Net Zoning",
            selectedServerLabel: "Remote 7",
          }),
        );
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChronicleEntry
              item={item}
              card={null}
              displayMode="compact"
              detailMode={detailMode}
              groupKind="runner"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html).toContain(`${t("server.remote")} 7`);
      },
    );

    it("distinguishes the chosen scoring target from the agenda's own server", () => {
      const item = format(
        event("score_agenda", {
          actor: "corp",
          title: "Security Net Optimization",
          cardDefinitionId: 427,
          serverLabel: "Remote 1",
          selectedServerLabel: "Remote 7",
        }),
      );
      expect(item.title).toContain("Security Net Optimization");
      expect(item.title).toContain(
        t("details.selectedServer", { server: `${t("server.remote")} 7` }),
      );
    });

    it("names Black Widow's rezzed target and its exact position in the title", () => {
      const item = format(
        event("install_card", {
          title: "Black Widow",
          selectedTargetLabel: "Coyote",
          selectedTargetServerLabel: "HQ",
          selectedTargetIcePosition: 2,
        }),
      );
      expect(item.title).toContain(
        t("details.selectedIce", { card: "Coyote", server: "HQ", number: 2 }),
      );
    });

    it("identifies an unrezzed ICE target by position without exposing its identity", () => {
      const item = format(
        event("install_card", {
          title: "Black Widow",
          selectedCardId: "private-ice-identity",
          selectedTargetServerLabel: "HQ",
          selectedTargetIcePosition: 1,
        }),
      );
      expect(item.title).toContain(
        t("details.selectedIcePosition", { server: "HQ", number: 1 }),
      );
      expect(JSON.stringify(item)).not.toContain("private-ice-identity");
    });

    it("shows where a hidden card was advanced without naming the card", () => {
      const item = format(
        event("advance_card", {
          actor: "corp",
          redactedKind: "hidden_installed_card",
          serverLabel: "Remote 8",
        }),
      );
      expect(item.title).toContain(
        t("details.selectedServer", { server: `${t("server.remote")} 8` }),
      );
      expect(item.cardDefinitionId).toBeUndefined();
    });

    it("keeps the exposed position visible when several copies share a server", () => {
      const item = format(
        event("resolve_choice", {
          hiddenZoneAction: "expose_installed_card_review",
          publicRevealTitle: "Coyote",
          exposedServerLabel: "HQ",
          exposedArea: "ice",
          exposedIndex: 1,
        }),
      );
      expect(item.title).toContain("Coyote");
      expect(item.title).toContain(
        t("details.exposedPosition", { area: "ICE", number: 2 }),
      );
    });

    it("does not append redacted target identities", () => {
      const item = format(
        event("install_card", {
          redactedKind: "hidden_runner_resource",
          selectedTargetLabel: "Private target title",
          selectedTargetServerLabel: "HQ",
          selectedTargetIcePosition: 1,
        }),
      );
      expect(JSON.stringify(item)).not.toContain("Private target title");
    });

    it("reports missing ICE target location instead of inventing a remote", () => {
      const item = format(
        event("install_card", {
          title: "Black Widow",
          selectedTargetIcePosition: 2,
        }),
      );
      expect(item.title).toContain(
        t("details.selectedIceServerMissing", { number: 2 }),
      );
      expect(item.title).not.toContain(t("server.newRemote"));
    });
  },
);
