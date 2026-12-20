// A room keeps its mode through rematches. The server chooses the rules from this list.
export const MODES = {
  versus: { name: 'Versus', ffa: false, playtest: false },
  ffa: { name: 'Free for All', ffa: true, playtest: false },
  'versus-test': { name: 'Versus Playtest', ffa: false, playtest: true },
  'ffa-test': { name: 'FFA Playtest', ffa: true, playtest: true },
};

// Old saved team sizes and older clients all enter the regular Versus queue.
export function modeId(value, ffa = false) {
  return typeof value === 'string' && Object.hasOwn(MODES, value) ? value : ffa ? 'ffa' : 'versus';
}

export const teamCapacity = (mode) => MODES[mode].ffa ? 1 : 4;
export function canStart(mode, slots) {
  const teams = MODES[mode].ffa ? [0, 1, 2, 3] : [0, 1];
  return teams.every((team) => slots.some((s) => s.team === team));
}
