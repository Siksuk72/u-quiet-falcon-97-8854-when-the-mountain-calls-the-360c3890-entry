// Rendering: the ASCII map, the HUD panel, the message log and every
// screen of the game, drawn into plain DOM so a browser shows it with no
// build step and no network. The map is one <pre>; the panels are text.

import { MAP_HEIGHT, MAP_WIDTH, regionAt, tileAt } from './world.js';
import { hudLines, hudTitleLines, outcomeLines } from './hud.js';
import { encounterMenuLines } from './encounter.js';

/** Colours for each glyph, so the map reads at a glance. */
const GLYPH_COLOURS = {
  '@': '#ffd75e',
  '#': '#5a6b7a',
  '.': '#8a97a3',
  '^': '#c98f2e',
  '~': '#4fa3c9',
  T: '#4d8a4d',
  o: '#6b5a8a',
  w: '#e06a6a',
  b: '#b06ab0',
  g: '#c9a86a',
  s: '#7ac9a3',
  B: '#ff5e5e',
  l: '#ffd75e',
  r: '#c9a86a',
  t: '#ff9a3c',
  f: '#d8b25e',
  R: '#7ad0ff',
  C: '#b06ab0',
};

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_DEAD = 'dead';
export const SCREEN_WIN = 'win';

/** Escape one glyph for safe HTML text. */
function escapeGlyph(glyph) {
  return glyph === '<' ? '&lt;' : glyph === '>' ? '&gt;' : glyph === '&' ? '&amp;' : glyph;
}

/** The map as coloured spans, with the player, foes and gear drawn on it. */
export function renderMapHtml(state) {
  const rows = [];
  const playerRegion = state.pass.regions[state.region];
  const inDark = playerRegion.dark && !state.pack.lantern;
  for (let y = 0; y < MAP_HEIGHT; y += 1) {
    let row = '';
    for (let x = 0; x < MAP_WIDTH; x += 1) {
      let glyph = tileAt(state.pass, x, y);
      let colour = GLYPH_COLOURS[glyph] || '#8a97a3';
      const foe = state.foes.find((f) => f.x === x && f.y === y);
      const item = state.items.find((i) => i.x === x && i.y === y);
      const target = state.questTarget && state.questTarget.x === x && state.questTarget.y === y ? state.questTarget : null;
      if (target && !state.quest.done) {
        glyph = target.glyph;
        colour = GLYPH_COLOURS[glyph] || '#7ad0ff';
      } else if (item) {
        glyph = item.glyph;
        colour = GLYPH_COLOURS[glyph] || '#ffd75e';
      } else if (foe) {
        glyph = foe.glyph;
        colour = GLYPH_COLOURS[foe.glyph] || '#e06a6a';
      }
      if (state.player.x === x && state.player.y === y) {
        glyph = '@';
        colour = GLYPH_COLOURS['@'];
      }
      // In the dark without a lantern, far cells fade to black.
      const distance = Math.abs(x - state.player.x) + Math.abs(y - state.player.y);
      if (inDark && distance > 2 && glyph !== '@') {
        row += '<span style="color:#1a222c">·</span>';
        continue;
      }
      row += `<span style="color:${colour}">${escapeGlyph(glyph)}</span>`;
    }
    rows.push(row);
  }
  return rows.join('\n');
}

/** Draw the whole game into the page's three panels. */
export function renderGame(state, elements) {
  const { mapEl, hudEl, logEl, bannerEl } = elements;
  if (state.screen === SCREEN_TITLE) {
    mapEl.innerHTML = titleScreenHtml(state);
    hudEl.innerHTML = hudTitleHtml();
    logEl.innerHTML = logHtml(['Press any key to answer the mountain.', 'Arrows / HJKL to walk · bump a foe to fight · 1/2/3 choose a stance · E eat rations']);
    bannerEl.textContent = '';
    return;
  }
  mapEl.innerHTML = renderMapHtml(state);
  hudEl.innerHTML = hudHtml(state);
  logEl.innerHTML = logHtml(state.log);
  bannerEl.textContent = state.banner || '';
  if (state.screen === SCREEN_DEAD || state.screen === SCREEN_WIN) {
    mapEl.innerHTML = outcomeScreenHtml(state);
    bannerEl.textContent = state.screen === SCREEN_WIN ? '— THE PASS IS BEHIND YOU —' : '— THE MOUNTAIN KEEPS YOU —';
  }
}

