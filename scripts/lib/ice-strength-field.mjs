export const ICE_STRENGTH_FIELD = Object.freeze({
  cx: 116,
  cy: 946,
  radius: 64,
  innerRadius: 53,
  fontSize: 64,
  rotation: 90,
  numberOffset: 23,
  exclusionRadius: 68,
  padding: 12,
});

export function iceStrengthFieldSvg(value, id) {
  if (
    !(Number.isSafeInteger(value) && value >= 0) &&
    !["#", "X"].includes(value)
  )
    throw Error(`Invalid printed ICE strength: ${id}`);
  const b = ICE_STRENGTH_FIELD;
  return `<g data-card-field="ice-strength">
    <defs>
      <linearGradient id="${id}-ice-strength-steel" x2="1" y2="1"><stop stop-color="#d9e7ed"/><stop offset=".3" stop-color="#527c93"/><stop offset=".55" stop-color="#a9c5d5"/><stop offset="1" stop-color="#284e68"/></linearGradient>
      <clipPath id="${id}-ice-strength-clip"><circle cx="${b.cx}" cy="${b.cy}" r="${b.innerRadius}"/></clipPath>
    </defs>
    <circle cx="${b.cx}" cy="${b.cy}" r="${b.radius}" fill="url(#${id}-ice-strength-steel)" stroke="#21415a" stroke-width="3"/>
    <circle cx="${b.cx}" cy="${b.cy}" r="${b.innerRadius}" fill="#092338" stroke="#94bacc" stroke-width="2"/>
    <g clip-path="url(#${id}-ice-strength-clip)" fill="none" stroke="#4a819c" opacity=".65"><path d="M69 911h96M64 935h103M64 959h103M69 983h96M80 893v106M104 893v106M128 893v106M152 893v106"/></g>
    <text x="${b.cx}" y="${b.cy + b.numberOffset}" transform="rotate(${b.rotation} ${b.cx} ${b.cy})" text-anchor="middle" fill="#f5f5e8" font-family="Impact,Arial Narrow,Arial" font-size="${b.fontSize}">${value}</text>
  </g>`;
}
