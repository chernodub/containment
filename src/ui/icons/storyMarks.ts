/** Story Mode marks. Original paths, MIT like the rest of the overhaul.
 *  32 grid: solid even-odd silhouettes in currentColor (read at 16 px).
 *  64 grid: portraits. Two inks: currentColor for the housing, --mark-light for the lit part. */
const cut = (d: string) => `<path fill="currentColor" fill-rule="evenodd" stroke="none" d="${d}"/>`;
const line = (d: string, w = 2) => `<path fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="square" d="${d}"/>`;
const svg = (box: number, name: string, body: string) =>
  `<svg class="story-mark" data-mark="${name}" viewBox="0 0 ${box} ${box}" aria-hidden="true" focusable="false">${body}</svg>`;

const portraits = {
  /** A cabin camera on its ceiling rail. The housing lid sits low over the iris: attentive, polite, never glaring. */
  purser: `<path fill="currentColor" d="M9 7H55L60 12V19H4V12Z"/>
    <path fill="currentColor" fill-rule="evenodd" d="M9 22H55L60 29V45L49 58H15L4 45V29ZM32 23A16 16 0 1 0 32 55A16 16 0 1 0 32 23Z"/>
    <circle cx="32" cy="39" r="14.4" fill="#0b1014"/>
    <circle class="purser-iris" cx="32" cy="39" r="10.2" fill="var(--mark-light)"/>
    <path fill="#0b1014" fill-opacity=".34" d="M32 28.8 36.4 34.2 32 33.4ZM42 37 38.2 42.6 37.6 38.4ZM37.8 47.4 31 46.6 34.8 44.6ZM26.2 47.4 25.4 40.6 28.2 43.8ZM22 37 27.6 33.4 26.2 37.6Z"/>
    <circle cx="32" cy="39" r="4.3" fill="#0b1014"/>
    <path fill="currentColor" d="M16 39A16 16 0 0 1 48 39Q32 26.5 16 39Z"/>
    <path fill="#fff7e9" d="M36 35.4h3v2h-3Z"/>
    <path class="purser-tally" fill="var(--mark-light)" d="M49 48h5v3.4h-5Z"/>`,
  /** The same camera after Reyes: rail bent, housing hanging by its data lead, socket empty. */
  severed: `<path fill="currentColor" d="M4 12 9 7H30L27 13 31 19H4ZM36 7H55L60 12V19H38L34 14Z"/>
    <path fill="none" stroke="currentColor" stroke-width="2.4" d="M21 19C20 26 27 24 26 31M33 18C34 23 30 25 33 30"/>
    <path fill="none" stroke="currentColor" stroke-width="2.4" d="M46 19C47 23 43 24 45 28"/>
    <g transform="rotate(13 32 44)"><path fill="currentColor" fill-rule="evenodd" d="M12 30H52L57 36V48L48 59H16L7 48V36ZM32 32A13 13 0 1 0 32 58A13 13 0 1 0 32 32Z"/>
    <circle cx="32" cy="45" r="11.2" fill="#0b1014"/><path fill="none" stroke="currentColor" stroke-opacity=".75" stroke-width="1.8" d="M24 39 30 43 28 48 37 52M30 43 38 39"/></g>`,
  /** Contractor helmet with the portable work lamp clipped at the temple. */
  pod: `<path fill="currentColor" fill-rule="evenodd" d="M30 6C15 6 8 17 8 31V43L17 57H43L52 43V31C52 17 45 6 30 6ZM15 27H45L48 35 42 45H18L12 35Z"/>
    <path fill="currentColor" d="M20 39 25 30H29L24 39Z" fill-opacity=".5"/>
    <path fill="var(--mark-light)" d="M49 17H56V27H49ZM58 18 63 15V29L58 26Z"/>`,
} as const;

