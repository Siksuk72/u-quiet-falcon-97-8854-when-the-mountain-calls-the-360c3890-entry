// The mountain pass itself: nine connected regions on one seeded grid.
// Each region is a named room; doors join neighbours, and each region carries
// one terrain character (high ground, chasm, dark, cursed, trees) that the
// gear and the stance system later read.

import { makeDice, pickFrom, rollBetween, shuffleList } from './random.js';

export const MAP_WIDTH = 78;
export const MAP_HEIGHT = 25;

/** The nine named regions of the pass, in grid order (row-major, 3 by 3). */
export const REGION_NAMES = [
  'Trailhead',
  'Thornwood',
  'Goat Track',
  'Wind Gap',
  'Chasm Crossing',
  'Lantern Hollow',
  'Curse Cairn',
  'Beast Den',
  'Summit Shrine',
];

/** One terrain flavour per region, shuffled by seed so no two passes match. */
const REGION_FLAVOURS = [
  'high-ground',
  'chasm',
  'dark',
  'cursed',
  'trees',
  'high-ground',
  'chasm',
  'dark',
  'trees',
];

const ROOM_WIDTH = 24;
const ROOM_HEIGHT = 7;
const ROOM_GAP_X = 2;
const ROOM_GAP_Y = 1;

/** Column, row and pixel bounds of region `index` on the grid. */
export function regionBounds(index) {
  const col = index % 3;
  const row = Math.floor(index / 3);
  const x = 1 + col * (ROOM_WIDTH + ROOM_GAP_X);
  const y = 1 + row * (ROOM_HEIGHT + ROOM_GAP_Y);
  return { col, row, x, y, width: ROOM_WIDTH, height: ROOM_HEIGHT };
}

/** Which region holds the grid cell (x, y), or -1 outside every room. */
export function regionAt(x, y) {
  for (let index = 0; index < 9; index += 1) {
    const bounds = regionBounds(index);
    if (x >= bounds.x && x < bounds.x + bounds.width && y >= bounds.y && y < bounds.y + bounds.height) return index;
  }
  return -1;
}

/** Build a fresh pass from a seed: tiles, regions, terrain and spawn points. */
export function buildPass(seed) {
  const dice = makeDice(seed);
  const tiles = [];
  for (let y = 0; y < MAP_HEIGHT; y += 1) {
    tiles.push(new Array(MAP_WIDTH).fill('#'));
  }
  const flavours = shuffleList(dice, REGION_FLAVOURS);
  const regions = [];
  for (let index = 0; index < 9; index += 1) {
    const bounds = regionBounds(index);
    const region = {
      index,
      name: REGION_NAMES[index],
      flavour: flavours[index],
      bounds,
      dark: flavours[index] === 'dark',
      cursed: flavours[index] === 'cursed',
    };
    regions.push(region);
    for (let y = bounds.y; y < bounds.y + bounds.height; y += 1) {
      for (let x = bounds.x; x < bounds.x + bounds.width; x += 1) {
        tiles[y][x] = '.';
      }
    }
    // Scatter the region's terrain character across its floor.
    if (region.flavour === 'high-ground') {
      for (let count = 0; count < 5; count += 1) {
        const x = bounds.x + 2 + Math.floor(dice() * (bounds.width - 4));
        const y = bounds.y + 1 + Math.floor(dice() * (bounds.height - 2));
        tiles[y][x] = '^';
      }
    } else if (region.flavour === 'chasm') {
      const chasmY = bounds.y + Math.floor(bounds.height / 2);
      for (let x = bounds.x + 1; x < bounds.x + bounds.width - 1; x += 1) {
        if (x !== bounds.x + Math.floor(bounds.width / 2)) tiles[chasmY][x] = '~';
      }
    } else if (region.flavour === 'trees') {
      for (let count = 0; count < 6; count += 1) {
        const x = bounds.x + 1 + Math.floor(dice() * (bounds.width - 2));
        const y = bounds.y + 1 + Math.floor(dice() * (bounds.height - 2));
        tiles[y][x] = 'T';
      }
    } else if (region.flavour === 'dark') {
      for (let count = 0; count < 4; count += 1) {
        const x = bounds.x + 1 + Math.floor(dice() * (bounds.width - 2));
        const y = bounds.y + 1 + Math.floor(dice() * (bounds.height - 2));
        tiles[y][x] = 'o';
      }
    }
  }
  // Cut a door through every shared wall, so all nine regions connect.
  for (let index = 0; index < 9; index += 1) {
    const bounds = regionBounds(index);
    const col = index % 3;
    const row = Math.floor(index / 3);
    if (col < 2) {
      const doorY = bounds.y + Math.floor(bounds.height / 2);
      tiles[doorY][bounds.x + bounds.width] = '.';
      tiles[doorY][bounds.x + bounds.width + 1] = '.';
    }
    if (row < 2) {
      const doorX = bounds.x + Math.floor(bounds.width / 2);
      tiles[bounds.y + bounds.height][doorX] = '.';
    }
  }
  return { seed, tiles, regions, dice };
}

