// Own asymmetric copper Operation frame. Shared by all sets and languages.
function definitions(id) {
  return `<defs>
    <linearGradient id="${id}-operation-copper" x1="0" y1="0" x2=".8" y2="1">
      <stop stop-color="#e4c28a"/><stop offset=".14" stop-color="#9e6235"/>
      <stop offset=".31" stop-color="#c99150"/><stop offset=".47" stop-color="#765033"/>
      <stop offset=".68" stop-color="#b87b43"/><stop offset=".86" stop-color="#6c452c"/>
      <stop offset="1" stop-color="#cea569"/>
    </linearGradient>
    <linearGradient id="${id}-operation-bevel" x2=".35" y2="1">
      <stop stop-color="#f6dfaf"/><stop offset=".22" stop-color="#c6a06b"/>
      <stop offset=".5" stop-color="#795235"/><stop offset=".73" stop-color="#d6b17a"/>
      <stop offset="1" stop-color="#4f3828"/>
    </linearGradient>
    <linearGradient id="${id}-operation-paper" x2=".2" y2="1">
      <stop stop-color="#f2e7c8"/><stop offset=".7" stop-color="#ecddb8"/>
      <stop offset="1" stop-color="#e4cfa1"/>
    </linearGradient>
    <linearGradient id="${id}-operation-warm-steel" x1="0" y1="0" x2="1" y2=".3">
      <stop stop-color="#d9d1b9"/><stop offset=".24" stop-color="#a59a7e"/>
      <stop offset=".48" stop-color="#e9dfc6"/><stop offset=".72" stop-color="#b8aa8e"/>
      <stop offset="1" stop-color="#8d8067"/>
    </linearGradient>
    <clipPath id="${id}-operation-interior"><rect x="32" y="32" width="692" height="992" rx="10"/></clipPath>
    <pattern id="${id}-operation-brushed" width="130" height="7" patternUnits="userSpaceOnUse">
      <path d="M0 1H130M24 5H108" stroke="#fff2cd" stroke-width=".6" opacity=".21"/>
      <path d="M12 3H125M0 6H89" stroke="#28190f" stroke-width=".6" opacity=".18"/>
    </pattern>
    <radialGradient id="${id}-operation-warmth"><stop stop-color="#d08b43" stop-opacity=".2"/><stop offset="1" stop-color="#d08b43" stop-opacity="0"/></radialGradient>
  </defs>`;
}

const plate = (
  id,
  path,
) => `<path d="${path}" fill="url(#${id}-operation-copper)" stroke="#493321" stroke-width="3"/>
  <path d="${path}" fill="url(#${id}-operation-brushed)"/>`;
const screw = (x, y) =>
  `<g transform="translate(${x} ${y})"><circle r="8" fill="#503d2c" stroke="#e2c898" stroke-width="1.5"/><circle r="5" fill="#b08f60"/><path d="M-3.5 2l7-4" stroke="#423426" stroke-width="2"/></g>`;

