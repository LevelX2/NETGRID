"use client";

import { useEffect, useState } from "react";

type StartNotice = {
  matchId: string;
  text: string;
  preview: boolean;
};

export function useMatchStartNotice(
  matchId: string | undefined,
  logoVisible: boolean,
  detailsOpen: boolean,
) {
  const [start, setStart] = useState<StartNotice | null>(null);

  useEffect(() => {
    if (!start) return;
    if (start.matchId !== matchId) {
      setStart(null);
      return;
    }
    if (!start.preview) return;

    const endPreview = () =>
      setStart((current) =>
        current === start ? { ...start, preview: false } : current,
      );
    if (detailsOpen) {
      endPreview();
      return;
    }
    if (logoVisible) return;
    const timer = window.setTimeout(endPreview, 8000);
    return () => window.clearTimeout(timer);
  }, [start, matchId, logoVisible, detailsOpen]);

  return {
    onMatchStartNotice(matchId: string, text: string) {
      setStart({ matchId, text, preview: true });
    },
    startNotice:
      start &&
      start.matchId === matchId &&
      (detailsOpen || (start.preview && !logoVisible))
        ? start.text
        : "",
  };
}
