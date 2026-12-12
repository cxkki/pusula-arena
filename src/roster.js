// Passive traits are always applied by the referee. Only captain IDs
// travel from clients, never health, multipliers or active abilities.
export const ROSTER = [
  { id: 'atlas', name: 'Atlas' },
  { id: 'kor', name: 'Kor' },
  { id: 'mira', name: 'Mira', run: 1.15 },
  { id: 'bora', name: 'Bora', dash: 1.18 },
  { id: 'lale', name: 'Lale', regen: 1.2 },
  { id: 'kaya', name: 'Kaya', hp: 112 },
  { id: 'yosun', name: 'Yosun', flurryBonus: 1 },
  { id: 'ayaz', name: 'Ayaz', punchTime: 0.85 },
  { id: 'kizil', name: 'Kızıl', slam: 1.15 },
  { id: 'sis', name: 'Sis', jump: 1.1 },
  { id: 'resif', name: 'Resif', recoil: 0.75 },
  { id: 'firtina', name: 'Fırtına', reach: 1.12 },
  { id: 'runa', name: 'Runa', run: 1.1 },
  { id: 'piko', name: 'Piko', regen: 1.12 },
  { id: 'volta', name: 'Volta', hp: 108 },
]

export const BY_ID = Object.fromEntries(ROSTER.map((entry) => [entry.id, entry]))
export const validId = (id) => typeof id === 'string' && Object.hasOwn(BY_ID, id)
