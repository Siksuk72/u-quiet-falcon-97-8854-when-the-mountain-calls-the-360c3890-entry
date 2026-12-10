// Gear: what the adventurer carries, and what each piece opens.
// Three pieces gate danger — lantern (dark), rope (chasm), ward-stone (curse) —
// and two consumables trade a turn for safety. Gear is the game's memory:
// every dangerous tile asks what you carry before it lets you through.

export const GEAR_LANTERN = 'lantern';
export const GEAR_ROPE = 'rope';
export const GEAR_WARDSTONE = 'ward-stone';
export const GEAR_TORCH = 'torch';
export const GEAR_RATIONS = 'rations';

/** The gear catalogue: glyph on the map, and what it does. */
export const GEAR_CATALOGUE = {
  [GEAR_LANTERN]: {
    key: GEAR_LANTERN,
    name: 'Lantern',
    glyph: 'l',
    blurb: 'Burns the dark out of Lantern Hollow — see, and be seen.',
  },
  [GEAR_ROPE]: {
    key: GEAR_ROPE,
    name: 'Rope',
    glyph: 'r',
    blurb: 'Cross the chasm at Chasm Crossing. Without it, the gap is a wall.',
  },
  [GEAR_WARDSTONE]: {
    key: GEAR_WARDSTONE,
    name: 'Ward-stone',
    glyph: 'w',
    blurb: 'Cold grey stone. The curse cannot touch its bearer.',
  },
  [GEAR_TORCH]: {
    key: GEAR_TORCH,
    name: 'Torch',
    glyph: 't',
    blurb: 'One bright throw: blinds a foe for a round (FEINT).',
  },
  [GEAR_RATIONS]: {
    key: GEAR_RATIONS,
    name: 'Rations',
    glyph: 'f',
    blurb: 'Hard cheese and harder bread. Eat to mend 4 HP.',
  },
};

/** A fresh, empty pack: the adventurer starts with nothing but a cloak. */
export function emptyPack() {
  return {
    [GEAR_LANTERN]: false,
    [GEAR_ROPE]: false,
    [GEAR_WARDSTONE]: false,
    [GEAR_TORCH]: 0,
    [GEAR_RATIONS]: 0,
  };
}

/** Pick a piece of gear up: tools flip on, consumables stack. */
export function takeGear(pack, key) {
  if (key === GEAR_TORCH || key === GEAR_RATIONS) {
    pack[key] = Math.min(9, pack[key] + 1);
  } else {
    pack[key] = true;
  }
  return pack;
}

/** Does the pack hold this gear (or at least one of a consumable)? */
export function hasGear(pack, key) {
  if (key === GEAR_TORCH || key === GEAR_RATIONS) return pack[key] > 0;
  return pack[key] === true;
}

/** Spend one consumable; returns false when the pack is empty of it. */
export function spendGear(pack, key) {
  if (pack[key] <= 0) return false;
  pack[key] -= 1;
  return true;
}

/**
 * The gate rule: can the bearer step onto this tile, and at what cost?
 * Returns { ok, cost, why }: chasm needs rope, dark costs sight, curse
 * costs blood without a ward-stone.
 */
export function gearGateForTile(pack, tile, region) {
  if (tile === '~') {
    if (!hasGear(pack, GEAR_ROPE)) {
      return { ok: false, cost: 0, why: 'The chasm yawns. You need a ROPE to cross.' };
    }
    return { ok: true, cost: 0, why: 'Rope taut, you pick across the chasm.' };
  }
  if (region && region.dark && !hasGear(pack, GEAR_LANTERN)) {
    return { ok: true, cost: 0, why: 'Dark ahead — without a LANTERN you walk blind.' };
  }
  if (region && region.cursed && !hasGear(pack, GEAR_WARDSTONE)) {
    return { ok: true, cost: 1, why: 'The curse gnaws at you (-1 HP). A WARD-STONE would stop it.' };
  }
  return { ok: true, cost: 0, why: '' };
}

/** One HUD line per gear piece, showing what the pack holds. */
export function gearHudLines(pack) {
  const lines = [];
  lines.push(`${hasGear(pack, GEAR_LANTERN) ? '[x]' : '[ ]'} Lantern — opens the dark`);
  lines.push(`${hasGear(pack, GEAR_ROPE) ? '[x]' : '[ ]'} Rope — crosses the chasm`);
  lines.push(`${hasGear(pack, GEAR_WARDSTONE) ? '[x]' : '[ ]'} Ward-stone — breaks the curse`);
  lines.push(`Torches ${pack[GEAR_TORCH]} — blinds a foe (FEINT)`);
  lines.push(`Rations ${pack[GEAR_RATIONS]} — eat to mend 4 HP`);
  return lines;
}

/** The short gear summary for the run-end screen. */
export function gearSummary(pack) {
  const held = [];
  if (hasGear(pack, GEAR_LANTERN)) held.push('Lantern');
  if (hasGear(pack, GEAR_ROPE)) held.push('Rope');
  if (hasGear(pack, GEAR_WARDSTONE)) held.push('Ward-stone');
  if (pack[GEAR_TORCH] > 0) held.push(`${pack[GEAR_TORCH]} torch${pack[GEAR_TORCH] > 1 ? 'es' : ''}`);
  if (pack[GEAR_RATIONS] > 0) held.push(`${pack[GEAR_RATIONS]} ration${pack[GEAR_RATIONS] > 1 ? 's' : ''}`);
  return held.length > 0 ? held.join(', ') : 'nothing but a cloak';
}
