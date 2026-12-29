import type { ApiAccountMatchCapacity } from "@netgrid/shared";
import type { Dispatch, SetStateAction } from "react";
import type { useTranslations } from "use-intl/react";
import type { ConfirmationDialogRequest } from "../app-shell/ConfirmationDialog";
import { listSealed } from "../match-start/sealed-client";

type Translate = ReturnType<typeof useTranslations<"MatchInterruption">>;

async function storageBlock(
  matchId: string,
  capacity: ApiAccountMatchCapacity | undefined,
  t: Translate,
) {
  if (!capacity) return t("saveCheckFailed");
  const { storedAi, storedEncounters } = capacity;
  if (storedAi.used >= storedAi.limit)
    return t("saveSoloFull", { count: storedAi.used, limit: storedAi.limit });
  if (storedEncounters && storedEncounters.used >= storedEncounters.limit) {
    // An active Sealed game already occupies its shared slot, even outside a series.
    const { sessions } = await listSealed();
    if (!sessions.some((session) => session.matchId === matchId))
      return t("saveSharedFull", {
        count: storedEncounters.used,
        limit: storedEncounters.limit,
      });
  }
  return null;
}

export async function openSoloSaveDialog({
  matchId,
  refreshCapacity,
  setDialog,
  t,
  onConfirm,
}: {
  matchId: string;
  refreshCapacity: () => Promise<ApiAccountMatchCapacity | undefined>;
  setDialog: Dispatch<SetStateAction<ConfirmationDialogRequest | null>>;
  t: Translate;
  onConfirm: ConfirmationDialogRequest["onConfirm"];
}) {
  const pending: ConfirmationDialogRequest = {
    title: t("saveConscious"),
    message: t("saveChecking"),
    confirmLabel: t("saveConscious"),
    confirmDisabled: true,
    onConfirm,
  };
  setDialog(pending);
  let blocked: string | null;
  try {
    blocked = await storageBlock(matchId, await refreshCapacity(), t);
  } catch {
    blocked = t("saveCheckFailed");
  }
  // Closing or replacing the dialog invalidates this particular check.
  setDialog((current) =>
    current === pending
      ? {
          ...pending,
          message: blocked ?? t("saveConsciousConfirm"),
          confirmDisabled: blocked !== null,
        }
      : current,
  );
}
