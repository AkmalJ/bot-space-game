// The heads-up display: pure DOM over the canvas, in fixed zones that
// never move — resources across the top, the voyage on the left, the log
// on the right, the teaching card and the spec strip along the bottom.
// Every figure is read from the live state each frame; nothing in the HUD
// is decoration, and nothing overlaps the scene it describes.

import { bannerFor, infoCardFor, SPEC_STRIP } from './headlineBanners.js';
import { latestLines } from './discoveryLog.js';
import { SPEC } from './config.js';
import { secondsUntilUmbra, harvestMultiplier } from './eclipseShadow.js';

function bar(label, value, max, color, suffix = '') {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return `<div class="res"><span class="res-label">${label}</span><div class="res-bar"><div class="res-fill" style="width:${pct}%;background:${color}"></div></div><span class="res-value" style="color:${color}">${Math.round(value)}${suffix}</span></div>`;
}

function umbraLine(state) {
  const mult = harvestMultiplier(state.lightState);
  if (state.lightState === 'umbra') {
    return `<div class="voyage-umbra">UMBRA NOW · HARVEST <b>×0</b> · RUINS GLOW</div>`;
  }
  const bearing = Math.atan2(state.flight.position.z, state.flight.position.x);
  const secs = Math.max(0, Math.round(secondsUntilUmbra(bearing, state.elapsed)));
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  return `<div class="voyage-umbra">UMBRA IN <b>${clock}</b> · HARVEST <b>×${mult.toFixed(2).replace(/0$/, '')}</b> HERE</div>`;
}

export function renderHud(root, state) {
  const r = state.resources;
  const banner = bannerFor(state);
  const card = infoCardFor(state);
  const logLines = latestLines(state.log, 6)
    .map((l) => `<div class="log-line"><span class="log-sol">SOL ${l.sol}</span> ${l.text}</div>`)
    .join('');
  const beaconText = state.beaconsLit.map((b, i) => `<div class="beacon-row ${b ? 'on' : 'off'}"><span class="dot"></span>BEACON ${['I', 'II', 'III'][i]} — ${b ? 'LIT' : 'DARK'}</div>`).join('');
  root.innerHTML = `
    <div class="hud-top">
      <div class="hud-title">UMBRA&nbsp;VERGE</div>
      <div class="hud-resources">
        ${bar('STARLIGHT', r.starlight, r.starlightMax, '#f2c14e')}
        ${bar('HULL', r.hull, r.hullMax, '#e85a4c')}
        ${bar('OXYGEN', r.oxygen, r.oxygenMax, '#7ae8ff')}
        <div class="res res-plain"><span class="res-label">DATA</span><span class="res-value big" style="color:#7ae8ff">${Math.floor(r.data)}</span></div>
        <div class="res res-plain"><span class="res-label">SALVAGE</span><span class="res-value big" style="color:#f0a35e">${Math.floor(r.salvage)}</span></div>
        <div class="res res-plain"><span class="res-label">CREDITS</span><span class="res-value big" style="color:#f2c14e">${Math.floor(r.credits)}</span></div>
      </div>
      <div class="hud-sol">SOL ${state.sol}<div class="hud-clock">${state.lightState.toUpperCase()}</div></div>
    </div>
    <div class="hud-banner"><div class="banner-head">${banner.headline}</div><div class="banner-sub">${banner.sub}</div></div>
    <div class="hud-left">
      <div class="panel-title">THE VOYAGE</div>
      <div>${beaconText}</div>
      <div class="voyage-line">CODEX <b>${state.log.codexFound.length}/${SPEC.codexEntries}</b> · SCANNED <b>${state.scanned.size}/${SPEC.planetCount}</b></div>
      <div class="voyage-line">LANDED <b>${state.landings}</b> · SITES <b>${state.sitesFoundTotal}</b> · ANOMALIES <b>${state.anomaliesVisited}/12</b></div>
      <div class="voyage-line">SECTOR <b>${state.currentSector + 1} OF 9</b> · SPEED <b>${Math.round(state.flight.speed)}</b></div>
      ${umbraLine(state)}
      <div class="voyage-controls">W THRUST · S BRAKE · A/D TURN · E SCAN<br>F LAND · TAB CHART · SPACE SAILS/SEARCH</div>
    </div>
    <div class="hud-right">
      <div class="panel-title">SHIP'S LOG — WHAT WAS FOUND</div>
      ${logLines || '<div class="log-line">Nothing yet. The dark is waiting.</div>'}
    </div>
    <div class="hud-bottom">
      <div class="info-card"><span class="info-title">${card.title}</span> ${card.body} <b>${card.value}</b></div>
      <div class="spec-strip">${SPEC_STRIP}</div>
    </div>`;
}
