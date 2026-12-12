import type { PlayerView } from "@netgrid/shared";

/** Only actual Engine receipts, never a forecast of an unbroken subroutine. */
export function currentRunBypassesIce(
  run: PlayerView["run"],
  iceId: string | undefined,
): boolean {
  return (
    iceId !== undefined &&
    run !== undefined &&
    (run.pendingAutoPassIceId === iceId ||
      run.nextApproachBypassIceIds?.includes(iceId) === true)
  );
}
