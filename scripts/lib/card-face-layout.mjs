// Measure complete card text against the shared frame geometry.
export async function layoutCardFaces(page, cards, { titlesOnly = false } = {}) {
  return page.evaluate(({ cards, titlesOnly }) => {
    const ctx = document.createElement("canvas").getContext("2d");
    const width = (text, font, size, bold = false, italic = false, inkBounds = false) => {
      ctx.font = `${italic ? "italic " : ""}${bold ? "bold " : ""}${size}px ${font}`;
      const metrics = ctx.measureText(text);
      // On the French overlay the final glyph may extend past its advance.
      return (titlesOnly || inkBounds ? Math.max(metrics.width, metrics.actualBoundingBoxRight) : metrics.width) + (inkBounds ? Math.max(0, metrics.actualBoundingBoxLeft) : 0);
    };
    return Object.fromEntries(
      cards.map((card) => {
        const g = card.geometry;
        const paragraphs = card.rulesText.split(/\n\s*\n/u);
        const lastParagraph = paragraphs.at(-1);
        const regionNote = card.ruleNote?.kind === "region";
        if (
          card.ruleNote &&
          (!regionNote || card.ruleNote.text !== lastParagraph || paragraphs.length < 2)
        )
          throw Error(`Invalid rule note binding: ${card.id}`);
        const printedReminder =
          regionNote || (lastParagraph?.startsWith("(") && lastParagraph.endsWith(")"))
            ? lastParagraph
            : null;
        const ruleGroups = printedReminder
          ? card.ruleGroups.slice(0, -1)
          : card.ruleGroups;
        let titleFont = g.title.max;
        while (
          width(card.title, 'Impact, "Arial Black", sans-serif', titleFont) >
            g.title.width &&
          titleFont > g.title.min
        )
          titleFont -= 0.5;
        const titleWidth = width(
          card.title,
          'Impact, "Arial Black", sans-serif',
          titleFont,
        );
        const titleFitWidth = titleWidth > g.title.width ? g.title.width : null;
        if (titleFitWidth !== null && titleFitWidth / titleWidth < 0.9) {
          if (titlesOnly) {
            // Same two-line field as the studio. The prep frame has a bevel on the left.
            const inset = card.family === "prep" ? 19 : 0;
            const options = [];
            for (const match of card.title.matchAll(/ /gu)) {
              const lines = [card.title.slice(0, match.index), card.title.slice(match.index + 1)];
              const longest = Math.max(...lines.map((line) => width(line, "Impact", titleFont)));
              if (longest <= g.title.width - inset) options.push({ lines, longest });
            }
            options.sort((a, b) => a.longest - b.longest);
            if (options.length) return [card.id, { titleFont, lines: options[0].lines, inset }];
          }
          throw Error(`Title does not fit: ${card.id}`);
        }
        if (titlesOnly) {
          // SVG textLength scales the advance, not the visible glyph bounds.
          const fit = titleFitWidth === null
            ? null
            : titleFitWidth * ctx.measureText(card.title).width / titleWidth;
          return [card.id, { titleFont, titleFitWidth: fit }];
        }
        let typeFont = g.type.max;
        const typeWidth = (font) =>
          width(card.typeLabel, g.type.fontFamily, font, true) +
          (Array.from(card.typeLabel).length - 1) * g.type.letterSpacing;
        while (typeWidth(typeFont) > g.type.width && typeFont > 18)
          typeFont -= 0.5;
        if (typeWidth(typeFont) > g.type.width)
          throw Error(`Type does not fit: ${card.id}`);
        const availableBounds = (y, font) => {
          let left = g.rules.x,
            right = g.rules.x + g.rules.width;
          const top = y - font * 0.84,
            bottom = y + font * 0.24;
          for (const cut of g.rules.exclusions) {
            if (
              cut.shape === "rectangle" &&
              bottom >= cut.top &&
              top <= cut.bottom
            ) {
              if (cut.edge === "left") left = Math.max(left, cut.right);
              else right = Math.min(right, cut.left);
            }
            if (cut.shape === "circle") {
              const radius = cut.radius + cut.padding,
                dy =
                  cut.cy < top
                    ? top - cut.cy
                    : cut.cy > bottom
                      ? cut.cy - bottom
                      : 0;
              if (dy < radius) {
                const reach = Math.sqrt(radius * radius - dy * dy);
                if (cut.edge === "left") left = Math.max(left, cut.cx + reach);
                else right = Math.min(right, cut.cx - reach);
              }
            }
          }
          return { left, right };
        };
        const availableWidth = (y, font) => {
          const { left, right } = availableBounds(y, font);
          return right - left;
        };
        const wrap = (font) => {
          const lines = [];
          const ascent = (size) => {
            ctx.font = `${size}px ${g.rules.fontFamily}`;
            return ctx.measureText("Ag").fontBoundingBoxAscent;
          };
          // Keep the text's top edge close to its type heading at every size.
          let y = g.rules.y - ascent(g.rules.max) + ascent(font),
            wordOverflow = false;
          let hanging = 0,
            lineIndent = 0;
          const lineWidth = () => availableWidth(y, font) - lineIndent;
          const size = font * (g.rules.symbolScale ?? 0.92);
          const itemWidth = (item) =>
            item.kind === "text"
              ? width(item.text, g.rules.fontFamily, font, item.bold, false, card.locale === "fr" && card.frenchTypography === true)
              : item.symbol === "action"
                ? ((item.amount * 78) / 64) * size
                : ["trash", "subroutine", "gridmark"].includes(item.symbol)
                  ? size
                  : (() => {
                      throw Error(
                        `Unknown printed rule symbol: ${item.symbol}`,
                      );
                    })();
          const groupWidth = (group) =>
              group.items.reduce((n, item) => n + itemWidth(item), 0),
            space = width(" ", g.rules.fontFamily, font);
          for (let p = 0; p < ruleGroups.length; p++) {
            hanging = 0;
            lineIndent = 0;
            let line = [],
              used = 0;
            const finish = () => {
              const left = availableBounds(y, font).left + lineIndent;
              let x = left;
              const items = [];
              for (const [index, group] of line.entries()) {
                if (index) x += space;
                for (const item of group.items) {
                  const advance = itemWidth(item);
                  const inkOffset = item.kind === "text" && card.locale === "fr" && card.frenchTypography === true ? (() => { ctx.font = (item.bold ? "bold " : "") + font + "px " + g.rules.fontFamily; return Math.max(0, ctx.measureText(item.text).actualBoundingBoxLeft); })() : 0;
                  items.push({ ...item, x: x + inkOffset, y, size, width: advance });
                  x += advance;
                }
              }
              lines.push({
                text: line.map((group) => group.raw).join(" "),
                y,
                left,
                items,
                width: used,
                availableWidth: lineWidth(),
              });
              y += font * g.rules.lineHeight;
              lineIndent = hanging;
              line = [];
              used = 0;
            };
            for (const [index, group] of ruleGroups[p].entries()) {
              const marker = group.items.find(
                (item) => item.symbol === "subroutine" && !item.reference,
              );
              if (
                line.length &&
                (group.leadingWhitespace.includes("\n") ||
                  group.items.some(
                    (item) => item.symbol === "subroutine" && !item.reference,
                  ))
              )
                finish();
              if (marker) {
                lineIndent = 0;
                hanging = itemWidth(marker) + space;
              }
              const advance = groupWidth(group);
              // French punctuation and guillemets keep their neighbour. Explicit
              // source line breaks still take precedence over a wrapping hint.
              let required = advance;
              if (card.locale === "fr") {
                const words = ruleGroups[p];
                const compoundEnd = card.frenchTypography
                  && (/^portes?$/iu.test(group.raw) && /^de$/iu.test(words[index+1]?.raw ?? "") && /^code[.,;:]?$/iu.test(words[index+2]?.raw ?? "")
                    || /^mises?$/iu.test(group.raw) && /^à$/iu.test(words[index+1]?.raw ?? "") && /^niveau[.,;:]?$/iu.test(words[index+2]?.raw ?? ""))
                  ? index + 2 : index;
                for (let i = index + 1; i < words.length; i++) {
                  const next = ruleGroups[p][i];
                  if (
                    next.leadingWhitespace.includes("\n") ||
                    (i > compoundEnd && !(card.frenchTypography ? /^[!?»;:][.,]?$/u : /^[!?»][.,]?$/u).test(next.raw)
                      && !(card.frenchTypography && i === index + 1 && (
                        /«$/u.test(group.raw)
                        || (/^(?:\d+|X)$/u.test(group.raw) && /^(?:dégâts?|tags?|pions?|cartes?|actions?)[.!?,]?$/iu.test(next.raw))
                        || (/^(?:payez|payer|coûte|de|à)$/iu.test(group.raw) && next.items[0]?.symbol === "gridmark")
                      )))
                  ) break;
                  required += space + groupWidth(next);
                }
              }
              if (line.length && used + space + required > lineWidth()) finish();
              if (advance > lineWidth()) wordOverflow = true;
              used += (line.length ? space : 0) + advance;
              line.push(group);
            }
            if (line.length) finish();
            if (p < ruleGroups.length - 1) {
              const startsSubroutine = (groups) =>
                groups[0]?.items[0]?.symbol === "subroutine" &&
                !groups[0].items[0].reference;
              if (
                !startsSubroutine(ruleGroups[p]) ||
                !startsSubroutine(ruleGroups[p + 1])
              )
                y += font * g.rules.paragraphGap;
            }
          }
          return {
            lines,
            bottom: (lines.at(-1)?.y ?? g.rules.y) + font * 0.24,
            wordOverflow,
          };
        };
        const fitPrintedReminder = (mainFont, mainBottom) => {
          if (!printedReminder) return null;
          const font = Math.min(26, mainFont * 0.76);
          const fontFamily = regionNote
            ? 'Georgia, "Times New Roman", serif'
            : g.rules.fontFamily;
          const italic = !regionNote;
          const lineHeight = font * 1.23;
          for (let count = 1; count <= 5; count++) {
            const firstY = regionNote
              ? mainBottom + 18 + font * 0.84
              : g.rules.bottom - font * 0.24 - (count - 1) * lineHeight;
            if (!regionNote && firstY - font * 0.84 < mainBottom + 18) continue;
            const words = [...card.ruleGroups.at(-1)],
              lines = [];
            const space = width(" ", fontFamily, font, false, italic);
            const itemWidth = (item) =>
              width(item.raw, fontFamily, font, item.bold, italic);
            for (let index = 0; index < count && words.length; index++) {
              const y = firstY + index * lineHeight;
              const { left, right } = availableBounds(y, font);
              let text = "",
                used = 0;
              const items = [];
              while (words.length) {
                const word = words[0];
                if (text && word.forceLineBefore) break;
                const advance = word.items.reduce((sum, item) => sum + itemWidth(item), 0);
                const gap = text ? space : 0;
                if (used + gap + advance > right - left) break;
                let x = left + used + gap;
                for (const item of word.items) {
                  items.push({ text: item.raw, x, ...(item.bold ? { bold: true } : {}) });
                  x += itemWidth(item);
                }
                text = text ? `${text} ${word.raw}` : word.raw;
                used += gap + advance;
                words.shift();
              }
              if (!text) break;
              lines.push({
                text,
                x: left,
                y,
                width: used,
                availableWidth: right - left,
                items,
              });
            }
            if (!words.length && lines.at(-1).y + font * 0.24 <= g.rules.bottom)
              return {
                kind: regionNote ? "region" : "printed",
                font,
                fontFamily,
                italic,
                lines,
                bottom: lines.at(-1).y + font * 0.24,
              };
          }
          return null;
        };
        const fitFlavor = (ruleFont, measured, printed) => {
          if (card.flavorText === undefined || (printedReminder && !printed)) return null;
          if (typeof card.flavorText !== "string" || !card.flavorText.trim())
            throw Error(`Invalid flavor text: ${card.id}`);
          const font = Math.min(26, ruleFont * 0.76);
          const fontFamily = 'Georgia, "Times New Roman", serif';
          const lineHeight = font * 1.23;
          const mainBottom = regionNote ? printed.bottom : measured.bottom;
          const limit = printed && !regionNote
            ? printed.lines[0].y - printed.font * 0.84 - 18
            : g.rules.bottom;
          for (let count = 1; ; count++) {
            const firstY = limit - font * 0.24 - (count - 1) * lineHeight;
            if (firstY - font * 0.84 < mainBottom + 18) break;
            const words = card.flavorText.trim().match(
              card.locale === "fr" ? /\S+(?: »)?|\n/gu : /\S+|\n/gu,
            );
            const lines = [];
            for (let index = 0; index < count && words.length; index++) {
              const y = firstY + index * lineHeight;
              const { left, right } = availableBounds(y, font);
              let text = "";
              while (words.length) {
                if (words[0] === "\n") {
                  words.shift();
                  break;
                }
                const next = text ? `${text} ${words[0]}` : words[0];
                if (width(next, fontFamily, font, false, true) > right - left)
                  break;
                text = next;
                words.shift();
              }
              if (!text) break;
              lines.push({
                text,
                x: left,
                y,
                width: width(text, fontFamily, font, false, true),
                availableWidth: right - left,
              });
            }
            if (!words.length) {
              return {
                font,
                fontFamily,
                lines,
                bottom: lines.at(-1).y + font * 0.24,
              };
            }
          }
          return null;
        };
        let ruleFont = g.rules.max,
          measured = wrap(ruleFont),
          printed = fitPrintedReminder(ruleFont, measured.bottom),
          flavor = fitFlavor(ruleFont, measured, printed);
        // An explicit compact STUDY setting retains all canonical text. It never
        // claims original-size readability; below-profile sizes are reported.
        while (
          !g.rules.fixedSize &&
          (measured.bottom > g.rules.bottom ||
            measured.wordOverflow ||
            (printedReminder && !printed) ||
            (card.fitPrintedFlavor && card.flavorText !== undefined && !flavor)) &&
          ruleFont > 12
        ) {
          ruleFont -= 0.5;
          measured = wrap(ruleFont);
          printed = fitPrintedReminder(ruleFont, measured.bottom);
          flavor = fitFlavor(ruleFont, measured, printed);
        }
        if (
          measured.bottom > g.rules.bottom ||
          measured.wordOverflow ||
          (printedReminder && !printed)
        )
          throw Error(
            g.rules.fixedSize
              ? `Complete rules do not fit the fixed-size profile: ${card.id}`
              : `Complete rules do not fit even the compact study: ${card.id}`,
          );
        if (
          [
            ...measured.lines.map((line) => line.text),
            ...(printedReminder ? [printedReminder] : []),
          ]
            .join(" ")
            .replace(/\s+/g, "") !== card.rulesText.replace(/\s+/g, "")
        )
          throw Error(`Canonical rules changed during typesetting: ${card.id}`);
        if (card.flavorText !== undefined && !flavor)
          throw Error(`Complete flavor text does not fit: ${card.id}`);
        let reminder = printed;
        if (card.unique && !printedReminder) {
          const texts = {
            de: "Einzigartig: Du darfst nur ein Exemplar dieser Karte gleichzeitig installiert haben.",
            en: "Unique: You may have only one copy of this card installed at a time.",
            fr: "Unique : Vous ne pouvez avoir qu’un seul exemplaire de cette carte installé à la fois.",
          };
          if (!Object.hasOwn(texts, card.locale))
            throw Error(`Missing unique reminder locale: ${card.id}`);
          const font = Math.min(18, ruleFont - 4),
            lineHeight = font * 1.25;
          // The optional reminder uses only free space. It never changes the
          // complete canonical rules, their font size or their line breaks.
          const reminderBottom = flavor
            ? flavor.lines[0].y - flavor.font * 0.84 - 18
            : g.rules.bottom;
          for (let count = 1; font >= 16 && count <= 3; count++) {
            const firstY =
              reminderBottom - font * 0.24 - (count - 1) * lineHeight;
            if (firstY - font * 0.84 < measured.bottom + 18) continue;
            const words = texts[card.locale].split(" "),
              lines = [];
            for (let index = 0; index < count && words.length; index++) {
              const y = firstY + index * lineHeight,
                limit = availableWidth(y, font);
              let text = "";
              while (words.length) {
                const next = text ? `${text} ${words[0]}` : words[0];
                if (width(next, "Arial", font) > limit) break;
                text = next;
                words.shift();
              }
              if (!text) break;
              lines.push({
                text,
                x: availableBounds(y, font).left,
                y,
                width: width(text, "Arial", font),
                availableWidth: limit,
              });
            }
            if (!words.length) {
              reminder = {
                kind: "unique",
                fontFamily: "Arial,sans-serif",
                italic: false,
                font,
                lines,
                bottom: lines.at(-1).y + font * 0.24,
              };
              break;
            }
          }
        }
        return [
          card.id,
          {
            titleFont,
            ...(titleFitWidth !== null ? { titleFitWidth } : {}),
            typeFont,
            ruleFont,
            lines: measured.lines,
            bottom: measured.bottom,
            limit: g.rules.bottom,
            belowProfileMinimum: ruleFont < g.rules.min,
            printedFontPt: ((ruleFont / (756 / 63)) * 72) / 25.4,
            reminder,
            flavor,
          },
        ];
      }),
    );
  }, { cards, titlesOnly });
}
