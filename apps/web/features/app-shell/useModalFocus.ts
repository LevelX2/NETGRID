"use client";

import { useEffect, useRef, type RefObject } from "react";

const dialogStacks = new WeakMap<Document, HTMLElement[]>();
const FOCUSABLE =
  'a[href],area[href],button,input:not([type="hidden"]),select,textarea,summary,[tabindex],[contenteditable="true"]';

function focusableElements(dialog: HTMLElement) {
  return [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) => {
      if (
        element.tabIndex < 0 ||
        element.matches(":disabled") ||
        element.closest('[hidden],[inert],[aria-hidden="true"]')
      )
        return false;
      for (
        let ancestor: HTMLElement | null = element;
        ancestor;
        ancestor = ancestor.parentElement
      ) {
        // Firefox can report layout boxes even for controls in collapsed details.
        const parent: HTMLElement | null = ancestor.parentElement;
        if (
          parent?.matches("details:not([open])") &&
          ancestor !== parent.querySelector(":scope > summary")
        )
          return false;
        const style =
          ancestor.ownerDocument.defaultView!.getComputedStyle(ancestor);
        if (
          style.display === "none" ||
          style.visibility === "hidden" ||
          style.visibility === "collapse"
        )
          return false;
        if (ancestor === dialog) break;
      }
      return true;
    },
  );
}

/** Custom overlay dialogs retain their existing stacking and popover layers. */
export function useModalFocus({
  dialogRef,
  initialFocusRef,
  onDismiss,
}: {
  dialogRef: RefObject<HTMLElement | null>;
  initialFocusRef: RefObject<HTMLElement | null>;
  // Required game decisions may omit this; Escape then cannot dismiss them.
  onDismiss?: () => void;
}) {
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const document = dialog.ownerDocument;
    const opener = document.activeElement;
    const stack = dialogStacks.get(document) ?? [];
    dialogStacks.set(document, stack);
    stack.push(dialog);
    const isTop = () => stack.at(-1) === dialog;
    const nativeDialogOwnsFocus = () =>
      Boolean(document.activeElement?.closest("dialog[open]"));
    const focusInitial = () =>
      (
        initialFocusRef.current ??
        focusableElements(dialog)[0] ??
        dialog
      ).focus();
    focusInitial();

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !isTop() ||
        event.defaultPrevented ||
        event.isComposing ||
        nativeDialogOwnsFocus()
      )
        return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) dismiss.current?.();
        return;
      }
      if (event.key !== "Tab") return;
      const elements = focusableElements(dialog);
      const first = elements[0];
      const last = elements.at(-1);
      const current = document.activeElement;
      if (!first || !last) {
        event.preventDefault();
        dialog.focus();
      } else if (
        event.shiftKey &&
        (current === first || current === dialog || !dialog.contains(current))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (current === last || current === dialog || !dialog.contains(current))
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      if (
        isTop() &&
        !nativeDialogOwnsFocus() &&
        event.target instanceof Node &&
        !dialog.contains(event.target)
      )
        focusInitial();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn);
      const wasTop = isTop();
      stack.splice(stack.indexOf(dialog), 1);
      if (wasTop && opener instanceof HTMLElement && opener.isConnected)
        opener.focus();
    };
  }, [dialogRef, initialFocusRef]);
}
