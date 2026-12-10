// Input: one keyboard turn at a time. Arrows and HJKL walk; bumping a foe
// opens the stance menu; 1/2/3 answer it; E eats; G picks gear up; N starts
// a new run. Nothing here moves the world — it only names the intent.

export const KEY_UP = 'up';
export const KEY_DOWN = 'down';
export const KEY_LEFT = 'left';
export const KEY_RIGHT = 'right';
export const KEY_WAIT = 'wait';
export const KEY_EAT = 'eat';
export const KEY_GET = 'get';
export const KEY_NEW = 'new';
export const KEY_STANCE = 'stance';
export const KEY_FLEE = 'flee';
export const KEY_ANY = 'any';

/** The four walk directions, as key sets. */
const WALK_KEYS = {
  ArrowUp: KEY_UP,
  ArrowDown: KEY_DOWN,
  ArrowLeft: KEY_LEFT,
  ArrowRight: KEY_RIGHT,
  k: KEY_UP,
  j: KEY_DOWN,
  h: KEY_LEFT,
  l: KEY_RIGHT,
  K: KEY_UP,
  J: KEY_DOWN,
  H: KEY_LEFT,
  L: KEY_RIGHT,
};

const WALK_DELTAS = {
  [KEY_UP]: { dx: 0, dy: -1 },
  [KEY_DOWN]: { dx: 0, dy: 1 },
  [KEY_LEFT]: { dx: -1, dy: 0 },
  [KEY_RIGHT]: { dx: 1, dy: 0 },
};

/** The walk delta for a direction name. */
export function walkDelta(direction) {
  return WALK_DELTAS[direction] || { dx: 0, dy: 0 };
}

/**
 * Translate a keyboard event into one game intent, or null for keys the
 * game does not use. `inEncounter` changes 1/2/3/Escape into stance moves.
 */
export function intentFromKey(event, inEncounter) {
  const key = event.key;
  if (inEncounter) {
    if (key === '1') return { type: KEY_STANCE, stance: 'hold' };
    if (key === '2') return { type: KEY_STANCE, stance: 'flank' };
    if (key === '3') return { type: KEY_STANCE, stance: 'feint' };
    if (key === 'Escape') return { type: KEY_FLEE };
    return null;
  }
  if (WALK_KEYS[key]) return { type: WALK_KEYS[key] };
  if (key === '.' || key === ' ') return { type: KEY_WAIT };
  if (key === 'e' || key === 'E') return { type: KEY_EAT };
  if (key === 'g' || key === 'G') return { type: KEY_GET };
  if (key === 'n' || key === 'N') return { type: KEY_NEW };
  return null;
}
