/** The accessed-agenda install's Engine-owned route has no preceding choice.
 * Native storage uses the physical card id; an actor view uses its public
 * current-access/installation reference. Both retain identical memory cost. */
const PREFIX = "access.agenda_install_as_runner_program";
export const ACCESSED_AGENDA_PROGRAM_INSTALL_ACTION_ID =
  "rt.current-access.current-access";

export function parseAccessProgramInstallRoute(
  route: string,
): { cardId: string; memoryCost: number } | undefined {
  const match =
    /^access\.agenda_install_as_runner_program:(installed-position-v2:[1-9]\d*|[^:]+):(0|[1-9]\d*)$/.exec(
      route,
    );
  if (!match) return undefined;
  const memoryCost = Number(match[2]);
  return Number.isSafeInteger(memoryCost)
    ? { cardId: match[1]!, memoryCost }
    : undefined;
}

export function formatAccessProgramInstallRoute(
  cardId: string,
  memoryCost: number,
): string {
  const route = `${PREFIX}:${cardId}:${memoryCost}`;
  const parsed = parseAccessProgramInstallRoute(route);
  if (parsed?.cardId !== cardId || parsed.memoryCost !== memoryCost)
    throw Error("access_program_install_route_invalid");
  return route;
}
