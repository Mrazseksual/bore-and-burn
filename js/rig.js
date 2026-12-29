// Модульний бур BORE & BURN: незалежні шари-спрайти, зібрані по якорях (Anchor Points)
// відносно центру шасі (0, 0). Усі PNG намальовані НОСОМ ВПРАВО (кут 0 рад).
//
// Простір координат — "sprite units" (su): корпус 192×128 su. У світ гри він переводиться
// множником RIG_WORLD_SCALE (px/su) × opts.scale × розмір покоління (tier).
//
// Порядок шарів (знизу вгору):
//   0 Тінь  →  1 Сліди гусениць  →  2 Бортові модулі  →  3 Носовий бур
//   4 Корпус  →  5 Башта  →  6 Ефекти (іскри, спалах дула, дим, перегрів)

window.RIG_ANCHORS = {
  center: { x: 0, y: 0 },    // точка обертання корпусу
  front:  { x: 80, y: 0 },   // правий торець передньої плити → основа бура
  turret: { x: 10, y: 0 },   // центр кільця на даху → вісь башти
  left:   { x: 0, y: -48 },  // середина лівої гусениці/борту
  right:  { x: 0, y: 48 },   // середина правої гусениці/борту
  rear:   { x: -90, y: 0 }   // буксирний гак / зчіпка
};

// Розміри та півоти у su (згенеровано tools/cut_rig_sprites.py; PNG мають надвибірку 2×).
window.RIG_SPRITES = {
  chassis: { asset: 'rig.chassis', w: 192,   h: 128, pivotX: 96,    pivotY: 64 },
  drill:   { asset: 'rig.drill',   w: 105.5, h: 63,  pivotX: 6.49,  pivotY: 31.49, tipX: 96.4 },
  turret:  { asset: 'rig.turret',  w: 122.5, h: 69,  pivotX: 41.33, pivotY: 34.53, muzzleX: 77.7 },
  // Бортові модулі: якщо PNG немає (null у ASSET_PATHS) — малюється процедурна заглушка.
  side: {
    saw:    { asset: 'rig.sideSaw',    w: 56, h: 56, pivotX: 28, pivotY: 28 },
    shield: { asset: 'rig.sideShield', w: 120, h: 30, pivotX: 60, pivotY: 15 },
    coil:   { asset: 'rig.sideCoil',   w: 64, h: 26, pivotX: 32, pivotY: 13 }
  }
};

// 1 su → 0.275 px світу при scale = 1 (корпус ≈ 53×35 px при тайлі 48 px)
window.RIG_WORLD_SCALE = 0.275;

