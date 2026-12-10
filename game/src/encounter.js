// Encounters: the ordinary meetings that decide a run. Bumping a foe opens
// the stance menu; the menu is the game — pick HOLD, FLANK or FEINT and the
// round plays out. Fleeing is allowed, and it costs blood.

import { makeFoe, resolveCombatRound, partingBite, STANCES } from './combat.js';
import { tileAt } from './world.js';
import { rollBetween } from './random.js';

/** The foe kinds that haunt each region flavour. */
const FOE_BY_FLAVOUR = {
  'high-ground': ['goat', 'wolf'],
  chasm: ['bat', 'wolf'],
  dark: ['bat', 'serpent'],
  cursed: ['serpent', 'bat'],
  trees: ['wolf', 'goat'],
};

/** Scatter the pass's ordinary foes, away from the Trailhead. */
export function scatterFoes(pass, dice, taken) {
  const foes = [];
  const kinds = ['wolf', 'bat', 'goat', 'serpent'];
  for (let region = 1; region < 9; region += 1) {
    const count = region === 7 ? 2 : 1;
    for (let n = 0; n < count; n += 1) {
      const flavour = pass.regions[region].flavour;
      const pool = FOE_BY_FLAVOUR[flavour] || kinds;
      const kind = pool[Math.floor(dice() * pool.length)];
      const spot = openCellInRegionSafe(pass, region, dice, taken);
      foes.push(makeFoe(kind, spot.x, spot.y));
      taken.push(spot);
    }
  }
  return foes;
}

/** An open cell for a foe, reusing the world's scatter rule. */
function openCellInRegionSafe(pass, regionIndex, dice, taken) {
  const bounds = pass.regions[regionIndex].bounds;
  for (let tries = 0; tries < 60; tries += 1) {
    const x = bounds.x + 1 + Math.floor(dice() * (bounds.width - 2));
    const y = bounds.y + 1 + Math.floor(dice() * (bounds.height - 2));
    const tile = pass.tiles[y][x];
    if (tile !== '.' && tile !== '^') continue;
    if (taken.some((spot) => spot.x === x && spot.y === y)) continue;
    return { x, y };
  }
  return { x: bounds.x + 2, y: bounds.y + 2 };
}

/** A fresh encounter state: one foe, the stance menu open, no round yet. */
export function openEncounter(foe) {
  return {
    foe,
    open: true,
    rounds: 0,
    stance: null,
    lastLines: [`A ${foe.name} bars the way (${foe.hp}/${foe.maxHp} HP). Choose your stance.`],
  };
}

/** Play one stance round inside an encounter; returns the round's lines. */
export function playEncounterRound(state, stance) {
  const encounter = state.encounter;
  const foe = encounter.foe;
  const terrain = tileAt(state.pass, state.player.x, state.player.y);
  const result = resolveCombatRound(state.dice, stance, state.player, foe, terrain, state.pack);
  encounter.rounds += 1;
  encounter.stance = stance;
  foe.hp = result.foeHp;
  state.player.hp = result.playerHp;
  encounter.lastLines = result.lines;
  if (result.foeDead) {
    encounter.open = false;
    state.foes = state.foes.filter((other) => other !== foe);
    encounter.lastLines.push(`${foe.name} falls. The way is open.`);
  }
  return result;
}

/** Step away from a live encounter: the foe gets one free bite. */
export function fleeEncounter(state) {
  const encounter = state.encounter;
  if (!encounter || !encounter.open) return null;
  const bite = partingBite(state.dice, encounter.foe);
  state.player.hp -= bite.damage;
  encounter.open = false;
  return bite.line;
}

/** The encounter menu, as the screen draws it. */
export function encounterMenuLines(encounter, terrain) {
  const lines = [];
  lines.push(`— ENCOUNTER: ${encounter.foe.name} (${encounter.foe.hp}/${encounter.foe.maxHp} HP) —`);
  lines.push(`Ground underfoot: ${terrain === '^' ? 'HIGH GROUND ^ — FLANK strikes +2' : 'flat rock — FLANK is risky here'}`);
  for (const stance of STANCES) lines.push(stance.label + '  ' + stance.blurb);
  lines.push('ESC — step away (the foe bites your back)');
  return lines;
}

/** A foe one step from the player, if any — the encounter trigger. */
export function foeBeside(state) {
  const { x, y } = state.player;
  for (const foe of state.foes) {
    if (Math.abs(foe.x - x) + Math.abs(foe.y - y) === 1) return foe;
  }
  return null;
}
