"use client";

import {
  Activity,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { ExternalLink } from "lucide-react";
import { useTranslations } from "use-intl/react";
import shellImages from "../../lib/shell-images.json";
import { AboutLinks } from "../app-shell/AboutLinks";
import { ServerNotice } from "../app-shell/ServerNotice";
import { UpdateHistoryLink } from "../app-shell/UpdateHistoryLink";
import { AccountPanel } from "./AccountPanel";
import { maintenanceStatusHref } from "./account-client";
import { PlayerIdentity } from "./PlayerPortrait";
import { useProfilePortrait } from "../settings/ProfilePreferences";
import {
  BetaPlayerAccess,
  betaSecondsRemaining,
  useBetaPlayerAccess,
  type BetaArea,
} from "./BetaPlayerAccess";
import type { ReturnTypeOfUseAccountSession } from "./account-types";
import { WaitingRoomContext } from "./PrivateAccess";

type Access = ReturnType<typeof useBetaPlayerAccess>;

export function BetaGate({
  accountSession,
  children,
}: {
  accountSession: ReturnTypeOfUseAccountSession;
  children: (access: Access, onArea: (area: BetaArea) => void) => ReactNode;
}) {
  const [area, setArea] = useState<BetaArea>("menu");
  const { account, session, csrfToken, accessPolicy } = accountSession;
  const access = useBetaPlayerAccess(
    accessPolicy?.betaAdmissionEnabled === true && Boolean(account),
    session?.sessionId,
    csrfToken,
    area,
    account?.role !== "admin",
  );
  const setWaiting = useContext(WaitingRoomContext);
  useEffect(() => {
    setWaiting?.(access.seatBlocked);
    return () => setWaiting?.(false);
  }, [setWaiting, access.seatBlocked]);
  if (accountSession.required && !account)
    return <AccountPanel accountSession={accountSession} />;
  if (!access.enabled) return children(access, setArea);
  return (
    <>
      {access.seatBlocked && (
        <WaitingRoom
          access={access}
          area={area}
          accountSession={accountSession}
        />
      )}
      {/* Keep in-progress edits across seat expiry, with game effects stopped. */}
      {(!access.seatBlocked || access.initiallyLost) && (
        <Activity mode={access.seatBlocked ? "hidden" : "visible"}>
          {children(access, setArea)}
        </Activity>
      )}
    </>
  );
}

const backgrounds = [
  "/backgrounds/netgrid-queue-1.bca85cd887e0.webp",
  "/backgrounds/netgrid-queue-2.26b2892025a7.webp",
  "/backgrounds/netgrid-queue-3.d334fb129bab.webp",
  "/backgrounds/netgrid-queue-4.4c0efdb5c5f2.webp",
  "/backgrounds/netgrid-queue-5.3d84dce67ddf.webp",
] as const;

function WaitingRoom({
  access,
  area,
  accountSession,
}: {
  access: Access;
  area: BetaArea;
  accountSession: ReturnTypeOfUseAccountSession;
}) {
  const [image] = useState(() => {
    // Only accept complete, equally sized ranges of the 32-bit draw.
    const range = Math.floor(2 ** 32 / backgrounds.length);
    const draw = new Uint32Array(1);
    let index: number;
    do {
      index = Math.floor(crypto.getRandomValues(draw)[0]! / range);
    } while (index >= backgrounds.length);
    return backgrounds[index];
  });
  const [profile, setProfile] = useState(false);
  const portraitId = useProfilePortrait();
  const t = useTranslations("Account.panel");
  const nav = useTranslations("AppShell.navigation");
  const settings = useTranslations("Settings");
  const notice = access.status?.announcement;
  const seconds =
    notice?.deadlineAt == null
      ? undefined
      : betaSecondsRemaining(notice.deadlineAt, access.estimatedServerTime);
  return (
    <main className="app betaGate" data-theme="black">
      {access.status && <img className="betaGateImage" alt="" src={image} />}
      <header>
        <img
          className="betaGateBrand"
          src={shellImages.wordmark}
          alt="NETGRID"
        />
        <div className="betaGateControls">
          {accountSession.account?.role === "admin" &&
            accountSession.session?.authStrength === "password" && (
              <a
                className="button"
                href={maintenanceStatusHref()}
                target="_blank"
                rel="noopener"
              >
                {t("backend")}
              </a>
            )}
          <button
            type="button"
            className="button"
            aria-expanded={profile}
            onClick={() => setProfile(!profile)}
          >
            {accountSession.account && (
              <PlayerIdentity
                portraitId={portraitId}
                name={accountSession.account.displayName}
              />
            )}{" "}
            · {nav("profile")}
          </button>
          <button
            className="button"
            type="button"
            disabled={accountSession.busy}
            onClick={() => void accountSession.logout()}
          >
            {t("logout")}
          </button>
        </div>
        {notice && seconds !== 0 && (
          <ServerNotice notice={notice} seconds={seconds} />
        )}
      </header>
      <BetaPlayerAccess access={access} area={area} />
      {profile && (
        <section className="betaGateProfile workspaceSurface">
          <AccountPanel accountSession={accountSession} />
        </section>
      )}
      <footer className="betaGateFooter">
        <a
          className="betaGateProject"
          href="https://github.com/LevelX2/NETGRID"
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("project")}
          <ExternalLink size={14} aria-hidden="true" />
          <span className="srOnly"> {settings("wikiNewTab")}</span>
        </a>
        <UpdateHistoryLink className="betaGateProject" />
        <AboutLinks legalPages={accountSession.accessPolicy?.legalPages} />
      </footer>
    </main>
  );
}
