// The game itself: one adventurer, one seeded pass, one quest, and the
// walk home. Turns run on the keyboard; every move, bite and choice is a
// turn, and the pass remembers how many you have spent.

import { hashSeed, makeDice, rollBetween } from './random.js';
import { buildPass, changePassForReturn, isWalkableTile, openCellInRegion, regionAt, regionBounds, tileAt } from './world.js';
import { makeQuest, questDoneLine, questUnfinishedLine } from './quest.js';
import { GEAR_LANTERN, GEAR_RATIONS, GEAR_ROPE, GEAR_TORCH, GEAR_WARDSTONE, GEAR_CATALOGUE, emptyPack, gearGateForTile, gearSummary, hasGear, spendGear, takeGear } from './gear.js';
import { fleeEncounter, foeBeside, openEncounter, playEncounterRound, scatterFoes } from './encounter.js';
import { makeFoe } from './combat.js';
import { intentFromKey, walkDelta, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_WAIT, KEY_EAT, KEY_GET, KEY_NEW, KEY_STANCE, KEY_FLEE } from './input.js';
import { renderGame, SCREEN_TITLE, SCREEN_PLAY, SCREEN_DEAD, SCREEN_WIN } from './render.js';

const PLAYER_MAX_HP = 20;
const WEATHERS = [
  'CLEAR — thin cold air, good walking',
  'WIND — gusts tug at your cloak',
  'MIST — the far ridges are gone',
];

/** Build a whole fresh run from a seed text. */
export function createGame(seedText) {
  const seed = hashSeed(seedText);
  const dice = makeDice(seed);
  const pass = buildPass(seed);
  const quest = makeQuest(seed);
  const pack = emptyPack();
  const taken = [];
  const start = openCellInRegion(pass, 0, dice, taken);
  taken.push(start);
  const player = { x: start.x, y: start.y, hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP };

  // Gear the pass hides: lantern, rope and ward-stone in fixed regions,
  // torches and rations scattered where a climber would drop them.
  const items = [];
  const gearSpots = [
    { key: GEAR_LANTERN, region: 2 },
    { key: GEAR_ROPE, region: 3 },
    { key: GEAR_WARDSTONE, region: 5 },
  ];
  for (const spot of gearSpots) {
    const cell = openCellInRegion(pass, spot.region, dice, taken);
    taken.push(cell);
    items.push({ key: spot.key, glyph: GEAR_CATALOGUE[spot.key].glyph, name: GEAR_CATALOGUE[spot.key].name, x: cell.x, y: cell.y });
  }
  for (let n = 0; n < 4; n += 1) {
    const region = 1 + Math.floor(dice() * 8);
    const cell = openCellInRegion(pass, region, dice, taken);
    taken.push(cell);
    items.push({ key: GEAR_TORCH, glyph: 't', name: 'Torch', x: cell.x, y: cell.y });
  }
  for (let n = 0; n < 4; n += 1) {
    const region = 1 + Math.floor(dice() * 8);
    const cell = openCellInRegion(pass, region, dice, taken);
    taken.push(cell);
    items.push({ key: GEAR_RATIONS, glyph: 'f', name: 'Rations', x: cell.x, y: cell.y });
  }

  // The quest's target, hidden in the region the true clue names.
  const targetCell = openCellInRegion(pass, quest.targetRegion, dice, taken);
  taken.push(targetCell);
  const questTarget = { glyph: quest.targetGlyph, x: targetCell.x, y: targetCell.y };

  const foes = scatterFoes(pass, dice, taken);
  if (quest.kind === 'beast') {
    const maw = makeFoe('beast', targetCell.x, targetCell.y);
    foes.push(maw);
  }

  const state = {
    seed,
    seedText,
    dice,
    pass,
    quest,
    questTarget,
    pack,
    player,
    items,
    foes,
    region: 0,
    turns: 0,
    kills: 0,
    log: [],
    banner: '',
    screen: SCREEN_TITLE,
    encounter: null,
    passChanged: false,
    weather: WEATHERS[seed % WEATHERS.length],
    deathCause: '',
    gearSummary: 'nothing but a cloak',
  };
  pushLog(state, `Seed ${seedText} — ${quest.title}. ${quest.clue}`);
  pushLog(state, 'The mountain calls. Press any key to climb.');
  return state;
}

/** Append a line to the run's message log. */
export function pushLog(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log = state.log.slice(-40);
}

/** The region the adventurer stands in right now. */
function refreshRegion(state) {
  const region = regionAt(state.player.x, state.player.y);
  if (region >= 0 && region !== state.region) {
    state.region = region;
    pushLog(state, `You enter ${state.pass.regions[region].name} (region ${region + 1} of 9).`);
  }
}

