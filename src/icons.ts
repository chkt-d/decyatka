const lines = {
  sound: '<path d="M11 4 5.5 9H3v6h2.5l5.5 5zM15 8.5a5 5 0 0 1 0 7M18 5a9.5 9.5 0 0 1 0 14"/>',
  muted: '<path d="M11 4 5.5 9H3v6h2.5l5.5 5zM16 9l6 6m0-6-6 6"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9a2.8 2.8 0 1 1 4.5 2.4c-1.6 1-1.8 1.3-1.8 2.4M12 17h.01"/>',
  gear: '<path d="m9.7 2-.6 2.4-2 .99-2.45-.53-2.2 3.8 1.7 1.8v3l-1.7 1.88 2.2 3.8 2.45-.53 2 .99.6 2.4h4.6l.6-2.4 2-.99 2.45.53 2.2-3.8-1.7-1.88v-3l1.7-1.8-2.2-3.8-2.45.53-2-.99-.6-2.4z"/><circle cx="12" cy="12" r="3.6"/>',
  undo: '<path d="M4 10h10.5C23 10 23 21 14 21h-2M9.5 4 3 10l6.5 6" stroke-width="2.6"/>',
  plus: '<path d="M4 12h16M12 4v16" stroke-width="2.8"/>',
  close: '<path d="m5 5 14 14m0-14L5 19"/>',
  prev: '<path d="m15 6-6 6 6 6"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  back: '<path d="M21 12H3m8-8-8 8 8 8"/>',
  reset: '<path d="M3 11a9 9 0 1 1 2.6 7.4M3 4v7h7"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
}
const colors = {
  day: `<rect x="3" y="5" width="26" height="25" rx="6" fill="#c093d4"/><rect x="3" y="4" width="26" height="24" rx="5" fill="#fff"/><path d="M3 10V8Q3 3 8 3H24Q29 3 29 8V11H3Z" fill="#fc75a3"/>
    <path d="M10 2V6M22 2V6" stroke="#6c3e85" stroke-width="3" stroke-linecap="round"/>
    <path d="m16 12 2.1 4.4 4.9.4-3.8 3.3 1 4.7-4.2-2.6-4.2 2.6 1-4.7L9 16.8l4.9-.4Z" fill="#ffb02b"/>`,
  stage: `<path fill="#7541c1" d="M2 22Q1 20 4 19L16 13L29 19Q32 21 29 23L17 29Q16 30 14 29Z"/>
    <path fill="#a366eb" stroke="#f9f2ff" stroke-width="1.4" d="M2 17Q1 15 4 14L16 8L29 14Q32 16 29 18L17 24Q16 25 14 24Z"/>
    <path fill="#d592ff" stroke="#fff4ff" stroke-width="1.4" d="M2 11Q1 9 4 8L14 3Q16 2 18 3L29 8Q32 10 29 12L17 18Q16 19 14 18Z"/>
    <path d="m7 10 9-4" stroke="#ffdcfa" stroke-width="2" stroke-linecap="round"/>`,
  star: `<path fill="#f29717" d="M13.5 4Q16 0 18.5 4L22 11L29 12Q33 13 30 17L25 22L26 28Q26 32 22 30L16 27L10 30Q6 32 6 28L7 22L2 17Q-1 13 3 12L10 11Z"/>
    <path fill="#ffcb36" d="M13.7 3Q16 -1 18.3 3L22 9L29 10Q33 11 30 14L24 20L25.5 27Q25.5 30 22 28L16 25L10 28Q6.5 30 6.5 27L8 20L2 14Q-1 11 3 10L10 9Z"/>
    <path d="M6 13 12 12 15 6" stroke="#fff297" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`,
  trophy: `<path d="M8 6H2Q2 17 12 17M24 6H30Q30 17 20 17" stroke="#eb9823" stroke-width="3" stroke-linejoin="round" fill="none"/>
    <path d="M14 18H18V22Q18 25 23 26H9Q14 25 14 22Z" fill="#ef9821"/>
    <path d="M6 3H26Q26 21 16 21Q6 21 6 3" fill="#ffba21"/>
    <path d="M7 4H21Q21 20 14 20Q7 19 7 4" fill="#ffda50"/>
    <path d="M6 4H26M9 27H23" stroke="#ffbf23" stroke-width="4" stroke-linecap="round"/>
    <path d="M9 29H23" stroke="#d88b22" stroke-width="3" stroke-linecap="round"/>
    <path d="M10 7Q10 13 12 14" stroke="#fff8b6" stroke-width="2.8" stroke-linecap="round"/>`,
  bulb: `<path d="M11 24Q11 20 8 17C2 4 16 0 22 6Q29 12 22 19Q20 21 20 24Z" fill="#ffcd38" stroke="#dc9310" stroke-width="1.8"/>
    <path d="M11 12Q11 9 14 8" stroke="#fffbd7" stroke-width="3" stroke-linecap="round"/>
    <path d="M16 23V17L13 14M16 17L19 14" stroke="#d38b05" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M12 24H20M13 27H19M15 30H17" stroke="#593866" stroke-width="2.5" stroke-linecap="round"/>`,
}

export type Icon = keyof typeof lines | keyof typeof colors
export function icon(name: Icon) {
  const shape = name in lines
    ? 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' + lines[name as keyof typeof lines]
    : 'viewBox="0 0 32 32">' + colors[name as keyof typeof colors]
  return '<svg aria-hidden="true" class="icon ' + name + '" ' + shape + '</svg>'
}
