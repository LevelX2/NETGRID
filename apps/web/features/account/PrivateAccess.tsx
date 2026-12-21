"use client";

import { createContext, useEffect, useState } from "react";
import { UpdateDeadline, UpdateNotice } from "./ServerUpdate";
import {
  AccountClientError,
  restoreAccountSession,
  loadAccountAccessPolicy,
} from "./account-client";

export const AccountRequired = createContext(false);
export const WaitingRoomContext = createContext<
  ((waiting: boolean) => void) | null
>(null);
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
  const [deadline, setDeadline] = useState<number | null>(null);
  const [updates, setUpdates] = useState(false);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    let active = true;
    let pending = false;
    let checkedPolicy = false;
    let sessionId: string | undefined;
    const reload = () => window.location.replace("/");
    const check = async (refreshPolicy = false) => {
      if (pending) return;
      pending = true;
      try {
        const { session } = await restoreAccountSession();
        if (!active) return;
        if (sessionId && sessionId !== session.sessionId) {
          reload();
          return;
        }
        sessionId = session.sessionId;
        if (!checkedPolicy || refreshPolicy) {
          const policy = await loadAccountAccessPolicy();
          if (!active) return;
          const enabled = policy.webUpdatesEnabled === true;
          if (!enabled) setDeadline(null);
          setUpdates(enabled);
          checkedPolicy = true;
        }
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
    const refresh = () => void check(true);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    const interval = window.setInterval(() => void check(), 15000);
    void check();
    return () => {
      active = false;
      channel?.close();
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
      window.clearInterval(interval);
    };
  }, []);
  return (
    <AccountRequired.Provider value={true}>
      {updates && <UpdateNotice onDeadline={setDeadline} waiting={waiting} />}
      <UpdateDeadline.Provider value={deadline}>
        <WaitingRoomContext.Provider value={setWaiting}>
          {children}
        </WaitingRoomContext.Provider>
      </UpdateDeadline.Provider>
    </AccountRequired.Provider>
  );
}