window.RIG = {
  // Повний множник su → px для конкретного бура
  unitScale(opts) {
    const tier = Math.max(1, Math.min(6, opts.tier || 1));
    const rawScale = Math.max(0.8, opts.scale || 1);
    const visScale = 1 + Math.min(0.20, (rawScale - 1) * 0.22);
    const tierSize = 1 + (tier - 1) * 0.025;
    return window.RIG_WORLD_SCALE * visScale * tierSize;
  },

  // Локальна точка корпусу (su) → координати світу
  localToWorld(opts, lx, ly) {
    const k = this.unitScale(opts);
    const c = Math.cos(opts.angle || 0);
    const s = Math.sin(opts.angle || 0);
    return { x: opts.x + (lx * c - ly * s) * k, y: opts.y + (lx * s + ly * c) * k };
  },

  turretWorld(opts) {
    const a = window.RIG_ANCHORS.turret;
    return this.localToWorld(opts, a.x, a.y);
  },

  // Кут башти на курсор: Math.atan2(mouseY - turretY, mouseX - turretX)
  aimAt(opts, targetX, targetY) {
    const t = this.turretWorld(opts);
    return Math.atan2(targetY - t.y, targetX - t.x);
  },

  muzzleWorld(opts) {
    const t = this.turretWorld(opts);
    const k = this.unitScale(opts);
    const a = opts.turretAngle !== undefined ? opts.turretAngle : (opts.angle || 0);
    const m = window.RIG_SPRITES.turret.muzzleX * k;
    return { x: t.x + Math.cos(a) * m, y: t.y + Math.sin(a) * m };
  },

  drillTipWorld(opts) {
    const f = window.RIG_ANCHORS.front;
    const ds = opts.drillScale || 1;
    return this.localToWorld(opts, f.x + window.RIG_SPRITES.drill.tipX * ds, f.y);
  },

  spritesReady() {
    return Boolean(
      window.getLoadedImage(window.RIG_SPRITES.chassis.asset) &&
      window.getLoadedImage(window.RIG_SPRITES.drill.asset) &&
      window.getLoadedImage(window.RIG_SPRITES.turret.asset)
    );
  },

  // ---------- Сліди гусениць (шар 1): декалі на ґрунті ----------
  // Викликати щокадру під час руху; list — масив, що живе у стані гри.
  emitTracks(list, opts, dt, moving) {
    for (let i = list.length - 1; i >= 0; i--) {
      list[i].life -= dt;
      if (list[i].life <= 0) list.splice(i, 1);
    }
    if (!moving) return;
    const last = list.lastEmit;
    const here = { x: opts.x, y: opts.y };
    const k = this.unitScale(opts);
    const step = 26 * k; // крок траків
    if (last && Math.hypot(here.x - last.x, here.y - last.y) < step) return;
    list.lastEmit = here;
    for (const side of ['left', 'right']) {
      const a = window.RIG_ANCHORS[side];
      for (const off of [-60, 50]) { // передня і задня частина гусениці
        const p = this.localToWorld(opts, a.x + off, a.y);
        list.push({ x: p.x, y: p.y, angle: opts.angle, k, life: 5, maxLife: 5 });
      }
    }
    if (list.length > 480) list.splice(0, list.length - 480);
  },

  drawTracks(ctx, list) {
    if (!list || !list.length) return;
    ctx.save();
    for (const d of list) {
      ctx.globalAlpha = 0.32 * Math.max(0, d.life / d.maxLife);
      ctx.fillStyle = '#0b0806';
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);
      ctx.fillRect(-9 * d.k, -13 * d.k, 18 * d.k, 26 * d.k);
      ctx.restore();
    }
    ctx.restore();
  },

  // Офскрін-полотно для анімації шнека та тонування перегріву
  _fx: null,
  _fxCanvas(w, h) {
    if (!this._fx) this._fx = document.createElement('canvas');
    if (this._fx.width !== w || this._fx.height !== h) {
      this._fx.width = w;
      this._fx.height = h;
    }
    return this._fx;
  },

  // Бур + "обертання" шнека (рухомі гвинтові відблиски) + розжарення від перегріву
  _drawDrillSprite(ctx, img, def, spinPhase, heat) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const fx = this._fxCanvas(w, h);
    const g = fx.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h);
    g.drawImage(img, 0, 0);

    g.globalCompositeOperation = 'source-atop';
    // Гвинтові смуги, що біжать уздовж шнека → ілюзія обертання
    const period = w * 0.16;
    const shift = ((spinPhase * period * 0.35) % period + period) % period;
    const augerStart = w * 0.3; // шнек починається після фланця
    g.fillStyle = 'rgba(255, 245, 220, 0.16)';
    for (let x = augerStart - period + shift; x < w; x += period) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + period * 0.3, 0);
      g.lineTo(x + period * 0.3 - h * 0.35, h);
      g.lineTo(x - h * 0.35, h);
      g.closePath();
      g.fill();
    }
    if (heat > 0.02) {
      const grad = g.createLinearGradient(augerStart, 0, w, 0);
      grad.addColorStop(0, 'rgba(255, 90, 20, 0)');
      grad.addColorStop(0.45, `rgba(255, 90, 20, ${0.35 * heat})`);
      grad.addColorStop(1, `rgba(255, 210, 80, ${0.75 * heat})`);
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }
    ctx.drawImage(fx, -def.pivotX, -def.pivotY, def.w, def.h);
  },

  _drawSideModule(ctx, type, sideSign, t) {
    const def = window.RIG_SPRITES.side[type];
    if (!def) return;
    const img = window.getLoadedImage(def.asset);
    ctx.save();
    // Модуль висувається назовні від борту і заходить ПІД корпус
    ctx.translate(0, sideSign * 12);
    if (type === 'saw') ctx.rotate(t * 18 * sideSign);
    if (img) {
      ctx.drawImage(img, -def.pivotX, -def.pivotY, def.w, def.h);
    } else if (type === 'saw') {
      const r = 27;
      ctx.fillStyle = '#9ca3af';
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a0 = (i / 16) * Math.PI * 2;
        const a1 = ((i + 0.5) / 16) * Math.PI * 2;
        ctx.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
        ctx.lineTo(Math.cos(a1) * r * 0.8, Math.sin(a1) * r * 0.8);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (type === 'shield') {
      ctx.fillStyle = '#57534e';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-def.pivotX, -def.pivotY, def.w, def.h, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      for (let x = -50; x < 50; x += 20) ctx.fillRect(x, sideSign * 6 - 2, 10, 4);
    } else if (type === 'coil') {
      ctx.fillStyle = '#44403c';
      ctx.fillRect(-def.pivotX, -6, def.w, 12);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 4;
      for (let x = -28; x <= 28; x += 7) {
        ctx.beginPath();
        ctx.moveTo(x, -def.pivotY + 2);
        ctx.lineTo(x + 4, def.pivotY - 2);
        ctx.stroke();
      }
      ctx.fillStyle = `rgba(56, 189, 248, ${0.35 + 0.3 * Math.sin(t * 20)})`;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  /**
   * Малює модульний бур.
   * opts: { x, y, angle, turretAngle, tier, scale, spinPhase, isDrilling, heat (0..1),
   *         muzzleFlash (0..1), sideModules: { left, right } ('saw'|'shield'|'coil'),
   *         drillScale, invulnFlash, trackDecals, time, debugAnchors,
   *         layers: 'all' | 'ground' (шари 0–1) | 'body' (шари 2–6) }
   */
  draw(ctx, opts) {
    const S = window.RIG_SPRITES;
    const A = window.RIG_ANCHORS;
    const layers = opts.layers || 'all';
    const angle = opts.angle || 0;
    const turretAngle = opts.turretAngle !== undefined ? opts.turretAngle : angle;
    const k = this.unitScale(opts);
    const t = opts.time !== undefined ? opts.time : performance.now() / 1000;
    const heat = Math.max(0, Math.min(1, opts.heat || 0));
    const flash = Math.max(0, Math.min(1, opts.muzzleFlash || 0));
    const drillScale = opts.drillScale || 1;
    const spin = opts.spinPhase || 0;
    const tier = opts.tier || 1;

    // ---- Шари 0–1: на ґрунті ----
    if (layers !== 'body') {
      // [0] Тінь
      ctx.save();
      ctx.translate(opts.x, opts.y);
      ctx.rotate(angle);
      ctx.scale(k, k);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.ellipse(12, 8, 118, 72, 0, 0, Math.PI * 2);
      ctx.fill();
      if (tier >= 3) { // аура старших поколінь
        ctx.fillStyle = tier >= 5 ? 'rgba(34, 211, 238, 0.16)' : 'rgba(56, 189, 248, 0.10)';
        ctx.beginPath();
        ctx.ellipse(20, 0, 150, 96, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      // [1] Сліди гусениць (вже у світових координатах)
      this.drawTracks(ctx, opts.trackDecals);
    }
    if (layers === 'ground') return;

    const chassisImg = window.getLoadedImage(S.chassis.asset);
    const drillImg = window.getLoadedImage(S.drill.asset);
    const turretImg = window.getLoadedImage(S.turret.asset);

    ctx.save();
    ctx.translate(opts.x, opts.y);
    ctx.rotate(angle); // кут руху машини
    ctx.scale(k, k);   // далі все у sprite units

    // [2] Бортові модулі — під корпусом
    const sm = opts.sideModules || {};
    if (sm.left) {
      ctx.save();
      ctx.translate(A.left.x, A.left.y);
      this._drawSideModule(ctx, sm.left, -1, t);
      ctx.restore();
    }
    if (sm.right) {
      ctx.save();
      ctx.translate(A.right.x, A.right.y);
      this._drawSideModule(ctx, sm.right, 1, t);
      ctx.restore();
    }

    // [3] Носовий бур на передньому якорі
    ctx.save();
    ctx.translate(A.front.x, A.front.y);
    const vib = opts.isDrilling
      ? Math.sin(spin * 7.3) * 0.022 + (Math.random() - 0.5) * 0.02
      : Math.sin(spin * 2) * 0.004;
    ctx.rotate(vib); // вібрація шнека
    if (opts.isDrilling) ctx.translate((Math.random() - 0.5) * 1.6, 0);
    ctx.scale(drillScale, drillScale);
    if (drillImg) this._drawDrillSprite(ctx, drillImg, S.drill, spin, heat);
    ctx.restore();

    // [4] Корпус шасі, центрований по (0, 0)
    if (chassisImg) {
      ctx.save();
      if (opts.invulnFlash && Math.floor(t * 20) % 2 === 0) ctx.globalAlpha = 0.55;
      ctx.drawImage(chassisImg, -S.chassis.pivotX, -S.chassis.pivotY, S.chassis.w, S.chassis.h);
      ctx.restore();
    }

    // [5] Башта — вільне обертання на відносний кут (turret.angle − chassis.angle)
    ctx.save();
    ctx.translate(A.turret.x, A.turret.y);
    ctx.rotate(turretAngle - angle);
    const recoil = flash * 5;
    if (turretImg) {
      ctx.drawImage(turretImg, -S.turret.pivotX - recoil, -S.turret.pivotY, S.turret.w, S.turret.h);
    }
    // [6a] Спалах пострілу з дула (у системі башти)
    if (flash > 0.01) {
      const mx = S.turret.muzzleX - recoil;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const r = 18 + flash * 20;
      const g = ctx.createRadialGradient(mx + 8, 0, 1, mx + 8, 0, r);
      g.addColorStop(0, `rgba(255, 255, 220, ${flash})`);
      g.addColorStop(0.35, `rgba(255, 190, 60, ${0.85 * flash})`);
      g.addColorStop(1, 'rgba(255, 90, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(mx + 8, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 230, 140, ${flash})`;
      ctx.beginPath();
      ctx.moveTo(mx, -7);
      ctx.lineTo(mx + 22 + flash * 18, 0);
      ctx.lineTo(mx, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // [6b] Ефекти бура: розжарене вістря, іскри; дим із корми при перегріві
    const tipX = A.front.x + S.drill.tipX * drillScale;
    if (opts.isDrilling || heat > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glowR = 14 + heat * 26;
      const g = ctx.createRadialGradient(tipX, 0, 1, tipX, 0, glowR);
      g.addColorStop(0, `rgba(255, 220, 120, ${0.25 + 0.6 * heat})`);
      g.addColorStop(1, 'rgba(255, 80, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(tipX, 0, glowR, 0, Math.PI * 2);
      ctx.fill();
      if (opts.isDrilling) {
        ctx.strokeStyle = 'rgba(255, 214, 90, 0.95)';
        ctx.lineWidth = 2.2;
        for (let i = 0; i < 7; i++) {
          const a = Math.PI + (Math.random() - 0.5) * 2.6; // іскри летять назад-убік від вістря
          const len = 10 + Math.random() * 26;
          const d0 = 4 + Math.random() * 6;
          ctx.beginPath();
          ctx.moveTo(tipX + Math.cos(a) * d0, Math.sin(a) * d0 * 2.2);
          ctx.lineTo(tipX + Math.cos(a) * (d0 + len), Math.sin(a) * (d0 + len) * 2.2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    if (heat > 0.45) {
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const ph = (t * 1.6 + i / 4) % 1;
        const side = i % 2 ? 22 : -22;
        ctx.fillStyle = `rgba(70, 64, 60, ${(1 - ph) * 0.45 * (heat - 0.35)})`;
        ctx.beginPath();
        ctx.arc(A.rear.x + 6 - ph * 40, side + Math.sin(ph * 6 + i) * 6, 8 + ph * 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (opts.debugAnchors) {
      const marks = [['center', '#fff'], ['front', '#ef4444'], ['turret', '#22d3ee'],
        ['left', '#4ade80'], ['right', '#4ade80'], ['rear', '#e879f9']];
      ctx.lineWidth = 2 / k;
      for (const [name, color] of marks) {
        const a = A[name];
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.arc(a.x, a.y, 5, 0, Math.PI * 2);
        ctx.moveTo(a.x - 9, a.y); ctx.lineTo(a.x + 9, a.y);
        ctx.moveTo(a.x, a.y - 9); ctx.lineTo(a.x, a.y + 9);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.strokeRect(-96, -64, 192, 128);
    }

    ctx.restore();
  }
};
