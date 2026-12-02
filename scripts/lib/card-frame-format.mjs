export const WIDTH = 756;
export const HEIGHT = 1056;

export const xml = (value) =>
  String(value).replace(
    /[&<>"']/gu,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[character],
  );

export function flavorTextSvg(flavor, color) {
  if (!flavor) return "";
  return `<g data-field="flavor" fill="${xml(color)}" font-family="${xml(flavor.fontFamily)}" font-size="${flavor.font}" font-style="italic">${flavor.lines.map((line) => `<text x="${line.x}" y="${line.y}">${xml(line.text)}</text>`).join("")}</g>`;
}
