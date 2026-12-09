export const CORP_OPENING_LAST_TURN_SERIAL = 4;

export function isCorpOpeningTurnSerial(
  turnSerial: number | undefined,
): turnSerial is number {
  return (
    Number.isSafeInteger(turnSerial) &&
    turnSerial !== undefined &&
    turnSerial >= 0 &&
    turnSerial <= CORP_OPENING_LAST_TURN_SERIAL
  );
}