const marks = {
  // Physical objects the marine works by hand.
  vault: cut('M3 5H10V27H3ZM12 5H19V27H12ZM21 5H28V27H21ZM5 8V14H8V8ZM14 8V14H17V8ZM23 8V14H26V8ZM5 20V22H8V20ZM14 20V22H17V20ZM23 20V22H26V20Z'),
  key: cut('M11 3A8 8 0 1 0 14 18.4L17 21.4H20V24.4H23V27.4H29V21.4L18.4 11A8 8 0 0 0 11 3ZM8.6 7A2.8 2.8 0 1 0 8.6 12.6A2.8 2.8 0 1 0 8.6 7Z'),
  patch: cut('M2 6H13V11H11V14H4V11H2ZM19 18H30V23H28V26H21V23H19ZM6 16H9V21Q9 23 11 23H17V26H11Q6 26 6 21ZM26 16H23V11Q23 9 21 9H15V6H21Q26 6 26 11Z'),
  beacon: cut('M3 12 12 3Q11 14 20 20L11 29Q3 22 3 12ZM15 13 21 7 25 11 19 17ZM14 25 21 18 24 29H12Z') + line('M24 3Q29 4 30 9', 2.2),
  mimic: cut('M16 1 25 10V26L16 31 7 26V10ZM11 12V15H21V12ZM11 18V21H21V18ZM11 24 16 27 21 24Z'),
  recorder: cut('M4 3H30V18H4L1 15V6ZM11 4.5A6 6 0 1 0 11 16.5A6 6 0 1 0 11 4.5ZM11 8.6A1.9 1.9 0 1 0 11 12.4A1.9 1.9 0 1 0 11 8.6ZM23 7.5A3.4 3.4 0 1 0 23 14.3A3.4 3.4 0 1 0 23 7.5ZM17 20H29V30L26 28 23 30 20 28 17 30ZM19 22V24H24V22ZM25.4 22V24H27V22Z'),
  crank: cut('M16 2A14 14 0 1 0 16 30A14 14 0 1 0 16 2ZM16 6A10 10 0 1 0 16 26A10 10 0 1 0 16 6Z') + cut('M14.5 5H17.5V12.3A4 4 0 0 1 19.7 14.5H27V17.5H19.7A4 4 0 0 1 17.5 19.7V27H14.5V19.7A4 4 0 0 1 12.3 17.5H5V14.5H12.3A4 4 0 0 1 14.5 12.3Z'),
  lamp: cut('M11 3H21V7H24V14H8V7H11ZM9 16H23V21H9ZM6 23H26V29H6Z'),

  // Officer insignia: the object each one left behind, never a face.
  okoro: cut('M16 2 28 6V16Q27 25 16 30Q5 25 4 16V6ZM16 7A4.4 4.4 0 0 0 14.5 15.5V25H17.5V23H20V20H17.5V15.5A4.4 4.4 0 0 0 16 7ZM16 9.8A1.6 1.6 0 1 1 16 13A1.6 1.6 0 1 1 16 9.8Z'),
  lindqvist: cut('M11 2H21L26 8V24L21 30H11L6 24V8ZM12 5.5 9.5 9V20L21 5.5ZM16 18A5 5 0 1 0 16 28A5 5 0 1 0 16 18ZM15 18.5H17V22H20.5V24H17V27.5H15V24H11.5V22H15Z'),
  reyes: cut('M7 3 10 5.4 13 3 16 5.4 19 3 22 5.4 25 3V16H30L16 30 2 16H7ZM11 9V12H21V9Z'),
  relay: cut('M2 4H30V8H2ZM2 24H30V28H2ZM3 14.5H9L12 10.5 17 19 20 14.5H29V17.5H21.6L17 24 11.6 15 10.6 17.5H3Z'),
  hale: cut('M12 2H20V5H26V30H6V5H12ZM14 4V7H18V4ZM9 11V13H23V11ZM9 16V18H19V16ZM9 21V27H15V21ZM18 22 20 24.5 24 20 25 21.4 20 27 17 23.4Z'),

  // Provenance and channel state.
  recorded: cut('M8 8A7 7 0 1 0 14 18.8V22H18V18.8A7 7 0 1 0 24 8A7 7 0 0 0 17.6 18H14.4A7 7 0 0 0 8 8ZM8 12A3 3 0 1 0 8 18A3 3 0 1 0 8 12ZM24 12A3 3 0 1 0 24 18A3 3 0 1 0 24 12Z'),
  post: cut('M7 2H10V30H7ZM12 4H28L23 10 28 16H12Z'),
  carrier: cut('M1 14.5H11V17.5H1ZM21 14.5H31V17.5H21ZM13 8 16 12 18.4 8 20.6 9.6 17.6 14.4 19 24 16 20 13.6 24 11.4 22.4 14.4 17.6Z'),
} as const;

export type StoryMark = keyof typeof marks;
export type StoryPortrait = keyof typeof portraits;
export const storyMark = (name: StoryMark): string => svg(32, name, marks[name]);
export const storyPortrait = (name: StoryPortrait): string => svg(64, name, portraits[name]);

/** One barrel of the dual-key interlock. The key and the lit arc show the state without the caption. */
export function keyBarrel(turned: boolean): string {
  const ticks = Array.from({length: 12}, (_, i) => `<path stroke="currentColor" stroke-opacity=".55" stroke-width="1.6" d="M48 7V11" transform="rotate(${i * 30} 48 48)"/>`).join('');
  return `<svg class="key-barrel" data-turned="${turned}" viewBox="0 0 96 96" aria-hidden="true" focusable="false">
    <path fill="currentColor" fill-opacity=".1" stroke="currentColor" stroke-opacity=".5" stroke-width="1.5" d="M20 3H76L93 20V76L76 93H20L3 76V20Z"/>${ticks}
    <path class="key-arc" fill="none" stroke="var(--mark-light)" stroke-width="5"${turned ? '' : ' stroke-dasharray="3 5" stroke-opacity=".6"'} d="M48 16A32 32 0 0 1 80 48"/>
    <circle cx="48" cy="48" r="23" fill="#0b1014" stroke="currentColor" stroke-width="2.5"/>
    <g transform="rotate(${turned ? 90 : 0} 48 48)"><path fill="${turned ? 'var(--mark-light)' : 'currentColor'}" fill-rule="evenodd" d="M41 19H55L59 24V40L54 46V69H42V46L37 40V24ZM44 25V35H52V25Z"/></g></svg>`;
}

