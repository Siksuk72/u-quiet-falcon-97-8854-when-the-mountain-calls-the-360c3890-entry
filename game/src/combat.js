// Combat: one round of an ordinary encounter, decided by stance, terrain
// and what the adventurer carries. Every stance changes the odds and the
// story — HOLD is safe, FLANK is bold on high ground, FEINT spends a torch
// to steal a turn. There is no right answer, only a trade.

import { rollDie } from './random.js';
import { GEAR_TORCH, hasGear, spendGear } from './gear.js';

export const STANCE_HOLD = 'hold';
export const STANCE_FLANK = 'flank';
export const STANCE_FEINT = 'feint';

/** The three stances, as the encounter menu shows them. */
export const STANCES = [
  {
    key: STANCE_HOLD,
    label: '1 — HOLD',
    blurb: 'Shield up, feet set. Half damage in, a sure counter out.',
  },
  {
    key: STANCE_FLANK,
    label: '2 — FLANK',
    blurb: 'Circle for the high ground. +2 to hit on ^, exposed on flat.',
  },
  {
    key: STANCE_FEINT,
    label: '3 — FEINT',
    blurb: 'Throw a torch (1) to blind the foe: it loses its whole turn.',
  },
];

/** What a foe is: glyph, name, hit points and how hard it bites. */
export function makeFoe(kind, x, y) {
  const kinds = {
    wolf: { glyph: 'w', name: 'Ridge Wolf', hp: 6, bite: 2, dodge: 2 },
    bat: { glyph: 'b', name: 'Cave Bat', hp: 4, bite: 1, dodge: 4 },
    goat: { glyph: 'g', name: 'Stone Goat', hp: 8, bite: 2, dodge: 1 },
    serpent: { glyph: 's', name: 'Snow Serpent', hp: 7, bite: 3, dodge: 2 },
    beast: { glyph: 'B', name: 'the Grey Maw', hp: 14, bite: 4, dodge: 2 },
  };
  const base = kinds[kind] || kinds.wolf;
  return { kind, ...base, x, y, maxHp: base.hp };
}

/**
 * Resolve one combat round. `terrain` is the tile under the adventurer:
 * '^' is high ground, '.' is flat. Returns what happened, as log lines,
 * and the new hit points on both sides.
 */
export function resolveCombatRound(dice, stance, player, foe, terrain, pack) {
  const lines = [];
  let foeHp = foe.hp;
  let playerHp = player.hp;
  const onHighGround = terrain === '^';
  let foeSkipsTurn = false;

  if (stance === STANCE_FEINT) {
    if (!hasGear(pack, GEAR_TORCH)) {
      lines.push('FEINT fails — no torch to throw. The foe grins.');
    } else {
      spendGear(pack, GEAR_TORCH);
      foeSkipsTurn = true;
      lines.push('FEINT — torch flares in its eyes! It stumbles, blind.');
    }
  }

  // The adventurer's strike: base 1d6 + stance and terrain.
  let toHit = 3;
  let damage = rollDie(dice, 6);
  if (stance === STANCE_HOLD) {
    toHit += 1;
    damage = Math.max(1, damage - 1);
    lines.push('HOLD — steady swing, no flourish.');
  } else if (stance === STANCE_FLANK) {
    if (onHighGround) {
      toHit += 2;
      damage += 2;
      lines.push('FLANK from the high ground — the slope lends your arm (+2).');
    } else {
      toHit -= 1;
      damage += 1;
      lines.push('FLANK on flat rock — you overreach, exposed (-1 to hit).');
    }
  } else if (stance === STANCE_FEINT && foeSkipsTurn) {
    toHit += 1;
    lines.push('It cannot see you coming.');
  }
  const hitRoll = rollDie(dice, 6) + toHit;
  const dodgeRoll = rollDie(dice, 6) + foe.dodge;
  if (hitRoll >= dodgeRoll) {
    foeHp -= damage;
    lines.push(`Your strike lands for ${damage} (${foe.name} ${Math.max(0, foeHp)}/${foe.maxHp} HP).`);
  } else {
    lines.push(`Your strike misses — ${foe.name} slips aside.`);
  }

  // The foe's answer, unless blinded, and halved behind a held shield.
  if (foeHp > 0 && !foeSkipsTurn) {
    const foeHit = rollDie(dice, 6) + 3;
    const playerDodge = rollDie(dice, 6) + (stance === STANCE_HOLD ? 3 : 1);
    if (foeHit >= playerDodge) {
      let bite = foe.bite;
      if (stance === STANCE_HOLD) {
        bite = Math.max(1, Math.floor(bite / 2));
        lines.push(`It bites, but your held shield takes the worst (${bite} HP).`);
      } else {
        lines.push(`It bites you for ${bite} HP.`);
      }
      playerHp -= bite;
    } else {
      lines.push(`Its bite finds only air.`);
    }
  } else if (foeHp > 0 && foeSkipsTurn) {
    lines.push('Blinded, it snaps at nothing.');
  }
  return { lines, foeHp, playerHp, foeDead: foeHp <= 0 };
}

/** A foe's free bite when the adventurer walks away from a live encounter. */
export function partingBite(dice, foe) {
  const damage = Math.max(1, foe.bite - 1);
  return { damage, line: `${foe.name} snaps at your back as you pull away (-${damage} HP).` };
}
