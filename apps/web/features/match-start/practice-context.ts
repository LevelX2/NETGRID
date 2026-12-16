/** Only the waiting match ID belongs in the URL. Each tab owns its credentials. */
export function practiceLobbyId(search: string): string | null {
  const params = new URLSearchParams(search);
  const id = params.get("practiceFor");
  if (!id || !/^match_[A-Za-z0-9_-]{1,100}$/.test(id) || params.has("matchId"))
    return null;
  return id;
}
export function currentPracticeLobby() {
  return typeof window === "undefined"
    ? null
    : practiceLobbyId(window.location?.search ?? "");
}
