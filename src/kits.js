// The wire protocol always uses the same four input slots. The simulation,
// animation and HUD all read the selected captain's timing from this table.
export const MOVES = {
  punch: { duration: 0.46, cd: 0.64, cost: 0, range: 7.6, damage: 11, hits: [0.35] },
  flurry: { duration: 1.05, cd: 4.5, cost: 30, range: 5.8, damage: 5, hits: [0.1, 0.3, 0.5, 0.7, 0.9] },
  slam: { duration: 0.85, cd: 6, cost: 40, range: 4.45, damage: 28, hits: [0.6] },
  dash: { duration: 0.23, cd: 1.55, cost: 15, range: 0, damage: 0, hits: [] },
}

function kit(style, punch, flurry, slam) {
  const slots = { punch, flurry, slam, dash: {} }
  return Object.fromEntries(
    Object.entries(slots).map(([slot, overrides]) => [
      slot,
      { ...MOVES[slot], style, effect: '', ...overrides },
    ])
  )
}

// Hit times are fractions of the animation. Several contacts in a single
// attack do not launch the target until the finishing hit.
export const KITS = {
  atlas: kit('stretch', {}, {}, {}),
  kor: kit(
    'ember',
    {},
    { duration: 0.98, range: 6.1, hits: [0.15, 0.36, 0.57, 0.79], effect: 'burn' },
    { duration: 0.95, damage: 28, range: 4.05, effect: 'burn' }
  ),
  mira: kit(
    'prism',
    { duration: 0.39, cd: 0.54, damage: 10, range: 7.85, hits: [0.32], effect: 'focus' },
    { duration: 0.92, damage: 8, range: 6.3, hits: [0.16, 0.46, 0.76], effect: 'focus' },
    { duration: 0.76, range: 5, damage: 24, effect: 'focus' }
  ),
  bora: kit(
    'tide',
    { duration: 0.49, range: 7.8, effect: 'surge' },
    { duration: 0.89, range: 6.1, damage: 8, hits: [0.22, 0.48, 0.76], effect: 'surge' },
    { duration: 0.87, range: 5.35, damage: 25, effect: 'surge' }
  ),
  lale: kit(
    'petal',
    {},
    { duration: 1.12, damage: 5, hits: [0.14, 0.38, 0.62, 0.86], range: 6.8, effect: 'bloom' },
    { duration: 0.94, range: 4.75, damage: 20, effect: 'bloom' }
  ),
  kaya: kit(
    'stone',
    { duration: 0.6, cd: 0.81, range: 6.9, hits: [0.48], damage: 14, effect: 'stagger' },
    { duration: 1.14, damage: 12, range: 5.1, hits: [0.28, 0.72], effect: 'stagger' },
    { duration: 1.12, damage: 33, range: 4.3, hits: [0.63], effect: 'stagger' }
  ),
  yosun: kit(
    'kelp',
    { duration: 0.52, range: 8.5, damage: 9, effect: 'pull' },
    { range: 6.35, hits: [0.12, 0.34, 0.56, 0.78], effect: 'pull' },
    { duration: 0.9, damage: 24, range: 5.5, effect: 'pull' }
  ),
  ayaz: kit(
    'frost',
    { damage: 10, effect: 'chill' },
    { duration: 0.88, damage: 7, range: 6.6, hits: [0.16, 0.44, 0.74], effect: 'chill' },
    { duration: 0.77, damage: 22, range: 4.9, effect: 'chill' }
  ),
  kizil: kit(
    'flare',
    { duration: 0.5, cd: 0.68, damage: 12, hits: [0.41], range: 7.2 },
    { duration: 1.06, damage: 6, hits: [0.2, 0.41, 0.62, 0.83], effect: 'drain' },
    { duration: 0.97, range: 4.35, effect: 'drain' }
  ),
  sis: kit(
    'mist',
    { duration: 0.42, cd: 0.59, range: 7.7, damage: 10, hits: [0.38] },
    { duration: 0.94, range: 5.9, damage: 11, hits: [0.25, 0.72], effect: 'veil' },
    { duration: 0.8, damage: 24, hits: [0.51], effect: 'veil' }
  ),
  resif: kit(
    'coral',
    { duration: 0.53, cd: 0.7, damage: 12, range: 7.1, hits: [0.43] },
    { duration: 1.13, damage: 7, range: 5.55, hits: [0.21, 0.47, 0.77], effect: 'shell' },
    { duration: 1, range: 4.25, damage: 24, effect: 'shell' }
  ),
  firtina: kit(
    'storm',
    { duration: 0.49, hits: [0.38], effect: 'chain' },
    { duration: 1.06, damage: 6, range: 6.55, hits: [0.14, 0.37, 0.6, 0.83], effect: 'chain' },
    { duration: 0.96, range: 5.2, damage: 26, effect: 'lift' }
  ),
  runa: kit(
    'wind',
    { duration: 0.42, cd: 0.58, damage: 10, range: 6.8, hits: [0.4], sweep: true },
    { duration: 0.96, damage: 8, hits: [0.18, 0.48, 0.78], range: 5.35, sweep: true },
    { duration: 1.15, damage: 7, hits: [0.18, 0.38, 0.58, 0.8], range: 4.75, effect: 'vortex' }
  ),
  piko: kit(
    'seed',
    { duration: 0.55, cd: 0.71, damage: 12, range: 10.2, hits: [0.24], effect: 'seed' },
    { duration: 1.12, damage: 6, range: 9, hits: [0.15, 0.4, 0.65, 0.9], effect: 'seed' },
    { duration: 1.24, damage: 9, range: 6.4, hits: [0.25, 0.53, 0.81], effect: 'vines' }
  ),
  volta: kit(
    'current',
    { duration: 0.61, cd: 0.78, damage: 13, range: 9.15, hits: [0.52], effect: 'beam' },
    { duration: 1.12, damage: 4, range: 7.45, hits: [0.1, 0.26, 0.42, 0.58, 0.74, 0.9], effect: 'beam' },
    { duration: 0.84, damage: 19, range: 4.8, hits: [0.48], effect: 'barrier' }
  ),
}

export function moveKit(id, move) {
  const slots = Object.hasOwn(KITS, id) ? KITS[id] : KITS.atlas
  return Object.hasOwn(slots, move) ? slots[move] : undefined
}