/** A random open floor cell inside a region, clear of the given spots. */
export function openCellInRegion(pass, regionIndex, dice, taken) {
  const bounds = regionBounds(regionIndex);
  for (let tries = 0; tries < 80; tries += 1) {
    const x = bounds.x + 1 + Math.floor(dice() * (bounds.width - 2));
    const y = bounds.y + 1 + Math.floor(dice() * (bounds.height - 2));
    const tile = pass.tiles[y][x];
    if (tile !== '.' && tile !== '^') continue;
    if (taken.some((spot) => spot.x === x && spot.y === y)) continue;
    return { x, y };
  }
  return { x: bounds.x + 2, y: bounds.y + 2 };
}

/** The tile glyph at (x, y), '#' outside the map. */
export function tileAt(pass, x, y) {
  if (x < 0 || y < 0 || x >= MAP_WIDTH || y >= MAP_HEIGHT) return '#';
  return pass.tiles[y][x];
}

/** Whether a creature may stand on (x, y): floor or high ground, never wall/tree. */
export function isWalkableTile(tile) {
  return tile === '.' || tile === '^' || tile === 'o';
}

/** The pass's weather line, fixed by seed so every render agrees. */
export function weatherLine(pass, changed) {
  if (changed) return 'SNOW — the wind has turned; the pass is white';
  const weathers = [
    'CLEAR — thin cold air, good walking',
    'WIND — gusts tug at your cloak',
    'MIST — the far ridges are gone',
  ];
  return weathers[pass.seed % weathers.length];
}

/** Rewrite the pass for the return journey: one door collapses, the map changes. */
export function changePassForReturn(pass, dice) {
  // Collapse the door between two middle regions: the old route is gone.
  const collapsed = { x: 0, y: 0, regionA: 3, regionB: 4 };
  const boundsA = regionBounds(3);
  const doorY = boundsA.y + Math.floor(boundsA.height / 2);
  collapsed.x = boundsA.x + boundsA.width;
  collapsed.y = doorY;
  pass.tiles[doorY][boundsA.x + boundsA.width] = '#';
  pass.tiles[doorY][boundsA.x + boundsA.width + 1] = '#';
  // A rockfall blocks a second corridor, and a fresh chasm opens in the east.
  const boundsB = regionBounds(5);
  const rockY = boundsB.y + Math.floor(boundsB.height / 2);
  pass.tiles[rockY][boundsB.x - 1] = '#';
  pass.tiles[rockY][boundsB.x - 2] = '#';
  const boundsC = regionBounds(7);
  for (let x = boundsC.x + 4; x < boundsC.x + 12; x += 1) {
    if (pass.tiles[boundsC.y + 3][x] === '.') pass.tiles[boundsC.y + 3][x] = '~';
  }
  return collapsed;
}

/** How many turns the pass has stood unchanged, for the log line. */
export function passAgeLine(turns) {
  return `The pass has stood ${turns} turns — and now it moves.`;
}
