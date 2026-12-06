/** Expand coin images to their accessible names for semantic chronicle assertions. */
export function accessibleCreditMarkup(html: string): string {
  return html
    .replace(
      /<span[^>]*role="img"[^>]*aria-label="([^"]*)"[^>]*data-credit-amount="[^"]*"[^>]*><svg[\s\S]*?<\/svg><\/span>/g,
      "$1",
    )
    .replace(/<span aria-hidden="true">[^<]*<\/span>/g, "");
}