/** The title screen, drawn as ASCII art inside the map panel. */
function titleScreenHtml(state) {
  const art = [
    '',
    '',
    '        ███╗   ██╗██╗███╗   ██╗███████╗███████╗ ██████╗ ██╗     ██████╗ ',
    '        ████╗  ██║██║████╗  ██║██╔════╝██╔════╝██╔═══██╗██║     ██╔══██╗',
    '        ██╔██╗ ██║██║██╔██╗ ██║█████╗  █████╗  ██║   ██║██║     ██║  ██║',
    '        ██║╚██╗██║██║██║╚██╗██║██╔══╝  ██╔══╝  ██║   ██║██║     ██║  ██║',
    '        ██║ ╚████║██║██║ ╚████║███████╗██║     ╚██████╔╝███████╗██████╔╝',
    '        ╚═╝  ╚═══╝╚═╝╚═╝  ╚═══╝╚══════╝╚═╝      ╚═════╝ ╚══════╝╚═════╝ ',
    '',
    '                    P A S S   —   The Call of Karsthold',
    '',
    '        9 regions · 1 quest · 3 stances · gear that opens the way',
    '',
    `        Seed ${state.seedText} — Quest: ${state.quest.title}`,
    `        ${state.quest.clue}`,
    '',
    '        Walk with arrows or HJKL. Bump a foe and choose a stance:',
    '        1 HOLD — safe · 2 FLANK — high ground pays · 3 FEINT — torch',
    '        E eats rations. Reach the quest, then walk home — the pass',
    '        will not be the same on the way back.',
    '',
    '        ASCII art original — no borrowed sprites, no borrowed maps.',
  ];
  return art.map((line) => `<span style="color:#d8c98a">${escapeHtml(line)}</span>`).join('\n');
}

/** The HUD panel as HTML. The stance menu comes first, right under the
 * title, so the choice is on screen the moment an encounter opens. */
function hudHtml(state) {
  const title = hudTitleLines();
  const lines = hudLines(state);
  let html = title.map((line, i) => `<div class="hud-title${i === 0 ? ' hud-title-big' : ''}">${escapeHtml(line)}</div>`).join('');
  if (state.encounter && state.encounter.open) {
    const terrain = tileAt(state.pass, state.player.x, state.player.y);
    const menu = encounterMenuLines(state.encounter, terrain);
    html += '<div class="encounter-box">' + menu.map((line) => `<div>${escapeHtml(line)}</div>`).join('') + '</div>';
  }
  html += lines.map((line) => `<div class="hud-line">${escapeHtml(line) || '&nbsp;'}</div>`).join('');
  html += '<div class="credits">ASCII art original · NINEFOLD PASS · no itch.io art used</div>';
  return html;
}

/** The small title block shown beside the title screen. */
function hudTitleHtml() {
  return [
    '<div class="hud-title hud-title-big">NINEFOLD PASS</div>',
    '<div class="hud-title">The Call of Karsthold</div>',
    '<div class="hud-line">9 regions · 1 quest · 3 stances</div>',
    '<div class="hud-line">&nbsp;</div>',
    '<div class="hud-line">HOW TO PLAY</div>',
    '<div class="hud-line">Arrows / HJKL — walk one turn</div>',
    '<div class="hud-line">Bump a foe — open the stance menu</div>',
    '<div class="hud-line">1 HOLD · 2 FLANK · 3 FEINT</div>',
    '<div class="hud-line">E — eat rations (+4 HP)</div>',
    '<div class="hud-line">G — pick up gear underfoot</div>',
    '<div class="hud-line">R — new seed · N — new run</div>',
    '<div class="hud-line">&nbsp;</div>',
    '<div class="hud-line">Gear gates danger:</div>',
    '<div class="hud-line">Lantern opens the dark,</div>',
    '<div class="hud-line">Rope crosses the chasm,</div>',
    '<div class="hud-line">Ward-stone breaks the curse.</div>',
  ].join('');
}

/** The message log, newest lines last. */
function logHtml(lines) {
  const shown = lines.slice(-6);
  return shown.map((line) => `<div>${escapeHtml(line)}</div>`).join('');
}

/** The run-end screen: cause, region, quest, seed, gear — the outcome.
 * Lines wrap to the map's width so nothing is clipped at the panel edge. */
function outcomeScreenHtml(state) {
  const won = state.screen === SCREEN_WIN;
  const head = won ? 'YOU CAME HOME' : 'THE RUN ENDS';
  const raw = [
    '',
    head,
    '',
    won ? 'The Sunshard — or the silence, or the empty den — is behind you.' : state.deathCause || 'The mountain keeps another climber.',
    '',
    ...outcomeLines(state),
    '',
    'Press N for a new run with a new seed.',
    '',
    'ASCII art original · NINEFOLD PASS · The Call of Karsthold',
  ];
  const colour = won ? '#7ac98a' : '#e06a6a';
  const wrapped = raw.flatMap((line) => wrapToWidth(line, MAP_WIDTH - 8).map((piece) => `        ${piece}`));
  return wrapped.map((line) => `<span style="color:${colour}">${escapeHtml(line)}</span>`).join('\n');
}

/** Wrap one line to a width, keeping words whole. */
function wrapToWidth(text, width) {
  const words = String(text).split(' ').filter((word) => word.length > 0);
  if (words.length === 0) return [''];
  const out = [];
  let current = '';
  for (const word of words) {
    if (current.length > 0 && current.length + 1 + word.length > width) {
      out.push(current);
      current = word;
    } else {
      current = current.length > 0 ? `${current} ${word}` : word;
    }
  }
  if (current.length > 0) out.push(current);
  return out;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
