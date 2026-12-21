// Hand-drawn pieces in a common isometric street grid.
const tree = `<ellipse cy="0" rx="19" ry="8" fill="#417945" opacity=".22"/>
<path d="M0 0v-33" stroke="#925535" stroke-width="7" stroke-linecap="round"/>
<path d="M0-78C-19-78-26-44-24-33C-21-7 24-9 24-36C24-53 16-78 0-78Z" fill="#257d58"/>
<path d="M-4-77C-21-74-33-23-14-24Q12-23 11-55Q9-79-4-77" fill="#5fb95c"/>
<path d="M-14-57q4-13 10-13" stroke="#a9d971" stroke-width="5" fill="none" stroke-linecap="round"/>`;
const house = `<path d="M-62 1 1 32 80-9 16-36" fill="#4f8a51" opacity=".36"/>
<path fill="#fff5ce" d="M-55-10V-66L-19-88 18-44V25Z"/>
<path fill="#edbc83" d="M18 25V-44L60-64V4Z"/>
<path fill="#963d2b" d="M-66-62-19-98 29-40 28-32-19-84-66-55Z"/>
<path fill="#ffb253" d="M-66-62-18-99 28-122-17-87Z"/>
<path fill="#f37835" d="M-18-99 28-122 76-63 29-40Z"/>
<path fill="#cd4a24" d="M29-40 76-63V-55L29-32Z"/>
<path fill="#c84e28" d="M17-99v-25l14 6v23Z"/>
<path fill="#953c25" d="M31-118l10-5v23l-10 5Z"/>
<path d="M17-124l10-5 14 6-10 5Z" fill="#ffb46b"/>
<g transform="translate(-44 -45) skewY(26)">
<rect width="22" height="42" rx="3" fill="#14786e"/><circle cx="16" cy="21" r="2" fill="#ffe497"/>
<rect x="31" width="21" height="22" rx="2" fill="#6cc7ce" stroke="#c9834e" stroke-width="3"/>
<path d="M41 1v20M32 11h19" stroke="#fff5cc" stroke-width="3"/></g>
<g transform="translate(31 -28) skewY(-26)"><rect width="18" height="24" rx="2" fill="#458991" stroke="#fff0c6" stroke-width="4"/><path d="M9 0v22" stroke="#fff0c6" stroke-width="3"/></g>
<ellipse cx="-19" cy="-59" rx="6" ry="7" fill="#34747a"/>`;
const van = `<ellipse cy="8" rx="78" ry="25" fill="#184c42" opacity=".2"/>
<path d="M-66-12v-51L8-25V26Z" fill="#12796e"/><path d="M-66-63l48-23L54-50 8-25Z" fill="#5fc9ab"/>
<path d="M8-25 54-50V1L8 26Z" fill="#095e56"/>
<path d="M-2 19v-48l45-22 14 6L77-22V0L28 26Z" fill="#46b99c"/>
<path d="M-2 19v-48l16 8L28 6v20Z" fill="#158373"/>
<path d="M18-20 55-38 70-21 30-2Z" fill="#214644"/>
<path d="M31-23 50-32 63-19 46-11Z" fill="#48797b"/>
<path d="M2-20 12-15 20-1 2-10Z" fill="#203e38"/>
<path d="M26 19 78-6v9L26 29Z" fill="#fff5de"/>
<path d="M33 8l6-3m26-12 6-3" stroke="#ffe995" stroke-width="6" stroke-linecap="round"/>
<g fill="#233e3b" stroke="#163431" stroke-width="4"><ellipse cx="-48" cy="-1" rx="10" ry="13"/><ellipse cx="7" cy="24" rx="10" ry="13"/></g>
<g fill="#d7e4c8"><ellipse cx="-50" cy="-1" rx="5" ry="7"/><ellipse cx="5" cy="24" rx="5" ry="7"/></g>
<path d="M-51-39l16-1 13 14-16 3Z" fill="#ffda80"/><path d="M-51-39l13 16v12l-13-12Z" fill="#ffb351"/><path d="M-38-23l16-3v12l-16 3Z" fill="#ef8633"/>`;

