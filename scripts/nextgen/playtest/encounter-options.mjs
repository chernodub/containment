/** Bot perception and alternate encounter rules are independent experimental controls. */
export function encounterOptions(args, difficulty, previous) {
  const marks = args['exchange-marks'];
  if (marks !== undefined && !['on', 'off', 'absent'].includes(marks)) {
    throw Error('Use --exchange-marks=on or off');
  }
  const readExchange = marks === undefined ? previous?.readExchange ?? (difficulty === 'standard') : marks === 'on';
  const override = args['grille-rule'] ?? previous?.grilleOverride ?? 'default';
  if (!['default', 'on', 'off', 'release-only', 'staged-arc', 'staged-side'].includes(override)) {
    throw Error('Unknown grille rule');
  }
  const recoveryGrilles = override === 'default' ? undefined
    : override === 'off' ? false : override === 'on' ? true : override;
  const query = recoveryGrilles === undefined ? ''
    : '&recovery-grilles=' + (typeof recoveryGrilles === 'boolean' ? Number(recoveryGrilles) : recoveryGrilles);
  const grilleRule = override === 'default' ? (difficulty === 'standard' ? 'staged-side' : 'off') : override;
  return {readExchange, recoveryGrilles, query, report: {readExchange, grilleRule, grilleOverride: override}};
}
