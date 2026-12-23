/**
 * An accessed agenda that is installed as a program has no choice before its
 * memory cleanup. The Engine names this route in place of the interrupted
 * choice, so it is no choice source.
 */
export function parseAccessProgramInstallRoute(
  route: string,
): { cardId: string; memoryCost: number } | undefined {
  const match =
    /^access\.agenda_install_as_runner_program:([^:]+):([0-9]+)$/.exec(route);
  return match
    ? { cardId: match[1]!, memoryCost: Number(match[2]) }
    : undefined;
}
