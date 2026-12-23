"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bell,
  Database,
  Download,
  FileText,
  Images,
  Mail,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { useTranslations } from "use-intl/react";
import { COLOR_SCHEME_STORAGE_KEY } from "../../lib/storage-keys";
import { configuredServerHttp } from "../../lib/server-endpoint";
import { resolveMaintenanceServerHttp } from "../maintenance";
import {
  MaintenanceAuthBoundary,
  MaintenanceSecurityControls,
  MaintenanceSessionContext,
  useMaintenanceAuth,
} from "../maintenance-auth-ui";
import "./maintenance.css";
import { MaintenanceBuildStatus } from "./build-status";
import {
  enabledMaintenanceSections,
  maintenanceSectionForPath,
  type MaintenanceCapabilities,
} from "./maintenance-sections";

export default function MaintenanceShell({
  children,
}: {
  children: ReactNode;
}) {
  const t = useTranslations("Maintenance.storage");
  const pathname = usePathname();
  const [serverHttp] = useState(() =>
    resolveMaintenanceServerHttp(
      configuredServerHttp(),
      typeof window === "undefined" ? undefined : window.location.hostname,
    ),
  );
  const auth = useMaintenanceAuth(serverHttp);
  const [capabilities, setCapabilities] = useState<MaintenanceCapabilities>();
  const [capabilityState, setCapabilityState] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [capabilityRetry, setCapabilityRetry] = useState(0);
  useEffect(() => {
    setCapabilities(undefined);
    setCapabilityState("loading");
    if (auth.status !== "authenticated") return;
    const controller = new AbortController();
    fetch(`${serverHttp}/api/account/access-policy`, {
      cache: "no-store",
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("account_policy_unavailable");
        const data = (await response.json()) as MaintenanceCapabilities;
        if (controller.signal.aborted) return;
        setCapabilities(data);
        setCapabilityState("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setCapabilityState("error");
      });
    return () => controller.abort();
  }, [serverHttp, auth.status, auth.csrfToken, capabilityRetry]);
  useEffect(() => {
    const applyTheme = () => {
      const theme = window.localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
      document.documentElement.dataset.theme =
        theme === "white" ? "white" : "black";
    };
    applyTheme();
    const onStorage = (event: StorageEvent) => {
      if (event.key === COLOR_SCHEME_STORAGE_KEY || event.key === null)
        applyTheme();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const available = enabledMaintenanceSections(auth, capabilities);
  const current = maintenanceSectionForPath(pathname);
  const tabs = [
    { section: "status", label: t("statusTab"), icon: Database },
    { section: "capacity", label: t("capacityTab"), icon: Activity },
    { section: "controls", label: t("controlsTab"), icon: SlidersHorizontal },
    { section: "announcements", label: t("announcementsTab"), icon: Bell },
    { section: "legal", label: t("legalTab"), icon: FileText },
    { section: "accounts", label: t("playerAccountsTab"), icon: Users },
    { section: "invitations", label: t("invitationsTab"), icon: Mail },
    { section: "updates", label: t("updatesTab"), icon: Download },
    { section: "card-images", label: t("m035"), icon: Images },
  ] as const;
  const waitsForPolicy =
    current === "capacity" ||
    current === "controls" ||
    current === "legal" ||
    current === "announcements" ||
    current === "updates" ||
    (current === "accounts" && auth.internet === true) ||
    (current === "invitations" && auth.accountAdmin === true && !auth.internet);
  return (
    <div className="maintenanceShell">
      <header className="maintenanceTopbar">
        <a href="/maintenance" className="maintenanceBrand">
          <Database size={23} aria-hidden="true" />
          {t("maintenanceTitle")}
        </a>
        {auth.status === "authenticated" ? (
          <>
            <nav aria-label={t("navigation")} className="maintenanceTabs">
              {tabs
                .filter(({ section }) => available[section])
                .map(({ section, label, icon: Icon }) => (
                  // Native navigation allows the browser to protect unsaved
                  // form fields on tab changes, Back and reload alike.
                  <a
                    key={section}
                    href={`/maintenance/${section}`}
                    aria-current={section === current ? "page" : undefined}
                  >
                    <Icon size={17} aria-hidden="true" />
                    {label}
                  </a>
                ))}
            </nav>
            <MaintenanceSecurityControls auth={auth} />
          </>
        ) : null}
      </header>
      <MaintenanceBuildStatus serverHttp={serverHttp} />
      <div className="maintenanceContent">
        {auth.status === "authenticated" ? (
          <MaintenanceSessionContext.Provider value={{ ...auth, capabilities }}>
            {waitsForPolicy && capabilityState === "loading" ? (
              <main>
                <p role="status">{t("sectionChecking")}</p>
              </main>
            ) : waitsForPolicy && capabilityState === "error" ? (
              <main>
                <p role="alert">{t("sectionPolicyFailed")}</p>
                <button
                  className="button"
                  type="button"
                  onClick={() => setCapabilityRetry((v) => v + 1)}
                >
                  {t("sectionRetry")}
                </button>
              </main>
            ) : current && !available[current] ? (
              <main>
                <p role="alert">{t("sectionUnavailable")}</p>
              </main>
            ) : (
              children
            )}
          </MaintenanceSessionContext.Provider>
        ) : (
          <MaintenanceAuthBoundary auth={auth} title={t("m032")} />
        )}
      </div>
    </div>
  );
}
