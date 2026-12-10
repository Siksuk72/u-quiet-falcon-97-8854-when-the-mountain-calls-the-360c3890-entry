// The screenshot scenes: four real renders of this game's own code, each
// staged by playing the live rules forward from one fixed seed. The first
// by name is the cover. No image is ever edited, composited or borrowed.

export const SHOT_SEED = 'KARSTHOLD-7319';

/** Each scene: its file name, its URL query, and what it must show. */
export const SHOT_SCENES = [
  {
    file: '1-cover.png',
    query: '?shot=cover&seed=KARSTHOLD-7319',
    shows: '@ on the ASCII map, HUD with seed / region / quest / true clue / gear, and an ordinary encounter with its stance menu.',
  },
  {
    file: '2-choice.png',
    query: '?shot=choice&seed=KARSTHOLD-7319',
    shows: 'The same ordinary encounter, close in: HOLD / FLANK / FEINT with the terrain note that changes the odds.',
  },
  {
    file: '3-return.png',
    query: '?shot=return&seed=KARSTHOLD-7319',
    shows: 'The pass changed on the way back: snow, a fallen bridge, and the banner naming the lost route.',
  },
  {
    file: '4-death.png',
    query: '?shot=death&seed=KARSTHOLD-7319',
    shows: 'The run ends: cause of death, region, quest status, seed and gear carried.',
  },
];

/** The scene for a file name, or the cover when the name is unknown. */
export function sceneForFile(file) {
  return SHOT_SCENES.find((scene) => scene.file === file) || SHOT_SCENES[0];
}
