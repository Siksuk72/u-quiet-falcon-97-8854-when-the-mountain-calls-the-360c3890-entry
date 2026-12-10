// The seed's one quest: exactly one of relic, curse or beast, with a TRUE CLUE
// that names the region where the truth lies. The clue is always honest —
// the challenge is reaching it, not guessing whether to trust it.

import { makeDice, pickFrom, rollBetween } from './random.js';
import { REGION_NAMES } from './world.js';

export const QUEST_RELIC = 'relic';
export const QUEST_CURSE = 'curse';
export const QUEST_BEAST = 'beast';

/** The three quest kinds, each with its own target glyph and verb. */
export const QUEST_KINDS = {
  [QUEST_RELIC]: {
    kind: QUEST_RELIC,
    title: 'Recover the Relic',
    targetGlyph: 'R',
    targetName: 'the Sunshard',
    verb: 'Take the Sunshard and carry it home',
  },
  [QUEST_CURSE]: {
    kind: QUEST_CURSE,
    title: 'Break the Curse',
    targetGlyph: 'C',
    targetName: 'the Cairn of Whispers',
    verb: 'Stand at the cairn with a ward-stone and break it',
  },
  [QUEST_BEAST]: {
    kind: QUEST_BEAST,
    title: 'Drive Out the Beast',
    targetGlyph: 'B',
    targetName: 'the Grey Maw',
    verb: 'Face the Grey Maw and drive it from the pass',
  },
};

/** Clue wordings, one per kind, naming the true region by name. */
const CLUE_LINES = {
  [QUEST_RELIC]: [
    'A shepherd swears the Sunshard glints where the lanterns went dark',
    'Old Mara says the relic sleeps beneath the hollow that eats light',
    'The last climber scratched: SUNSHARD — WHERE NO LANTERN BURNS',
  ],
  [QUEST_CURSE]: [
    'The cairn hums only where the stones stand crooked and cold',
    'A goatherd whispers the curse sits in the cairn the wind avoids',
    'Burnt into a trail post: THE WHISPERS LIVE IN THE CAIRN',
  ],
  [QUEST_BEAST]: [
    'Tracks the size of dinner plates end where the goats will not go',
    'The beast dens where the pass narrows and the bones pile up',
    'A hunter’s note: GREY MAW — FOLLOW THE BONES, NOT THE PATH',
  ],
};

/**
 * Choose the seed's one quest: kind, the region hiding its target, and the
 * true clue. The target region is never the Trailhead, and never the same
 * region that holds the lantern.
 */
export function makeQuest(seed) {
  const dice = makeDice(seed + 101);
  const kinds = [QUEST_RELIC, QUEST_CURSE, QUEST_BEAST];
  const kind = kinds[seed % 3];
  const base = QUEST_KINDS[kind];
  const targetRegion = 2 + Math.floor(dice() * 7);
  const clue = `${pickFrom(dice, CLUE_LINES[kind])} — ${REGION_NAMES[targetRegion].toUpperCase()}.`;
  return {
    kind: base.kind,
    title: base.title,
    targetGlyph: base.targetGlyph,
    targetName: base.targetName,
    verb: base.verb,
    targetRegion,
    targetRegionName: REGION_NAMES[targetRegion],
    clue,
    done: false,
    turnsToComplete: 0,
  };
}

/** One line for the HUD: quest title plus its true clue, always shown. */
export function questHudLine(quest) {
  return `${quest.title} — ${quest.clue}`;
}

/** The outcome line written when the quest is finished. */
export function questDoneLine(quest) {
  if (quest.kind === QUEST_RELIC) return 'The Sunshard is yours. Now carry it home — the pass has changed.';
  if (quest.kind === QUEST_CURSE) return 'The cairn falls silent. The whispers let go. Now get home.';
  return 'The Grey Maw flees down the far slope. The pass is yours — get home.';
}

/** The run-end line for a quest left unfinished. */
export function questUnfinishedLine(quest) {
  return `${quest.title} — unfinished. ${quest.targetName} still waits in ${quest.targetRegionName}.`;
}
