// The surface, painted: a side-view expedition across one world's
// ground — layered ridge silhouettes, a big sister world hanging in a
// painted sky, monuments that glow in the dark, and the rover driving
// a real terrain profile under a lamp that pushes the night back.
// In the light it is a bright survey; in the umbra the darkness is a
// real overlay with holes cut where the lamps burn.

import { mulberry32, rngRange, makeNoise2D, fbm2 } from './seededRandom.js';
import { PLANET_CLASSES } from './planetClasses.js';
import { makeCanvas, paintGlow, paintStarTile, paintPlanetSkin, paintCloudSkin, paintRover, paintRuin, paintSun } from './painters.js';

export const SURFACE_WIDTH = 1560;

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

export function buildSurface2D(planet, cls, inUmbra) {
  const pal = cls.palette;
  const noise = makeNoise2D(planet.seed ^ 0x77aa);
  const rng = mulberry32(planet.seed ^ 0x31cd);

  // Terrain profile: a flat landing apron, then rolling ridged ground.
  const heightAt = (x) => {
    const t = Math.max(0, Math.min(1, (x - 130) / 300));
    const roll = fbm2(noise, x * 0.0038, 4.7, 3) * 58 + fbm2(noise, x * 0.021, 9.1, 2) * 8;
    const ridge = Math.pow(1 - Math.abs(fbm2(noise, x * 0.006 + 3, 15.2, 2)), 2) * 26;
    return Math.max(0, t * (roll + ridge + 34));
  };

  // Sites stand along the drive, spaced so each is a small journey.
  const siteXs = [330, 690, 1050];
  const sites = planet.sites.map((site, i) => ({
    site,
    x: siteXs[i] + rngRange(rng, -40, 40),
    img: paintRuin(site.name, pal, planet.seed + i * 131),
  }));
  const plinth = sites.find((s) => s.site.name.includes('beacon plinth')) || null;

  // The sister world in this sky: a painted disc of a bright class —
  // the sky's second actor must carry light, not another dark ball.
  const BRIGHT = ['ocean', 'garden', 'verdant', 'storm'];
  const sisterCls = PLANET_CLASSES.find((c) => c.id === BRIGHT[Math.abs(planet.seed) % BRIGHT.length]);
  const sisterSkin = paintPlanetSkin(sisterCls, planet.seed ^ 0x5eed, 256);
  const sisterClouds = (sisterCls.id === 'ocean' || sisterCls.id === 'verdant' || sisterCls.id === 'garden') ? paintCloudSkin(planet.seed ^ 0x5eed, 256) : null;

  const starTile = paintStarTile(planet.seed % 997, 110, 512);
  const glowCyan = paintGlow('rgba(142,247,255,1)');
  const glowWarm = paintGlow('rgba(255,214,140,1)');
  const sunImg = paintSun(160);
  const roverImg = paintRover(168, 104);

  // Far ridge silhouettes, painted once as long strips.
  const ridgeStrip = (seedOff, amp, color) => {
    const c = makeCanvas(SURFACE_WIDTH, 300);
    const g = c.getContext('2d');
    const n2 = makeNoise2D(planet.seed ^ seedOff);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, 300);
    for (let x = 0; x <= SURFACE_WIDTH; x += 12) {
      const y = 300 - (fbm2(n2, x * 0.004, seedOff, 3) * 0.5 + 0.62) * amp;
      g.lineTo(x, y);
    }
    g.lineTo(SURFACE_WIDTH, 300);
    g.closePath();
    g.fill();
    return c;
  };
  const ridgeFar = ridgeStrip(0x11, 190, shade(pal[2], 0.5));
  const ridgeNear = ridgeStrip(0x29, 130, shade(pal[1], 0.8));

  // Ground speckle fixed in world space.
  const speckles = [];
  for (let i = 0; i < 420; i++) {
    speckles.push({ x: rng() * SURFACE_WIDTH, d: rngRange(rng, 3, 64), r: rngRange(rng, 0.8, 2.6), light: rng() < 0.5 });
  }
  const crystals = [];
  for (let i = 0; i < 9; i++) {
    crystals.push({ x: 200 + rng() * (SURFACE_WIDTH - 260), s: rngRange(rng, 0.5, 1.25) });
  }

  let camX = 0;
  let darkCanvas = null;

  function draw(ctx, view) {
    const { w, h } = view;
    const groundY = h - 148;
    const roverX = view.roverX;
    const targetCam = Math.max(0, Math.min(SURFACE_WIDTH - w, roverX - w * 0.38));
    camX += (targetCam - camX) * (view.snapCamera ? 1 : 0.12);
    const X = (wx) => wx - camX;
    const Y = (wx) => groundY - heightAt(wx);

    // Sky: class-tinted gradient, deepened hard inside the umbra.
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    if (inUmbra) {
      sky.addColorStop(0, '#03040c');
      sky.addColorStop(0.55, '#0d1730');
      sky.addColorStop(1, '#24365c');
    } else {
      sky.addColorStop(0, shade(pal[0], 1.15));
      sky.addColorStop(0.55, shade(pal[2], 0.8));
      sky.addColorStop(1, shade(pal[3], 0.95));
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, groundY + 2);

    // Stars show in the dark, faint in the day.
    ctx.save();
    ctx.globalAlpha = inUmbra ? 0.85 : 0.22;
    const stOff = (-camX * 0.1 % 512 + 512) % 512;
    for (let x = -stOff - 512; x < w + 512; x += 512) ctx.drawImage(starTile, x, -40);
    ctx.restore();

    // The sister world, looming.
    let sisterScreen = null;
    {
      const sx = w * 0.76 - camX * 0.05;
      const sy = h * 0.30;
      const sr = 132;
      sisterScreen = { x: sx, y: sy, r: sr };
      ctx.save();
      ctx.globalAlpha = inUmbra ? 0.92 : 0.96;
      ctx.drawImage(glowCyan, sx - sr * 1.7, sy - sr * 1.7, sr * 3.4, sr * 3.4);
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(sisterSkin, sx - sr, sy - sr, sr * 2, sr * 2);
      if (sisterClouds) ctx.drawImage(sisterClouds, sx - sr, sy - sr, sr * 2, sr * 2);
      const sh = ctx.createRadialGradient(sx - sr * 0.5, sy - sr * 0.4, sr * 0.2, sx, sy, sr * 1.8);
      sh.addColorStop(0, 'rgba(0,0,0,0)');
      sh.addColorStop(1, inUmbra ? 'rgba(1,2,8,0.46)' : 'rgba(1,2,8,0.38)');
      ctx.fillStyle = sh;
      ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
      ctx.restore();
      ctx.strokeStyle = sisterCls.atmosphere;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, sr + 1.5, Math.PI * 0.9, Math.PI * 1.7);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // The sun — and in the umbra, the Eclipser eating it.
    let sunScreen = null;
    {
      const sx = w * 0.13 - camX * 0.04;
      const sy = h * 0.17;
      sunScreen = { x: sx, y: sy };
      ctx.drawImage(sunImg, sx - 44, sy - 44, 88, 88);
      if (inUmbra) {
        ctx.fillStyle = '#01020a';
        ctx.beginPath();
        ctx.arc(sx + 9, sy - 3, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,180,90,0.8)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sx + 9, sy - 3, 26.5, Math.PI * 0.75, Math.PI * 1.45);
        ctx.stroke();
      }
    }

    // Ridge layers at parallax.
    ctx.drawImage(ridgeFar, -camX * 0.3, groundY - 268);
    ctx.drawImage(ridgeNear, -camX * 0.55, groundY - 178);

    // The ground itself: profile path, class gradient, strata lines,
    // world-fixed speckle.
    ctx.beginPath();
    ctx.moveTo(-60, h);
    for (let sx = -60; sx <= w + 60; sx += 8) {
      const wx = sx + camX;
      ctx.lineTo(sx, Y(wx));
    }
    ctx.lineTo(w + 60, h);
    ctx.closePath();
    const gGrad = ctx.createLinearGradient(0, groundY - 90, 0, h);
    gGrad.addColorStop(0, shade(pal[2], inUmbra ? 0.75 : 1));
    gGrad.addColorStop(0.25, shade(pal[1], inUmbra ? 0.8 : 1));
    gGrad.addColorStop(1, shade(pal[0], 1));
    ctx.fillStyle = gGrad;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 5;
    for (const off of [16, 34]) {
      ctx.beginPath();
      for (let sx = -60; sx <= w + 60; sx += 10) {
        const wx = sx + camX;
        const y = Y(wx) + off;
        if (sx === -60) ctx.moveTo(sx, y);
        else ctx.lineTo(sx, y);
      }
      ctx.stroke();
    }
    for (const sp of speckles) {
      const sx = X(sp.x);
      if (sx < -10 || sx > w + 10) continue;
      ctx.fillStyle = sp.light ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.arc(sx, Y(sp.x) + sp.d, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // The lit rim along the surface line.
    ctx.strokeStyle = inUmbra ? 'rgba(150,180,230,0.35)' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let sx = -60; sx <= w + 60; sx += 8) {
      const wx = sx + camX;
      if (sx === -60) ctx.moveTo(sx, Y(wx));
      else ctx.lineTo(sx, Y(wx));
    }
    ctx.stroke();

    // Crystal clusters catching what light there is.
    for (const cr of crystals) {
      const sx = X(cr.x);
      if (sx < -40 || sx > w + 40) continue;
      const by = Y(cr.x);
      ctx.fillStyle = shade(pal[4], inUmbra ? 0.85 : 1);
      for (const [dx, hh] of [[-8, 20], [0, 30], [9, 16]]) {
        ctx.beginPath();
        ctx.moveTo(sx + dx * cr.s - 5 * cr.s, by);
        ctx.lineTo(sx + dx * cr.s, by - hh * cr.s);
        ctx.lineTo(sx + dx * cr.s + 5 * cr.s, by);
        ctx.closePath();
        ctx.fill();
      }
      if (inUmbra) ctx.drawImage(glowCyan, sx - 26, by - 44, 52, 52);
    }

    // The Processional Way: lamp posts from the apron to the plinth.
    if (plinth) {
      for (let lx = 120; lx < plinth.x - 26; lx += 58) {
        const sx = X(lx);
        if (sx < -20 || sx > w + 20) continue;
        const by = Y(lx);
        ctx.strokeStyle = shade(pal[0], 1.3);
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(sx, by);
        ctx.lineTo(sx, by - 26);
        ctx.stroke();
        if (inUmbra) ctx.drawImage(glowCyan, sx - 15, by - 41, 30, 30);
        ctx.fillStyle = inUmbra ? '#aee6ff' : shade(pal[4], 1);
        ctx.beginPath();
        ctx.arc(sx, by - 27, 3.4, 0, Math.PI * 2);
        ctx.fill();
        // Rune discs in the path.
        ctx.strokeStyle = inUmbra ? 'rgba(142,247,255,0.5)' : 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(sx + 29, by + 3, 9, 2.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Sites: painted monuments on the ground line.
    for (const s of sites) {
      const sx = X(s.x);
      if (sx < -190 || sx > w + 190) continue;
      const by = Y(s.x);
      const scale = 0.85;
      const iw = 240 * scale;
      const ih = 240 * scale;
      if (inUmbra && !s.site.found) ctx.drawImage(glowCyan, sx - 80, by - 150, 160, 160);
      ctx.save();
      if (s.site.found) ctx.globalAlpha = 0.55;
      ctx.drawImage(s.img, sx - iw / 2, by - ih + 4, iw, ih);
      ctx.restore();
      // Ground shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(sx, by + 3, iw * 0.36, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Name tag.
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const label = s.site.found ? `${s.site.name.toUpperCase()} · SEARCHED` : s.site.name.toUpperCase();
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(5,9,18,0.7)';
      ctx.beginPath();
      ctx.roundRect(sx - tw / 2 - 6, by - ih - 24, tw + 12, 17, 4);
      ctx.fill();
      ctx.fillStyle = s.site.found ? '#9fe8a8' : '#dbe6f5';
      ctx.fillText(label, sx, by - ih - 11.5);
      // Search progress ring.
      if (view.search && view.search.site === s.site) {
        ctx.strokeStyle = '#8ef7ff';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.arc(sx, by - ih - 44, 13, -Math.PI / 2, -Math.PI / 2 + view.search.progress * Math.PI * 2);
        ctx.stroke();
      }
    }

    // The rover.
    {
      const sx = X(roverX);
      const by = Y(roverX);
      const slope = Math.atan2(Y(roverX + 8) - Y(roverX - 8), 16);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(sx, by + 3, 42, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(sx, by);
      ctx.rotate(-slope * 0.7);
      ctx.scale(view.facing, 1);
      ctx.drawImage(roverImg, -56, -68, 112, 69);
      ctx.restore();
    }

    // Darkness, with the lamps cut back into it.
    if (inUmbra) {
      if (!darkCanvas || darkCanvas.width !== w || darkCanvas.height !== h) darkCanvas = makeCanvas(w, h);
      const dctx = darkCanvas.getContext('2d');
      dctx.globalCompositeOperation = 'source-over';
      dctx.clearRect(0, 0, w, h);
      dctx.fillStyle = 'rgba(3,5,15,0.82)';
      dctx.fillRect(0, 0, w, h);
      dctx.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r, strength) => {
        const g = dctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(0,0,0,${strength})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = g;
        dctx.beginPath();
        dctx.arc(x, y, r, 0, Math.PI * 2);
        dctx.fill();
      };
      const lampR = 205 * (view.roverLight || 1);
      hole(X(roverX) + view.facing * 30, Y(roverX) - 42, lampR, 0.97);
      // The sky stays awake: the sister world and the eclipsed sun
      // burn through the night layer instead of being drowned by it.
      if (sisterScreen) hole(sisterScreen.x, sisterScreen.y, sisterScreen.r * 1.25, 0.88);
      if (sunScreen) hole(sunScreen.x, sunScreen.y, 64, 0.7);
      for (const s of sites) {
        const sx = X(s.x);
        if (sx < -200 || sx > w + 200) continue;
        hole(sx, Y(s.x) - 80, s.site.name.includes('beacon plinth') ? 260 : 175, 0.9);
      }
      ctx.drawImage(darkCanvas, 0, 0);
      // The headlight cone, thrown ahead of the lamp.
      const lx = X(roverX) + view.facing * 40;
      const ly = Y(roverX) - 46;
      const cone = ctx.createLinearGradient(lx, ly, lx + view.facing * 240, ly + 26);
      cone.addColorStop(0, 'rgba(255,240,190,0.20)');
      cone.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + view.facing * 250, ly - 12);
      ctx.lineTo(lx + view.facing * 250, ly + 62);
      ctx.closePath();
      ctx.fill();
    }
  }

  return { sites, heightAt, draw, plinth };
}
