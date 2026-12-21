"use client";
import { LocalImages } from "../local-images/LocalImages";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  loadAccountUiPreferences,
  saveAccountUiPreferences,
} from "../account/account-ui-preferences-client";
import type { AccountSessionState } from "../account/useAccountSession";
import type { PreferenceStorageIssue } from "./usePersistentPreference";
import type { ProfileStorage } from "./profile-storage";
import {
  DEFAULT_PORTRAIT_ID,
  isPortraitId,
  type PortraitId,
} from "@netgrid/shared";

const PortraitContext = createContext<PortraitId | undefined>(undefined);
export const useProfilePortrait = () => useContext(PortraitContext);

const AiDiagnosticsAccess = createContext(false);
export const useCanViewAiDiagnostics = () => useContext(AiDiagnosticsAccess);

const IssueContext = createContext<PreferenceStorageIssue[]>([]);
export const useProfileIssues = () => useContext(IssueContext);

// undefined is a guest, null is an unresolved session or a blocked profile.
const ProfileContext = createContext<ProfileStorage | null | undefined>(
  undefined,
);
export const useProfileStorage = () => useContext(ProfileContext);

export function ProfilePreferences({
  session,
  children,
}: {
  session: Pick<AccountSessionState, "status" | "account"> & {
    csrfToken: string;
  };
  children: ReactNode;
}) {
  const { status, csrfToken } = session;
  const accountId = session.account?.accountId;
  const [attempt, retry] = useState(0);
  const owner = useMemo(
    () => ({ status, accountId, csrfToken, attempt }),
    [status, accountId, csrfToken, attempt],
  );
  const [result, setResult] = useState<{
    owner: typeof owner;
    profile: ProfileStorage | null;
  }>();
  useEffect(() => {
    if (owner.status !== "authenticated" || !owner.accountId) return;
    let active = true;
    void loadAccountUiPreferences().then(
      (data) => {
        if (!active) return;
        const values = { ...data.options };
        setResult({
          owner,
          profile: {
            values,
            async save(group, raw) {
              if (!active) throw new Error("profile_changed");
              if (group === "portrait" && !isPortraitId(raw))
                throw new Error("invalid_portrait_id");
              const saved = await saveAccountUiPreferences(
                { options: { [group]: raw } },
                owner.csrfToken,
              );
              if (!saved.options || saved.options[group] !== raw)
                throw new Error("profile_write_unconfirmed");
              if (!active) throw new Error("profile_changed");
              Object.assign(values, { [group]: raw });
              if (group === "portrait") {
                setResult((previous) =>
                  previous?.owner === owner ? { ...previous } : previous,
                );
              }
            },
          },
        });
      },
      () => {
        if (active) setResult({ owner, profile: null });
      },
    );
    return () => {
      active = false;
    };
  }, [owner]);
  const current = result?.owner === owner ? result : undefined;
  return (
    <ProfileContext.Provider
      value={status === "guest" ? undefined : (current?.profile ?? null)}
    >
      <IssueContext.Provider
        value={
          current?.profile === null
            ? [
                {
                  key: "profile",
                  operation: "read",
                  name: "ProfileReadError",
                  retry() {
                    retry((n) => n + 1);
                    return true;
                  },
                },
              ]
            : []
        }
      >
        <PortraitContext.Provider
          value={
            status === "authenticated"
              ? (current?.profile?.values.portrait ?? DEFAULT_PORTRAIT_ID)
              : undefined
          }
        >
          <LocalImages
            owner={
              status === "guest"
                ? "guest"
                : current?.profile && accountId
                  ? "account/" + accountId
                  : undefined
            }
          >
            <AiDiagnosticsAccess.Provider
              value={status === "authenticated" && session.account?.role === "admin"}
            >
              {children}
            </AiDiagnosticsAccess.Provider>
          </LocalImages>
        </PortraitContext.Provider>
      </IssueContext.Provider>
    </ProfileContext.Provider>
  );
}