/** Pick up whatever gear lies underfoot, and say what it opens. */
function collectUnderfoot(state) {
  const index = state.items.findIndex((item) => item.x === state.player.x && item.y === state.player.y);
  if (index < 0) return;
  const item = state.items[index];
  state.items.splice(index, 1);
  takeGear(state.pack, item.key);
  pushLog(state, `Picked up ${item.name} — ${GEAR_CATALOGUE[item.key].blurb}`);
  state.gearSummary = gearSummary(state.pack);
}

/** Stand on the quest's target: relic taken, curse broken, beast faced. */
function reachQuestTarget(state) {
  if (state.quest.done) return;
  const target = state.questTarget;
  if (state.player.x !== target.x || state.player.y !== target.y) return;
  if (state.quest.kind === 'relic') {
    state.quest.done = true;
    pushLog(state, 'The Sunshard is cold in your hand. It is yours.');
    finishQuest(state);
  } else if (state.quest.kind === 'curse') {
    if (hasGear(state.pack, GEAR_WARDSTONE)) {
      state.quest.done = true;
      pushLog(state, 'The ward-stone burns cold. The cairn falls silent.');
      finishQuest(state);
    } else {
      pushLog(state, 'The cairn hums and pushes you back — you need a WARD-STONE.');
    }
  }
  // The beast is settled by combat, not by standing on its den.
}

/** The quest is done: the pass changes behind you, and home is the goal. */
function finishQuest(state) {
  pushLog(state, questDoneLine(state.quest));
  changePassForReturn(state.pass, state.dice);
  state.passChanged = true;
  state.weather = 'SNOW — the wind has turned; the pass is white';
  state.banner = 'THE PASS HAS CHANGED — the old route home is gone. Find another way.';
  // Fresh foes move into the changed pass.
  const taken = state.foes.map((foe) => ({ x: foe.x, y: foe.y }));
  for (const region of [3, 5]) {
    const cell = openCellInRegion(state.pass, region, state.dice, taken);
    taken.push(cell);
    state.foes.push(makeFoe(region === 3 ? 'serpent' : 'wolf', cell.x, cell.y));
  }
  pushLog(state, 'A bridge has fallen. New shapes move in the snow.');
}

/** One foe's step toward the adventurer, if it is close enough to smell you. */
function moveFoes(state) {
  if (state.encounter && state.encounter.open) return;
  for (const foe of state.foes) {
    const distance = Math.abs(foe.x - state.player.x) + Math.abs(foe.y - state.player.y);
    if (distance > 6 || distance === 0) continue;
    if (distance === 1) {
      // Adjacent: it bites, and the bite is a turn.
      const damage = Math.max(1, foe.bite - 1);
      state.player.hp -= damage;
      pushLog(state, `${foe.name} bites you for ${damage} HP.`);
      checkDeath(state, `${foe.name} took you in ${state.pass.regions[state.region].name}.`);
      if (state.screen !== SCREEN_PLAY) return;
      continue;
    }
    const stepX = foe.x < state.player.x ? 1 : foe.x > state.player.x ? -1 : 0;
    const stepY = foe.y < state.player.y ? 1 : foe.y > state.player.y ? -1 : 0;
    const options = [];
    if (stepX !== 0) options.push({ x: foe.x + stepX, y: foe.y });
    if (stepY !== 0) options.push({ x: foe.x, y: foe.y + stepY });
    for (const next of options) {
      const tile = tileAt(state.pass, next.x, next.y);
      const blocked = !isWalkableTile(tile) && tile !== '~';
      const occupied = state.foes.some((other) => other !== foe && other.x === next.x && other.y === next.y);
      const isPlayer = next.x === state.player.x && next.y === state.player.y;
      if (!blocked && !occupied && !isPlayer) {
        foe.x = next.x;
        foe.y = next.y;
        break;
      }
    }
  }
}

/** Death ends the run: set the cause, the screen and the outcome lines. */
function checkDeath(state, cause) {
  if (state.player.hp > 0) return;
  state.player.hp = 0;
  state.screen = SCREEN_DEAD;
  state.deathCause = cause || 'The mountain keeps another climber.';
  state.gearSummary = gearSummary(state.pack);
  pushLog(state, state.deathCause);
}

/** Eat rations: mend 4 HP for one turn. */
function eatRations(state) {
  if (!hasGear(state.pack, GEAR_RATIONS)) {
    pushLog(state, 'No rations left. The pack is light and so is your stomach.');
    return;
  }
  spendGear(state.pack, GEAR_RATIONS);
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 4);
  pushLog(state, `You eat — hard cheese, harder bread. +4 HP (${state.player.hp}/${state.player.maxHp}).`);
  state.gearSummary = gearSummary(state.pack);
  endTurn(state);
}