function place(id: string, x: number, y: number, scale = 1) {
  return `<use href="#${id}" transform="translate(${x} ${y}) scale(${scale})"/>`;
}
export function neighborhood() {
  const grid = (i: number, j: number) => [360 + 96 * (i - j), 124 + 49 * (i + j)] as const;
  let grass = '',
    dots = '';
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const [x, y] = grid(i, j);
      dots += `<circle cx="${x}" cy="${y}" r="9" fill="#fffdf4" stroke="#c8b99c" stroke-width="3"/>`;
      if (i < 3 && j < 3)
        grass += `<g transform="translate(${x} ${y + 49}) scale(1 .51) rotate(45)">
  <rect x="-51" y="-46" width="102" height="102" rx="15" fill="#88bd76"/>
  <rect x="-51" y="-51" width="102" height="102" rx="15" fill="${(i + j) % 2 ? '#abda85' : '#b9e592'}"/>
  <path stroke="#81bd63" stroke-width="4" stroke-linecap="round" d="M-38 16h4m4 6h2M28-27h6m-1-7h2"/></g>`;
    }
  const land =
    'M32 251 326 101Q360 84 394 101L688 251Q724 271 688 291L394 441Q360 458 326 441L32 291Q-4 271 32 251Z';
  return `<svg viewBox="0 0 720 524" xmlns="http://www.w3.org/2000/svg">
 <defs><g id="tree">${tree}</g><g id="cottage">${house}</g>
 <path id="land" d="${land}"/><g id="bush"><ellipse rx="18" ry="7" fill="#59974b"/><circle cx="-6" cy="-6" r="11" fill="#51a961"/><circle cx="7" cy="-6" r="9" fill="#70bf57"/><circle cx="-8" cy="-10" r="3" fill="#f8da62"/></g>
 <g id="cloud"><path d="M0 0q-4-22 24-23c6-45 68-43 73 0q34-4 35 23Z" fill="#fff" stroke="#f4ebd8" stroke-width="3"/></g>
 </defs>
 ${place('cloud', 45, 105, 0.76)}${place('cloud', 525, 65, 0.93)}
 <g fill="none" stroke="#7fb2a2" stroke-width="4.5" stroke-linecap="round"><path d="M119 161q10-3 16 6q4-10 15-11m-2-20q7-1 11 5q3-8 10-8M548 127q10-2 15 6q5-9 15-10"/></g>
 <use href="#land" y="41" fill="#e9dec3"/><use href="#land" y="29" fill="#55956d"/>
 <use href="#land" y="17" fill="#83c17f" stroke="#83c17f" stroke-width="18"/>
 <use href="#land" fill="#fffae9" stroke="#b6df94" stroke-width="18"/>
 ${grass}${dots}
 <path d="M360 418 264 369 360 320 264 271 360 222 456 271 552 222" fill="none" stroke="#158578" stroke-linecap="round" stroke-linejoin="round" stroke-width="10" stroke-dasharray="9 17"/>
 ${place('tree', 304, 151, 0.87)}${place('tree', 354, 128, 0.72)}${place('tree', 396, 162, 1.03)}
 ${place('cottage', 256, 215, 0.88)}${place('bush', 208, 206)}
 ${place('tree', 465, 216, 0.78)}${place('bush', 502, 205)}
 ${place('tree', 143, 272, 1.02)}${place('tree', 182, 288, 0.72)}${place('bush', 110, 280)}
 ${place('tree', 346, 264, 0.68)}${place('bush', 384, 272)}
 ${place('cottage', 582, 269, 0.96)}${place('bush', 626, 285)}
 ${place('cottage', 197, 349, 0.9)}${place('bush', 245, 361)}
 ${place('tree', 479, 313, 1.05)}${place('tree', 515, 334, 0.8)}${place('bush', 443, 333)}
 ${place('tree', 334, 366, 0.63)}${place('bush', 374, 370)}
 <g transform="translate(365 408) scale(-1.03 1.03)">${van}</g>
 <g transform="translate(570 134)">
 <path d="M0 14C-5 14-41-30-41-53a41 41 0 0 1 82 0C41-29 5 14 0 14" fill="#c24e22" stroke="#fffdf3" stroke-width="6"/>
 <path d="M-3 6C-16-10-39-36-39-55a38 38 0 0 1 76 0C37-37 15-10-3 6" fill="#fa8037"/>
 <circle cy="-54" r="17" fill="#fff8df"/></g>
 </svg>`;
}
