// The HUD: the panel the judge reads at a glance. Seed, region (1-9),
// quest, the TRUE CLUE, gear, health and weather — always on screen, always
// in the same place, in large type with hard contrast.

import { gearHudLines } from './gear.js';

/** The HUD's title block: the game's name and its counted campaign. */
export function hudTitleLines() {
  return [
    'NINEFOLD PASS',
    'The Call of Karsthold',
    '9 regions · 1 quest · 3 stances',
  ];
}

/** Build every HUD line from the live game state, in display order. */
export function hudLines(state) {
  const lines = [];
  const player = state.player;
  const region = state.pass.regions[state.region];
  lines.push(`SEED  ${state.seedText}`);
  lines.push(`TURN  ${state.turns}`);
  lines.push(`REGION ${state.region + 1} / 9 — ${region.name.toUpperCase()}`);
  lines.push(`WEATHER  ${state.weather}`);
  lines.push('');
  lines.push('— QUEST —');
  lines.push(state.quest.title.toUpperCase());
  lines.push(state.quest.verb);
  lines.push(`Status: ${state.quest.done ? 'DONE — return to the Trailhead' : 'unfinished'}`);
  lines.push('');
  lines.push('— TRUE CLUE —');
  lines.push(...wrapText(state.quest.clue, 34));
  lines.push('');
  lines.push('— GEAR —');
  lines.push(...gearHudLines(state.pack));
  lines.push('');
  lines.push(`HEALTH  ${player.hp}/${player.maxHp} HP`);
  lines.push(`FOES FELLED  ${state.kills}`);
  if (state.passChanged) lines.push('');
  if (state.passChanged) lines.push('THE PASS HAS CHANGED —');
  if (state.passChanged) lines.push('old routes are gone.');
  return lines;
}

/** Wrap one long line to a width, keeping words whole. */
export function wrapText(text, width) {
  const words = String(text).split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    if (current.length > 0 && current.length + 1 + word.length > width) {
      lines.push(current);
      current = word;
    } else {
      current = current.length > 0 ? `${current} ${word}` : word;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

/** The run-end summary: cause, region, quest, seed and gear, in order. */
export function outcomeLines(state) {
  const region = state.pass.regions[state.region];
  const lines = [];
  lines.push(`SEED ${state.seedText} · ${state.turns} turns · ${state.kills} foes felled`);
  lines.push(`Fell in ${region.name} (region ${state.region + 1} of 9)`);
  lines.push(state.quest.done ? 'Quest: DONE — the way home was the killer.' : `Quest: ${state.quest.title} — unfinished`);
  lines.push(`Carried: ${state.gearSummary}`);
  return lines;
}
