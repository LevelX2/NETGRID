"use client";

import { createContext, useEffect } from "react";
import { AccountClientError, restoreAccountSession } from "./account-client";

export const AccountRequired = createContext(false);
const channelName = "netgrid-account-ended";

export function returnToLogin() {
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel(channelName);
    channel.postMessage("logout");
    channel.close();
  }
  window.location.replace("/");
}

export function PrivateAccess({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    let active = true;
    let pending = false;
    let sessionId: string | undefined;
    const reload = () => window.location.replace("/");
    const check = async () => {
      if (pending) return;
      pending = true;
      try {
        const { session } = await restoreAccountSession();
        if (!active) return;
        if (sessionId && sessionId !== session.sessionId) reload();
        sessionId = session.sessionId;
      } catch (error) {
        if (!active) return;
        if (error instanceof AccountClientError && error.status === 401)
          reload();
        else console.error("account_session_check_unavailable");
      } finally {
        pending = false;
      }
    };
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel(channelName)
        : null;
    channel?.addEventListener("message", reload);
    window.addEventListener("pageshow", check);
    window.addEventListener("focus", check);
    const interval = window.setInterval(check, 15000);
    void check();
    return () => {
      active = false;
      channel?.close();
      window.removeEventListener("pageshow", check);
      window.removeEventListener("focus", check);
      window.clearInterval(interval);
    };
  }, []);
  return (
    <AccountRequired.Provider value={true}>{children}</AccountRequired.Provider>
  );
}
