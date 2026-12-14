export function readLocalStorage(key: string): string | null {
  return window.localStorage.getItem(key);
}

export function removeLocalStorageKey(key: string): void {
  window.localStorage.removeItem(key);
}