function frameBase(id, inset) {
  return `${definitions(id)}
    <rect x="6" y="6" width="744" height="1044" rx="29" fill="#b7c0ba" stroke="#7f9088" stroke-width="4"/>
    <rect x="32" y="32" width="692" height="992" rx="10" fill="#211e17"/>
    <rect x="32" y="${567 - inset}" width="692" height="${457 + inset}" fill="url(#${id}-operation-paper)" clip-path="url(#${id}-operation-interior)"/>
    <path d="M100 ${640 - inset}H655" fill="none" stroke="#e8d6ac" stroke-width="2"/>
    <g transform="translate(0 ${-inset})">
    ${plate(id, "M32 622H82V710L68 728V778L48 800H32Z")}
    <path d="M37 629H75V707L61 725V775L43 793" fill="none" stroke="#e6c58e" stroke-width="2"/>
    <path d="M82 646V711L68 729V778" fill="none" stroke="#67482c" stroke-width="3"/>
    </g>
    <path d="M43 833v40l13 13v49M43 956v35" fill="none" stroke="#b89058" stroke-width="1.5" opacity=".35"/>
    ${plate(id, `M674 ${622 - inset}H724V788L704 808V842L686 860H666V${742 - inset}L662 ${728 - inset}V${652 - inset}Z`)}
    <path d="M718 ${630 - inset}V784L698 805V839L683 854" fill="none" stroke="#f0d7a1" stroke-width="2"/>
    <path d="M666 ${653 - inset}V${727 - inset}L670 ${741 - inset}V850" fill="none" stroke="#67482c" stroke-width="4"/>
    ${[0, 1, 2].map((i) => `<path d="M688 ${681 - inset + i * 18}h24" stroke="#66482e" stroke-width="5"/><path d="M688 ${684 - inset + i * 18}h24" stroke="#d7b17a" stroke-width="1.5"/>`).join("")}
    <path d="M704 802H724V1024H606V1006L642 980V968L662 948V860L684 838Z" fill="url(#${id}-operation-warm-steel)" stroke="#8c663f" stroke-width="3"/>
    <path d="M704 802H724V1024H606V1006L642 980V968L662 948V860L684 838Z" fill="url(#${id}-operation-brushed)"/>
    <path d="M720 807V1020H614L646 995V970L666 950V862L688 840" fill="none" stroke="#f4e4bc" stroke-width="2"/>
    <path d="M705 818H714V1008H635L653 992V974L675 952V867L693 847Z" fill="url(#${id}-operation-bevel)" stroke="#9b815b" stroke-width="1.5"/>
    <path d="M693 852h18v16h-29Z" fill="#b98247" stroke="#79542f" stroke-width="1.5"/>
    ${[0, 1, 2, 3].map((i) => `<path d="M681 ${883 + i * 18}h29" stroke="#817154" stroke-width="4"/><path d="M681 ${886 + i * 18}h29" stroke="#f2dfb6" stroke-width="1.2"/>`).join("")}
    <path d="M670 966v22l-24 19h42" fill="none" stroke="#8b6a42" stroke-width="4"/>
    <path d="M670 963v22l-24 19h42" fill="none" stroke="#f3dcab" stroke-width="1.5"/>
    ${screw(706, 847)}${screw(701, 988)}
  `;
}

function frameOverlay(id, inset) {
  return `<g transform="translate(0 ${-inset})"><ellipse cx="284" cy="564" rx="153" ry="65" fill="url(#${id}-operation-warmth)"/>
    <path d="M40 595H207L244 557H311L348 591H716V648H668L649 637H104L90 650H40Z" fill="#1d160f" opacity=".6" transform="translate(0 5)"/>
    ${plate(id, "M40 583H205L242 546H311L350 584H716V638H670L650 628H103L88 642H40Z")}
    <path d="M43 587H207L245 550H308L348 589H712" fill="none" stroke="#f1d8a6" stroke-width="2.5"/>
    <path d="M44 598H213L250 561H303L342 600H711" fill="none" stroke="#5d4029" stroke-width="7"/>
    <path d="M44 596H211L248 558H305L344 597H711" fill="none" stroke="#d2aa70" stroke-width="2"/>
    <path d="M97 635l9-10H649l20 10h44" fill="none" stroke="#453020" stroke-width="5"/>
    <path d="M111 629H646l19 9" fill="none" stroke="#f1ddb1" stroke-width="1.5"/>
    <path d="M251 555h48l28 28h-49Z" fill="url(#${id}-operation-bevel)" stroke="#a77d47" stroke-width="1.5"/>
    <path d="M269 565h26l9 9h-25Z" fill="#84613c"/>
    ${screw(63, 609)}${screw(691, 611)}
    </g>
    <path d="M38 38H629L583 114H38Z" fill="#09140f" stroke="#a35d33" stroke-width="4"/>
    <path d="M640 36H716V128l-39 16-37-15Z" fill="#172e19" stroke="#86a943" stroke-width="3"/>
    ${Array.from({ length: 7 }, (_, i) => `<path d="M${648 + i * 9} 40v${30 + (i % 3) * 10}" stroke="${i % 2 ? "#426c31" : "#9cba4b"}" stroke-width="3"/>`).join("")}`;
}

function rulesInset(g) {
  const inset = 570 - (g.art.y + g.art.h);
  if (!Number.isFinite(inset) || inset < 0 || inset > 280)
    throw Error("Unsupported Operation text inset");
  return inset;
}
export function operationFrameBase(id, g) {
  return `<g id="${id}-frame-base" data-frame-material="asymmetric-copper" data-rules-inset="${rulesInset(g)}">${frameBase(id, rulesInset(g))}</g>`;
}
export function operationFrameOverlay(id, g) {
  return `<g id="${id}-frame-overlay">${frameOverlay(id, rulesInset(g))}</g>`;
}
