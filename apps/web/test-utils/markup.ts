import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";

type Node = DefaultTreeAdapterTypes.ChildNode;
type Element = DefaultTreeAdapterTypes.Element;

function element(node: Node): node is Element {
  return "tagName" in node;
}

function attribute(node: Element, name: string): string | undefined {
  return node.attrs.find((attr) => attr.name === name)?.value;
}

function textRuns(nodes: Node[], exposeCredits: boolean): string[] {
  return nodes.flatMap((node) => {
    if ("value" in node) return [node.value];
    if (!element(node)) return [];
    if (node.tagName === "style" || node.tagName === "script") return [];
    if (exposeCredits && node.tagName === "span") {
      if (node.attrs.length === 1 && attribute(node, "aria-hidden") === "true")
        return [];
      if (
        attribute(node, "role") === "img" &&
        attribute(node, "data-credit-amount") !== undefined
      ) {
        const label = attribute(node, "aria-label");
        if (label !== undefined) return [label];
      }
    }
    return textRuns(node.childNodes, exposeCredits);
  });
}

/** Read the rendered fragment as text. Character references are decoded by
 * the parser exactly once; their decoded contents are never parsed again. */
export function markupText(html: string): string {
  return textRuns(parseFragment(html).childNodes, false).join("");
}

/** Join independently rendered text runs for wording spread over UI chunks. */
export function spacedMarkupText(html: string): string {
  return textRuns(parseFragment(html).childNodes, false)
    .join(" ")
    .replace(/\s+/gu, " ")
    .trim();
}

/** Use the accessible credit icon label, not its aria-hidden duplicate. */
export function accessibleCreditText(html: string): string {
  return textRuns(parseFragment(html).childNodes, true).join("");
}

function matchingElements(nodes: Node[], tag: string): Element[] {
  return nodes.flatMap((node) =>
    !element(node)
      ? []
      : [
          ...(node.tagName === tag ? [node] : []),
          ...matchingElements(node.childNodes, tag),
        ],
  );
}

/** Read named attributes as HTML, rather than decoding the entire markup. */
export function markupAttributes(
  html: string,
  tag: string,
  name: string,
): string[] {
  return matchingElements(parseFragment(html).childNodes, tag).flatMap(
    (node) => {
      const value = attribute(node, name);
      return value === undefined ? [] : [value];
    },
  );
}

/** Text of matching elements in document order, optionally narrowed by an attribute. */
export function markupElementTexts(
  html: string,
  tag: string,
  filter?: Readonly<{ name: string; value: string }>,
  exposeCredits = false,
): string[] {
  return matchingElements(parseFragment(html).childNodes, tag)
    .filter((node) => !filter || attribute(node, filter.name) === filter.value)
    .map((node) => textRuns(node.childNodes, exposeCredits).join(""));
}
