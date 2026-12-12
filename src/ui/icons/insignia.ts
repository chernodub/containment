/** The descent mark repeats on the title and expedition controls. */
export const descent = `<svg class="descent" viewBox="0 0 56 56" aria-hidden="true" fill="currentColor">
  <path d="M28 0 51 13v13l-6 3.5V16.6L28 7 11 16.6v12.9L5 26V13z"/>
  <path d="M5 31 28 44l23-13v7L28 51 5 38zM16 20l12 7 12-7v11l-12 7-12-7z"/>
  <path d="m22 18 6-3.5 6 3.5-6 3.5z" fill="#ffefdc"/>
</svg>`;

/** Lettering sized to keep the word off the torn hatch, even at 16:10. */
const strokes = {
  C: 'M9 0H43V18H31V11H13V57H31V49H43V68H0V9Z',
  O: 'M9 0H44V59L35 68H0V9ZM13 11V57H31V11Z',
  N: 'M0 68V0H12L32 39V0H44V68H32L12 29V68Z',
  T: 'M0 0H43V12H28V68H15V12H0Z',
  A: 'M0 68L16 0H32L48 68H35L32 54H15L12 68ZM17 43H30L24 15Z',
  I: 'M0 0H13V68H0Z',
  M: 'M0 68V0H13L28 34L43 0H56V68H44V26L30 55H26L12 26V68Z',
  E: 'M0 0H39V11H13V28H34V39H13V57H39V68H0Z',
};
const letters = [0,49,99,149,189,243,263,313,375,420,470];
export const wordmark = `<svg viewBox="0 0 513 68" class="title-word" aria-hidden="true" fill="currentColor" fill-rule="evenodd">
  ${[...'CONTAINMENT'].map((letter,i)=>`<path transform="translate(${letters[i]})" d="${strokes[letter as keyof typeof strokes]}"/>`).join('')}
</svg>`;

/** Enamel flight patches. The number of wing bars increases with difficulty. */
const wings = [
  'M21 45 48 57 75 45 70 55 48 66 26 55Z',
  'M13 28 34 36 31 44 19 39ZM83 28 77 39 65 44 62 36Z',
  'M6 12 35 23 32 31 12 23ZM90 12 84 23 64 31 61 23Z',
];
export function missionBadge(index: number) {
  return `<svg class="mission-badge" viewBox="0 0 96 80" fill="currentColor" aria-hidden="true">
    <path d="M48 9 61 45 48 38 35 45ZM43 47 48 44 53 47 48 51Z"/>
    <path d="${wings.slice(0,index+1).join(' ')}"/></svg>`;
}