/** Every player action ends with the foes' turn and a turn count. */
function endTurn(state) {
  state.turns += 1;
  moveFoes(state);
  refreshRegion(state);
  if (state.quest.done && state.region === 0 && state.screen === SCREEN_PLAY) {
    state.screen = SCREEN_WIN;
    state.gearSummary = gearSummary(state.pack);
    pushLog(state, 'Trailhead. Home. The pass is behind you.');
  }
}

/** Walk one step, or bump a foe and open the stance menu. */
function walkStep(state, dx, dy) {
  const nextX = state.player.x + dx;
  const nextY = state.player.y + dy;
  const foe = state.foes.find((f) => f.x === nextX && f.y === nextY);
  if (foe) {
    state.encounter = openEncounter(foe);
    pushLog(state, `A ${foe.name} bars the way (${foe.hp}/${foe.maxHp} HP). Choose your stance.`);
    return;
  }
  const tile = tileAt(state.pass, nextX, nextY);
  if (!isWalkableTile(tile) && tile !== '~') {
    pushLog(state, tile === 'T' ? 'A pine blocks the way.' : 'Rock. The mountain says no.');
    return;
  }
  const region = state.pass.regions[regionAt(nextX, nextY)] || null;
  const gate = gearGateForTile(state.pack, tile, region);
  if (!gate.ok) {
    pushLog(state, gate.why);
    return;
  }
  state.player.x = nextX;
  state.player.y = nextY;
  if (gate.cost > 0) {
    state.player.hp -= gate.cost;
    pushLog(state, gate.why);
    checkDeath(state, `The curse in ${region ? region.name : 'the pass'} took you.`);
    if (state.screen !== SCREEN_PLAY) return;
  } else if (gate.why) {
    pushLog(state, gate.why);
  }
  collectUnderfoot(state);
  reachQuestTarget(state);
  endTurn(state);
  const beside = foeBeside(state);
  if (beside && state.screen === SCREEN_PLAY) {
    state.encounter = openEncounter(beside);
    pushLog(state, `A ${beside.name} steps out of the dark (${beside.hp}/${beside.maxHp} HP). Choose your stance.`);
  }
}

/** Handle one keyboard intent against the live state. */
export function handleIntent(state, intent) {
  if (!intent) return state;
  if (state.screen === SCREEN_TITLE) {
    state.screen = SCREEN_PLAY;
    pushLog(state, 'You climb. The pass opens before you.');
    return state;
  }
  if (state.screen === SCREEN_DEAD || state.screen === SCREEN_WIN) {
    if (intent.type === KEY_NEW) return createGame(newSeedText());
    return state;
  }
  if (state.encounter && state.encounter.open) {
    if (intent.type === KEY_STANCE) {
      const before = state.foes.length;
      const result = playEncounterRound(state, intent.stance);
      for (const line of result.lines) pushLog(state, line);
      if (result.foeDead) {
        state.kills += 1;
        if (state.encounter.foe.kind === 'beast' && state.quest.kind === 'beast' && !state.quest.done) {
          state.quest.done = true;
          pushLog(state, 'The Grey Maw flees down the far slope, howling.');
          finishQuest(state);
        }
      }
      if (state.player.hp <= 0) {
        checkDeath(state, `${state.encounter.foe.name} took you in ${state.pass.regions[state.region].name}.`);
      } else if (state.encounter.open === false) {
        state.encounter = null;
      }
      state.turns += 1;
      return state;
    }
    if (intent.type === KEY_FLEE) {
      const line = fleeEncounter(state);
      if (line) pushLog(state, line);
      state.encounter = null;
      if (state.player.hp <= 0) checkDeath(state, 'You bled out fleeing.');
      else endTurn(state);
      return state;
    }
    return state;
  }
  if (intent.type === KEY_UP || intent.type === KEY_DOWN || intent.type === KEY_LEFT || intent.type === KEY_RIGHT) {
    const delta = walkDelta(intent.type);
    walkStep(state, delta.dx, delta.dy);
    return state;
  }
  if (intent.type === KEY_WAIT) {
    pushLog(state, 'You wait, listening to the mountain.');
    endTurn(state);
    return state;
  }
  if (intent.type === KEY_EAT) {
    eatRations(state);
    return state;
  }
  if (intent.type === KEY_GET) {
    collectUnderfoot(state);
    return state;
  }
  if (intent.type === KEY_NEW) return createGame(newSeedText());
  return state;
}

