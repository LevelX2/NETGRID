"use client";

import { useState } from "react";
import { useTranslations } from "use-intl/react";
import { BetaAdministration } from "../../features/account/BetaAdministration";
import { LanBetaAnnouncement } from "../../features/account/BetaAnnouncement";
import { ServerUpdate } from "../../features/account/ServerUpdate";
import { useMaintenanceSession } from "../maintenance-auth-ui";
import { useMaintenanceDraftGuard } from "./maintenance-draft-guard";

type Area = "capacity" | "controls" | "legal" | "announcements" | "updates";

/** MaintenanceShell authenticates and gates each route before mounting its data loaders. */
export function MaintenanceServerView({ area }: { area: Area }) {
  const auth = useMaintenanceSession();
  const t = useTranslations("BetaAdministration");
  const updates = useTranslations("Account.panel.update");
  const [dirty, setDirty] = useState(false);
  useMaintenanceDraftGuard(dirty);
  const title =
    area === "updates"
      ? updates("title")
      : area === "capacity"
        ? t("utilization")
        : area === "controls"
          ? t("serverControls")
          : area === "legal"
            ? t("legalPages.title")
            : t("announcement.title");
  const csrfToken = auth.csrfToken;
  if (auth.status !== "authenticated" || !csrfToken) return null;
  return (
    <main
      className={
        area === "capacity"
          ? "maintenanceServerView maintenanceCapacityView"
          : "maintenanceServerView"
      }
      aria-labelledby="maintenance-server-view-title"
    >
      <h1 id="maintenance-server-view-title">{title}</h1>
      {area === "updates" ? (
        <ServerUpdate
          csrfToken={csrfToken}
          visible
          standalone
          request={auth.request}
          onDirtyChange={setDirty}
        />
      ) : area === "announcements" && !auth.internet ? (
        <LanBetaAnnouncement
          request={auth.request}
          onDirtyChange={setDirty}
          showHeading={false}
          maintenance
        />
      ) : (
        <BetaAdministration
          csrfToken={csrfToken}
          section={area}
          request={auth.request}
          onDirtyChange={setDirty}
        />
      )}
    </main>
  );
}
