"use client";

import { useState, type SyntheticEvent } from "react";
import { PROFILE_SECTIONS_STORAGE_KEY } from "../../lib/storage-keys";
import { parsePreferenceObject } from "../settings/preference-storage";
import { usePersistentPreference } from "../settings/usePersistentPreference";

const sections = [
  "portrait",
  "account",
  "security",
  "administration",
] as const;
type Section = (typeof sections)[number];
type ProfileSections = { sessionId: string | null; open: Section[] };

export function useProfileSections(sessionId: string | undefined) {
  const { value, setValue, storageIssues } =
    usePersistentPreference<ProfileSections>({
      key: PROFILE_SECTIONS_STORAGE_KEY,
      defaultValue: { sessionId: null, open: [] },
      parse(raw) {
        const { sessionId, open } = parsePreferenceObject(raw);
        if (
          (sessionId !== null && typeof sessionId !== "string") ||
          !Array.isArray(open) ||
          !open.every((id) => id === "statistics" || sections.includes(id))
        )
          throw new TypeError("invalid_profile_sections");
        return { sessionId, open: open.filter((id) => id !== "statistics") };
      },
      serialize: JSON.stringify,
    });

  // The native controls remain interactive while a storage error is shown.
  const [unsaved, setUnsaved] = useState<ProfileSections>();
  const current = storageIssues.length && unsaved ? unsaved : value;
  const expanded = current.sessionId === sessionId ? current.open : [];

  function section(id: Section) {
    const open = expanded.includes(id);
    return {
      open,
      onToggle(event: SyntheticEvent<HTMLDetailsElement>) {
        const isOpen = event.currentTarget.open;
        // Restoring an open <details> also emits a native toggle event.
        if (!sessionId || isOpen === open) return;
        const next = {
          sessionId,
          open: isOpen
            ? [...expanded, id]
            : expanded.filter((item) => item !== id),
        };
        if (!setValue(next)) setUnsaved(next);
      },
    };
  }
  return { section, storageIssues };
}
