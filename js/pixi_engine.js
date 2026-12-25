// PixiJS WebGL GPU Engine for BORE & BURN
// Renders the entire mine on GPU with custom GLSL atmosphere/bloom/headlight shader,
// pooled sprites, dynamic terrain chunk textures, additive lighting, and physical debris.

(function () {
  'use strict';

  const TILE = 48;

  const ATMOSPHERE_FRAG = `
    precision mediump float;
    varying vec2 vTextureCoord;
    uniform sampler2D uSampler;
    uniform vec2 uRes;
    uniform float uTime;
    uniform vec4 uHeadlight;   // xy = normalized screen pos (0..1), zw = normalized dir
    uniform float uPulse;      // 0..1 explosion / hit punch
    uniform float uHeat;       // 0..1 drill heat
    uniform float uBoost;      // 0..1 boost active
    uniform float uDepth;      // 0..1 depth progress
    uniform vec4 uShock;       // xy = center (0..1), z = radius (0..0.6), w = strength (0..1)
    uniform float uLowHp;      // 0..1 low-HP danger pulse

    float luma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    void main(void) {
      vec2 uv = vTextureCoord;
      vec2 screenPos = clamp(uv, 0.0, 1.0);
      vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
      float shockGlow = 0.0;

      // GPU radial shockwave air distortion on explosions, boss kills, and phase dash
      if (uShock.w > 0.005) {
        vec2 toWave = (screenPos - uShock.xy) * aspect;
        float dw = length(toWave);
        float ringDist = abs(dw - uShock.z);
        float band = 1.0 - smoothstep(0.0, 0.065, ringDist);
        if (band > 0.001) {
          vec2 dirW = toWave / max(dw, 0.0001);
          uv -= (dirW / aspect) * band * uShock.w * 0.022;
          shockGlow = band * uShock.w;
        }
      }

      vec2 centered = screenPos - vec2(0.5);
      float distCenter = length(centered);

      // Subtle chromatic aberration punch on big explosions / hits
      vec2 caOff = centered * (uPulse * 0.0085 + shockGlow * 0.006);
      vec4 base;
      base.r = texture2D(uSampler, uv + caOff).r;
      base.g = texture2D(uSampler, uv).g;
      base.b = texture2D(uSampler, uv - caOff).b;
      base.a = 1.0;

      // Fast 4-tap GPU emissive bloom on bright highlights (fire, sparks, plasma, veins)
      vec2 px = vec2(2.8) / max(uRes, vec2(1.0));
      vec3 b1 = texture2D(uSampler, uv + vec2(px.x, px.y)).rgb;
      vec3 b2 = texture2D(uSampler, uv + vec2(-px.x, px.y)).rgb;
      vec3 b3 = texture2D(uSampler, uv + vec2(px.x, -px.y)).rgb;
      vec3 b4 = texture2D(uSampler, uv + vec2(-px.x, -px.y)).rgb;
      vec3 bloomAvg = (b1 + b2 + b3 + b4) * 0.25;
      float bright = smoothstep(0.68, 0.98, luma(bloomAvg));
      vec3 col = base.rgb + bloomAvg * bright * 0.26;

      // Underground cave depth vignette + warm overheat/boost rim
      float vig = smoothstep(0.38, 1.02, distCenter);
      vec3 caveDark = mix(vec3(0.05, 0.04, 0.04), vec3(0.03, 0.05, 0.09), uDepth);
      col = mix(col, col * 0.68 + caveDark * 0.16, vig * 0.45);

      // Low-HP danger heartbeat pulse along screen edges
      if (uLowHp > 0.01) {
        float beat = 0.55 + 0.45 * sin(uTime * 6.5);
        col += vec3(0.85, 0.08, 0.06) * vig * uLowHp * beat * 0.42;
      }

      // Warm rim glow during boost or high drill heat
      float rimEnergy = max(uBoost * 0.75, max(0.0, uHeat - 0.55) * 0.9);
      if (rimEnergy > 0.01) {
        col += vec3(1.0, 0.42, 0.12) * vig * rimEnergy * 0.24;
      }

      // Shockwave ring gleam + brief radial impact flash
      if (shockGlow > 0.005) {
        col += vec3(1.0, 0.86, 0.62) * shockGlow * 0.28;
      }
      if (uPulse > 0.01) {
        col += vec3(1.0, 0.78, 0.45) * uPulse * (0.09 + (1.0 - vig) * 0.07);
      }

      // Rich contrast curve so rock & sprites pop instead of looking flat
      col = clamp((col - 0.015) * 1.06 + 0.01, 0.0, 1.0);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function parseHex(str, fallback = 0xffffff) {
    if (typeof str === 'number') return str;
    if (!str || typeof str !== 'string') return fallback;
    if (str[0] === '#') {
      const n = parseInt(str.slice(1), 16);
      return Number.isNaN(n) ? fallback : n;
    }
    return fallback;
  }

  function makeRadialTexture(size, stops) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [pos, col] of stops) g.addColorStop(pos, col);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return PIXI.Texture.from(c);
  }

  function makeHeadlightConeTexture() {
    const w = 256, h = 160;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, h / 2, w, h / 2);
    g.addColorStop(0, 'rgba(255,244,214,0.85)');
    g.addColorStop(0.45, 'rgba(255,222,155,0.34)');
    g.addColorStop(1, 'rgba(255,200,110,0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.42);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h * 0.58);
    ctx.closePath();
    ctx.fill();
    return PIXI.Texture.from(c);
  }

  function makeShardTexture() {
    const s = 24;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(5, 3);
    ctx.lineTo(19, 5);
    ctx.lineTo(22, 16);
    ctx.lineTo(11, 22);
    ctx.lineTo(2, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.moveTo(11, 12);
    ctx.lineTo(22, 16);
    ctx.lineTo(11, 22);
    ctx.closePath();
    ctx.fill();
    return PIXI.Texture.from(c);
  }

  function makeFallbackFloorTexture() {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#18130f';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      const x = (i * 47) % s;
      const y = (i * 83) % s;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,220,175,0.04)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect(x, y, 4 + (i % 5), 3 + (i % 4));
    }
    return PIXI.Texture.from(c);
  }

  function createSpritePool(parent, defaultTex) {
    return {
      parent,
      defaultTex,
      items: [],
      used: 0,
      begin() { this.used = 0; },
      acquire(tex) {
        let sp;
        if (this.used < this.items.length) {
          sp = this.items[this.used];
          if (tex && sp.texture !== tex) sp.texture = tex;
        } else {
          sp = new PIXI.Sprite(tex || this.defaultTex || PIXI.Texture.WHITE);
          sp.anchor.set(0.5);
          this.parent.addChild(sp);
          this.items.push(sp);
        }
        sp.visible = true;
        sp.anchor.set(0.5);
        sp.tint = 0xffffff;
        sp.alpha = 1;
        sp.rotation = 0;
        sp.scale.set(1);
        this.used++;
        return sp;
      },
      end() {
        for (let i = this.used; i < this.items.length; i++) {
          this.items[i].visible = false;
        }
      }
    };
  }

  const MinePixiEngine = {
    app: null,
    ready: false,
    textures: {},
    chunkSprites: new Map(),
    filter: null,
    _floorTexApplied: false,

    init(canvasEl) {
      if (typeof window.PIXI === 'undefined') return false;
      if (this.ready && this.app) return true;
      try {
        const parent = canvasEl.parentElement || document.body;
        const rect = parent.getBoundingClientRect();
        const app = new PIXI.Application({
          view: canvasEl,
          width: Math.max(1, Math.floor(rect.width || window.innerWidth)),
          height: Math.max(1, Math.floor(rect.height || window.innerHeight)),
          backgroundColor: 0x0c0a09,
          antialias: true,
          powerPreference: 'high-performance',
          resolution: Math.min(window.devicePixelRatio || 1, 2),
          autoDensity: true,
          preserveDrawingBuffer: true,
          autoStart: false
        });
        if (!app.renderer || app.renderer.type !== PIXI.RENDERER_TYPE.WEBGL) {
          try { app.destroy(false); } catch (e) {}
          return false;
        }
        this.app = app;
        this._buildScene();
        this.ready = true;
        return true;
      } catch (e) {
        console.warn('PixiJS WebGL init failed, falling back to Canvas 2D:', e);
        return false;
      }
    },

    _buildScene() {
      const stage = this.app.stage;
      this.world = new PIXI.Container();
      this.screenHudLayer = new PIXI.Container();
      stage.addChild(this.world);
      stage.addChild(this.screenHudLayer);

      // Procedural GPU textures
      this.glowTex = makeRadialTexture(128, [
        [0, 'rgba(255,255,255,1)'],
        [0.28, 'rgba(255,255,255,0.52)'],
        [0.65, 'rgba(255,255,255,0.12)'],
        [1, 'rgba(255,255,255,0)']
      ]);
      this.smokeTex = makeRadialTexture(64, [
        [0, 'rgba(255,255,255,0.72)'],
        [0.55, 'rgba(255,255,255,0.28)'],
        [1, 'rgba(255,255,255,0)']
      ]);
      this.shadowTex = makeRadialTexture(64, [
        [0, 'rgba(0,0,0,0.62)'],
        [0.65, 'rgba(0,0,0,0.24)'],
        [1, 'rgba(0,0,0,0)']
      ]);
      this.coneTex = makeHeadlightConeTexture();
      this.shardTex = makeShardTexture();
      this.fallbackFloorTex = makeFallbackFloorTexture();

      // World layers (bottom to top)
      this.floorSprite = new PIXI.TilingSprite(this.fallbackFloorTex, 1280, 1280);
      this.floorSprite.tileScale.set(0.5);
      this.world.addChild(this.floorSprite);

      this.chunksLayer = new PIXI.Container();
      this.world.addChild(this.chunksLayer);

      this.worldBackGfx = new PIXI.Graphics();
      this.world.addChild(this.worldBackGfx);

      this.propsLayer = new PIXI.Container();
      this.world.addChild(this.propsLayer);
      this.propPool = createSpritePool(this.propsLayer, PIXI.Texture.WHITE);

      this.shadowLayer = new PIXI.Container();
      this.world.addChild(this.shadowLayer);
      this.shadowPool = createSpritePool(this.shadowLayer, this.shadowTex);

      this.enemiesLayer = new PIXI.Container();
      this.world.addChild(this.enemiesLayer);
      this.enemyPool = createSpritePool(this.enemiesLayer, PIXI.Texture.WHITE);
      this.enemyHudGfx = new PIXI.Graphics();
      this.world.addChild(this.enemyHudGfx);

      this.rigLayer = new PIXI.Container();
      this.world.addChild(this.rigLayer);
      this._buildRigSprites();

      this.fxGfx = new PIXI.Graphics();
      this.world.addChild(this.fxGfx);

      this.debrisLayer = new PIXI.Container();
      this.world.addChild(this.debrisLayer);
      this.debrisPool = createSpritePool(this.debrisLayer, this.shardTex);

      // True 2D GPU Lightmap (half-res RenderTexture composited with MULTIPLY)
      this.lightmapRT = PIXI.RenderTexture.create({ width: 256, height: 256 });
      this.lightmapScene = new PIXI.Container();
      this.lightmapBg = new PIXI.Graphics();
      this.lightmapScene.addChild(this.lightmapBg);
      this.lightmapLights = new PIXI.Container();
      this.lightmapScene.addChild(this.lightmapLights);
      this.lightmapPool = createSpritePool(this.lightmapLights, this.glowTex);

      this.lightmapSprite = new PIXI.Sprite(this.lightmapRT);
      this.lightmapSprite.blendMode = PIXI.BLEND_MODES.MULTIPLY;
      this.world.addChild(this.lightmapSprite);

      this.lightLayer = new PIXI.Container();
      this.world.addChild(this.lightLayer);
      this.lightPool = createSpritePool(this.lightLayer, this.glowTex);

      this.floatersLayer = new PIXI.Container();
      this.world.addChild(this.floatersLayer);
      this.floaterItems = [];

      // Screen-space HUD graphics & text (joystick, offscreen arrows, event banner)
      this.hudGfx = new PIXI.Graphics();
      this.screenHudLayer.addChild(this.hudGfx);
      this.bannerText = new PIXI.Text('', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: 14,
        fontWeight: '900',
        fill: '#fef3c7',
        stroke: '#0c0a09',
        strokeThickness: 4,
        align: 'center'
      });
      this.bannerText.anchor.set(0.5);
      this.bannerText.visible = false;
      this.screenHudLayer.addChild(this.bannerText);

      this.extDistText = new PIXI.Text('', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: 11,
        fontWeight: '900',
        fill: '#6ee7b7',
        stroke: '#0c0a09',
        strokeThickness: 3.5
      });
      this.extDistText.anchor.set(0.5);
      this.extDistText.visible = false;
      this.screenHudLayer.addChild(this.extDistText);

      // Custom GLSL atmosphere + bloom + shockwave + low-HP pulse shader
      try {
        this.filter = new PIXI.Filter(undefined, ATMOSPHERE_FRAG, {
          uRes: [1280, 720],
          uTime: 0,
          uHeadlight: [0.5, 0.5, 0.0, 1.0],
          uPulse: 0,
          uHeat: 0,
          uBoost: 0,
          uDepth: 0,
          uShock: [0.5, 0.5, 0.0, 0.0],
          uLowHp: 0
        });
        this.world.filters = [this.filter];
      } catch (e) {
        console.warn('Atmosphere shader unavailable, running without post-filter:', e);
        this.filter = null;
      }
    },

    _buildRigSprites() {
      this.rigRoot = new PIXI.Container();
      this.rigLayer.addChild(this.rigRoot);

      this.rigShadow = new PIXI.Sprite(this.shadowTex);
      this.rigShadow.anchor.set(0.5);
      this.rigRoot.addChild(this.rigShadow);

      this.rigSideGfx = new PIXI.Graphics();
      this.rigRoot.addChild(this.rigSideGfx);

      this.rigDrillGroup = new PIXI.Container();
      this.rigRoot.addChild(this.rigDrillGroup);
      this.rigDrill1 = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigDrill2 = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigDrillGroup.addChild(this.rigDrill1, this.rigDrill2);

      this.rigChassis = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigRoot.addChild(this.rigChassis);

      this.rigTurret = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigRoot.addChild(this.rigTurret);

      this.rigOverlayGfx = new PIXI.Graphics();
      this.rigRoot.addChild(this.rigOverlayGfx);
    },

    getAssetTexture(key) {
      if (this.textures[key]) return this.textures[key];
      const img = window.getLoadedImage ? window.getLoadedImage(key) : null;
      if (!img) return null;
      try {
        const tex = PIXI.Texture.from(img);
        this.textures[key] = tex;
        return tex;
      } catch (e) {
        return null;
      }
    },

    resize(w, h) {
      if (!this.ready || !this.app) return;
      const rw = Math.max(1, Math.floor(w));
      const rh = Math.max(1, Math.floor(h));
      this.app.renderer.resize(rw, rh);
      if (this.world) {
        this.world.filterArea = this.app.renderer.screen;
      }
    },

    clearChunks() {
      this._visX = undefined;
      this._visY = undefined;
      for (const entry of this.chunkSprites.values()) {
        this.chunksLayer.removeChild(entry.sprite);
        entry.sprite.destroy({ texture: true, baseTexture: true });
      }
      this.chunkSprites.clear();
    },

    render(mineGame) {
      if (!this.ready || !this.app || !mineGame.state) return;
      const parent = this.app.view && this.app.view.parentElement;
      if (parent) {
        const rect = parent.getBoundingClientRect();
        const rw = Math.max(1, Math.floor(rect.width));
        const rh = Math.max(1, Math.floor(rect.height));
        if (rw > 1 && rh > 1 && (this.app.renderer.screen.width !== rw || this.app.renderer.screen.height !== rh)) {
          this.resize(rw, rh);
          mineGame.viewW = rw;
          mineGame.viewH = rh;
        }
      }
      if (this.world) {
        this.world.filterArea = this.app.renderer.screen;
      }
      const st = mineGame.state;
      const p = st.player;
      const w = this.app.renderer.screen.width || mineGame.viewW || window.innerWidth;
      const h = this.app.renderer.screen.height || mineGame.viewH || window.innerHeight;

      // Apply loaded tunnel floor texture once available
      if (!this._floorTexApplied) {
        const ft = this.getAssetTexture('blocks.tunnelFloor');
        if (ft) {
          this.floorSprite.texture = ft;
          this.floorSprite.tileScale.set(0.38);
          this._floorTexApplied = true;
        }
      }

      // Camera with trauma shake + directional recoil kick (subpixel smooth in WebGL)
      const sx = st.shake > 0 ? (Math.random() - 0.5) * st.shake * 1.9 : 0;
      const sy = st.shake > 0 ? (Math.random() - 0.5) * st.shake * 1.9 : 0;
      const kickX = st.camKickX || 0;
      const kickY = st.camKickY || 0;
      const offX = w * 0.5 - st.camX + sx + kickX;
      const offY = h * 0.5 - st.camY + sy + kickY;
      this.world.position.set(offX, offY);

      // Update tiled tunnel floor to cover viewport
      this.floorSprite.position.set(st.camX - w / 2 - 48, st.camY - h / 2 - 48);
      this.floorSprite.width = w + 96;
      this.floorSprite.height = h + 96;
      this.floorSprite.tilePosition.set(-(st.camX - w / 2 - 48), -(st.camY - h / 2 - 48));

      // Visible world bounds
      const minX = st.camX - w / 2 - 96;
      const maxX = st.camX + w / 2 + 96;
      const minY = st.camY - h / 2 - 96;
      const maxY = st.camY + h / 2 + 96;

      // 1) Sync visible terrain chunks to GPU sprites (only re-upload dirty chunks!)
      const startR = Math.max(0, Math.floor((st.camY - h / 2) / TILE) - 1);
      const endR = Math.min(st.totalRows - 1, Math.ceil((st.camY + h / 2) / TILE) + 1);
      const CHUNK_ROWS = 12;
      const firstChunk = Math.max(0, Math.floor(startR / CHUNK_ROWS));
      const lastChunk = Math.floor(endR / CHUNK_ROWS);

      for (const [ci, entry] of this.chunkSprites.entries()) {
        entry.sprite.visible = ci >= firstChunk && ci <= lastChunk;
      }
      for (let ci = firstChunk; ci <= lastChunk; ci++) {
        const chunk = mineGame.ensureChunk(ci);
        if (!chunk) continue;
        let entry = this.chunkSprites.get(ci);
        if (!entry || entry.canvas !== chunk.canvas) {
          if (entry) {
            this.chunksLayer.removeChild(entry.sprite);
            entry.sprite.destroy({ texture: true, baseTexture: true });
          }
          const tex = PIXI.Texture.from(chunk.canvas);
          const sp = new PIXI.Sprite(tex);
          sp.position.set(0, chunk.chunkY);
          this.chunksLayer.addChild(sp);
          entry = { sprite: sp, canvas: chunk.canvas };
          this.chunkSprites.set(ci, entry);
          chunk.dirty = false;
        } else {
          entry.sprite.visible = true;
          if (chunk.dirty) {
            entry.sprite.texture.baseTexture.update();
            chunk.dirty = false;
          }
        }
      }

      // Reset pools
      this.propPool.begin();
      this.shadowPool.begin();
      this.enemyPool.begin();
      this.debrisPool.begin();
      this.lightPool.begin();
      if (this.lightmapPool) this.lightmapPool.begin();

      const bg = this.worldBackGfx;
      bg.clear();
      const fx = this.fxGfx;
      fx.clear();
      const eh = this.enemyHudGfx;
      eh.clear();

      // 2) Launch bay, rails, armored blast doors, and outer wall bevels
      this._drawLaunchBay(bg, st, minY, maxY);

      // 3) Track decals & persistent combat decals (blast scorch + bug ichor)
      if (st.scorchDecals && st.scorchDecals.length) {
        for (let i = 0; i < st.scorchDecals.length; i++) {
          const sd = st.scorchDecals[i];
          if (sd.x < minX || sd.x > maxX || sd.y < minY || sd.y > maxY) continue;
          const col = parseHex(sd.color, 0x090706);
          bg.beginFill(col, sd.alpha * 0.55);
          bg.drawCircle(sd.x, sd.y, sd.r);
          bg.endFill();
          bg.beginFill(col, sd.alpha * 0.85);
          bg.drawCircle(sd.x + Math.cos(sd.rot) * sd.r * 0.18, sd.y + Math.sin(sd.rot) * sd.r * 0.18, sd.r * 0.56);
          bg.endFill();
        }
      }
      if (st.trackDecals && st.trackDecals.length) {
        for (let i = 0; i < st.trackDecals.length; i++) {
          const d = st.trackDecals[i];
          if (d.x < minX || d.x > maxX || d.y < minY || d.y > maxY) continue;
          const a = 0.34 * Math.max(0, d.life / d.maxLife);
          const hw = 9 * d.k, hh = 13 * d.k;
          const cs = Math.cos(d.angle), sn = Math.sin(d.angle);
          bg.beginFill(0x0b0806, a);
          bg.drawPolygon([
            d.x + (-hw * cs - -hh * sn), d.y + (-hw * sn + -hh * cs),
            d.x + (hw * cs - -hh * sn),  d.y + (hw * sn + -hh * cs),
            d.x + (hw * cs - hh * sn),   d.y + (hw * sn + hh * cs),
            d.x + (-hw * cs - hh * sn),  d.y + (-hw * sn + hh * cs)
          ]);
          bg.endFill();
        }
      }

      // 4) Magma zones, Gravity wells, Seismic mines, Sentries, Tesla pylons
      this._drawWorldHazards(bg, fx, st, minX, maxX, minY, maxY);

      // 5) Gold & Amber Veins, Chests, Burrows, Extraction Pod
      this._drawWorldProps(bg, st, minX, maxX, minY, maxY);

      // 6) Enemies (living breathing/wiggle/tilt sprites + ground shadows + emissive auras)
      this._drawEnemies(eh, st, minX, maxX, minY, maxY);

      // 7) Modular Drill Rig (chassis, spinning drill, recoiling turret, headlights, shield)
      this._drawRig(st);

      // 8) Combat FX: Bullets, Enemy Spits, Boomerangs, Missiles, Dynamites, Lasers, Lightning, Rings, Drones
      this._drawCombatFX(fx, st, minX, maxX, minY, maxY);

      // 9) Physical spinning debris, smoke puffs, brass casings & glowing sparks
      this._drawParticles(st, minX, maxX, minY, maxY);

      // 10) Floating damage/gold/XP text
      this._drawFloaters(st, minX, maxX, minY, maxY);

      // Finish pools
      this.propPool.end();
      this.shadowPool.end();
      this.enemyPool.end();
      this.debrisPool.end();
      this.lightPool.end();
      if (this.lightmapPool) this.lightmapPool.end();

      // 10b) Render half-res GPU Lightmap (MULTIPLY darkness + dynamic light punch-through)
      if (this.lightmapRT && this.lightmapSprite) {
        const lmW = Math.max(2, Math.ceil(w * 0.5));
        const lmH = Math.max(2, Math.ceil(h * 0.5));
        if (this.lightmapRT.width !== lmW || this.lightmapRT.height !== lmH) {
          this.lightmapRT.resize(lmW, lmH);
        }
        const depthRatio = Math.min(1, (st.maxDepthReached || 0) / Math.max(1, st.playRows));
        const ambR = Math.round(0x74 - depthRatio * 0x22);
        const ambG = Math.round(0x6c - depthRatio * 0x1e);
        const ambB = Math.round(0x68 - depthRatio * 0x0e);
        const ambCol = (ambR << 16) | (ambG << 8) | ambB;

        this.lightmapBg.clear();
        this.lightmapBg.beginFill(ambCol, 1);
        this.lightmapBg.drawRect(0, 0, lmW, lmH);
        this.lightmapBg.endFill();

        // Keep Launch Bay warmly lit above surface
        const surfScreenY = (st.surfaceOffset * TILE + offY) * 0.5;
        if (surfScreenY > 0) {
          this.lightmapBg.beginFill(0xd8ccb8, 1);
          this.lightmapBg.drawRect(0, 0, lmW, Math.min(lmH, surfScreenY + 12));
          this.lightmapBg.endFill();
        }

        this.lightmapLights.position.set(offX * 0.5, offY * 0.5);
        this.lightmapLights.scale.set(0.5);

        this.app.renderer.render(this.lightmapScene, { renderTexture: this.lightmapRT, clear: true });
        this.lightmapSprite.position.set(-offX, -offY);
        this.lightmapSprite.width = w;
        this.lightmapSprite.height = h;
      }

      // 11) Update GLSL shader uniforms (including radial shockwave)
      if (this.filter) {
        const u = this.filter.uniforms;
        u.uRes[0] = w;
        u.uRes[1] = h;
        u.uTime = st.elapsed;
        u.uHeadlight[0] = (p.x + offX) / Math.max(1, w);
        u.uHeadlight[1] = (p.y + offY) / Math.max(1, h);
        u.uHeadlight[2] = Math.cos(p.angle);
        u.uHeadlight[3] = Math.sin(p.angle);
        u.uPulse = Math.min(1, (st.shaderPulse || 0));
        u.uHeat = p.heat || 0;
        u.uBoost = p.boostTimer > 0 ? Math.min(1, p.boostTimer * 2.5) : 0;
        u.uDepth = Math.min(1, (st.maxDepthReached || 0) / Math.max(1, st.playRows));
        const hpRatio = p.hp / Math.max(1, p.maxHp);
        u.uLowHp = hpRatio < 0.32 ? Math.min(1, (0.32 - hpRatio) / 0.25) : 0;
        if (st.shockwave) {
          const sw = st.shockwave;
          const prog = Math.min(1, sw.t / Math.max(0.01, sw.dur));
          u.uShock[0] = (sw.x + offX) / Math.max(1, w);
          u.uShock[1] = (sw.y + offY) / Math.max(1, h);
          u.uShock[2] = 0.03 + prog * 0.44;
          u.uShock[3] = (1 - prog) * (1 - prog) * (sw.strength || 1);
        } else {
          u.uShock[3] = 0;
        }
      }

      // 12) Screen-space HUD (virtual joystick, extraction arrow, event banner)
      this._drawScreenHud(mineGame, w, h);

      this.app.renderer.render(this.app.stage);
    },

    _addLight(x, y, radius, colorHex, alpha = 0.55) {
      const sp = this.lightPool.acquire(this.glowTex);
      sp.blendMode = PIXI.BLEND_MODES.ADD;
      sp.position.set(x, y);
      sp.width = radius * 2;
      sp.height = radius * 2;
      sp.tint = colorHex;
      sp.alpha = alpha;
      // Also punch real illumination into the MULTIPLY Lightmap!
      if (this.lightmapPool) {
        const lm = this.lightmapPool.acquire(this.glowTex);
        lm.blendMode = PIXI.BLEND_MODES.ADD;
        lm.position.set(x, y);
        lm.width = radius * 2.5;
        lm.height = radius * 2.5;
        lm.tint = colorHex;
        lm.alpha = Math.min(1, alpha * 1.45);
      }
      return sp;
    },

    _drawLaunchBay(bg, st, minY, maxY) {
      const surfY = st.surfaceOffset * TILE;
      if (minY > surfY + 60) return;

      const centerCol = Math.ceil(st.playCols / 2);
      const bayLeft = (centerCol - 3) * TILE;
      const bayRight = (centerCol + 4) * TILE;
      const bayW = bayRight - bayLeft;
      const centerX = (bayLeft + bayRight) * 0.5;

      // Bay floor plate
      const bayTex = this.getAssetTexture('blocks.launchBay');
      if (bayTex) {
        const sp = this.propPool.acquire(bayTex);
        sp.position.set(centerX, surfY * 0.5);
        sp.width = bayW;
        sp.height = surfY;
      } else {
        bg.beginFill(0x1c1917, 1);
        bg.drawRect(bayLeft, 0, bayW, surfY);
        bg.endFill();
      }

      // Steel rails
      bg.lineStyle(3, 0x57534e, 0.9);
      bg.moveTo(centerX - 18, TILE * 0.8);
      bg.lineTo(centerX - 18, surfY);
      bg.moveTo(centerX + 18, TILE * 0.8);
      bg.lineTo(centerX + 18, surfY);
      bg.lineStyle(0);

      // Hazard stripes along surface edge
      for (let x = bayLeft; x < bayRight; x += 24) {
        bg.beginFill(((x / 24) | 0) % 2 === 0 ? 0xf59e0b : 0x1c1917, 0.85);
        bg.drawRect(x, surfY - 8, 24, 8);
        bg.endFill();
      }

      // Armored blast doors at top (0.9 * TILE)
      const doorY = TILE * 0.45;
      const doorH = TILE * 0.95;
      const slide = (st.doorOpen || 0) * (bayW * 0.42);
      const halfW = bayW * 0.5;
      bg.beginFill(0x292524, 1);
      bg.lineStyle(2, 0xf59e0b, 0.7);
      bg.drawRect(bayLeft - slide, doorY, halfW, doorH);
      bg.drawRect(centerX + slide, doorY, halfW, doorH);
      bg.endFill();
      bg.lineStyle(0);

      // Warm industrial overhead floodlights in bay
      this._addLight(bayLeft + 36, TILE * 2.2, 90, 0xfbbf24, 0.22);
      this._addLight(bayRight - 36, TILE * 2.2, 90, 0xfbbf24, 0.22);
    },

    _drawWorldHazards(bg, fx, st, minX, maxX, minY, maxY) {
      // Magma zones (soft organic molten lava pools)
      for (let i = 0; i < st.magmaZones.length; i++) {
        const z = st.magmaZones[i];
        if (z.x < minX || z.x > maxX || z.y < minY || z.y > maxY) continue;
        const a = Math.min(1, z.life / Math.max(0.1, z.maxLife));
        const sp = this.debrisPool.acquire(this.glowTex);
        sp.blendMode = PIXI.BLEND_MODES.NORMAL;
        sp.position.set(z.x, z.y);
        sp.width = z.r * 2.2;
        sp.height = z.r * 2.2;
        sp.tint = 0xea580c;
        sp.alpha = 0.55 * a;
        this._addLight(z.x, z.y, z.r * 1.55, 0xfb923c, 0.28 * a);
      }

      // Gravity wells
      for (let i = 0; i < st.gravWells.length; i++) {
        const g = st.gravWells[i];
        if (g.x < minX || g.x > maxX || g.y < minY || g.y > maxY) continue;
        const pulse = 0.85 + Math.sin(st.elapsed * 9 + i) * 0.15;
        bg.lineStyle(2, 0xa855f7, 0.65);
        bg.beginFill(0x2e1065, 0.45);
        bg.drawCircle(g.x, g.y, g.r * 0.45 * pulse);
        bg.endFill();
        bg.lineStyle(1.5, 0xc084fc, 0.3);
        bg.drawCircle(g.x, g.y, g.r);
        bg.lineStyle(0);
        this._addLight(g.x, g.y, g.r * 0.9, 0xa855f7, 0.35);
      }

      // Seismic mines
      for (let i = 0; i < st.mines.length; i++) {
        const m = st.mines[i];
        if (m.x < minX || m.x > maxX || m.y < minY || m.y > maxY) continue;
        const blink = Math.sin(st.elapsed * 12 + i) > 0;
        bg.beginFill(0x292524, 1);
        bg.lineStyle(2, 0xf97316, 0.9);
        bg.drawCircle(m.x, m.y, m.r);
        bg.endFill();
        bg.lineStyle(0);
        bg.beginFill(blink ? 0xef4444 : 0xfbbf24, 1);
        bg.drawCircle(m.x, m.y, 3.5);
        bg.endFill();
        if (blink) this._addLight(m.x, m.y, 26, 0xef4444, 0.35);
      }

      // Sentries
      for (let i = 0; i < st.sentries.length; i++) {
        const s = st.sentries[i];
        if (s.x < minX || s.x > maxX || s.y < minY || s.y > maxY) continue;
        bg.beginFill(0x44403c, 1);
        bg.lineStyle(2, 0x38bdf8, 0.9);
        bg.drawCircle(s.x, s.y, 11);
        bg.endFill();
        const ang = s.angle || 0;
        bg.lineStyle(4, 0xe2e8f0, 1);
        bg.moveTo(s.x, s.y);
        bg.lineTo(s.x + Math.cos(ang) * 15, s.y + Math.sin(ang) * 15);
        bg.lineStyle(0);
        this._addLight(s.x, s.y, 28, 0x38bdf8, 0.25);
      }

      // Tesla pylons + electric fence links
      for (let i = 0; i < st.pylons.length; i++) {
        const py = st.pylons[i];
        if (py.x < minX || py.x > maxX || py.y < minY || py.y > maxY) continue;
        bg.beginFill(0x0c4a6e, 1);
        bg.lineStyle(2, 0x22d3ee, 1);
        bg.drawCircle(py.x, py.y, 9);
        bg.endFill();
        bg.lineStyle(0);
        this._addLight(py.x, py.y, 38, 0x22d3ee, 0.4);
        for (let j = i + 1; j < st.pylons.length; j++) {
          const p2 = st.pylons[j];
          if (Math.hypot(p2.x - py.x, p2.y - py.y) <= 230) {
            fx.lineStyle(2.5, 0x67e8f9, 0.78);
            fx.moveTo(py.x, py.y);
            const mx = (py.x + p2.x) * 0.5 + (Math.random() - 0.5) * 10;
            const my = (py.y + p2.y) * 0.5 + (Math.random() - 0.5) * 10;
            fx.lineTo(mx, my);
            fx.lineTo(p2.x, p2.y);
            fx.lineStyle(0);
          }
        }
      }
    },

    _drawWorldProps(bg, st, minX, maxX, minY, maxY) {
      // Gold & Amber veins
      if (st.veins) {
        const goldTex = this.getAssetTexture('blocks.goldOverlay');
        const amberTex = this.getAssetTexture('blocks.amberVein');
        for (let i = 0; i < st.veins.length; i++) {
          const v = st.veins[i];
          if (v.collected || v.x < minX || v.x > maxX || v.y < minY || v.y > maxY) continue;
          const isAmber = v.type === 'amber';
          const tex = isAmber ? amberTex : goldTex;
          const pulse = 1 + Math.sin(st.elapsed * 4.5 + i) * 0.06;
          if (tex) {
            const sp = this.propPool.acquire(tex);
            sp.position.set(v.x, v.y);
            const sz = v.r * 2.5 * pulse;
            sp.width = sz;
            sp.height = sz;
            if (v.flash > 0) sp.tint = 0xffffff;
          } else {
            bg.beginFill(isAmber ? 0xf97316 : 0xfacc15, 0.95);
            bg.drawCircle(v.x, v.y, v.r * pulse);
            bg.endFill();
          }
          this._addLight(v.x, v.y, v.r * 2.2, isAmber ? 0xfb923c : 0xfacc15, 0.28 + (v.flash > 0 ? 0.35 : 0));
        }
      }

      // Buried rare artifacts + radar pulse
      if (st.artifactCoords && st.artifactCoords.length) {
        const p = st.player;
        const radarRange = st.radarLvl > 0 ? (260 + st.radarLvl * 140) : 220;
        for (let i = 0; i < st.artifactCoords.length; i++) {
          const ac = st.artifactCoords[i];
          if (ac.collected) continue;
          const ax = ac.c * TILE + TILE * 0.5;
          const ay = ac.r * TILE + TILE * 0.5;
          if (ax < minX || ax > maxX || ay < minY || ay > maxY) continue;
          const dist = Math.hypot(ax - p.x, ay - p.y);
          if (dist > radarRange) continue;
          const col = parseHex(ac.artDef && ac.artDef.color, 0x22d3ee);
          const pulse = 0.5 + 0.5 * Math.sin(st.elapsed * 5.2 + i);
          const ringR = 12 + ((st.elapsed * 26 + i * 11) % 24);
          bg.lineStyle(2, col, (1 - (ringR - 12) / 24) * 0.75);
          bg.drawCircle(ax, ay, ringR);
          bg.lineStyle(1.5, 0xe0f2fe, 0.9);
          bg.beginFill(col, 0.85);
          bg.drawPolygon([ax, ay - 10, ax + 8, ay, ax, ay + 10, ax - 8, ay]);
          bg.endFill();
          bg.lineStyle(0);
          this._addLight(ax, ay, 44 + pulse * 16, col, 0.38 + pulse * 0.22);
        }
      }

      // Treasure chests
      if (st.chests) {
        const chestTex = this.getAssetTexture('blocks.chest');
        for (let i = 0; i < st.chests.length; i++) {
          const ch = st.chests[i];
          if (ch.opened || ch.x < minX || ch.x > maxX || ch.y < minY || ch.y > maxY) continue;
          const bob = Math.sin(st.elapsed * 3.5 + i) * 2.5;
          if (chestTex) {
            const sp = this.propPool.acquire(chestTex);
            sp.position.set(ch.x, ch.y + bob);
            sp.width = 40;
            sp.height = 40;
          } else {
            bg.beginFill(0xf59e0b, 1);
            bg.drawRoundedRect(ch.x - 14, ch.y - 11 + bob, 28, 22, 4);
            bg.endFill();
          }
          this._addLight(ch.x, ch.y, 56, 0xfbbf24, 0.34);
        }
      }

      // Monster burrows
      if (st.burrows) {
        const burTex = this.getAssetTexture('enemies.burrow');
        for (let i = 0; i < st.burrows.length; i++) {
          const b = st.burrows[i];
          if (b.alive === false || b.destroyed || b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) continue;
          const pulse = 1 + Math.sin(st.elapsed * 3.2 + i) * 0.05;
          if (burTex) {
            const sp = this.propPool.acquire(burTex);
            sp.position.set(b.x, b.y);
            sp.width = 58 * pulse;
            sp.height = 58 * pulse;
            if (b.flash > 0) sp.tint = 0xffdddd;
          } else {
            bg.beginFill(0x4c1d95, 0.9);
            bg.drawCircle(b.x, b.y, 24 * pulse);
            bg.endFill();
          }
          this._addLight(b.x, b.y, 68, 0xa855f7, b.sealed ? 0.16 : 0.34);
          if (b.hp < b.maxHp) {
            const ratio = Math.max(0, b.hp / Math.max(1, b.maxHp));
            bg.beginFill(0x0c0a09, 0.85);
            bg.drawRect(b.x - 24, b.y - 34, 48, 6);
            bg.endFill();
            bg.beginFill(0xc084fc, 1);
            bg.drawRect(b.x - 23, b.y - 33, 46 * ratio, 4);
            bg.endFill();
          }
        }
      }

      // Extraction Pod
      if (st.extraction) {
        const ext = st.extraction;
        const pulse = 1 + Math.sin(st.elapsed * 5) * 0.06;
        const holdRatio = Math.min(1, ext.holdSec / Math.max(0.1, ext.holdNeed));
        bg.lineStyle(3, 0x34d399, 0.85);
        bg.beginFill(0x10b981, 0.12 + holdRatio * 0.18);
        bg.drawCircle(ext.x, ext.y, ext.radius * pulse);
        bg.endFill();
        if (holdRatio > 0) {
          bg.lineStyle(6, 0x6ee7b7, 0.95);
          bg.arc(ext.x, ext.y, ext.radius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * holdRatio);
        }
        bg.lineStyle(0);
        const podTex = this.getAssetTexture('blocks.extractionPod');
        if (podTex) {
          const sp = this.propPool.acquire(podTex);
          sp.position.set(ext.x, ext.y);
          sp.width = 64;
          sp.height = 64;
        }
        this._addLight(ext.x, ext.y, ext.radius * 1.6, 0x34d399, 0.45);
      }
    },

    _drawEnemies(eh, st, minX, maxX, minY, maxY) {
      const p = st.player;
      for (let i = 0; i < st.enemies.length; i++) {
        const e = st.enemies[i];
        if (e.hp <= 0 || e.x < minX || e.x > maxX || e.y < minY || e.y > maxY) continue;

        // Ground shadow
        const sh = this.shadowPool.acquire(this.shadowTex);
        sh.position.set(e.x, e.y + e.r * 0.38);
        sh.width = e.r * 2.3;
        sh.height = e.r * 1.45;
        sh.alpha = 0.55;

        // Kamikaze pulsing danger ring telegraph
        if (e.type === 'kamikaze') {
          const distP = Math.hypot(p.x - e.x, p.y - e.y);
          const danger = Math.max(0, 1 - distP / 145);
          if (danger > 0.05) {
            const pulseA = (0.28 + Math.abs(Math.sin(st.elapsed * 20)) * 0.52) * danger;
            eh.lineStyle(2.2, 0xf97316, pulseA);
            eh.drawCircle(e.x, e.y, e.r * 3.3 * (0.88 + danger * 0.16));
            eh.lineStyle(0);
          }
        }
        // Boss golden aura ring
        if (e.boss) {
          eh.lineStyle(2.5, 0xfacc15, 0.8);
          eh.drawCircle(e.x, e.y, e.r * 1.55);
          eh.lineStyle(0);
        }

        // Living squash-and-stretch breathing & crawl wiggle (strictly head-forward: 0 rad = right)
        const phase = st.elapsed * (e.heavy ? 7.5 : 12.0) + (e._animSeed || i * 1.7);
        const hitSquash = e.flash > 0 ? 0.16 : 0;
        const stretchX = 1 + Math.sin(phase) * 0.065 + hitSquash;
        const stretchY = 1 - Math.sin(phase) * 0.065 - hitSquash * 0.6;
        const wiggle = Math.sin(phase * 1.1) * (e.heavy ? 0.07 : 0.11);
        const faceAng = typeof e.facing === 'number'
          ? e.facing
          : (e.faceAngle !== undefined ? e.faceAngle : Math.atan2(p.y - e.y, p.x - e.x));

        const tex = this.getAssetTexture(`enemies.${e.type}`);
        if (tex) {
          const sp = this.enemyPool.acquire(tex);
          sp.position.set(e.x, e.y);
          const sz = e.r * 2.55;
          sp.width = sz * stretchX;
          sp.height = sz * stretchY;
          sp.rotation = faceAng + wiggle;
          if (e.flash > 0) sp.tint = 0xffffff;
          else if (e.cryoTimer > 0) sp.tint = 0x7dd3fc;
          else if (e.burnTimer > 0) sp.tint = 0xfdba74;
          else sp.tint = 0xffffff;
        } else {
          eh.beginFill(e.flash > 0 ? 0xffffff : parseHex(e.fill, 0xdc2626), 1);
          eh.lineStyle(2, parseHex(e.stroke, 0x0c0a09), 1);
          eh.drawCircle(e.x, e.y, e.r);
          eh.endFill();
          eh.lineStyle(0);
        }

        // Emissive aura + crisp white hit-flash on bullet/drill impact
        if (e.flash > 0) {
          this._addLight(e.x, e.y, e.r * 1.9, 0xffffff, Math.min(0.85, e.flash * 7));
        }
        if (e.type === 'pyro' || e.type === 'kamikaze' || e.burnTimer > 0) {
          this._addLight(e.x, e.y, e.r * 2.4, 0xf97316, e.type === 'kamikaze' ? 0.42 : 0.24);
        } else if (e.type === 'frost' || e.cryoTimer > 0) {
          this._addLight(e.x, e.y, e.r * 2.2, 0x38bdf8, 0.24);
        } else if (e.boss) {
          this._addLight(e.x, e.y, e.r * 2.8, 0xc084fc, 0.36);
        }

        // Crisp HP bar when damaged
        if (e.hp < e.maxHp || e.boss) {
          const bw = e.boss ? 42 : Math.max(20, e.r * 1.9);
          const bh = e.boss ? 5 : 3.5;
          const ratio = Math.max(0, e.hp / Math.max(1, e.maxHp));
          eh.beginFill(0x0c0a09, 0.85);
          eh.drawRect(e.x - bw / 2, e.y - e.r - 10, bw, bh);
          eh.endFill();
          eh.beginFill(e.boss ? 0xe879f9 : (ratio > 0.4 ? 0xef4444 : 0xfacc15), 1);
          eh.drawRect(e.x - bw / 2 + 0.5, e.y - e.r - 9.5, (bw - 1) * ratio, bh - 1);
          eh.endFill();
        }
      }
    },

    _drawRig(st) {
      const p = st.player;
      const k = window.RIG ? window.RIG.unitScale({ scale: p.sizeScale, tier: p.skinTier }) : 0.22;
      // Smooth visual interpolation removes 12px voxel pushout micro-twitching while keeping instant feel
      if (this._visX === undefined || Math.hypot(p.x - this._visX, p.y - this._visY) > 80) {
        this._visX = p.x;
        this._visY = p.y;
      } else {
        this._visX += (p.x - this._visX) * 0.36;
        this._visY += (p.y - this._visY) * 0.36;
      }
      const recoil = p.recoilOffset || 0;
      const rx = this._visX - Math.cos(p.angle) * recoil;
      const ry = this._visY - Math.sin(p.angle) * recoil;

      this.rigRoot.position.set(rx, ry);
      this.rigRoot.rotation = p.angle;

      // Ground shadow
      this.rigShadow.position.set(-4 * k, 8 * k);
      this.rigShadow.width = 230 * k;
      this.rigShadow.height = 165 * k;
      this.rigShadow.alpha = 0.65;

      // Side modules (shield plates / tesla coils / saws)
      const sg = this.rigSideGfx;
      sg.clear();
      if (p.perks) {
        if (p.perks.aegis > 0 || p.perks.gold_armor > 0) {
          sg.beginFill(0x38bdf8, 0.85);
          sg.lineStyle(1.5, 0xe0f2fe, 0.9);
          sg.drawRoundedRect(-52 * k, -68 * k, 104 * k, 14 * k, 4 * k);
          sg.drawRoundedRect(-52 * k, 54 * k, 104 * k, 14 * k, 4 * k);
          sg.endFill();
          sg.lineStyle(0);
        }
        if (p.perks.arc > 0 || p.perks.tesla_pylon > 0) {
          sg.beginFill(0x22d3ee, 0.9);
          sg.drawCircle(-18 * k, -64 * k, 10 * k);
          sg.drawCircle(-18 * k, 64 * k, 10 * k);
          sg.endFill();
        }
        if (p.perks.boomerang > 0 || p.perks.shrapnel > 0) {
          sg.lineStyle(2, 0xfbbf24, 0.95);
          sg.beginFill(0x94a3b8, 0.95);
          sg.drawCircle(26 * k, -66 * k, 14 * k);
          sg.drawCircle(26 * k, 66 * k, 14 * k);
          sg.endFill();
          sg.lineStyle(0);
        }
      }

      // Chassis, Drill, Turret textures
      const chTex = this.getAssetTexture('rig.chassis');
      const drTex = this.getAssetTexture('rig.drill');
      const tuTex = this.getAssetTexture('rig.turret');
      const sp = window.RIG_SPRITES;
      const an = window.RIG_ANCHORS;

      if (drTex && sp) {
        const dScale = 1 + (p.sizeScale - 1) * 0.25;
        const vibY = p.drillingBlock ? Math.sin(p.spinPhase * 1.1) * 0.35 : 0;
        const drillTint = p.heat > 0.45
          ? (p.heat > 0.8 ? 0xffa07a : 0xffd6b0)
          : 0xffffff;
        if (p.drillCount >= 2) {
          this.rigDrill1.texture = drTex;
          this.rigDrill1.anchor.set(sp.drill.pivotX / sp.drill.w, sp.drill.pivotY / sp.drill.h);
          this.rigDrill1.position.set(an.front.x * k, (-26 + vibY) * k);
          this.rigDrill1.width = sp.drill.w * k * dScale * 0.85;
          this.rigDrill1.height = sp.drill.h * k * dScale * 0.85;
          this.rigDrill1.tint = drillTint;
          this.rigDrill1.visible = true;

          this.rigDrill2.texture = drTex;
          this.rigDrill2.anchor.set(sp.drill.pivotX / sp.drill.w, sp.drill.pivotY / sp.drill.h);
          this.rigDrill2.position.set(an.front.x * k, (26 - vibY) * k);
          this.rigDrill2.width = sp.drill.w * k * dScale * 0.85;
          this.rigDrill2.height = sp.drill.h * k * dScale * 0.85;
          this.rigDrill2.tint = drillTint;
          this.rigDrill2.visible = true;
        } else {
          this.rigDrill1.texture = drTex;
          this.rigDrill1.anchor.set(sp.drill.pivotX / sp.drill.w, sp.drill.pivotY / sp.drill.h);
          this.rigDrill1.position.set(an.front.x * k, vibY * k);
          this.rigDrill1.width = sp.drill.w * k * dScale;
          this.rigDrill1.height = sp.drill.h * k * dScale;
          this.rigDrill1.tint = drillTint;
          this.rigDrill1.visible = true;
          this.rigDrill2.visible = false;
        }
      }

      if (chTex && sp) {
        this.rigChassis.texture = chTex;
        this.rigChassis.anchor.set(sp.chassis.pivotX / sp.chassis.w, sp.chassis.pivotY / sp.chassis.h);
        this.rigChassis.position.set(0, 0);
        this.rigChassis.width = sp.chassis.w * k;
        this.rigChassis.height = sp.chassis.h * k;
        this.rigChassis.tint = p.invuln > 0 && Math.floor(st.elapsed * 22) % 2 === 0 ? 0xff7777 : 0xffffff;
      }

      if (tuTex && sp) {
        const turRecoil = (p.turretRecoil || 0) * 14 * k;
        const relAng = p.turretAngle - p.angle;
        this.rigTurret.texture = tuTex;
        this.rigTurret.anchor.set(sp.turret.pivotX / sp.turret.w, sp.turret.pivotY / sp.turret.h);
        this.rigTurret.position.set(an.turret.x * k - Math.cos(relAng) * turRecoil, an.turret.y * k - Math.sin(relAng) * turRecoil);
        this.rigTurret.rotation = relAng;
        this.rigTurret.width = sp.turret.w * k;
        this.rigTurret.height = sp.turret.h * k;
      }

      // Aegis shield bubble + boost afterburner overlay
      const ov = this.rigOverlayGfx;
      ov.clear();
      if (p.aegisReady) {
        ov.lineStyle(2.5, 0x38bdf8, 0.78);
        ov.beginFill(0x38bdf8, 0.12);
        ov.drawCircle(0, 0, 122 * k);
        ov.endFill();
        ov.lineStyle(0);
      }
      if (p.boostTimer > 0) {
        const fl = (0.8 + Math.random() * 0.4) * 55 * k;
        ov.beginFill(p.perks.phase_dash > 0 ? 0x22d3ee : 0xf97316, 0.85);
        ov.drawPolygon([-92 * k, -18 * k, -92 * k - fl, 0, -92 * k, 18 * k]);
        ov.endFill();
      }

      // Balanced natural headlight beams (soft Lightmap punch + subtle warm haze, zero whiteout!)
      const frontOff = 98 * k;
      const sideOff = 24 * k;
      const ca = Math.cos(p.angle), sa = Math.sin(p.angle);

      const hlLeft = this.lightPool.acquire(this.coneTex);
      hlLeft.blendMode = PIXI.BLEND_MODES.ADD;
      hlLeft.anchor.set(0, 0.5);
      hlLeft.position.set(rx + ca * frontOff - sa * sideOff, ry + sa * frontOff + ca * sideOff);
      hlLeft.rotation = p.angle - 0.06;
      hlLeft.width = 185;
      hlLeft.height = 88;
      hlLeft.tint = 0xffe8b5;
      hlLeft.alpha = 0.085;

      const hlRight = this.lightPool.acquire(this.coneTex);
      hlRight.blendMode = PIXI.BLEND_MODES.ADD;
      hlRight.anchor.set(0, 0.5);
      hlRight.position.set(rx + ca * frontOff + sa * sideOff, ry + sa * frontOff - ca * sideOff);
      hlRight.rotation = p.angle + 0.06;
      hlRight.width = 185;
      hlRight.height = 88;
      hlRight.tint = 0xffe8b5;
      hlRight.alpha = 0.085;

      if (this.lightmapPool) {
        const lmCone = this.lightmapPool.acquire(this.coneTex);
        lmCone.blendMode = PIXI.BLEND_MODES.ADD;
        lmCone.anchor.set(0, 0.5);
        lmCone.position.set(rx + ca * (frontOff * 0.7), ry + sa * (frontOff * 0.7));
        lmCone.rotation = p.angle;
        lmCone.width = 275;
        lmCone.height = 170;
        lmCone.tint = 0xfff0cc;
        lmCone.alpha = 0.68;

        const lmRig = this.lightmapPool.acquire(this.glowTex);
        lmRig.blendMode = PIXI.BLEND_MODES.ADD;
        lmRig.position.set(rx, ry);
        lmRig.width = 250;
        lmRig.height = 250;
        lmRig.tint = 0xffe4b5;
        lmRig.alpha = 0.72;
      }

      // Subtle drill friction/heat glow (keeps drill teeth clearly visible)
      if (p.drillingBlock || p.heat > 0.35) {
        const tipX = rx + ca * (155 * k);
        const tipY = ry + sa * (155 * k);
        this._addLight(tipX, tipY, 30 + p.heat * 26, 0xfb923c, 0.11 + p.heat * 0.22);
      }
      if (p.muzzleFlash > 0.05) {
        const mx = rx + Math.cos(p.turretAngle) * (88 * k);
        const my = ry + Math.sin(p.turretAngle) * (88 * k);
        this._addLight(mx, my, 38 * p.muzzleFlash, 0xfef08a, 0.55 * p.muzzleFlash);
      }
      if (p.boostTimer > 0) {
        const bx = rx - ca * (95 * k);
        const by = ry - sa * (95 * k);
        this._addLight(bx, by, 58, p.perks.phase_dash > 0 ? 0x22d3ee : 0xf97316, 0.42);
      }
    },

    _drawCombatFX(fx, st, minX, maxX, minY, maxY) {
      const p = st.player;

      // Orbiting drones
      if (p.perks.drone > 0) {
        const count = Math.min(4, 1 + Math.floor(p.perks.drone / 2));
        const orbitR = 54 + (p.sizeScale - 1) * 14;
        for (let i = 0; i < count; i++) {
          const a = p.droneAngle + (i / count) * Math.PI * 2;
          const dx = p.x + Math.cos(a) * orbitR;
          const dy = p.y + Math.sin(a) * orbitR;
          fx.beginFill(0x38bdf8, 1);
          fx.lineStyle(2, 0xe0f2fe, 0.9);
          fx.drawCircle(dx, dy, 6.5);
          fx.endFill();
          fx.lineStyle(0);
          this._addLight(dx, dy, 26, 0x38bdf8, 0.38);
        }
      }

      // Player bullets (bright tracer streak + core)
      for (let i = 0; i < st.bullets.length; i++) {
        const b = st.bullets[i];
        if (b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) continue;
        const col = parseHex(b.color, b.isCryo ? 0x38bdf8 : 0xfde047);
        const spd = Math.hypot(b.vx || 0, b.vy || 0) || 1;
        const tx = b.x - (b.vx / spd) * 16;
        const ty = b.y - (b.vy / spd) * 16;
        fx.lineStyle(Math.max(2.5, (b.r || 3.5) * 1.15), col, 0.65);
        fx.moveTo(tx, ty);
        fx.lineTo(b.x, b.y);
        fx.lineStyle(0);
        fx.beginFill(0xffffff, 1);
        fx.drawCircle(b.x, b.y, b.r || 3.5);
        fx.endFill();
        this._addLight(b.x, b.y, 18, col, 0.36);
      }

      // Enemy spit projectiles
      for (let i = 0; i < st.enemyBullets.length; i++) {
        const eb = st.enemyBullets[i];
        if (eb.x < minX || eb.x > maxX || eb.y < minY || eb.y > maxY) continue;
        const col = parseHex(eb.color, 0x84cc16);
        fx.beginFill(col, 0.95);
        fx.drawCircle(eb.x, eb.y, eb.r || 4.5);
        fx.endFill();
        this._addLight(eb.x, eb.y, 20, col, 0.42);
      }

      // Boomerangs
      for (let i = 0; i < st.boomerangs.length; i++) {
        const bm = st.boomerangs[i];
        fx.lineStyle(3, 0xfbbf24, 0.95);
        fx.beginFill(0xe2e8f0, 0.85);
        fx.drawCircle(bm.x, bm.y, bm.r || 12);
        fx.endFill();
        fx.lineStyle(0);
        this._addLight(bm.x, bm.y, 30, 0xf59e0b, 0.35);
      }

      // Homing missiles
      for (let i = 0; i < st.missiles.length; i++) {
        const ms = st.missiles[i];
        const ang = Math.atan2(ms.vy || 0, ms.vx || 1);
        fx.lineStyle(3.5, 0xf97316, 0.9);
        fx.moveTo(ms.x - Math.cos(ang) * 12, ms.y - Math.sin(ang) * 12);
        fx.lineTo(ms.x + Math.cos(ang) * 6, ms.y + Math.sin(ang) * 6);
        fx.lineStyle(0);
        this._addLight(ms.x, ms.y, 24, 0xf97316, 0.45);
      }

      // Dynamites
      for (let i = 0; i < st.dynamites.length; i++) {
        const dy = st.dynamites[i];
        fx.beginFill(0xef4444, 1);
        fx.drawRoundedRect(dy.x - 5, dy.y - 8, 10, 16, 2);
        fx.endFill();
        this._addLight(dy.x, dy.y - 8, 22, 0xfacc15, 0.55);
      }

      // Plasma lasers
      for (let i = 0; i < st.lasers.length; i++) {
        const ls = st.lasers[i];
        const a = Math.max(0, ls.life / Math.max(0.01, ls.maxLife));
        fx.lineStyle((ls.width || 6) * 2.2 * a, 0x22d3ee, 0.32 * a);
        fx.moveTo(ls.x1, ls.y1);
        fx.lineTo(ls.x2, ls.y2);
        fx.lineStyle((ls.width || 6) * a, 0xffffff, 0.95 * a);
        fx.moveTo(ls.x1, ls.y1);
        fx.lineTo(ls.x2, ls.y2);
        fx.lineStyle(0);
        this._addLight(ls.x2, ls.y2, 42 * a, 0x22d3ee, 0.6 * a);
      }

      // Chain lightning arcs
      for (let i = 0; i < st.arcs.length; i++) {
        const ar = st.arcs[i];
        const a = Math.max(0, ar.life / Math.max(0.01, ar.maxLife || 0.16));
        fx.lineStyle(4 * a, 0x38bdf8, 0.45 * a);
        fx.moveTo(ar.x1, ar.y1);
        const mx = (ar.x1 + ar.x2) * 0.5 + (Math.random() - 0.5) * 14;
        const my = (ar.y1 + ar.y2) * 0.5 + (Math.random() - 0.5) * 14;
        fx.lineTo(mx, my);
        fx.lineTo(ar.x2, ar.y2);
        fx.lineStyle(1.8 * a, 0xffffff, 0.95 * a);
        fx.moveTo(ar.x1, ar.y1);
        fx.lineTo(mx, my);
        fx.lineTo(ar.x2, ar.y2);
        fx.lineStyle(0);
      }

      // Shockwave rings
      for (let i = 0; i < st.rings.length; i++) {
        const rg = st.rings[i];
        const a = Math.max(0, rg.life / Math.max(0.01, rg.maxLife));
        const curR = rg.r + (rg.maxR - rg.r) * (1 - a);
        const col = parseHex(rg.color, 0xfb923c);
        fx.lineStyle(Math.max(1.5, (rg.width || 5) * a), col, a * 0.9);
        fx.drawCircle(rg.x, rg.y, curR);
        fx.lineStyle(0);
        if (a > 0.35) {
          this._addLight(rg.x, rg.y, curR * 1.15, col, 0.32 * a);
        }
      }
    },

    _drawParticles(st, minX, maxX, minY, maxY) {
      for (let i = 0; i < st.particles.length; i++) {
        const pt = st.particles[i];
        if (pt.x < minX || pt.x > maxX || pt.y < minY || pt.y > maxY) continue;
        const a = Math.max(0, pt.life / Math.max(0.01, pt.maxLife || 0.4));
        const col = parseHex(pt.color, 0xfbbf24);
        const kind = pt.kind || 'shard';

        if (kind === 'smoke') {
          const sp = this.debrisPool.acquire(this.smokeTex);
          sp.blendMode = PIXI.BLEND_MODES.NORMAL;
          sp.position.set(pt.x, pt.y);
          const sz = (pt.size || 6) * (2.6 - a * 1.2);
          sp.width = sz;
          sp.height = sz;
          sp.tint = col;
          sp.alpha = a * 0.45;
        } else if (kind === 'casing') {
          const sp = this.debrisPool.acquire(PIXI.Texture.WHITE);
          sp.blendMode = PIXI.BLEND_MODES.NORMAL;
          sp.position.set(pt.x, pt.y);
          sp.width = 5.2;
          sp.height = 2.2;
          sp.rotation = pt.rot || 0;
          sp.tint = 0xfbbf24;
          sp.alpha = Math.min(1, a * 1.6);
        } else if (kind === 'spark') {
          const sp = this.lightPool.acquire(this.glowTex);
          sp.blendMode = PIXI.BLEND_MODES.ADD;
          sp.position.set(pt.x, pt.y);
          const spd = Math.hypot(pt.vx || 0, pt.vy || 0);
          const sz = (pt.size || 3.5) * 3.2 * a;
          sp.width = sz * Math.min(2.8, 1.4 + spd / 160);
          sp.height = sz * 0.58;
          sp.rotation = Math.atan2(pt.vy || 0, pt.vx || 1);
          sp.tint = col;
          sp.alpha = Math.min(1, a * 1.15);
        } else {
          // Physical spinning rock shard / debris chunk
          const sp = this.debrisPool.acquire(this.shardTex);
          sp.blendMode = PIXI.BLEND_MODES.NORMAL;
          sp.position.set(pt.x, pt.y);
          const sz = (pt.size || 4) * 2.1 * (0.45 + 0.55 * a);
          sp.width = sz;
          sp.height = sz * 0.82;
          sp.rotation = pt.rot || (i * 0.9);
          sp.tint = col;
          sp.alpha = Math.min(1, a * 1.35);
        }
      }
    },

    _drawFloaters(st, minX, maxX, minY, maxY) {
      let used = 0;
      for (let i = 0; i < st.floaters.length; i++) {
        const fl = st.floaters[i];
        if (fl.x < minX || fl.x > maxX || fl.y < minY || fl.y > maxY) continue;
        let txt;
        if (used < this.floaterItems.length) {
          txt = this.floaterItems[used];
        } else {
          txt = new PIXI.Text('', {
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSize: 14,
            fontWeight: '900',
            fill: '#ffffff',
            stroke: '#0c0a09',
            strokeThickness: 3.5
          });
          txt.anchor.set(0.5);
          this.floatersLayer.addChild(txt);
          this.floaterItems.push(txt);
        }
        txt.visible = true;
        if (txt.text !== fl.text) txt.text = fl.text;
        txt.style.fill = fl.color || '#ffffff';
        txt.style.fontSize = fl.size || 13;
        txt.position.set(fl.x, fl.y);
        const a = Math.max(0, fl.life / Math.max(0.01, fl.maxLife || 0.9));
        txt.alpha = Math.min(1, a * 1.5);
        const sc = a > 0.8 ? 1 + (a - 0.8) * 1.4 : 1;
        txt.scale.set(sc);
        used++;
      }
      for (let i = used; i < this.floaterItems.length; i++) {
        this.floaterItems[i].visible = false;
      }
    },

    _drawScreenHud(mineGame, w, h) {
      const g = this.hudGfx;
      g.clear();
      const st = mineGame.state;
      const p = st.player;

      // Virtual touch joystick
      if (mineGame.pointer && mineGame.pointer.active) {
        const ptr = mineGame.pointer;
        g.lineStyle(2.5, 0xfbbf24, 0.45);
        g.beginFill(0x0c0a09, 0.25);
        g.drawCircle(ptr.startX, ptr.startY, 44);
        g.endFill();
        g.lineStyle(0);
        g.beginFill(0xfbbf24, 0.78);
        g.drawCircle(ptr.startX + ptr.dx * ptr.mag * 36, ptr.startY + ptr.dy * ptr.mag * 36, 17);
        g.endFill();
      }

      // Off-screen Extraction Pod compass arrow + distance in meters
      let showExtDist = false;
      if (st.extraction) {
        const ext = st.extraction;
        const sx = ext.x + this.world.position.x;
        const sy = ext.y + this.world.position.y;
        if (sx < 24 || sx > w - 24 || sy < 68 || sy > h - 24) {
          const ang = Math.atan2(ext.y - p.y, ext.x - p.x);
          const pad = 42;
          const ax = Math.max(pad, Math.min(w - pad, w / 2 + Math.cos(ang) * (w * 0.42)));
          const ay = Math.max(82, Math.min(h - pad, h / 2 + Math.sin(ang) * (h * 0.38)));
          g.beginFill(0x10b981, 0.95);
          g.lineStyle(2, 0xd1fae5, 1);
          g.drawPolygon([
            ax + Math.cos(ang) * 15, ay + Math.sin(ang) * 15,
            ax + Math.cos(ang + 2.4) * 12, ay + Math.sin(ang + 2.4) * 12,
            ax + Math.cos(ang - 2.4) * 12, ay + Math.sin(ang - 2.4) * 12
          ]);
          g.endFill();
          g.lineStyle(0);
          if (this.extDistText) {
            const distM = Math.max(1, Math.round(Math.hypot(ext.x - p.x, ext.y - p.y) / TILE));
            const unit = window.I18N && window.I18N.lang === 'en' ? 'm' : 'м';
            this.extDistText.text = `${distM}${unit}`;
            this.extDistText.position.set(ax, ay + 20);
            this.extDistText.visible = true;
            showExtDist = true;
          }
        }
      }
      if (!showExtDist && this.extDistText) this.extDistText.visible = false;

      // Event banner
      if (st.eventBanner && st.eventBanner.life > 0) {
        this.bannerText.visible = true;
        this.bannerText.text = st.eventBanner.text;
        this.bannerText.style.fill = st.eventBanner.color || '#fde047';
        this.bannerText.position.set(w / 2, 108);
        this.bannerText.alpha = Math.min(1, st.eventBanner.life * 2);
      } else {
        this.bannerText.visible = false;
      }
    }
  };

  window.MinePixiEngine = MinePixiEngine;
})();
