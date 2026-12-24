"use client";

import { useCallback, useEffect, useState } from "react";

import type { MatchNotice } from "./match-notice";

export const TRANSIENT_NOTICE_MS = 8_000;

/**
 * Owns the shared notice line. Errors and status messages stay until they are
 * replaced. Confirmations and the generic entry-request error expire on their
 * own and can be closed.
 */
export function useMatchNotice(
  noticeArea: string,
  genericInvalidRequest: string,
) {
  const [matchNotice, setMatchNotice] = useState<MatchNotice>({ text: "" });
  const { ephemeralArea } = matchNotice;
  const outsideArea =
    ephemeralArea !== undefined && ephemeralArea !== noticeArea;
  const transientNotice =
    ephemeralArea !== undefined || matchNotice.confirmation === true;
  const setNotice = useCallback(
    (text: string) => {
      // Limit this to the generic entry-request feedback. Do not blanket-hide
      // form errors, security notices or live-game protocol errors.
      setMatchNotice(
        text === genericInvalidRequest && noticeArea.startsWith("entry:")
          ? { text, ephemeralArea: noticeArea }
          : { text },
      );
    },
    [genericInvalidRequest, noticeArea],
  );
  const confirmNotice = useCallback(
    (text: string) => setMatchNotice({ text, confirmation: true }),
    [],
  );
  const dismissNotice = useCallback(() => setMatchNotice({ text: "" }), []);
  useEffect(() => {
    if (!transientNotice) return;
    const dismiss = () =>
      setMatchNotice((current) =>
        current === matchNotice ? { text: "" } : current,
      );
    if (outsideArea) {
      dismiss();
      return;
    }
    const timer = window.setTimeout(dismiss, TRANSIENT_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [matchNotice, outsideArea, transientNotice]);

  return {
    notice: outsideArea ? "" : matchNotice.text,
    transientNotice,
    setMatchNotice,
    setNotice,
    confirmNotice,
    dismissNotice,
  };
}
