// Measure complete card text against the shared frame geometry.
export async function layoutCardFaces(page, cards) {
  return page.evaluate((cards) => {
    const ctx = document.createElement("canvas").getContext("2d");
    const width = (text, font, size, bold = false) => {
      ctx.font = `${bold ? "bold " : ""}${size}px ${font}`;
      return ctx.measureText(text).width;
    };
    return Object.fromEntries(
      cards.map((card) => {
        const g = card.geometry;
        let titleFont = g.title.max;
        while (
          width(card.title, 'Impact, "Arial Black", sans-serif', titleFont) >
            g.title.width &&
          titleFont > g.title.min
        )
          titleFont -= 0.5;
        if (
          width(card.title, 'Impact, "Arial Black", sans-serif', titleFont) >
          g.title.width
        )
          throw Error(`Title does not fit: ${card.id}`);
        let typeFont = g.type.max;
        while (
          width(
            card.typeLabel,
            card.family === "ice" ? "Georgia" : "Arial",
            typeFont,
            true,
          ) > g.type.width &&
          typeFont > 18
        )
          typeFont -= 0.5;
        if (
          width(
            card.typeLabel,
            card.family === "ice" ? "Georgia" : "Arial",
            typeFont,
            true,
          ) > g.type.width
        )
          throw Error(`Type does not fit: ${card.id}`);
        const availableWidth = (y, font) => {
          let right = g.rules.x + g.rules.width;
          const top = y - font * 0.84,
            bottom = y + font * 0.24;
          for (const cut of g.rules.exclusions) {
            if (
              cut.shape === "rectangle" &&
              bottom >= cut.top &&
              top <= cut.bottom
            )
              right = Math.min(right, cut.left);
            if (cut.shape === "circle") {
              const radius = cut.radius + cut.padding,
                dy =
                  cut.cy < top
                    ? top - cut.cy
                    : cut.cy > bottom
                      ? cut.cy - bottom
                      : 0;
              if (dy < radius)
                right = Math.min(
                  right,
                  cut.cx - Math.sqrt(radius * radius - dy * dy),
                );
            }
          }
          return right - g.rules.x;
        };
        const wrap = (font) => {
          const lines = [];
          let y = g.rules.y,
            wordOverflow = false;
          const lineWidth = () => availableWidth(y, font);
          const size = font * 0.92;
          const itemWidth = (item) =>
            item.kind === "text"
              ? width(item.text, "Arial", font)
              : item.symbol === "action"
                ? ((item.amount * 78) / 64) * size
                : item.symbol === "trash"
                  ? size
                  : (item.amount > 1
                      ? String(item.amount).length * 0.78 * 0.58 +
                        0.42 +
                        0.92 +
                        0.08
                      : 1.02) * size;
          const groupWidth = (group) =>
              group.items.reduce((n, item) => n + itemWidth(item), 0),
            space = width(" ", "Arial", font);
          for (let p = 0; p < card.ruleGroups.length; p++) {
            let line = [],
              used = 0;
            const finish = () => {
              let x = g.rules.x;
              const items = [];
              for (const [index, group] of line.entries()) {
                if (index) x += space;
                for (const item of group.items) {
                  const advance = itemWidth(item);
                  items.push({ ...item, x, y, size, width: advance });
                  x += advance;
                }
              }
              lines.push({
                text: line.map((group) => group.raw).join(" "),
                y,
                items,
                width: used,
                availableWidth: lineWidth(),
              });
              y += font * 1.23;
              line = [];
              used = 0;
            };
            for (const group of card.ruleGroups[p]) {
              const advance = groupWidth(group);
              if (line.length && used + space + advance > lineWidth()) finish();
              if (advance > lineWidth()) wordOverflow = true;
              used += (line.length ? space : 0) + advance;
              line.push(group);
            }
            if (line.length) finish();
            if (p < card.ruleGroups.length - 1) y += font * 0.46;
          }
          return {
            lines,
            bottom: (lines.at(-1)?.y ?? g.rules.y) + font * 0.24,
            wordOverflow,
          };
        };
        let ruleFont = g.rules.max,
          measured = wrap(ruleFont);
        // An explicit compact STUDY setting retains all canonical text. It never
        // claims original-size readability; below-profile sizes are reported.
        while (
          (measured.bottom > g.rules.bottom || measured.wordOverflow) &&
          ruleFont > 12
        ) {
          ruleFont -= 0.5;
          measured = wrap(ruleFont);
        }
        if (measured.bottom > g.rules.bottom || measured.wordOverflow)
          throw Error(
            `Complete rules do not fit even the compact study: ${card.id}`,
          );
        if (
          measured.lines
            .map((line) => line.text)
            .join(" ")
            .replace(/\s+/g, "") !== card.rulesText.replace(/\s+/g, "")
        )
          throw Error(`Canonical rules changed during typesetting: ${card.id}`);
        let reminder = null;
        if (card.unique) {
          const texts = {
            de: "Einzigartig: Du darfst nur ein Exemplar dieser Karte gleichzeitig installiert haben.",
            en: "Unique: You may have only one copy of this card installed at a time.",
          };
          if (!Object.hasOwn(texts, card.locale))
            throw Error(`Missing unique reminder locale: ${card.id}`);
          const font = Math.min(18, ruleFont - 4),
            lineHeight = font * 1.25;
          // The optional reminder uses only free space. It never changes the
          // complete canonical rules, their font size or their line breaks.
          for (let count = 1; font >= 16 && count <= 3; count++) {
            const firstY =
              g.rules.bottom - font * 0.24 - (count - 1) * lineHeight;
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
                y,
                width: width(text, "Arial", font),
                availableWidth: limit,
              });
            }
            if (!words.length) {
              reminder = {
                kind: "unique",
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
            typeFont,
            ruleFont,
            lines: measured.lines,
            bottom: measured.bottom,
            limit: g.rules.bottom,
            belowProfileMinimum: ruleFont < g.rules.min,
            printedFontPt: ((ruleFont / (756 / 63)) * 72) / 25.4,
            reminder,
          },
        ];
      }),
    );
  }, cards);
}
