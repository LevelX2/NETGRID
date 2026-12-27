"use client";

import type { ReleaseChannel } from "@netgrid/shared";
import { GitCommitHorizontal, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "use-intl/react";
import { NETGRID_BUILD_INFO } from "../../lib/app-build-info";
import {
  serverRuntimeModeFromHealth,
  type ServerRuntimeMode,
} from "../../lib/server-runtime-mode";

import { configuredServerHttp } from "../../lib/server-endpoint";
import { UpdateHistoryLink } from "./UpdateHistoryLink";

export function AppRuntimeStatus({
  statusLabel,
  privateInternetBeta,
  releaseChannel,
}: {
  statusLabel: string;
  privateInternetBeta?: boolean | undefined;
  releaseChannel?: ReleaseChannel | null | undefined;
}) {
  const t = useTranslations("AppShell.runtimeStatus");
  const [runtimeMode, setRuntimeMode] = useState<ServerRuntimeMode>();

  useEffect(() => {
    // The VPS reserves /health for administrators.
    if (privateInternetBeta) return;
    let active = true;

    const refreshRuntimeMode = async () => {
      try {
        const response = await fetch(`${configuredServerHttp()}/health`, {
          cache: "no-store",
        });
        if (!response.ok) return;
        const nextMode = serverRuntimeModeFromHealth(await response.json());
        if (active) setRuntimeMode(nextMode);
      } catch {
        if (active) setRuntimeMode(undefined);
      }
    };

    void refreshRuntimeMode();
    const interval = window.setInterval(refreshRuntimeMode, 5_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [privateInternetBeta]);

  return (
    <div className="appRuntimeStatus">
      <span className="topbarVersion">{statusLabel}</span>
      {releaseChannel ? (
        <span className="topbarModeBadge">
          {t(`releaseChannel.${releaseChannel}`)}
        </span>
      ) : null}
      <UpdateHistoryLink className="topbarUpdates" />
      {runtimeMode === "watch" ? (
        <span className="topbarModeBadge watch" title={t("watchTitle")}>
          <RefreshCw size={13} aria-hidden="true" />
          {t("watch")}
        </span>
      ) : null}
      {NETGRID_BUILD_INFO.dirty ? (
        <span
          className="topbarModeBadge localChanges"
          title={t("localChangesTitle")}
        >
          <GitCommitHorizontal size={14} aria-hidden="true" />
          {t("localChanges")}
        </span>
      ) : null}
    </div>
  );
}
