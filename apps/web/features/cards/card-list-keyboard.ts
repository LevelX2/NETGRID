import type { KeyboardEvent } from "react";

export function handleCardListKeyDown(
  event: KeyboardEvent<HTMLElement>,
  itemSelector: string,
) {
  if (
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    !["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)
  )
    return;

  const items = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(itemSelector),
  );
  const index = items.findIndex((item) => item === event.target);
  // Inputs and quantity buttons inside a card retain their own key handling.
  if (index < 0) return;

  const nextIndex =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? items.length - 1
        : Math.max(
            0,
            Math.min(
              items.length - 1,
              index + (event.key === "ArrowDown" ? 1 : -1),
            ),
          );
  event.preventDefault();
  const nextItem = items[nextIndex]!;
  nextItem.focus({ preventScroll: true });
  nextItem.scrollIntoView({ block: "nearest", inline: "nearest" });
  nextItem.click();
}