/** The strip from Sector 12, folded once. The printed column is nothing but zeros. */
export function wakeReceipt(): string {
  const rows = [24, 33, 42, 59, 68].map(y => `<path stroke="#3c3527" stroke-width="2" d="M27 ${y}H51"/><ellipse cx="64" cy="${y}" rx="3" ry="3.4" fill="none" stroke="#3c3527" stroke-width="2"/>`).join('');
  return `<svg class="wake-receipt" viewBox="0 0 96 96" aria-hidden="true" focusable="false">
    <path fill="#e9dfc8" d="M19 12 25 9 31 12 37 9 43 12 49 9 55 12 61 9 67 12 73 9 77 12V50H19Z"/>
    <path fill="#cfc3a6" d="M19 50H77L74 88H22Z"/><path stroke="#8d8165" stroke-width="1.5" d="M19 50H77"/>${rows}
    <path fill="none" stroke="#b23a24" stroke-width="3" d="M24 77H72"/>
    <path fill="currentColor" d="M39 3H57V17H52V8H44V17H39Z"/></svg>`;
}

/** Looking out through the cradle lid. CSS on .story-prologue[data-step] removes one layer per press. */
export function cradleWindow(): string {
  let n = 4112;
  const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  // Frost grows in from the rim, so the crystals start on the window edge and point at its centre.
  const frost = Array.from({length: 150}, () => {
    const a = r() * Math.PI * 2, reach = 60 + r() * 190, x = 800 + Math.cos(a) * 560, y = 380 + Math.sin(a) * 320;
    const dx = -Math.cos(a + (r() - .5) * .7), dy = -Math.sin(a + (r() - .5) * .7), p = (k: number, s = 0) => `${(x + dx * reach * k - dy * s).toFixed(0)} ${(y + dy * reach * k + dx * s).toFixed(0)}`;
    return `M${p(0)}L${p(1)}M${p(.4)}L${p(.62, reach * .2)}M${p(.4)}L${p(.62, -reach * .2)}M${p(.65)}L${p(.82, reach * .13)}M${p(.65)}L${p(.82, -reach * .13)}`;
  }).join('');
  return `<svg class="cradle-window" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <defs><radialGradient id="cradle-frost" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#b9d5e2" stop-opacity=".62"/><stop offset="1" stop-color="#e6f4fa" stop-opacity=".97"/></radialGradient>
    <radialGradient id="cradle-lamp"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".6"/><stop offset=".45" stop-color="#ffb454" stop-opacity=".16"/><stop offset="1" stop-color="#ffb454" stop-opacity="0"/></radialGradient>
    <clipPath id="cradle-hole"><path d="M400 50H1200L1390 240V520L1200 710H400L210 520V240Z"/></clipPath></defs>
    <g clip-path="url(#cradle-hole)"><g class="cradle-frost"><path fill="url(#cradle-frost)" d="M200 40H1400V720H200Z"/><path fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2.4" d="${frost}"/></g>
    <g class="cradle-harness"><path fill="#1a2229" stroke="#4b5a64" stroke-width="3" d="M330 40H450L880 372 820 452ZM1270 40H1150L720 372 780 452ZM740 440H860V720H740Z"/><path fill="#c8542b" stroke="#16100d" stroke-width="4" d="M724 356 756 330H844L876 356V452L844 478H756L724 452Z"/><path fill="#16100d" d="M760 388H840V420H760Z"/></g></g>
    <g class="cradle-lid"><path fill="#10171c" fill-rule="evenodd" d="M-400-500H2000V1400H-400ZM400 50 210 240V520L400 710H1200L1390 520V240L1200 50Z"/>
    <path fill="none" stroke="#5d6e79" stroke-width="14" d="M400 50H1200L1390 240V520L1200 710H400L210 520V240Z"/><path fill="none" stroke="#0b1014" stroke-width="5" d="M392 32H1208L1408 232V528L1208 728H392L192 528V232Z"/>
    <path fill="#5d6e79" d="M120 330H196V430H120ZM1404 330H1480V430H1404Z"/><path class="cradle-jam" fill="#ff884b" d="M1418 344H1466V360H1418ZM1418 372H1466V388H1418ZM1418 400H1466V416H1418Z"/></g>
    <g class="cradle-lamp"><circle cx="1290" cy="440" r="460" fill="url(#cradle-lamp)"/><g transform="translate(1290 440)"><path fill="none" stroke="#8fa1ac" stroke-width="11" d="M-34-106V-140H34V-106"/><path fill="#1a2229" stroke="#6f828e" stroke-width="5" d="M-54-106H54V-74H-54ZM-64 38H64V68H-64ZM-82 74H82V112H-82Z"/><path fill="#131b21" stroke="#6f828e" stroke-width="5" d="M-48-70H48V34H-48Z"/><path fill="#ffe3b5" d="M-34-56H34V20H-34Z"/><path stroke="#1a2229" stroke-width="5" d="M0-56V20"/><path fill="#ff884b" d="M-58 88H-20V98H-58Z"/></g></g></svg>`;
}
