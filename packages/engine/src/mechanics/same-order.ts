export function sameOrder(left: readonly string[], right: readonly string[]) {
  return (
    Array.isArray(left) &&
    Array.isArray(right) &&
    left.length === right.length &&
    left.every((id, i) => id === right[i])
  );
}
