import { useSyncExternalStore } from "react";

const portraitQuery = "(max-width: 600px) and (orientation: portrait)";
function subscribe(onChange: () => void) {
  const media = window.matchMedia(portraitQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
export function usePhonePortrait() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(portraitQuery).matches,
    () => false,
  );
}
