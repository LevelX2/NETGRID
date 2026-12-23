/** Display text only. Marker recognition never creates engine abilities. */
export function printedSubroutineTexts(rulesText: string): string[] {
  const texts: string[] = [];
  let active: number | undefined;
  let closingQuote: string | undefined;
  for (const line of rulesText.split(/\r?\n/)) {
    const markers: Array<{ start: number; end: number }> = [];
    for (let index = 0; index < line.length; index++) {
      const character = line[index]!;
      if (closingQuote) {
        if (character === closingQuote) closingQuote = undefined;
        continue;
      }
      const quote = (
        { '"': '"', "„": "“", "“": "”", "«": "»" } as Record<string, string>
      )[character];
      if (quote) {
        closingQuote = quote;
        continue;
      }
      const token = /^(?:\[Subroutine\]|->|→|\*)/.exec(line.slice(index))?.[0];
      if (!token) continue;
      const leading = !line.slice(0, index).trim();
      const inline =
        (token === "*" || token === "[Subroutine]") &&
        /\s/.test(line[index - 1] ?? "");
      if (leading || inline)
        markers.push({ start: index, end: index + token.length });
      index += token.length - 1;
    }
    if (markers.length) {
      markers.forEach((marker, index) => {
        texts.push(line.slice(marker.end, markers[index + 1]?.start).trim());
        active = texts.length - 1;
      });
    } else if (
      active !== undefined &&
      (/^\s*•/.test(line) || /^\s+\S/.test(line))
    ) {
      texts[active] += ` ${line.trim()}`;
    } else active = undefined;
  }
  return texts.map((text) => text.replace(/\s+/g, " ").trim());
}