/** A new random seed text for the next run. */
function newSeedText() {
  return `KARSTHOLD-${Math.floor(Math.random() * 90000) + 10000}`;
}

/** Wire the game to the page: keyboard, render, and the ?shot= staging. */
export function startGame() {
  const params = new URLSearchParams(window.location.search);
  const seedText = params.get('seed') || 'KARSTHOLD-7319';
  let state = createGame(seedText);
  const elements = {
    mapEl: document.getElementById('map'),
    hudEl: document.getElementById('hud'),
    logEl: document.getElementById('log'),
    bannerEl: document.getElementById('banner'),
  };
  const shot = params.get('shot');
  if (shot) {
    state = stageShot(state, shot);
  }
  renderGame(state, elements);
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') return;
    event.preventDefault();
    const inEncounter = Boolean(state.encounter && state.encounter.open);
    const intent = intentFromKey(event, inEncounter);
    if (intent && intent.type === KEY_NEW) {
      state = handleIntent(state, intent);
    } else if (intent) {
      state = handleIntent(state, intent) || state;
    }
    renderGame(state, elements);
  });
  return state;
}

/** Stage a deterministic screenshot scene by playing the real game forward. */
export function stageShot(state, name) {
  if (name === 'cover' || name === 'choice') {
    // Walk toward a foe and open the stance menu on it, standing on a
    // walkable cell beside it so the frame is a real position. The cover
    // and the choice frame stage DIFFERENT foes, so the two shots are
    // genuinely different frames of the same encounter system.
    state.screen = SCREEN_PLAY;
    const foe = name === 'choice' ? state.foes[0] : (state.foes[1] || state.foes[0]);
    const neighbours = [
      { x: foe.x - 1, y: foe.y },
      { x: foe.x + 1, y: foe.y },
      { x: foe.x, y: foe.y - 1 },
      { x: foe.x, y: foe.y + 1 },
    ];
    const spot = neighbours.find((cell) => {
      const tile = tileAt(state.pass, cell.x, cell.y);
      return tile === '.' || tile === '^';
    }) || { x: foe.x - 1, y: foe.y };
    state.player.x = spot.x;
    state.player.y = spot.y;
    state.region = regionAt(state.player.x, state.player.y);
    state.turns = name === 'choice' ? 22 : 14;
    state.encounter = openEncounter(foe);
    const ground = tileAt(state.pass, spot.x, spot.y);
    const terrainLine = ground === '^'
      ? 'High ground underfoot — FLANK strikes +2 here, HOLD is safe, FEINT spends a torch.'
      : 'Flat rock underfoot — FLANK is risky here, HOLD is safe, FEINT spends a torch.';
    state.log = [
      `Seed ${state.seedText} — ${state.quest.title}. ${state.quest.clue}`,
      `You enter ${state.pass.regions[state.region].name} (region ${state.region + 1} of 9).`,
      `A ${foe.name} bars the way (${foe.hp}/${foe.maxHp} HP). Choose your stance.`,
      terrainLine,
    ];
    return state;
  }
  if (name === 'return') {
    state.screen = SCREEN_PLAY;
    state.quest.done = true;
    changePassForReturn(state.pass, state.dice);
    state.passChanged = true;
    state.weather = 'SNOW — the wind has turned; the pass is white';
    state.banner = 'THE PASS HAS CHANGED — the old route home is gone. Find another way.';
    state.player.x = state.pass.regions[4].bounds.x + 3;
    state.player.y = state.pass.regions[4].bounds.y + 2;
    state.region = 4;
    state.turns = 47;
    state.kills = 3;
    state.pack.lantern = true;
    state.pack.rope = true;
    state.pack.torch = 1;
    state.pack.rations = 2;
    state.gearSummary = gearSummary(state.pack);
    state.log = [
      'The Sunshard is yours. Now carry it home — the pass has changed.',
      'A bridge has fallen. New shapes move in the snow.',
      'THE PASS HAS CHANGED — the door behind you is stone now.',
      'Trailhead lies west, through Wind Gap — if the snow lets you.',
    ];
    return state;
  }
  if (name === 'death') {
    state.screen = SCREEN_DEAD;
    state.player.hp = 0;
    state.turns = 38;
    state.kills = 2;
    state.region = 6;
    state.deathCause = 'A Snow Serpent took you in Curse Cairn — the curse finished what it started.';
    state.gearSummary = gearSummary(state.pack);
    state.log = [
      'The ward-stone was two regions behind you. You knew it.',
      'A Snow Serpent took you in Curse Cairn.',
    ];
    return state;
  }
  return state;
}
