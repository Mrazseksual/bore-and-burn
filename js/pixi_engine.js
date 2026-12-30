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

      // Tight 8-tap GPU emissive bloom (triggers ONLY on bright fire, sparks, plasma & veins — never washes out rock)
      vec2 px1 = vec2(1.8) / max(uRes, vec2(1.0));
      vec2 px2 = vec2(3.6) / max(uRes, vec2(1.0));
      vec3 innerB = (
        texture2D(uSampler, uv + vec2( px1.x,  px1.y)).rgb +
        texture2D(uSampler, uv + vec2(-px1.x,  px1.y)).rgb +
        texture2D(uSampler, uv + vec2( px1.x, -px1.y)).rgb +
        texture2D(uSampler, uv + vec2(-px1.x, -px1.y)).rgb
      ) * 0.25;
      vec3 outerB = (
        texture2D(uSampler, uv + vec2( px2.x, 0.0)).rgb +
        texture2D(uSampler, uv + vec2(-px2.x, 0.0)).rgb +
        texture2D(uSampler, uv + vec2(0.0,  px2.y)).rgb +
        texture2D(uSampler, uv + vec2(0.0, -px2.y)).rgb
      ) * 0.25;
      float bIn  = smoothstep(0.78, 0.99, luma(innerB));
      float bOut = smoothstep(0.75, 0.98, luma(outerB));
      vec3 col = base.rgb + innerB * bIn * 0.16 + outerB * bOut * 0.08;

      // Warm volumetric dust shimmer inside mining headlight cone
      vec2 toHL = (screenPos - uHeadlight.xy) * aspect;
      float hlDist = length(toHL);
      vec2 hlDir = normalize(uHeadlight.zw + vec2(0.0001, 0.0));
      float hlFwd = dot(toHL / max(hlDist, 0.0001), hlDir);
      float cone = smoothstep(0.72, 0.98, hlFwd) * (1.0 - smoothstep(0.08, 0.42, hlDist)) * smoothstep(0.015, 0.075, hlDist);
      if (cone > 0.002) {
        float dustWave = 0.88 + 0.12 * sin(toHL.x * 38.0 + uTime * 1.4) * cos(toHL.y * 34.0 - uTime * 1.1);
        vec3 beamCol = mix(vec3(1.0, 0.85, 0.56), vec3(1.0, 0.72, 0.40), uDepth);
        col += beamCol * cone * dustWave * 0.056;
      }

      // Underground cave depth vignette (softer edge framing, crisp center)
      float vig = smoothstep(0.42, 1.08, distCenter);
      vec3 caveTint = mix(vec3(0.035, 0.038, 0.052), vec3(0.025, 0.040, 0.078), uDepth);
      col = mix(col, col * 0.70 + caveTint * 0.10, vig * 0.32);

      // Low-HP danger heartbeat pulse along screen edges
      if (uLowHp > 0.01) {
        float beat = 0.55 + 0.45 * sin(uTime * 6.5);
        col += vec3(0.88, 0.08, 0.06) * vig * uLowHp * beat * 0.42;
      }

      // Warm rim glow during boost or high drill heat
      float rimEnergy = max(uBoost * 0.70, max(0.0, uHeat - 0.55) * 0.85);
      if (rimEnergy > 0.01) {
        col += vec3(1.0, 0.42, 0.12) * vig * rimEnergy * 0.22;
      }

      // Shockwave ring gleam + brief radial impact flash
      if (shockGlow > 0.005) {
        col += vec3(1.0, 0.88, 0.64) * shockGlow * 0.24;
      }
      if (uPulse > 0.01) {
        col += vec3(1.0, 0.80, 0.48) * uPulse * (0.06 + (1.0 - vig) * 0.04);
      }

      // Filmic S-curve contrast + gentle saturation boost in lit areas (rich darks, crisp textures, zero white washout)
      col = clamp(col, 0.0, 1.0);
      vec3 sCurve = col * col * (3.0 - 2.0 * col);
      col = mix(col, sCurve, 0.20);
      float lum = luma(col);
      float satBoost = 1.0 + 0.12 * smoothstep(0.14, 0.62, lum);
      col = clamp(mix(vec3(lum), col, satBoost), 0.0, 1.0);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const CLIFF_WALL_FRAG = `
    precision mediump float;
    varying vec2 vTextureCoord;
    uniform sampler2D uSampler;
    uniform vec2 uCam;
    uniform vec2 uRes;
    uniform float uDpr;

    void main(void) {
      vec4 c = texture2D(uSampler, vTextureCoord);
      if (c.a < 0.01) {
        gl_FragColor = vec4(0.0);
        return;
      }
      vec2 sp = vec2(gl_FragCoord.x / max(uDpr, 1.0), uRes.y - gl_FragCoord.y / max(uDpr, 1.0));
      vec2 wp = sp - uCam;
      // Vertical cliff fissures & fractures locked to world coordinates
      float v1 = sin(wp.x * 0.28 + sin(wp.x * 0.07) * 2.4) * 0.5 + 0.5;
      float v2 = sin(wp.x * 0.74 + 1.7 + sin(wp.y * 0.06) * 0.9) * 0.5 + 0.5;
      float crack = smoothstep(0.08, 0.34, v1) * (0.84 + 0.16 * v2);
      // Subtle horizontal geological sedimentary ledges
      float strata = 0.88 + 0.12 * sin(wp.y * 0.52 + sin(wp.x * 0.05) * 1.6);
      float shade = (0.74 + 0.30 * crack) * strata;
      vec3 rgb = min(vec3(c.a), c.rgb * shade);
      gl_FragColor = vec4(rgb, c.a);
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
    // Soft feathered headlight cone (no hard geometric triangle edges!)
    const g = ctx.createLinearGradient(0, h / 2, w, h / 2);
    g.addColorStop(0, 'rgba(255,244,205,0.92)');
    g.addColorStop(0.35, 'rgba(255,222,148,0.52)');
    g.addColorStop(0.72, 'rgba(255,196,105,0.16)');
    g.addColorStop(1, 'rgba(255,185,90,0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.43);
    ctx.lineTo(w, h * 0.04);
    ctx.lineTo(w, h * 0.96);
    ctx.lineTo(0, h * 0.57);
    ctx.closePath();
    ctx.fill();
    // Vertical edge feather mask so beam fades smoothly across the cone width
    ctx.globalCompositeOperation = 'destination-in';
    const vg = ctx.createLinearGradient(0, 0, 0, h);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(0.22, 'rgba(0,0,0,0.72)');
    vg.addColorStop(0.50, 'rgba(0,0,0,1)');
    vg.addColorStop(0.78, 'rgba(0,0,0,0.72)');
    vg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
    return PIXI.Texture.from(c);
  }

  function makeNuggetTexture() {
    const s = 32;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    ctx.translate(s / 2, s / 2);
    // Faceted shiny mineral nugget
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(4, -10);
    ctx.lineTo(-9, -6);
    ctx.lineTo(-11, 5);
    ctx.lineTo(-2, 11);
    ctx.lineTo(9, 8);
    ctx.closePath();
    const g = ctx.createLinearGradient(-10, -10, 10, 10);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, '#fff3b0');
    g.addColorStop(0.75, '#f59e0b');
    g.addColorStop(1, '#b45309');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#fefce8';
    ctx.stroke();
    // Bright top facet gleam
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.moveTo(2, -7);
    ctx.lineTo(8, -1);
    ctx.lineTo(1, 2);
    ctx.lineTo(-5, -3);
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
    ctx.fillStyle = '#62554a';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      const x = (i * 47) % s;
      const y = (i * 83) % s;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,236,214,0.10)' : 'rgba(22,16,12,0.22)';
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

  function makeArtifactTexture(id) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.translate(32, 32);

    // Subtle dark drop-backing for crisp contrast against rock
    const backG = ctx.createRadialGradient(0, 0, 6, 0, 0, 29);
    backG.addColorStop(0, 'rgba(12,10,9,0.55)');
    backG.addColorStop(1, 'rgba(12,10,9,0)');
    ctx.fillStyle = backG;
    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.fill();

    if (id === 'amber_fossil') {
      // Translucent faceted amber gem with fossilized spiral core
      const g = ctx.createLinearGradient(-18, -22, 18, 22);
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.35, '#f59e0b');
      g.addColorStop(0.8, '#b45309');
      g.addColorStop(1, '#78350f');
      ctx.beginPath();
      ctx.moveTo(0, -24); ctx.lineTo(19, -11); ctx.lineTo(17, 13);
      ctx.lineTo(0, 24); ctx.lineTo(-17, 13); ctx.lineTo(-19, -11);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = '#fef3c7';
      ctx.stroke();
      // Inner facet highlight
      ctx.beginPath();
      ctx.moveTo(0, -19); ctx.lineTo(13, -9); ctx.lineTo(0, -2); ctx.lineTo(-13, -9);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,251,235,0.42)';
      ctx.fill();
      // Fossilized ancient bug / spiral inside amber
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let t = 0; t < 18; t++) {
        const a = t * 0.55;
        const r = 1.2 + t * 0.52;
        if (t === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r + 2);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r + 2);
      }
      ctx.stroke();
    } else if (id === 'ancient_gear') {
      // Detailed 8-tooth bronze & cyan steampunk cogwheel
      const teeth = 8;
      ctx.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a0 = (i / teeth) * Math.PI * 2;
        const a1 = a0 + 0.14, a2 = a0 + 0.32, a3 = a0 + 0.46;
        const rIn = 17, rOut = 24;
        if (i === 0) ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
        else ctx.lineTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
        ctx.lineTo(Math.cos(a1) * rOut, Math.sin(a1) * rOut);
        ctx.lineTo(Math.cos(a2) * rOut, Math.sin(a2) * rOut);
        ctx.lineTo(Math.cos(a3) * rIn, Math.sin(a3) * rIn);
      }
      ctx.closePath();
      const g = ctx.createLinearGradient(-22, -22, 22, 22);
      g.addColorStop(0, '#bae6fd');
      g.addColorStop(0.45, '#0284c7');
      g.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#e0f2fe';
      ctx.stroke();
      // Brass ring & glowing cyan hub
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fillStyle = '#1c1917';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#fbbf24';
      ctx.stroke();
      const cg = ctx.createRadialGradient(0, 0, 1, 0, 0, 7);
      cg.addColorStop(0, '#ffffff');
      cg.addColorStop(0.55, '#38bdf8');
      cg.addColorStop(1, '#0369a1');
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = cg;
      ctx.fill();
    } else if (id === 'obsidian_idol') {
      // Carved obsidian totem mask with glowing violet rune eyes
      const g = ctx.createLinearGradient(-16, -24, 16, 24);
      g.addColorStop(0, '#7e22ce');
      g.addColorStop(0.5, '#3b0764');
      g.addColorStop(1, '#1e1b4b');
      ctx.beginPath();
      ctx.moveTo(0, -25); ctx.lineTo(16, -15); ctx.lineTo(14, 19);
      ctx.lineTo(8, 24); ctx.lineTo(-8, 24); ctx.lineTo(-14, 19); ctx.lineTo(-16, -15);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#e9d5ff';
      ctx.stroke();
      // Engraved golden brow crown
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, -10); ctx.lineTo(0, -15); ctx.lineTo(10, -10);
      ctx.stroke();
      // Glowing magenta eyes
      ctx.fillStyle = '#f0abfc';
      ctx.beginPath();
      ctx.moveTo(-9, -2); ctx.lineTo(-3, -4); ctx.lineTo(-4, 2); ctx.closePath();
      ctx.moveTo(9, -2); ctx.lineTo(3, -4); ctx.lineTo(4, 2); ctx.closePath();
      ctx.fill();
      // Rune mouth
      ctx.strokeStyle = '#d8b4fe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, 11); ctx.lineTo(-3, 9); ctx.lineTo(3, 9); ctx.lineTo(7, 11);
      ctx.stroke();
    } else if (id === 'star_compass') {
      // Ornate golden astrolabe compass with sapphire core
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fillStyle = '#1c1917';
      ctx.fill();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = '#facc15';
      ctx.stroke();
      // 8-point compass rose
      const pts = 8;
      ctx.beginPath();
      for (let i = 0; i < pts * 2; i++) {
        const a = (i / (pts * 2)) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? (i % 4 === 0 ? 21 : 14) : 5.5;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      const g = ctx.createLinearGradient(-18, -18, 18, 18);
      g.addColorStop(0, '#fef9c3');
      g.addColorStop(0.5, '#fbbf24');
      g.addColorStop(1, '#b45309');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#fefce8';
      ctx.stroke();
      // Sapphire jewel center
      const jg = ctx.createRadialGradient(-1, -1, 1, 0, 0, 6);
      jg.addColorStop(0, '#ffffff');
      jg.addColorStop(0.45, '#38bdf8');
      jg.addColorStop(1, '#1d4ed8');
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = jg;
      ctx.fill();
    } else {
      // core_shard & fallback: jagged plasma crystal cluster
      const shards = [
        { x: -9, y: 4, ang: -0.35, w: 6, h: 17, col: '#0891b2' },
        { x: 9, y: 5, ang: 0.38, w: 6, h: 16, col: '#0284c7' },
        { x: 0, y: 0, ang: 0, w: 9, h: 25, col: '#22d3ee' }
      ];
      for (const s of shards) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.ang);
        ctx.beginPath();
        ctx.moveTo(0, -s.h);
        ctx.lineTo(s.w, -s.h * 0.25);
        ctx.lineTo(s.w * 0.7, s.h * 0.65);
        ctx.lineTo(0, s.h * 0.85);
        ctx.lineTo(-s.w * 0.7, s.h * 0.65);
        ctx.lineTo(-s.w, -s.h * 0.25);
        ctx.closePath();
        const cg = ctx.createLinearGradient(-s.w, -s.h, s.w, s.h);
        cg.addColorStop(0, '#ecfeff');
        cg.addColorStop(0.4, s.col);
        cg.addColorStop(1, '#155e75');
        ctx.fillStyle = cg;
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#cffafe';
        ctx.stroke();
        // Specular center ridge
        ctx.beginPath();
        ctx.moveTo(0, -s.h * 0.85);
        ctx.lineTo(s.w * 0.35, 0);
        ctx.lineTo(0, s.h * 0.5);
        ctx.lineTo(-s.w * 0.35, 0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.48)';
        ctx.fill();
        ctx.restore();
      }
    }
    return PIXI.Texture.from(c);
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
      this.nuggetTex = makeNuggetTexture();
      this.shardTex = makeShardTexture();
      this.fallbackFloorTex = makeFallbackFloorTexture();
      this.artifactTextures = {
        amber_fossil: makeArtifactTexture('amber_fossil'),
        ancient_gear: makeArtifactTexture('ancient_gear'),
        obsidian_idol: makeArtifactTexture('obsidian_idol'),
        core_shard: makeArtifactTexture('core_shard'),
        star_compass: makeArtifactTexture('star_compass')
      };

      // World layers (bottom to top)
      this.floorSprite = new PIXI.TilingSprite(this.fallbackFloorTex, 1280, 1280);
      this.floorSprite.tileScale.set(0.5);
      this.world.addChild(this.floorSprite);

      this.floorDecalsLayer = new PIXI.Container();
      this.world.addChild(this.floorDecalsLayer);
      this.floorDecalPool = createSpritePool(this.floorDecalsLayer, PIXI.Texture.WHITE);

      // 2.5D Rock Wall Cast Shadow (soft shadow projected downward from upper rock cliff onto tunnel floor)
      this.wallShadowLayer = new PIXI.Container();
      this.world.addChild(this.wallShadowLayer);

      // 2.5D Extruded Rock Cliff Wall (10 smooth 2px GPU slices shifted +20..+2px down, sharing chunk textures)
      this.wallExtrusionLayer = new PIXI.Container();
      this.wallSliceSpecs = [
        { dy: 20, tint: 0x302721 },
        { dy: 18, tint: 0x382e27 },
        { dy: 16, tint: 0x40352d },
        { dy: 14, tint: 0x483c33 },
        { dy: 12, tint: 0x51443a },
        { dy: 10, tint: 0x5a4c42 },
        { dy: 8,  tint: 0x635449 },
        { dy: 6,  tint: 0x6c5c50 },
        { dy: 4,  tint: 0x756458 },
        { dy: 2,  tint: 0x7e6d60 }
      ];
      this.wallSliceLayers = this.wallSliceSpecs.map(() => {
        const c = new PIXI.Container();
        this.wallExtrusionLayer.addChild(c);
        return c;
      });
      try {
        this.cliffFilter = new PIXI.Filter(undefined, CLIFF_WALL_FRAG, {
          uCam: [0, 0],
          uRes: [1280, 720],
          uDpr: this.app.renderer.resolution || 1
        });
        this.cliffFilter.resolution = this.app.renderer.resolution || Math.min(window.devicePixelRatio || 1, 2);
        this.wallExtrusionLayer.filters = [this.cliffFilter];
      } catch (e) {
        this.cliffFilter = null;
      }
      this.world.addChild(this.wallExtrusionLayer);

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

      this.fxSpritesLayer = new PIXI.Container();
      this.world.addChild(this.fxSpritesLayer);
      this.fxSpritePool = createSpritePool(this.fxSpritesLayer, PIXI.Texture.WHITE);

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
        this.filter.resolution = this.app.renderer.resolution || Math.min(window.devicePixelRatio || 1, 2);
        this.world.filters = [this.filter];
      } catch (e) {
        console.warn('Atmosphere shader unavailable, running without post-filter:', e);
        this.filter = null;
      }
    },

    _buildRigSprites() {
      // Unrotated 2.5D rig root: each vertical slice shifts strictly UP along screen Y regardless of p.angle!
      this.rigRoot = new PIXI.Container();
      this.rigLayer.addChild(this.rigRoot);

      // Slice 0: Grounded directional contact shadow (+5..6px strictly down in screen Y)
      this.rigShadow = new PIXI.Sprite(this.shadowTex);
      this.rigShadow.anchor.set(0.5);
      this.rigRoot.addChild(this.rigShadow);

      // Slice 1 (y = 0): Lower tracks / steel undercarriage base
      this.rigLayerTracks = new PIXI.Container();
      this.rigRoot.addChild(this.rigLayerTracks);
      this.rigChassisBase = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigLayerTracks.addChild(this.rigChassisBase);
      this.rigSideGfx = new PIXI.Graphics();
      this.rigLayerTracks.addChild(this.rigSideGfx);

      // Slice 2 (y = -3px): Mid hull frame + drills + side perk modules
      this.rigLayerMid = new PIXI.Container();
      this.rigLayerMid.position.set(0, -3);
      this.rigRoot.addChild(this.rigLayerMid);
      this.rigChassisMid = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigLayerMid.addChild(this.rigChassisMid);

      this.rigSideSaw1 = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigSideSaw1.anchor.set(0.5);
      this.rigSideSaw1.visible = false;
      this.rigSideSaw2 = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigSideSaw2.anchor.set(0.5);
      this.rigSideSaw2.visible = false;
      this.rigSideCoil1 = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigSideCoil1.anchor.set(0.5);
      this.rigSideCoil1.visible = false;
      this.rigSideCoil2 = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigSideCoil2.anchor.set(0.5);
      this.rigSideCoil2.visible = false;
      this.rigSideShield1 = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigSideShield1.anchor.set(0.5);
      this.rigSideShield1.visible = false;
      this.rigSideShield2 = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigSideShield2.anchor.set(0.5);
      this.rigSideShield2.visible = false;
      this.rigLayerMid.addChild(this.rigSideSaw1, this.rigSideSaw2, this.rigSideCoil1, this.rigSideCoil2, this.rigSideShield1, this.rigSideShield2);

      this.rigDrillGroup = new PIXI.Container();
      this.rigLayerMid.addChild(this.rigDrillGroup);
      this.rigDrill1 = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigDrill2 = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigDrillGroup.addChild(this.rigDrill1, this.rigDrill2);

      // Slice 3 (y = -6px): Upper armored hull deck + energy overlays
      this.rigLayerTop = new PIXI.Container();
      this.rigLayerTop.position.set(0, -6);
      this.rigRoot.addChild(this.rigLayerTop);
      this.rigChassis = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigLayerTop.addChild(this.rigChassis);
      this.rigOverlayGfx = new PIXI.Graphics();
      this.rigLayerTop.addChild(this.rigOverlayGfx);

      // Slice 4 (y = -9.5px): Raised roof turret cupola + turret deck shadow
      this.rigLayerTurret = new PIXI.Container();
      this.rigLayerTurret.position.set(0, -9.5);
      this.rigRoot.addChild(this.rigLayerTurret);
      this.rigTurretShadow = new PIXI.Sprite(this.shadowTex);
      this.rigTurretShadow.anchor.set(0.5);
      this.rigLayerTurret.addChild(this.rigTurretShadow);
      this.rigTurret = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.rigLayerTurret.addChild(this.rigTurret);

      // Non-rotating diegetic hull HP bar positioned cleanly below the rig
      this.rigHpGfx = new PIXI.Graphics();
      this.rigLayer.addChild(this.rigHpGfx);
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

    // Cached contrast-lifted + warm rim-lit enemy sprite texture (baked once per type, zero per-frame cost!)
    getEnemyTexture(typeId) {
      const cacheKey = `enemy_lit.${typeId}`;
      if (this.textures[cacheKey]) return this.textures[cacheKey];
      const img = window.getLoadedImage ? window.getLoadedImage(`enemies.${typeId}`) : null;
      if (!img || !(img.naturalWidth || img.width)) return null;
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const pad = 6;
        const cv = document.createElement('canvas');
        cv.width = w + pad * 2;
        cv.height = h + pad * 2;
        const ctx = cv.getContext('2d');

        // 1) Thin warm/tinted rim silhouette behind the bug so legs & carapace pop over dark track marks
        const rimColors = {
          rusher:   'rgba(255, 198, 158, 0.72)',
          spitter:  'rgba(217, 249, 157, 0.70)',
          armored:  'rgba(253, 230, 138, 0.72)',
          pyro:     'rgba(254, 215, 170, 0.76)',
          frost:    'rgba(224, 242, 254, 0.76)',
          brood:    'rgba(245, 208, 254, 0.72)',
          digger:   'rgba(254, 240, 138, 0.72)',
          kamikaze: 'rgba(254, 215, 170, 0.80)'
        };
        const rimCol = rimColors[typeId] || 'rgba(255, 224, 186, 0.70)';
        const sil = document.createElement('canvas');
        sil.width = w;
        sil.height = h;
        const sctx = sil.getContext('2d');
        sctx.drawImage(img, 0, 0, w, h);
        sctx.globalCompositeOperation = 'source-in';
        sctx.fillStyle = rimCol;
        sctx.fillRect(0, 0, w, h);

        const rOff = Math.max(1.8, Math.round(Math.min(w, h) * 0.015));
        const dirs = [[-rOff, 0], [rOff, 0], [0, -rOff], [0, rOff], [-rOff * 0.7, -rOff * 0.7], [rOff * 0.7, -rOff * 0.7], [-rOff * 0.7, rOff * 0.7], [rOff * 0.7, rOff * 0.7]];
        for (let i = 0; i < dirs.length; i++) {
          ctx.drawImage(sil, pad + dirs[i][0], pad + dirs[i][1]);
        }

        // 2) Contrast & brightness-lifted main bug carapace (prevents dark red/brown bugs from blending into tracks)
        const bodyCv = document.createElement('canvas');
        bodyCv.width = w;
        bodyCv.height = h;
        const bctx = bodyCv.getContext('2d');
        bctx.drawImage(img, 0, 0, w, h);
        try {
          const idata = bctx.getImageData(0, 0, w, h);
          const d = idata.data;
          const isRed = typeId === 'rusher' || typeId === 'kamikaze';
          const gainR = isRed ? 1.28 : 1.18;
          const gainG = isRed ? 1.16 : 1.18;
          const gainB = isRed ? 1.12 : 1.18;
          const liftR = isRed ? 18 : 10;
          const liftG = isRed ? 9 : 10;
          const liftB = isRed ? 7 : 10;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] < 16) continue;
            d[i]     = Math.min(255, Math.round(d[i] * gainR + liftR));
            d[i + 1] = Math.min(255, Math.round(d[i + 1] * gainG + liftG));
            d[i + 2] = Math.min(255, Math.round(d[i + 2] * gainB + liftB));
          }
          bctx.putImageData(idata, 0, 0);
        } catch (e) {}
        ctx.drawImage(bodyCv, pad, pad);

        const tex = PIXI.Texture.from(cv);
        this.textures[cacheKey] = tex;
        return tex;
      } catch (e) {
        return this.getAssetTexture(`enemies.${typeId}`);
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
      if (this.wallExtrusionLayer) {
        this.wallExtrusionLayer.filterArea = this.app.renderer.screen;
      }
    },

    _destroyChunkEntry(entry) {
      if (!entry) return;
      if (entry.extSprites) {
        for (let i = 0; i < entry.extSprites.length; i++) {
          const es = entry.extSprites[i];
          if (es.parent) es.parent.removeChild(es);
          es.destroy({ texture: false, baseTexture: false });
        }
      }
      if (entry.shSprites) {
        for (let i = 0; i < entry.shSprites.length; i++) {
          const ss = entry.shSprites[i];
          if (ss.parent) ss.parent.removeChild(ss);
          ss.destroy({ texture: false, baseTexture: false });
        }
      }
      if (entry.sprite) {
        if (entry.sprite.parent) entry.sprite.parent.removeChild(entry.sprite);
        entry.sprite.destroy({ texture: true, baseTexture: true });
      }
    },

    clearChunks() {
      this._visX = undefined;
      this._visY = undefined;
      for (const entry of this.chunkSprites.values()) {
        this._destroyChunkEntry(entry);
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
      if (this.wallExtrusionLayer) {
        this.wallExtrusionLayer.filterArea = this.app.renderer.screen;
      }
      const st = mineGame.state;
      const p = st.player;
      const w = this.app.renderer.screen.width || mineGame.viewW || window.innerWidth;
      const h = this.app.renderer.screen.height || mineGame.viewH || window.innerHeight;

      // Apply loaded tunnel floor texture lifted into muted dusty brown-slate (~#38302A after lightmap) for bug & track contrast
      if (!this._floorTexApplied) {
        const tfImg = window.getLoadedImage ? window.getLoadedImage('blocks.tunnelFloor') : null;
        if (tfImg && (tfImg.naturalWidth || tfImg.width) > 0) {
          const fc = document.createElement('canvas');
          fc.width = 256;
          fc.height = 256;
          const fctx = fc.getContext('2d');
          fctx.drawImage(tfImg, 0, 0, 256, 256);
          try {
            const imgData = fctx.getImageData(0, 0, 256, 256);
            const d = imgData.data;
            for (let i = 0; i < d.length; i += 4) {
              d[i]     = Math.min(255, Math.round(d[i] * 1.18 + 44));
              d[i + 1] = Math.min(255, Math.round(d[i + 1] * 1.18 + 42));
              d[i + 2] = Math.min(255, Math.round(d[i + 2] * 1.18 + 41));
            }
            fctx.putImageData(imgData, 0, 0);
          } catch (e) {
            fctx.fillStyle = 'rgba(176, 154, 136, 0.42)';
            fctx.fillRect(0, 0, 256, 256);
          }
          this.floorSprite.texture = PIXI.Texture.from(fc);
          this.floorSprite.tileScale.set(0.76);
          this._floorTexApplied = true;
        }
      }

      // Camera with trauma shake + directional recoil kick (subpixel smooth in WebGL)
      const sx = st.shake > 0 ? (Math.random() - 0.5) * st.shake * 1.9 : 0;
      const sy = st.shake > 0 ? (Math.random() - 0.5) * st.shake * 1.9 : 0;
      const kickX = st.camKickX || 0;
      const kickY = st.camKickY || 0;
      const dpr = (this.app && this.app.renderer && this.app.renderer.resolution) || 1;
      const offX = Math.round((w * 0.5 - st.camX + sx + kickX) * dpr) / dpr;
      const offY = Math.round((h * 0.5 - st.camY + sy + kickY) * dpr) / dpr;
      this.world.position.set(offX, offY);
      if (this.cliffFilter) {
        this.cliffFilter.uniforms.uCam[0] = offX;
        this.cliffFilter.uniforms.uCam[1] = offY;
        this.cliffFilter.uniforms.uRes[0] = w;
        this.cliffFilter.uniforms.uRes[1] = h;
        this.cliffFilter.uniforms.uDpr = dpr;
      }

      // Update tiled tunnel floor to cover viewport + muted dusty brown-slate tint (~#38302A rendered)
      this.floorSprite.position.set(st.camX - w / 2 - 48, st.camY - h / 2 - 48);
      this.floorSprite.width = w + 96;
      this.floorSprite.height = h + 96;
      this.floorSprite.tilePosition.set(-(st.camX - w / 2 - 48), -(st.camY - h / 2 - 48));
      const fDepth = Math.min(1, (st.maxDepthReached || 0) / Math.max(1, st.playRows || 1));
      const fr = Math.round(0xf6 - fDepth * 0x10);
      const fg = Math.round(0xee - fDepth * 0x10);
      const fb = Math.round(0xe6 - fDepth * 0x0c);
      this.floorSprite.tint = (fr << 16) | (fg << 8) | fb;

      // Visible world bounds
      const minX = st.camX - w / 2 - 96;
      const maxX = st.camX + w / 2 + 96;
      const minY = st.camY - h / 2 - 96;
      const maxY = st.camY + h / 2 + 96;

      // 0b) Hand-painted tunnel floor crack & rubble decals (masked strictly under rock chunks!)
      if (this.floorDecalPool) {
        this.floorDecalPool.begin();
        this._drawFloorDetails(st, minX, maxX, minY, maxY);
        this.floorDecalPool.end();
      }

      // 1) Sync visible terrain chunks + 2.5D cliff extrusion & cast shadows (sharing 1 GPU texture per chunk!)
      const startR = Math.max(0, Math.floor((st.camY - h / 2) / TILE) - 1);
      const endR = Math.min(st.totalRows - 1, Math.ceil((st.camY + h / 2) / TILE) + 1);
      const CHUNK_ROWS = 12;
      const firstChunk = Math.max(0, Math.floor(startR / CHUNK_ROWS));
      const firstExtChunk = Math.max(0, firstChunk - 1);
      const lastChunk = Math.floor(endR / CHUNK_ROWS);

      for (const [ci, entry] of this.chunkSprites.entries()) {
        const vis = ci >= firstExtChunk && ci <= lastChunk;
        entry.sprite.visible = ci >= firstChunk && ci <= lastChunk;
        if (entry.extSprites) {
          for (let k = 0; k < entry.extSprites.length; k++) entry.extSprites[k].visible = vis;
        }
        if (entry.shSprites) {
          for (let k = 0; k < entry.shSprites.length; k++) entry.shSprites[k].visible = vis;
        }
      }
      for (let ci = firstExtChunk; ci <= lastChunk; ci++) {
        const chunk = mineGame.ensureChunk(ci);
        if (!chunk) continue;
        let entry = this.chunkSprites.get(ci);
        if (!entry || entry.canvas !== chunk.canvas) {
          if (entry) {
            this._destroyChunkEntry(entry);
          }
          const tex = PIXI.Texture.from(chunk.canvas);
          const sp = new PIXI.Sprite(tex);
          sp.position.set(0, chunk.chunkY);
          sp.visible = ci >= firstChunk;
          this.chunksLayer.addChild(sp);

          // 5 stacked 2.5D cliff slices (+20..+4px down, progressively darkened toward cliff base)
          const extSprites = [];
          for (let si = 0; si < this.wallSliceSpecs.length; si++) {
            const spec = this.wallSliceSpecs[si];
            const es = new PIXI.Sprite(tex);
            es.position.set(0, chunk.chunkY + spec.dy);
            es.tint = spec.tint;
            this.wallSliceLayers[si].addChild(es);
            extSprites.push(es);
          }

          // 2 soft directional cliff cast-shadow passes projected onto dug tunnel floor below cliff base
          const shSpecs = [
            { dy: 24, alpha: 0.28 },
            { dy: 30, alpha: 0.16 }
          ];
          const shSprites = [];
          for (let si = 0; si < shSpecs.length; si++) {
            const ss = new PIXI.Sprite(tex);
            ss.position.set(0, chunk.chunkY + shSpecs[si].dy);
            ss.tint = 0x050302;
            ss.alpha = shSpecs[si].alpha;
            this.wallShadowLayer.addChild(ss);
            shSprites.push(ss);
          }

          entry = { sprite: sp, extSprites, shSprites, canvas: chunk.canvas };
          this.chunkSprites.set(ci, entry);
          chunk.dirty = false;
        } else {
          entry.sprite.visible = ci >= firstChunk;
          if (entry.extSprites) {
            for (let k = 0; k < entry.extSprites.length; k++) entry.extSprites[k].visible = true;
          }
          if (entry.shSprites) {
            for (let k = 0; k < entry.shSprites.length; k++) entry.shSprites[k].visible = true;
          }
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
      this.fxSpritePool.begin();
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

      // 3) Track decals & persistent hand-painted scorch decals (charred soot marks, no flat neon circles!)
      if (st.scorchDecals && st.scorchDecals.length) {
        const scorchTex = this.getAssetTexture('fx.scorchSplat');
        if (scorchTex) {
          for (let i = 0; i < st.scorchDecals.length; i++) {
            const sd = st.scorchDecals[i];
            if (sd.x < minX || sd.x > maxX || sd.y < minY || sd.y > maxY) continue;
            const sp = this.propPool.acquire(scorchTex);
            sp.anchor.set(0.5);
            sp.position.set(sd.x, sd.y);
            const sz = Math.max(24, sd.r * 2.45);
            sp.width = sz;
            sp.height = sz;
            sp.rotation = sd.rot || 0;
            // Keep scorch marks grounded & atmospheric (natural soot, slightly tinted for blasts)
            sp.tint = 0x9c8e82;
            sp.alpha = Math.min(0.62, (sd.alpha || 0.45) * 0.95);
          }
        }
      }
      if (st.trackDecals && st.trackDecals.length) {
        for (let i = 0; i < st.trackDecals.length; i++) {
          const d = st.trackDecals[i];
          if (d.x < minX || d.x > maxX || d.y < minY || d.y > maxY) continue;
          const a = 0.44 * Math.max(0, d.life / d.maxLife);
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

      // 9b) Atmospheric floating cave dust, warm embers & deep crystal glints
      this._drawAmbientMotes(st, minX, maxX, minY, maxY);

      // 10) Floating damage/gold/XP text
      this._drawFloaters(st, minX, maxX, minY, maxY);

      // Finish pools
      this.propPool.end();
      this.shadowPool.end();
      this.enemyPool.end();
      this.fxSpritePool.end();
      this.debrisPool.end();
      this.lightPool.end();
      // 10a) Rig clean warm-neutral work-light + forward headlight punch-through (MULTIPLY only -> 100% clear colors, zero white glare!)
      if (this.lightmapPool) {
        const rigAura = this.lightmapPool.acquire(this.glowTex);
        rigAura.blendMode = PIXI.BLEND_MODES.ADD;
        rigAura.position.set(p.x, p.y);
        rigAura.width = 520;
        rigAura.height = 520;
        rigAura.tint = 0xfff5e4;
        rigAura.alpha = 0.96;

        const hlDist = 115;
        const hl = this.lightmapPool.acquire(this.glowTex);
        hl.blendMode = PIXI.BLEND_MODES.ADD;
        hl.position.set(p.x + Math.cos(p.angle) * hlDist, p.y + Math.sin(p.angle) * hlDist);
        hl.width = 390;
        hl.height = 390;
        hl.tint = 0xfff0d0;
        hl.alpha = 0.88;
      }

      if (this.lightmapPool) this.lightmapPool.end();

      // 10b) Render half-res GPU Lightmap (MULTIPLY darkness + dynamic light punch-through)
      if (this.lightmapRT && this.lightmapSprite) {
        const lmW = Math.max(2, Math.ceil(w * 0.5));
        const lmH = Math.max(2, Math.ceil(h * 0.5));
        if (this.lightmapRT.width !== lmW || this.lightmapRT.height !== lmH) {
          this.lightmapRT.resize(lmW, lmH);
        }
        const depthRatio = Math.min(1, (st.maxDepthReached || 0) / Math.max(1, st.playRows));
        // Readable warm-dusty dusk (~63% near surface -> ~53% at depth) so dark/purple bugs stay crisp
        const ambR = Math.round(0xa2 - depthRatio * 0x1c);
        const ambG = Math.round(0x9a - depthRatio * 0x14);
        const ambB = Math.round(0x94 + depthRatio * 0x06);
        const ambCol = (ambR << 16) | (ambG << 8) | ambB;

        this.lightmapBg.clear();
        this.lightmapBg.beginFill(ambCol, 1);
        this.lightmapBg.drawRect(0, 0, lmW, lmH);
        this.lightmapBg.endFill();

        // Keep Launch Bay warmly lit above surface
        const surfScreenY = (st.surfaceOffset * TILE + offY) * 0.5;
        if (surfScreenY > 0) {
          this.lightmapBg.beginFill(0xe2d6c4, 1);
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
      sp.width = radius * 1.9;
      sp.height = radius * 1.9;
      sp.tint = colorHex;
      sp.alpha = alpha * 0.72;
      // Punch real illumination into the MULTIPLY Lightmap so veins, crystals, and shots illuminate nearby rock!
      if (this.lightmapPool) {
        const lm = this.lightmapPool.acquire(this.glowTex);
        lm.blendMode = PIXI.BLEND_MODES.ADD;
        lm.position.set(x, y);
        lm.width = radius * 2.75;
        lm.height = radius * 2.75;
        lm.tint = colorHex;
        lm.alpha = Math.min(1, alpha * 1.85);
      }
      return sp;
    },

    _drawFloorDetails(st, minX, maxX, minY, maxY) {
      const crackTex = this.getAssetTexture('fx.floorCrack');
      if (!crackTex) return;
      const surfY = (st.surfaceOffset || 0) * TILE;
      const yStart = Math.max(surfY, minY);
      if (yStart >= maxY) return;
      const cell = 152;
      const cx0 = Math.floor(minX / cell);
      const cx1 = Math.ceil(maxX / cell);
      const cy0 = Math.floor(yStart / cell);
      const cy1 = Math.ceil(maxY / cell);

      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const h = Math.imul(cx * 374761393 + cy * 668265263, 1274126177) >>> 0;
          // Sparse organic placement (~55% of 152px cells) so tunnels feel natural, not cluttered
          if ((h & 7) > 4) continue;
          const px = cx * cell + 28 + (((h >> 3) & 255) / 255) * (cell - 56);
          const py = cy * cell + 28 + (((h >> 11) & 255) / 255) * (cell - 56);
          const sz = 62 + (((h >> 19) & 31) / 31) * 44;
          const rot = (((h >> 24) & 255) / 255) * Math.PI * 2;
          const sp = this.floorDecalPool.acquire(crackTex);
          sp.anchor.set(0.5);
          sp.position.set(px, py);
          sp.width = sz;
          sp.height = sz;
          sp.rotation = rot;
          sp.tint = (h & 8) ? 0xd6c7b4 : 0xbfb3a4;
          sp.alpha = 0.56;
        }
      }
    },

    _drawAmbientMotes(st, minX, maxX, minY, maxY) {
      const spanX = Math.max(1, maxX - minX);
      const spanY = Math.max(1, maxY - minY);
      const t = st.elapsed || 0;
      const depthRatio = Math.min(1, (st.maxDepthReached || 0) / Math.max(1, st.playRows || 1));
      const lvl = st.level || 1;
      const isMagma = (st.mutator && st.mutator.id === 'magma_vein') || lvl >= 12 || depthRatio > 0.65;
      const isCryo = (st.mutator && st.mutator.id === 'cryo_caverns');
      const count = 26;
      for (let i = 0; i < count; i++) {
        // Deterministic pseudo-random seed per mote (zero GC)
        const s1 = Math.sin(i * 127.1 + 311.7) * 43758.5453;
        const f1 = s1 - Math.floor(s1);
        const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
        const f2 = s2 - Math.floor(s2);
        const speedY = isMagma ? -(10 + f1 * 18) : (4 + f1 * 9);
        const driftX = Math.sin(t * (0.55 + f2 * 0.75) + i * 2.1) * (14 + f1 * 18);
        const rawX = f1 * 960 + driftX;
        const rawY = f2 * 960 + t * speedY;
        const wx = minX + (((rawX - minX) % spanX) + spanX) % spanX;
        const wy = minY + (((rawY - minY) % spanY) + spanY) % spanY;
        const pulse = 0.45 + 0.55 * Math.sin(t * (1.8 + f1 * 2.4) + i * 1.7);
        const size = (isMagma && (i % 3 === 0)) ? (4.5 + f2 * 5.0) : (3.2 + f2 * 4.2);

        const sp = this.lightPool.acquire(this.glowTex);
        sp.blendMode = PIXI.BLEND_MODES.ADD;
        sp.anchor.set(0.5);
        sp.position.set(wx, wy);
        sp.width = size * 2.2;
        sp.height = size * 2.2;
        if (isCryo && (i % 2 === 0)) {
          sp.tint = 0x7dd3fc;
          sp.alpha = 0.24 * pulse;
        } else if (isMagma && (i % 3 === 0)) {
          sp.tint = (i % 6 === 0) ? 0xfb923c : 0xfbbf24;
          sp.alpha = 0.36 * pulse;
        } else {
          sp.tint = 0xffe7ba;
          sp.alpha = 0.16 * pulse;
        }
      }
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

      // Gravity wells (grounded dark singularity anomaly — blends naturally with underground rock)
      for (let i = 0; i < st.gravWells.length; i++) {
        const g = st.gravWells[i];
        if (g.x < minX || g.x > maxX || g.y < minY || g.y > maxY) continue;
        const spin = st.elapsed * 3.4 + i * 1.7;
        const pulse = 0.90 + Math.sin(st.elapsed * 7 + i) * 0.10;
        // Soft dark indigo-black void pit underneath
        const voidSp = this.shadowPool.acquire(this.shadowTex);
        voidSp.position.set(g.x, g.y);
        voidSp.width = g.r * 2.15;
        voidSp.height = g.r * 2.15;
        voidSp.tint = 0x1e0836;
        voidSp.alpha = 0.85;
        // Outer distortion arcs (moveTo prevents Pixi from drawing chords between arcs!)
        bg.lineStyle(1.3, 0x9333ea, 0.30);
        for (let a = 0; a < 3; a++) {
          const sa = spin * 0.55 + a * (Math.PI * 2 / 3);
          const arcR = g.r * 0.90;
          bg.moveTo(g.x + Math.cos(sa) * arcR, g.y + Math.sin(sa) * arcR);
          bg.arc(g.x, g.y, arcR, sa, sa + 1.05);
        }
        // 4 subtle inward-spiraling energy wisps
        for (let arm = 0; arm < 4; arm++) {
          const baseA = spin + arm * (Math.PI * 0.5);
          bg.lineStyle(1.8, arm % 2 === 0 ? 0x7e22ce : 0xc084fc, 0.48);
          for (let s = 0; s <= 7; s++) {
            const frac = s / 7;
            const rr = g.r * (0.82 - frac * 0.64);
            const aa = baseA + frac * 2.05;
            const vx = g.x + Math.cos(aa) * rr;
            const vy = g.y + Math.sin(aa) * rr;
            if (s === 0) bg.moveTo(vx, vy);
            else bg.lineTo(vx, vy);
          }
        }
        // Small orbiting dust motes being sucked inward
        bg.lineStyle(0);
        for (let d = 0; d < 6; d++) {
          const dp = (st.elapsed * 0.9 + d * 0.167 + i * 0.31) % 1;
          const dr = g.r * (0.92 - dp * 0.72);
          const da = -spin * 0.8 + d * 1.05 + dp * 2.2;
          bg.beginFill(0xd8b4fe, (1 - dp) * 0.55);
          bg.drawCircle(g.x + Math.cos(da) * dr, g.y + Math.sin(da) * dr, 1.8 + (1 - dp) * 1.4);
          bg.endFill();
        }
        // Dark singularity event horizon + thin muted violet rim
        bg.lineStyle(1.8, 0xa855f7, 0.72);
        bg.beginFill(0x05020a, 0.96);
        bg.drawCircle(g.x, g.y, Math.max(9, g.r * 0.21 * pulse));
        bg.endFill();
        bg.lineStyle(0);
        this._addLight(g.x, g.y, g.r * 0.78, 0x7c3aed, 0.22);
      }

      // Seismic mines (uses sprite when uploaded, else detailed steel mine fallback)
      const mineTex = this.getAssetTexture('props.mineSeismic');
      for (let i = 0; i < st.mines.length; i++) {
        const m = st.mines[i];
        if (m.x < minX || m.x > maxX || m.y < minY || m.y > maxY) continue;
        const blink = Math.sin(st.elapsed * 12 + i) > 0;
        const sh = this.shadowPool.acquire(this.shadowTex);
        sh.position.set(m.x, m.y + 3);
        sh.width = m.r * 2.4;
        sh.height = m.r * 1.8;
        sh.alpha = 0.45;
        if (mineTex) {
          const sp = this.propPool.acquire(mineTex);
          sp.position.set(m.x, m.y);
          sp.width = m.r * 2.5;
          sp.height = m.r * 2.5;
          sp.tint = blink ? 0xffdddd : 0xffffff;
        } else {
          bg.beginFill(0x292524, 1);
          bg.lineStyle(2, 0xf97316, 0.9);
          bg.drawCircle(m.x, m.y, m.r);
          bg.endFill();
          bg.lineStyle(0);
          bg.beginFill(blink ? 0xef4444 : 0xfbbf24, 1);
          bg.drawCircle(m.x, m.y, 3.5);
          bg.endFill();
        }
        if (blink) this._addLight(m.x, m.y, 24, 0xef4444, 0.30);
      }

      // Sentries
      const sentryTex = this.getAssetTexture('props.sentryTurret');
      for (let i = 0; i < st.sentries.length; i++) {
        const s = st.sentries[i];
        if (s.x < minX || s.x > maxX || s.y < minY || s.y > maxY) continue;
        const ang = s.angle || 0;
        if (sentryTex) {
          const sp = this.propPool.acquire(sentryTex);
          sp.position.set(s.x, s.y);
          sp.width = 30;
          sp.height = 30;
          sp.rotation = ang;
        } else {
          bg.beginFill(0x44403c, 1);
          bg.lineStyle(2, 0x38bdf8, 0.9);
          bg.drawCircle(s.x, s.y, 11);
          bg.endFill();
          bg.lineStyle(4, 0xe2e8f0, 1);
          bg.moveTo(s.x, s.y);
          bg.lineTo(s.x + Math.cos(ang) * 15, s.y + Math.sin(ang) * 15);
          bg.lineStyle(0);
        }
        this._addLight(s.x, s.y, 26, 0x38bdf8, 0.22);
      }

      // Tesla pylons + electric fence links
      const pylonTex = this.getAssetTexture('props.teslaPylon');
      for (let i = 0; i < st.pylons.length; i++) {
        const py = st.pylons[i];
        if (py.x < minX || py.x > maxX || py.y < minY || py.y > maxY) continue;
        if (pylonTex) {
          const sp = this.propPool.acquire(pylonTex);
          sp.position.set(py.x, py.y);
          sp.width = 28;
          sp.height = 28;
        } else {
          bg.beginFill(0x0c4a6e, 1);
          bg.lineStyle(2, 0x22d3ee, 1);
          bg.drawCircle(py.x, py.y, 9);
          bg.endFill();
          bg.lineStyle(0);
        }
        this._addLight(py.x, py.y, 34, 0x22d3ee, 0.34);
        // Live electric tether between player's rig and nearby pylons (<= 240px)
        const pr = st.player;
        if (pr && Math.hypot(pr.x - py.x, pr.y - py.y) <= 240) {
          const mx = (py.x + pr.x) * 0.5 + (Math.random() - 0.5) * 14;
          const my = (py.y + pr.y) * 0.5 + (Math.random() - 0.5) * 14;
          fx.lineStyle(3.2, 0x22d3ee, 0.45);
          fx.moveTo(py.x, py.y);
          fx.lineTo(mx, my);
          fx.lineTo(pr.x, pr.y);
          fx.lineStyle(1.4, 0xe0f2fe, 0.90);
          fx.moveTo(py.x, py.y);
          fx.lineTo(mx, my);
          fx.lineTo(pr.x, pr.y);
          fx.lineStyle(0);
        }
        for (let j = i + 1; j < st.pylons.length; j++) {
          const p2 = st.pylons[j];
          if (Math.hypot(p2.x - py.x, p2.y - py.y) <= 250) {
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
      // Gold & Amber veins — embedded naturally in rock (no unnatural breathing scale, random rotation, subtle glint)
      if (st.veins) {
        const goldTex = this.getAssetTexture('blocks.goldOverlay');
        const amberTex = this.getAssetTexture('blocks.amberVein');
        for (let i = 0; i < st.veins.length; i++) {
          const v = st.veins[i];
          if (v.collected || v.x < minX || v.x > maxX || v.y < minY || v.y > maxY) continue;
          const isAmber = v.type === 'amber';
          const tex = isAmber ? amberTex : goldTex;
          // Deterministic per-vein angle so veins don't look like identical stamped clones
          const rot = ((Math.sin(v.x * 12.9898 + v.y * 78.233) * 43758.5453) % 1) * Math.PI * 2;
          if (tex) {
            // Subtle dark carved rock socket behind real ore veins so rich veins stand out crisply
            const vsh = this.shadowPool.acquire(this.shadowTex);
            vsh.position.set(v.x, v.y + 1.5);
            vsh.width = v.r * 2.35;
            vsh.height = v.r * 2.10;
            vsh.alpha = 0.42;
            const sp = this.propPool.acquire(tex);
            sp.position.set(v.x, v.y);
            const sz = v.r * 2.65;
            sp.width = sz;
            sp.height = sz;
            sp.rotation = rot;
            sp.alpha = 1.0;
            sp.tint = 0xffffff;
          } else {
            bg.beginFill(isAmber ? 0xf97316 : 0xfacc15, 0.92);
            bg.drawCircle(v.x, v.y, v.r);
            bg.endFill();
          }
          // Brief crisp metallic glint every ~2.6s instead of constant artificial spotlight
          const glintCycle = (st.elapsed * 0.42 + i * 0.618) % 1;
          if (glintCycle < 0.16) {
            const gA = Math.sin((glintCycle / 0.16) * Math.PI) * 0.85;
            const gx = v.x + Math.cos(rot + 0.7) * (v.r * 0.35);
            const gy = v.y + Math.sin(rot + 0.7) * (v.r * 0.35);
            const gLen = 4.5 + gA * 3.5;
            bg.lineStyle(1.3, 0xfef9c3, gA);
            bg.moveTo(gx - gLen, gy); bg.lineTo(gx + gLen, gy);
            bg.moveTo(gx, gy - gLen); bg.lineTo(gx, gy + gLen);
            bg.lineStyle(0);
          }
          if (v.flash > 0 || isAmber) {
            this._addLight(v.x, v.y, v.r * 1.5, isAmber ? 0xfb923c : 0xfacc15, v.flash > 0 ? 0.32 : 0.12);
          }
        }
      }

      // Buried rare artifacts: subtle glowing rock fissure while buried; full grounded relic once excavated!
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
          const pulse = 0.5 + 0.5 * Math.sin(st.elapsed * 3.8 + i);
          const isBuried = st.grid && st.grid[ac.r] && st.grid[ac.r][ac.c] > 0;

          if (isBuried) {
            // Embedded in solid rock: subtle glowing fracture lines + soft radar ping (NOT a floating sticker!)
            bg.lineStyle(1.6, col, 0.35 + pulse * 0.35);
            for (let k = 0; k < 3; k++) {
              const fa = k * 2.1 + i * 0.7;
              bg.moveTo(ax - Math.cos(fa) * 8, ay - Math.sin(fa) * 8);
              bg.lineTo(ax + Math.cos(fa) * 9, ay + Math.sin(fa) * 9);
            }
            const pingProg = ((st.elapsed * 0.65 + i * 0.37) % 1);
            const pingR = 10 + pingProg * 16;
            const pingA = (1 - pingProg) * 0.45;
            bg.lineStyle(1.4, col, pingA);
            for (let q = 0; q < 4; q++) {
              const qa = q * (Math.PI * 0.5) + st.elapsed * 0.5;
              const sa = qa - 0.28;
              bg.moveTo(ax + Math.cos(sa) * pingR, ay + Math.sin(sa) * pingR);
              bg.arc(ax, ay, pingR, sa, qa + 0.28);
            }
            bg.lineStyle(0);
            this._addLight(ax, ay, 24 + pulse * 8, col, 0.16 + pulse * 0.10);
          } else {
            // Excavated in open tunnel: grounded relic resting in crater with gentle gleam
            const artId = ac.artDef && ac.artDef.id;
            const artTex = this.getAssetTexture(`artifacts.${artId}`) || (this.artifactTextures && (this.artifactTextures[artId] || this.artifactTextures.core_shard));
            const sh = this.shadowPool.acquire(this.shadowTex);
            sh.position.set(ax, ay + 4);
            sh.width = 32;
            sh.height = 18;
            sh.alpha = 0.58;
            if (artTex) {
              const sp = this.propPool.acquire(artTex);
              const asp = (artTex.height > 0 && artTex.width > 0) ? (artTex.height / artTex.width) : 1;
              const base = 32;
              sp.position.set(ax, ay);
              sp.width = asp > 1 ? base / asp : base;
              sp.height = asp > 1 ? base : base * asp;
              sp.rotation = Math.sin(st.elapsed * 1.4 + i) * 0.06;
            }
            this._addLight(ax, ay, 36 + pulse * 8, col, 0.28 + pulse * 0.12);
          }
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
          const chSh = this.shadowPool.acquire(this.shadowTex);
          chSh.position.set(ch.x + 2, ch.y + 13);
          chSh.width = 42;
          chSh.height = 18;
          chSh.alpha = 0.58;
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
          const burSh = this.shadowPool.acquire(this.shadowTex);
          burSh.position.set(b.x + 2, b.y + 8);
          burSh.width = 64 * pulse;
          burSh.height = 44 * pulse;
          burSh.alpha = 0.52;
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
          const holdR = ext.radius + 6;
          bg.lineStyle(6, 0x6ee7b7, 0.95);
          bg.moveTo(ext.x, ext.y - holdR);
          bg.arc(ext.x, ext.y, holdR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * holdRatio);
        }
        bg.lineStyle(0);
        const extSh = this.shadowPool.acquire(this.shadowTex);
        extSh.position.set(ext.x + 3, ext.y + 18);
        extSh.width = 72;
        extSh.height = 30;
        extSh.alpha = 0.65;
        const podTex = this.getAssetTexture('blocks.extractionPod');
        if (podTex) {
          const sp = this.propPool.acquire(podTex);
          sp.position.set(ext.x, ext.y);
          sp.width = 64;
          sp.height = 64;
        }
        this._addLight(ext.x, ext.y, ext.radius * 1.6, 0x34d399, 0.45);
      }

      // Supply Pod beacon (Антена постачання)
      if (st.supplyPod && !st.supplyPod.collected) {
        const spObj = st.supplyPod;
        if (spObj.x > minX - 80 && spObj.x < maxX + 80 && spObj.y > minY - 80 && spObj.y < maxY + 80) {
          const pulse = 0.55 + Math.sin((st.elapsed || 0) * 5) * 0.25;
          bg.lineStyle(2.5, 0x34d399, pulse);
          bg.drawCircle(spObj.x, spObj.y, 26 + Math.sin((st.elapsed || 0) * 4) * 5);
          bg.lineStyle(0);
          bg.beginFill(0x064e3b, 0.5);
          bg.drawCircle(spObj.x, spObj.y, 22);
          bg.endFill();
          const spSh = this.shadowPool.acquire(this.shadowTex);
          spSh.position.set(spObj.x + 2, spObj.y + 14);
          spSh.width = 48;
          spSh.height = 20;
          spSh.alpha = 0.60;
          const spTex = this.getAssetTexture('blocks.supplyPod') || this.getAssetTexture('blocks.chest');
          if (spTex) {
            const spr = this.propPool.acquire(spTex);
            spr.position.set(spObj.x, spObj.y);
            spr.width = 44;
            spr.height = 44;
            spr.tint = 0xffffff;
          }
          this._addLight(spObj.x, spObj.y, 90, 0x34d399, 0.38);
        }
      }

      // Interactive Rock Micro-Objects: Gas Pockets, Magnet Crystals, Heal Crystals
      if (st.pocketNodes && st.pocketNodes.length > 0) {
        const tNow = st.elapsed || 0;
        const gasTex = this.getAssetTexture('props.gasPocket');
        const magTex = this.getAssetTexture('props.magnetCrystal');
        const healTex = this.getAssetTexture('props.healCrystal');
        for (let i = 0; i < st.pocketNodes.length; i++) {
          const pn = st.pocketNodes[i];
          if (pn.collected) continue;
          if (pn.x < minX - 130 || pn.x > maxX + 130 || pn.y < minY - 130 || pn.y > maxY + 130) continue;
          const pulse = 0.92 + Math.sin(tNow * (pn.armed ? 22 : 5.5) + i * 1.7) * 0.08;
          if (pn.kind === 'gas_pocket') {
            if (pn.armed) {
              const prog = 1 - Math.max(0, Math.min(1, (pn.fuse || 0) / 0.65));
              bg.lineStyle(2.2, 0xef4444, 0.55 + prog * 0.4);
              bg.beginFill(0xef4444, 0.08 + prog * 0.12);
              bg.drawCircle(pn.x, pn.y, 120 * (0.35 + prog * 0.65));
              bg.endFill();
              bg.lineStyle(1.5, 0xfb923c, 0.5);
              bg.drawCircle(pn.x, pn.y, 120);
              bg.lineStyle(0);
            }
            if (gasTex) {
              const sp = this.propPool.acquire(gasTex);
              const sz = pn.r * 2.75 * pulse;
              sp.position.set(pn.x, pn.y);
              sp.width = sz;
              sp.height = sz;
              sp.rotation = (i * 1.1) % (Math.PI * 2);
              sp.tint = pn.armed ? (Math.sin(tNow * 30) > 0 ? 0xff7755 : 0xffffff) : 0xffffff;
            } else {
              bg.beginFill(0x431407, 0.85);
              bg.drawCircle(pn.x, pn.y, pn.r * 0.92);
              bg.endFill();
              bg.beginFill(pn.armed ? 0xef4444 : 0xea580c, 0.78);
              bg.drawCircle(pn.x, pn.y, pn.r * 0.72 * pulse);
              bg.endFill();
            }
            this._addLight(pn.x, pn.y, pn.armed ? 115 : 68, pn.armed ? 0xef4444 : 0xf97316, pn.armed ? 0.5 : 0.3);
          } else if (pn.kind === 'magnet_crystal') {
            bg.lineStyle(1.6, 0xc084fc, 0.38 * pulse);
            bg.drawCircle(pn.x, pn.y, pn.r * (1.28 + Math.sin(tNow * 4 + i) * 0.1));
            bg.lineStyle(0);
            if (magTex) {
              const sp = this.propPool.acquire(magTex);
              const sz = pn.r * 2.75 * pulse;
              sp.position.set(pn.x, pn.y);
              sp.width = sz;
              sp.height = sz;
              sp.rotation = (i * 0.9) % (Math.PI * 2);
              sp.tint = 0xffffff;
            } else {
              bg.beginFill(0x9333ea, 0.88);
              bg.drawCircle(pn.x, pn.y, pn.r * 0.82);
              bg.endFill();
            }
            this._addLight(pn.x, pn.y, 75, 0xa855f7, 0.36);
          } else if (pn.kind === 'heal_crystal') {
            bg.lineStyle(1.6, 0x6ee7b7, 0.38 * pulse);
            bg.drawCircle(pn.x, pn.y, pn.r * (1.28 + Math.sin(tNow * 4 + i) * 0.1));
            bg.lineStyle(0);
            if (healTex) {
              const sp = this.propPool.acquire(healTex);
              const sz = pn.r * 2.85 * pulse;
              sp.position.set(pn.x, pn.y);
              sp.width = sz;
              sp.height = sz;
              sp.rotation = (i * 0.7) % (Math.PI * 2);
              sp.tint = 0xffffff;
            } else {
              bg.beginFill(0x059669, 0.9);
              bg.drawCircle(pn.x, pn.y, pn.r * 0.85);
              bg.endFill();
            }
            this._addLight(pn.x, pn.y, 75, 0x34d399, 0.36);
          }
        }
      }

      // Depth Core Crystal at the bottom of the mine
      if (st.coreCrystal && !st.coreCrystal.broken) {
        const cc = st.coreCrystal;
        if (cc.x > minX - 160 && cc.x < maxX + 160 && cc.y > minY - 160 && cc.y < maxY + 160) {
          const tNow = st.elapsed || 0;
          const pulse = 0.9 + Math.sin(tNow * 5) * 0.1;
          const isFlash = (cc.flash || 0) > 0;
          const coreTex = this.getAssetTexture('props.coreCrystal');
          const shieldTex = this.getAssetTexture('fx.coreShield');
          if (!cc.shielded) {
            bg.lineStyle(2.5, 0xfacc15, 0.55 * pulse);
            bg.drawCircle(cc.x, cc.y, cc.r * (1.42 + Math.sin(tNow * 3.5) * 0.1));
            bg.lineStyle(1.8, 0x38bdf8, 0.45);
            bg.drawCircle(cc.x, cc.y, cc.r * 1.15);
            bg.lineStyle(0);
          }
          if (coreTex) {
            const sp = this.propPool.acquire(coreTex);
            const sz = cc.r * 2.65 * (0.96 + Math.sin(tNow * 4) * 0.04);
            sp.position.set(cc.x, cc.y);
            sp.width = sz;
            sp.height = sz;
            sp.tint = isFlash ? 0xffffff : 0xffffff;
          } else {
            bg.lineStyle(2.5, isFlash ? 0xffffff : 0xfef08a, 0.98);
            bg.beginFill(isFlash ? 0xffffff : 0xf59e0b, 0.92);
            bg.drawPolygon([
              cc.x, cc.y - cc.r * 1.15 * pulse,
              cc.x + cc.r * 0.88 * pulse, cc.y - cc.r * 0.25,
              cc.x + cc.r * 0.55 * pulse, cc.y + cc.r * 0.98 * pulse,
              cc.x - cc.r * 0.55 * pulse, cc.y + cc.r * 0.98 * pulse,
              cc.x - cc.r * 0.88 * pulse, cc.y - cc.r * 0.25
            ]);
            bg.endFill();
            bg.lineStyle(0);
            bg.beginFill(0x38bdf8, 0.78);
            bg.drawPolygon([
              cc.x, cc.y - cc.r * 0.62,
              cc.x + cc.r * 0.42, cc.y,
              cc.x, cc.y + cc.r * 0.55,
              cc.x - cc.r * 0.42, cc.y
            ]);
            bg.endFill();
            bg.beginFill(0xffffff, 0.92);
            bg.drawCircle(cc.x, cc.y - 3, 6);
            bg.endFill();
          }
          if (cc.shielded) {
            if (shieldTex && this.fxSpritePool) {
              const sh = this.fxSpritePool.acquire(shieldTex);
              const shSz = cc.r * 3.35 * (0.96 + Math.sin(tNow * 6) * 0.04);
              sh.position.set(cc.x, cc.y);
              sh.width = shSz;
              sh.height = shSz;
              sh.rotation = tNow * 0.65;
              sh.alpha = 0.88;
              sh.blendMode = PIXI.BLEND_MODES.ADD;
            } else {
              bg.lineStyle(2.5, 0xef4444, 0.85 * pulse);
              bg.beginFill(0xef4444, 0.14 * pulse);
              bg.drawCircle(cc.x, cc.y, cc.r * 1.45);
              bg.endFill();
              bg.lineStyle(0);
            }
          }
          if (cc.hp < cc.maxHp) {
            const bw = 56, bh = 6;
            const bx = cc.x - bw / 2, by = cc.y - cc.r - 18;
            const pct = Math.max(0, Math.min(1, cc.hp / Math.max(1, cc.maxHp)));
            bg.beginFill(0x0c0a09, 0.85);
            bg.drawRect(bx - 1, by - 1, bw + 2, bh + 2);
            bg.endFill();
            bg.beginFill(0xfacc15, 0.98);
            bg.drawRect(bx, by, bw * pct, bh);
            bg.endFill();
          }
          this._addLight(cc.x, cc.y, 175, cc.shielded ? 0xef4444 : 0xfacc15, 0.55);
        }
      }

      // Underground Breach Ambush telegraphs: organic cracking rock rift/burrow (dark torn pit, shattered stone rim & muted deep glow)
      if (st.breaches && st.breaches.length > 0) {
        const tNow = st.elapsed || 0;
        for (let i = 0; i < st.breaches.length; i++) {
          const br = st.breaches[i];
          if (br.x < minX - 100 || br.x > maxX + 100 || br.y < minY - 100 || br.y > maxY + 100) continue;
          const prog = 1 - Math.max(0, Math.min(1, br.timer / Math.max(0.1, br.maxTimer || 1.15)));
          const seed = br.seed || (i * 2.31 + 1.4);
          const jitterX = (Math.random() - 0.5) * 3.6 * prog;
          const jitterY = (Math.random() - 0.5) * 3.6 * prog;
          const bx = br.x + jitterX;
          const by = br.y + jitterY;
          const holeR = 13 + prog * 24;
          const rimR = holeR + 7 + prog * 4;

          // 1) Branching jagged dark rock fracture fissures cracking outward into the stone
          for (let k = 0; k < 7; k++) {
            const a = (k / 7) * Math.PI * 2 + seed + Math.sin(k * 3.1 + seed) * 0.25;
            const len = holeR + 12 + prog * (18 + (k % 3) * 6);
            const midA = a + (k % 2 === 0 ? 0.18 : -0.18);
            const mx = bx + Math.cos(midA) * (len * 0.54);
            const my = by + Math.sin(midA) * (len * 0.54);
            const ex = bx + Math.cos(a) * len;
            const ey = by + Math.sin(a) * len;
            // Subtle warm bevel edge alongside dark crack
            bg.lineStyle(3.2, 0x16100d, 0.88);
            bg.moveTo(bx, by);
            bg.lineTo(mx, my);
            bg.lineTo(ex, ey);
            // Tiny side fork on alternating cracks
            if (k % 2 === 0) {
              const fa = a + 0.42;
              bg.lineStyle(1.6, 0x16100d, 0.72);
              bg.moveTo(mx, my);
              bg.lineTo(mx + Math.cos(fa) * (8 + prog * 9), my + Math.sin(fa) * (8 + prog * 9));
            }
            // Faint muted subterranean ember peeking from deepest inner crack near the pit
            if (prog > 0.25) {
              bg.lineStyle(1.2, 0xc2410c, 0.32 * prog);
              bg.moveTo(bx, by);
              bg.lineTo(bx + (mx - bx) * 0.65, by + (my - by) * 0.65);
            }
          }
          bg.lineStyle(0);

          // 2) Uneven shattered stone lip / crater rim around the tearing burrow
          const rimPts = [];
          const innerPts = [];
          const verts = 13;
          for (let v = 0; v < verts; v++) {
            const a = (v / verts) * Math.PI * 2 + seed;
            const jag = 0.80 + 0.24 * Math.sin(v * 3.3 + seed) + 0.12 * Math.cos(v * 5.1 - seed * 1.4);
            const rrOuter = rimR * jag;
            const rrInner = holeR * (jag * 0.96);
            rimPts.push(bx + Math.cos(a) * rrOuter, by + Math.sin(a) * rrOuter);
            innerPts.push(bx + Math.cos(a) * rrInner, by + Math.sin(a) * rrInner);
          }
          // Outer rocky crust rim (earthy dark stone + subtle top bevel)
          bg.beginFill(0x3a2f27, 0.95);
          bg.lineStyle(1.6, 0x6b5a4d, 0.68);
          bg.drawPolygon(rimPts);
          bg.endFill();
          bg.lineStyle(0);

          // 3) Deep dark ragged subterranean cavity
          bg.beginFill(0x0a0708, 0.96);
          bg.drawPolygon(innerPts);
          bg.endFill();

          // 4) Muted warm-deep subterranean glow radiating from inside the hole (NOT flat neon!)
          const pulse = 0.78 + Math.sin(tNow * 14 + seed) * 0.22;
          const deepR = Math.max(5, holeR * 0.56);
          bg.beginFill(0x7c2d12, (0.28 + prog * 0.26) * pulse);
          bg.drawCircle(bx, by, deepR);
          bg.endFill();
          bg.beginFill(0x581c87, (0.16 + prog * 0.16) * pulse);
          bg.drawCircle(bx + 2, by + 2, deepR * 0.72);
          bg.endFill();
          bg.beginFill(0xd97706, (0.22 + prog * 0.28) * pulse);
          bg.drawCircle(bx, by, deepR * 0.36);
          bg.endFill();

          // 5) Loose jagged stone rubble chunks trembling around the crater lip
          for (let c = 0; c < 6; c++) {
            const ca = (c / 6) * Math.PI * 2 + seed * 1.3 + 0.35;
            const cr = rimR * (0.94 + (c % 2) * 0.14);
            const cx = bx + Math.cos(ca) * cr;
            const cy = by + Math.sin(ca) * cr;
            const cs = 3.2 + (c % 3) * 1.5;
            bg.beginFill(c % 2 === 0 ? 0x57483d : 0x2f2620, 0.95);
            bg.drawPolygon([
              cx - cs, cy - cs * 0.4,
              cx + cs * 0.3, cy - cs * 0.9,
              cx + cs, cy + cs * 0.2,
              cx - cs * 0.2, cy + cs * 0.85
            ]);
            bg.endFill();
          }

          // Subtle muted subterranean glow on global lightmap (warm ember + deep cavern)
          this._addLight(bx, by, 58 + prog * 34, 0xc2410c, (0.20 + prog * 0.20) * pulse);
        }
      }

      // Enemy ground hazards: acid puddles, lava pools, cryo ice-spike telegraphs
      if (st.enemyHazards && st.enemyHazards.length > 0) {
        const acidTex = this.getAssetTexture('props.hazardAcid');
        const lavaTex = this.getAssetTexture('props.hazardLava');
        const iceTex = this.getAssetTexture('props.hazardIceSpike');
        for (let i = 0; i < st.enemyHazards.length; i++) {
          const hz = st.enemyHazards[i];
          if (hz.x < minX - 80 || hz.x > maxX + 80 || hz.y < minY - 80 || hz.y > maxY + 80) continue;
          const fade = Math.min(1, hz.life / Math.max(0.2, Math.min(0.8, hz.maxLife || 1)));
          if (hz.kind === 'acid') {
            const pulse = 0.94 + Math.sin(st.elapsed * 7 + i) * 0.06;
            if (acidTex) {
              const sp = this.propPool.acquire(acidTex);
              const asp = (acidTex.height > 0 && acidTex.width > 0) ? (acidTex.height / acidTex.width) : 0.9;
              const d = hz.r * 2.25 * pulse;
              sp.position.set(hz.x, hz.y);
              sp.width = d;
              sp.height = d * asp;
              sp.rotation = (i * 1.37) % (Math.PI * 2);
              sp.alpha = 0.92 * fade;
            } else {
              bg.beginFill(0x4d7c0f, 0.42 * fade);
              bg.drawCircle(hz.x, hz.y, hz.r * pulse);
              bg.endFill();
              bg.lineStyle(1.8, 0xa3e635, 0.78 * fade);
              bg.drawCircle(hz.x, hz.y, hz.r * pulse);
              bg.lineStyle(0);
              const bx = hz.x + Math.cos(st.elapsed * 4 + i * 2.1) * hz.r * 0.42;
              const by = hz.y + Math.sin(st.elapsed * 5 + i * 1.7) * hz.r * 0.42;
              bg.beginFill(0xd9f99d, 0.72 * fade);
              bg.drawCircle(bx, by, 3.2);
              bg.endFill();
            }
            this._addLight(hz.x, hz.y, hz.r * 1.4, 0x84cc16, 0.22 * fade);
          } else if (hz.kind === 'lava') {
            const pulse = 0.93 + Math.sin(st.elapsed * 10 + i) * 0.07;
            if (lavaTex) {
              const sp = this.propPool.acquire(lavaTex);
              const asp = (lavaTex.height > 0 && lavaTex.width > 0) ? (lavaTex.height / lavaTex.width) : 0.85;
              const d = hz.r * 2.25 * pulse;
              sp.position.set(hz.x, hz.y);
              sp.width = d;
              sp.height = d * asp;
              sp.rotation = (i * 2.13) % (Math.PI * 2);
              sp.alpha = 0.95 * fade;
            } else {
              bg.beginFill(0x9a3412, 0.52 * fade);
              bg.drawCircle(hz.x, hz.y, hz.r * pulse);
              bg.endFill();
              bg.beginFill(0xf97316, 0.45 * fade);
              bg.drawCircle(hz.x, hz.y, hz.r * 0.65 * pulse);
              bg.endFill();
              bg.lineStyle(1.8, 0xfdba74, 0.72 * fade);
              bg.drawCircle(hz.x, hz.y, hz.r * pulse);
              bg.lineStyle(0);
            }
            this._addLight(hz.x, hz.y, hz.r * 1.7, 0xf97316, 0.30 * fade);
          } else if (hz.kind === 'ice_spike') {
            const prog = 1 - Math.max(0, hz.life / Math.max(0.1, hz.maxLife || 0.95));
            bg.lineStyle(2.2, 0x7dd3fc, 0.88);
            bg.drawCircle(hz.x, hz.y, hz.r);
            bg.lineStyle(0);
            if (iceTex) {
              const sp = this.propPool.acquire(iceTex);
              const d = Math.max(18, hz.r * (0.65 + prog * 1.4));
              sp.position.set(hz.x, hz.y);
              sp.width = d;
              sp.height = d;
              sp.rotation = (i * 0.95) % (Math.PI * 2);
              sp.tint = 0xa7d3eb;
              sp.alpha = 0.36 + prog * 0.50;
            } else {
              bg.beginFill(0x38bdf8, 0.18 + prog * 0.36);
              bg.drawCircle(hz.x, hz.y, Math.max(6, hz.r * prog));
              bg.endFill();
            }
            this._addLight(hz.x, hz.y, hz.r * 1.3, 0x38bdf8, 0.28);
          }
        }
      }

      // Brood Mother eggs (pulsing purple cocoons — crush or shoot before hatch!)
      if (st.enemyEggs && st.enemyEggs.length > 0) {
        const eggTex = this.getAssetTexture('enemies.bug_egg');
        for (let i = 0; i < st.enemyEggs.length; i++) {
          const egg = st.enemyEggs[i];
          if (egg.x < minX || egg.x > maxX || egg.y < minY || egg.y > maxY) continue;
          const prog = 1 - Math.max(0, egg.life / Math.max(0.1, egg.maxLife || 3.2));
          const pulse = 1 + Math.sin(st.elapsed * (10 + prog * 18) + i) * (0.08 + prog * 0.12);
          if (eggTex) {
            const asp = (eggTex.height > 0 && eggTex.width > 0) ? (eggTex.height / eggTex.width) : 1.17;
            const w = egg.r * 2.15 * pulse;
            const sp = this.propPool.acquire(eggTex);
            sp.position.set(egg.x, egg.y);
            sp.width = w;
            sp.height = w * asp;
            if (prog > 0.72) sp.tint = 0xffd0e8;
          } else {
            bg.beginFill(0x581c87, 0.92);
            bg.lineStyle(2, prog > 0.7 ? 0xf472b6 : 0xc084fc, 0.95);
            bg.drawEllipse(egg.x, egg.y, egg.r * 0.88 * pulse, egg.r * 1.12 * pulse);
            bg.endFill();
            bg.beginFill(0xf0abfc, 0.55 + prog * 0.35);
            bg.drawCircle(egg.x, egg.y - 2, egg.r * 0.38 * pulse);
            bg.endFill();
          }
          // Hatch progress arc
          const eggArcR = egg.r + 5;
          bg.lineStyle(2.4, 0xf43f5e, 0.9);
          bg.moveTo(egg.x, egg.y - eggArcR);
          bg.arc(egg.x, egg.y, eggArcR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
          bg.lineStyle(0);
          this._addLight(egg.x, egg.y, 42, 0xc084fc, 0.26);
        }
      }

      // Volt-Centipede electric pylons + laser-fence beams between them (hostile crimson highlight vs friendly cyan!)
      if (st.bossPylons && st.bossPylons.length > 0) {
        if (st.bossPylons.length >= 2) {
          for (let i = 0; i < st.bossPylons.length; i++) {
            const a = st.bossPylons[i];
            const b = st.bossPylons[(i + 1) % st.bossPylons.length];
            const fade = Math.min(1, a.life / 0.6);
            // Outer hostile crimson glow beam
            bg.lineStyle(8, 0xf43f5e, 0.36 * fade);
            bg.moveTo(a.x, a.y);
            bg.lineTo(b.x, b.y);
            // Jagged crackling red-pink electric core
            bg.lineStyle(2.4, 0xfecdd3, 0.94 * fade);
            const segs = 6;
            bg.moveTo(a.x, a.y);
            for (let s = 1; s < segs; s++) {
              const t = s / segs;
              const jx = (Math.sin(st.elapsed * 38 + i * 7 + s * 13) * 6);
              const jy = (Math.cos(st.elapsed * 41 + i * 5 + s * 11) * 6);
              bg.lineTo(a.x + (b.x - a.x) * t + jx, a.y + (b.y - a.y) * t + jy);
            }
            bg.lineTo(b.x, b.y);
            bg.lineStyle(0);
          }
        }
        const bossPylonTex = this.getAssetTexture('props.teslaPylon');
        for (let i = 0; i < st.bossPylons.length; i++) {
          const bp = st.bossPylons[i];
          const pulse = 1 + Math.sin(st.elapsed * 16 + i) * 0.10;
          const warnA = 0.55 + Math.abs(Math.sin(st.elapsed * 10 + i)) * 0.4;
          // Pulsing hostile red danger ring around boss pylon base
          bg.lineStyle(2.2, 0xf43f5e, warnA);
          bg.beginFill(0x881337, 0.24);
          bg.drawCircle(bp.x, bp.y, 19 * pulse);
          bg.endFill();
          bg.lineStyle(0);
          if (bossPylonTex) {
            const sp = this.propPool.acquire(bossPylonTex);
            sp.position.set(bp.x, bp.y);
            sp.width = 30 * pulse;
            sp.height = 30 * pulse;
            sp.tint = 0xff6b81;
          } else {
            bg.beginFill(0x4c0519, 0.95);
            bg.lineStyle(2.4, 0xf43f5e, 0.95);
            bg.drawCircle(bp.x, bp.y, 10 * pulse);
            bg.endFill();
            bg.beginFill(0xfda4af, 0.9);
            bg.drawCircle(bp.x, bp.y, 4.5);
            bg.endFill();
            bg.lineStyle(0);
          }
          this._addLight(bp.x, bp.y, 64, 0xf43f5e, 0.50);
        }
      }

      // Subtle cyan chill ring on player when slowed by Frost bug / Cryo-Leviathan
      if (st.player && st.player.chillTimer > 0) {
        const p = st.player;
        const a = Math.min(0.75, st.player.chillTimer * 0.5);
        bg.lineStyle(2.5, 0x7dd3fc, a);
        bg.drawCircle(p.x, p.y, 28 + Math.sin(st.elapsed * 10) * 2.5);
        bg.lineStyle(0);
      }
    },

    _drawEnemies(eh, st, minX, maxX, minY, maxY) {
      const p = st.player;
      for (let i = 0; i < st.enemies.length; i++) {
        const e = st.enemies[i];
        if (e.hp <= 0 || e.x < minX || e.x > maxX || e.y < minY || e.y > maxY) continue;

        // Directional 2.5D ground oval shadow offset +4.5..+8px strictly downward
        const sh = this.shadowPool.acquire(this.shadowTex);
        const shOffY = Math.max(4.5, e.r * 0.44);
        sh.position.set(e.x, e.y + shOffY);
        sh.width = e.r * 2.38;
        sh.height = e.r * 1.42;
        sh.alpha = 0.56;

        const faceAng = typeof e.facing === 'number'
          ? e.facing
          : (e.faceAngle !== undefined ? e.faceAngle : Math.atan2(p.y - e.y, p.x - e.x));

        // 1) Kamikaze pulsing red blast-radius warning circle (76px) when armed or closing in
        if (e.type === 'kamikaze') {
          const distP = Math.hypot(p.x - e.x, p.y - e.y);
          const danger = e.armed ? 1.0 : Math.max(0, 1 - distP / 160);
          if (danger > 0.05) {
            const flash = 0.45 + Math.abs(Math.sin(st.elapsed * (e.armed ? 28 : 16))) * 0.55;
            const blastR = 76;
            if (e.armed) {
              eh.beginFill(0xef4444, 0.14 * flash);
              eh.drawCircle(e.x, e.y, blastR);
              eh.endFill();
            }
            eh.lineStyle(e.armed ? 2.6 : 1.8, e.armed ? 0xef4444 : 0xf97316, (e.armed ? 0.88 : 0.65) * flash * danger);
            eh.drawCircle(e.x, e.y, e.armed ? blastR : (e.r * 3.2));
            eh.lineStyle(0);
          }
        }
        // 2) Frost bug permanent cyan chill-aura ring (60px) so player instantly reads freeze zone
        if (e.type === 'frost' && !e.boss) {
          const a = 0.28 + Math.sin(st.elapsed * 5 + i) * 0.10;
          eh.lineStyle(1.6, 0x38bdf8, a);
          eh.drawCircle(e.x, e.y, 60);
          eh.lineStyle(0);
        }
        // 3) Armored beetle ram windup telegraph lane
        if (e.type === 'armored' && !e.boss && e.ramState === 'windup') {
          const len = 175;
          const hw = e.r * 0.68;
          const ra = e.ramAng !== undefined ? e.ramAng : faceAng;
          const ca = Math.cos(ra), sa = Math.sin(ra);
          const nx = -sa * hw, ny = ca * hw;
          eh.lineStyle(2, 0xfef08a, 0.85);
          eh.beginFill(0xef4444, 0.24);
          eh.drawPolygon([
            e.x + nx, e.y + ny,
            e.x + ca * len + nx, e.y + sa * len + ny,
            e.x + ca * len - nx, e.y + sa * len - ny,
            e.x - nx, e.y - ny
          ]);
          eh.endFill();
          eh.lineStyle(0);
        }
        // 4) Spitter toxic green charge orb in front of jaws before firing
        if (e.type === 'spitter' && !e.boss && e.spitCharge > 0.05) {
          const mx = e.x + Math.cos(faceAng) * (e.r + 5);
          const my = e.y + Math.sin(faceAng) * (e.r + 5);
          const cr = 3 + e.spitCharge * 5.5;
          eh.beginFill(0xa3e635, 0.85);
          eh.drawCircle(mx, my, cr);
          eh.endFill();
          eh.beginFill(0xecfccb, 0.95);
          eh.drawCircle(mx, my, cr * 0.45);
          eh.endFill();
        }

        // Boss themed aura ring
        if (e.boss) {
          const bossAuraColors = {
            alpha: 0xfacc15, queen: 0xe879f9, cryo: 0x38bdf8,
            magma: 0xf97316, volt: 0x22d3ee, titan: 0xfbbf24
          };
          eh.lineStyle(2.6, bossAuraColors[e.bossKind] || 0xfacc15, 0.82);
          eh.drawCircle(e.x, e.y, e.r * 1.52);
          eh.lineStyle(0);
        }

        // Living squash-and-stretch breathing & crawl wiggle (strictly head-forward: 0 rad = right)
        const phase = st.elapsed * (e.heavy ? 7.5 : 12.0) + (e._animSeed || i * 1.7);
        const hitSquash = e.flash > 0 ? 0.16 : 0;
        const stretchX = 1 + Math.sin(phase) * 0.065 + hitSquash;
        const stretchY = 1 - Math.sin(phase) * 0.065 - hitSquash * 0.6;
        const wiggle = Math.sin(phase * 1.1) * (e.heavy ? 0.07 : 0.11);

        // Boss attack telegraphs & active beams (drawn clearly so player can dodge!)
        if (e.boss && e.bossState && e.bossState !== 'idle') {
          const prog = e.bossMaxTimer > 0 ? Math.max(0, Math.min(1, 1 - e.bossTimer / e.bossMaxTimer)) : 0.5;
          const pulse = 0.55 + Math.abs(Math.sin(st.elapsed * 22)) * 0.45;
          if (e.bossState === 'windup_dash') {
            const len = 290;
            const hw = e.r * 0.72;
            const ca = Math.cos(e.bossAng), sa = Math.sin(e.bossAng);
            const nx = -sa * hw, ny = ca * hw;
            eh.lineStyle(2, 0xfef08a, 0.85 * pulse);
            eh.beginFill(0xef4444, 0.22 + prog * 0.26);
            eh.drawPolygon([
              e.x + nx, e.y + ny,
              e.x + ca * len + nx, e.y + sa * len + ny,
              e.x + ca * len - nx, e.y + sa * len - ny,
              e.x - nx, e.y - ny
            ]);
            eh.endFill();
            eh.lineStyle(0);
          } else if (e.bossState === 'windup_slam' || e.bossState === 'windup_fire_nova') {
            const slamR = e.bossState === 'windup_fire_nova' ? 155 : 128;
            eh.lineStyle(2.6, e.bossState === 'windup_fire_nova' ? 0xef4444 : 0xf97316, 0.92 * pulse);
            eh.drawCircle(e.x, e.y, slamR);
            eh.lineStyle(0);
            eh.beginFill(0xef4444, 0.16 + prog * 0.28);
            eh.drawCircle(e.x, e.y, Math.max(12, slamR * prog));
            eh.endFill();
          } else if (e.bossState === 'windup_volley' || e.bossState === 'windup_magma_lob') {
            const isMagma = e.bossState === 'windup_magma_lob';
            eh.lineStyle(2.2, isMagma ? 0xf97316 : 0xe879f9, 0.8 * pulse);
            const kMin = isMagma ? -1 : -2;
            const kMax = isMagma ? 1 : 2;
            const step = isMagma ? 0.34 : 0.22;
            for (let k = kMin; k <= kMax; k++) {
              const a = e.bossAng + k * step;
              eh.moveTo(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r);
              eh.lineTo(e.x + Math.cos(a) * 220, e.y + Math.sin(a) * 220);
            }
            eh.lineStyle(0);
          } else if (e.bossState === 'windup_summon' || e.bossState === 'windup_mines' || e.bossState === 'windup_pylons' || e.bossState === 'windup_blink' || e.bossState === 'windup_ice_spikes') {
            const ringCol = e.bossState === 'windup_mines' ? 0xf59e0b
              : (e.bossState === 'windup_pylons' || e.bossState === 'windup_blink') ? 0x22d3ee
              : e.bossState === 'windup_ice_spikes' ? 0x7dd3fc : 0xc084fc;
            eh.lineStyle(3, ringCol, 0.88 * pulse);
            eh.drawCircle(e.x, e.y, e.r * (1.2 + prog * 1.15));
            eh.lineStyle(0);
          } else if (e.bossState === 'windup_cryo_sweep') {
            const bx2 = e.x + Math.cos(e.bossAng) * 230;
            const by2 = e.y + Math.sin(e.bossAng) * 230;
            eh.lineStyle(4, 0x7dd3fc, 0.45 + prog * 0.45);
            eh.moveTo(e.x, e.y);
            eh.lineTo(bx2, by2);
            eh.lineStyle(0);
          } else if (e.bossState === 'cryo_sweep') {
            const bx2 = e.x + Math.cos(e.bossAng) * 230;
            const by2 = e.y + Math.sin(e.bossAng) * 230;
            eh.lineStyle(18, 0x0284c7, 0.38);
            eh.moveTo(e.x, e.y);
            eh.lineTo(bx2, by2);
            eh.lineStyle(9, 0x38bdf8, 0.78);
            eh.moveTo(e.x, e.y);
            eh.lineTo(bx2, by2);
            eh.lineStyle(3.5, 0xf0f9ff, 0.96);
            eh.moveTo(e.x, e.y);
            eh.lineTo(bx2, by2);
            eh.lineStyle(0);
            this._addLight((e.x + bx2) * 0.5, (e.y + by2) * 0.5, 110, 0x38bdf8, 0.42);
          }
        }

        const bossTexKey = e.boss ? (e.isCoreGuardian ? 'enemies.boss_guardian' : `enemies.boss_${e.bossKind || 'alpha'}`) : `enemies.${e.type}`;
        const bossFallbackKey = (e.bossKind === 'cryo' || e.bossKind === 'volt') ? 'enemies.boss_queen' : 'enemies.boss_alpha';
        const customBossTex = e.boss ? this.getAssetTexture(bossTexKey) : null;
        const tex = customBossTex || (e.boss ? this.getAssetTexture(bossFallbackKey) : (this.getEnemyTexture(e.type) || this.getAssetTexture(`enemies.${e.type}`)));
        const hopY = 2.0 + Math.abs(Math.sin(phase)) * (e.heavy ? 0.9 : 1.6);
        const bodyRot = (e.boss && (e.bossState === 'windup_dash' || e.bossState === 'dashing' || e.bossState === 'windup_volley' || e.bossState === 'windup_cryo_sweep' || e.bossState === 'cryo_sweep'))
          ? e.bossAng
          : (faceAng + wiggle);
        if (tex) {
          const sp = this.enemyPool.acquire(tex);
          sp.position.set(e.x, e.y - hopY);
          // +23% visual scale for regular enemies so silhouettes read immediately in combat
          const sz = e.r * (e.boss ? 2.75 : 3.14);
          const aspect = (e.boss && tex.width > 0 && tex.height > 0) ? (tex.width / tex.height) : 1;
          sp.width = sz * aspect * stretchX;
          sp.height = sz * stretchY;
          sp.rotation = bodyRot;
          if (e.flash > 0) sp.tint = 0xffffff;
          else if (e.cryoTimer > 0) sp.tint = 0x7dd3fc;
          else if (e.burnTimer > 0) sp.tint = 0xfdba74;
          else if (e.boss && !customBossTex) {
            const fallbackTints = { cryo: 0x7dd3fc, magma: 0xfb923c, volt: 0x22d3ee, titan: 0xfde047 };
            sp.tint = fallbackTints[e.bossKind] || 0xffffff;
          } else sp.tint = 0xffffff;
        } else {
          eh.beginFill(e.flash > 0 ? 0xffffff : parseHex(e.fill, 0xdc2626), 1);
          eh.lineStyle(2, parseHex(e.stroke, 0xffe4d6), 1);
          eh.drawCircle(e.x, e.y - hopY, e.r * 1.2);
          eh.endFill();
          eh.lineStyle(0);
        }

        // Crisp glowing bio-luminescent abdomen accent on regular bugs so red/dark silhouettes pop instantly off tracks
        if (!e.boss) {
          const abdCols = {
            rusher:   { outer: 0xff6b4a, core: 0xfef08a },
            spitter:  { outer: 0xa3e635, core: 0xecfccb },
            armored:  { outer: 0xfbbf24, core: 0xfef9c3 },
            pyro:     { outer: 0xf97316, core: 0xfef08a },
            frost:    { outer: 0x38bdf8, core: 0xe0f2fe },
            brood:    { outer: 0xd946ef, core: 0xf5d0fe },
            digger:   { outer: 0xf59e0b, core: 0xfef08a },
            kamikaze: { outer: 0xfb923c, core: 0xffffff }
          };
          const ac = abdCols[e.type] || abdCols.rusher;
          const abdPulse = 0.78 + Math.sin(st.elapsed * 8.5 + (e._animSeed || i)) * 0.22;
          const abx = e.x - Math.cos(bodyRot) * (e.r * 0.56);
          const aby = (e.y - hopY) - Math.sin(bodyRot) * (e.r * 0.56);
          const abR = Math.max(2.8, e.r * 0.34);
          eh.beginFill(ac.outer, 0.52 * abdPulse);
          eh.drawCircle(abx, aby, abR * 1.45);
          eh.endFill();
          eh.beginFill(ac.core, 0.88 * abdPulse);
          eh.drawCircle(abx, aby, abR * 0.68);
          eh.endFill();
        }

        // 5) Gleaming gold frontal shield arc on Armored Beetle & Titan Scarab (visual cue: flank from behind!)
        if (e.frontShield || e.bossKind === 'titan') {
          const shR = e.r * 1.18;
          const shieldAng = (e.boss && (e.bossState === 'windup_dash' || e.bossState === 'dashing')) ? e.bossAng : faceAng;
          const s1 = shieldAng - 1.02;
          eh.lineStyle(e.boss ? 5.2 : 3.8, 0xfbbf24, 0.92);
          eh.moveTo(e.x + Math.cos(s1) * shR, e.y + Math.sin(s1) * shR);
          eh.arc(e.x, e.y, shR, s1, shieldAng + 1.02);
          const s2 = shieldAng - 0.85;
          const shR2 = shR + 1.5;
          eh.lineStyle(1.6, 0xfef9c3, 0.95);
          eh.moveTo(e.x + Math.cos(s2) * shR2, e.y + Math.sin(s2) * shR2);
          eh.arc(e.x, e.y, shR2, s2, shieldAng + 0.85);
          eh.lineStyle(0);
        }

        // Crisp white hit-flash on bullet/drill impact
        if (e.flash > 0) {
          this._addLight(e.x, e.y, e.r * 1.8, 0xffffff, Math.min(0.8, e.flash * 6.5));
        }

        // FROST status: jagged crystalline ice shards encrusting the bug + snowflake glint (no plain circle!)
        if (e.cryoTimer > 0) {
          const seed = e._animSeed || (i * 1.9);
          const frostAlpha = Math.min(1, e.cryoTimer * 1.4);
          const shardCount = e.heavy ? 6 : 4;
          for (let s = 0; s < shardCount; s++) {
            const ang = faceAng + (s / shardCount) * Math.PI * 2 + 0.35 + (seed % 0.6);
            const baseR = e.r * 0.62;
            const tipR = e.r * (1.25 + ((s * 7) % 3) * 0.14);
            const halfW = 0.24;
            const bx1 = e.x + Math.cos(ang - halfW) * baseR;
            const by1 = e.y + Math.sin(ang - halfW) * baseR;
            const tx = e.x + Math.cos(ang) * tipR;
            const ty = e.y + Math.sin(ang) * tipR;
            const bx2 = e.x + Math.cos(ang + halfW) * baseR;
            const by2 = e.y + Math.sin(ang + halfW) * baseR;
            eh.lineStyle(1.1, 0xe0f2fe, 0.9 * frostAlpha);
            eh.beginFill(0x38bdf8, 0.56 * frostAlpha);
            eh.drawPolygon([bx1, by1, tx, ty, bx2, by2]);
            eh.endFill();
          }
          // Tiny 6-point crystalline frost glint on carapace
          const gx = e.x + Math.cos(seed) * e.r * 0.28;
          const gy = e.y + Math.sin(seed) * e.r * 0.28;
          const gr = 3.5 + Math.sin(st.elapsed * 9 + seed) * 1.1;
          eh.lineStyle(1.2, 0xf0f9ff, 0.85 * frostAlpha);
          for (let k = 0; k < 3; k++) {
            const ka = k * (Math.PI / 3) + st.elapsed * 0.7;
            eh.moveTo(gx - Math.cos(ka) * gr, gy - Math.sin(ka) * gr);
            eh.lineTo(gx + Math.cos(ka) * gr, gy + Math.sin(ka) * gr);
          }
          eh.lineStyle(0);
        }

        // BURN status: animated multi-layered flickering flame tongues rising from the bug (no plain circle!)
        if (e.burnTimer > 0) {
          const seed = e._animSeed || (i * 2.3);
          const burnAlpha = Math.min(1, e.burnTimer * 1.5);
          const tongues = e.heavy ? 4 : 3;
          for (let f = 0; f < tongues; f++) {
            const fPhase = st.elapsed * 15 + seed + f * 2.1;
            const ox = (f - (tongues - 1) * 0.5) * (e.r * 0.62) + Math.sin(fPhase * 0.7) * 2;
            const oy = e.r * 0.12 - Math.abs(ox) * 0.18;
            const fw = e.r * (0.34 + (f % 2) * 0.08);
            const fh = e.r * (1.05 + Math.sin(fPhase) * 0.28 + (f % 2) * 0.18);
            const sway = Math.cos(fPhase * 1.15) * (e.r * 0.26);
            const bx = e.x + ox;
            const by = e.y + oy;
            // Outer orange-red flame tongue
            eh.beginFill(0xea580c, 0.86 * burnAlpha);
            eh.drawPolygon([
              bx - fw, by,
              bx - fw * 0.55 + sway * 0.35, by - fh * 0.55,
              bx + sway, by - fh,
              bx + fw * 0.55 + sway * 0.35, by - fh * 0.55,
              bx + fw, by,
              bx, by + fw * 0.45
            ]);
            eh.endFill();
            // Bright yellow-white hot inner core
            eh.beginFill(0xfef08a, 0.94 * burnAlpha);
            eh.drawPolygon([
              bx - fw * 0.48, by - 1,
              bx + sway * 0.55, by - fh * 0.62,
              bx + fw * 0.48, by - 1,
              bx, by + fw * 0.2
            ]);
            eh.endFill();
          }
        }

        // Subtle localized lighting only (never overpowering circular blobs)
        if (e.type === 'kamikaze') {
          this._addLight(e.x, e.y, e.r * 2.1, 0xf97316, 0.34);
        } else if (e.type === 'pyro' || e.burnTimer > 0) {
          this._addLight(e.x, e.y, e.r * 1.5, 0xf97316, 0.14);
        } else if (e.type === 'frost' || e.cryoTimer > 0) {
          this._addLight(e.x, e.y, e.r * 1.4, 0x38bdf8, 0.12);
        } else if (e.boss) {
          this._addLight(e.x, e.y, e.r * 2.5, 0xc084fc, 0.32);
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
      const rx = this._visX - Math.cos(p.angle) * recoil + (p.hitKickX || 0);
      const ry = this._visY - Math.sin(p.angle) * recoil + (p.hitKickY || 0);

      this.rigRoot.position.set(rx, ry);
      this.rigRoot.rotation = 0;

      // Slice 0: Directional contact shadow strictly +6px downward in screen Y
      this.rigShadow.position.set(0, 6);
      this.rigShadow.rotation = p.angle;
      this.rigShadow.width = 252 * k;
      this.rigShadow.height = 180 * k;
      this.rigShadow.alpha = 0.64;

      // Rotate vertical hull slices independently while keeping their screen-Y elevation fixed (0 / -3 / -6px)
      this.rigLayerTracks.rotation = p.angle;
      this.rigLayerMid.rotation = p.angle;
      this.rigLayerTop.rotation = p.angle;

      // Visual Evolution Mk.1 -> Mk.6 chassis attachments + Side perk modules
      const sg = this.rigSideGfx;
      sg.clear();
      const tier = Math.max(1, Math.min(6, p.skinTier || 1));
      if (tier >= 2) {
        // Mk.2+: Reinforced armored side bumpers
        const plateCol = tier >= 6 ? 0x581c87 : (tier >= 5 ? 0xb45309 : (tier >= 4 ? 0x0c4a6e : (tier >= 3 ? 0x94a3b8 : 0x57534e)));
        const trimCol = tier >= 6 ? 0xe879f9 : (tier >= 5 ? 0xfacc15 : (tier >= 4 ? 0x38bdf8 : (tier >= 3 ? 0xe2e8f0 : 0xf59e0b)));
        sg.lineStyle(1.6, trimCol, 0.92);
        sg.beginFill(plateCol, 0.92);
        sg.drawPolygon([-64 * k, -58 * k, 44 * k, -62 * k, 66 * k, -46 * k, -56 * k, -44 * k]);
        sg.drawPolygon([-64 * k, 58 * k, 44 * k, 62 * k, 66 * k, 46 * k, -56 * k, 44 * k]);
        sg.endFill();
        sg.lineStyle(0);
      }
      if (tier >= 3) {
        // Mk.3+: Twin rear chrome exhaust pipes
        sg.lineStyle(1.4, 0xe2e8f0, 0.9);
        sg.beginFill(0x334155, 1);
        sg.drawRoundedRect(-108 * k, -44 * k, 24 * k, 12 * k, 3 * k);
        sg.drawRoundedRect(-108 * k, 32 * k, 24 * k, 12 * k, 3 * k);
        sg.endFill();
        sg.lineStyle(0);
      }
      if (tier >= 4) {
        // Mk.4+: Glowing plasma/apex/titan side energy rails
        const railCol = tier >= 6 ? 0xe879f9 : (tier >= 5 ? 0xfacc15 : 0x22d3ee);
        const pulseA = 0.65 + Math.sin(st.elapsed * 7) * 0.28;
        sg.lineStyle(2.4, railCol, pulseA);
        sg.moveTo(-48 * k, -56 * k);
        sg.lineTo(42 * k, -56 * k);
        sg.moveTo(-48 * k, 56 * k);
        sg.lineTo(42 * k, 56 * k);
        sg.lineStyle(0);
      }
      if (tier >= 5) {
        // Mk.5+: Heavy swept stabilizer fins
        const finCol = tier >= 6 ? 0xfacc15 : 0xf59e0b;
        sg.lineStyle(1.6, 0xfef3c7, 0.9);
        sg.beginFill(finCol, 0.88);
        sg.drawPolygon([-42 * k, -60 * k, -82 * k, -78 * k, -70 * k, -54 * k]);
        sg.drawPolygon([-42 * k, 60 * k, -82 * k, 78 * k, -70 * k, 54 * k]);
        sg.endFill();
        sg.lineStyle(0);
      }
      this.rigSideSaw1.visible = false;
      this.rigSideSaw2.visible = false;
      this.rigSideCoil1.visible = false;
      this.rigSideCoil2.visible = false;
      this.rigSideShield1.visible = false;
      this.rigSideShield2.visible = false;
      if (p.perks) {
        if (p.perks.aegis > 0 || p.perks.gold_armor > 0) {
          const shTex = this.getAssetTexture('rig.sideShield');
          if (shTex) {
            const asp = (shTex.height > 0 && shTex.width > 0) ? (shTex.height / shTex.width) : 1.6;
            const shH = 92 * k;
            const shW = shH / asp;
            // side_shield points right (bracket left, cyan bar right): rotate -PI/2 on top side, +PI/2 on bottom side
            this.rigSideShield1.texture = shTex;
            this.rigSideShield1.position.set(0, -64 * k);
            this.rigSideShield1.width = shW;
            this.rigSideShield1.height = shH;
            this.rigSideShield1.rotation = -Math.PI * 0.5;
            this.rigSideShield1.visible = true;

            this.rigSideShield2.texture = shTex;
            this.rigSideShield2.position.set(0, 64 * k);
            this.rigSideShield2.width = shW;
            this.rigSideShield2.height = shH;
            this.rigSideShield2.rotation = Math.PI * 0.5;
            this.rigSideShield2.visible = true;
          } else {
            sg.beginFill(0x38bdf8, 0.85);
            sg.lineStyle(1.5, 0xe0f2fe, 0.9);
            sg.drawRoundedRect(-52 * k, -68 * k, 104 * k, 14 * k, 4 * k);
            sg.drawRoundedRect(-52 * k, 54 * k, 104 * k, 14 * k, 4 * k);
            sg.endFill();
            sg.lineStyle(0);
          }
        }
        if (p.perks.arc > 0 || p.perks.tesla_pylon > 0) {
          const customCoilTex = this.getAssetTexture('rig.sideCoil');
          const coilTex = customCoilTex || this.getAssetTexture('props.teslaPylon');
          if (coilTex) {
            const asp = (coilTex.height > 0 && coilTex.width > 0) ? (coilTex.height / coilTex.width) : 1;
            const cW = customCoilTex ? 40 * k : 26 * k;
            const cH = cW * asp;
            this.rigSideCoil1.texture = coilTex;
            this.rigSideCoil1.position.set(-18 * k, -64 * k);
            this.rigSideCoil1.width = cW;
            this.rigSideCoil1.height = cH;
            this.rigSideCoil1.rotation = customCoilTex ? -Math.PI * 0.5 : st.elapsed * 2.2;
            this.rigSideCoil1.visible = true;

            this.rigSideCoil2.texture = coilTex;
            this.rigSideCoil2.position.set(-18 * k, 64 * k);
            this.rigSideCoil2.width = cW;
            this.rigSideCoil2.height = cH;
            this.rigSideCoil2.rotation = customCoilTex ? Math.PI * 0.5 : -st.elapsed * 2.2;
            this.rigSideCoil2.visible = true;
          } else {
            sg.beginFill(0x22d3ee, 0.9);
            sg.drawCircle(-18 * k, -64 * k, 10 * k);
            sg.drawCircle(-18 * k, 64 * k, 10 * k);
            sg.endFill();
          }
        }
        if (p.perks.boomerang > 0 || p.perks.shrapnel > 0) {
          const sawSideTex = this.getAssetTexture('rig.sideSaw') || this.getAssetTexture('props.sawBoomerang');
          if (sawSideTex) {
            const sSz = 36 * k;
            this.rigSideSaw1.texture = sawSideTex;
            this.rigSideSaw1.position.set(26 * k, -66 * k);
            this.rigSideSaw1.width = sSz;
            this.rigSideSaw1.height = sSz;
            this.rigSideSaw1.rotation = st.elapsed * 14;
            this.rigSideSaw1.visible = true;

            this.rigSideSaw2.texture = sawSideTex;
            this.rigSideSaw2.position.set(26 * k, 66 * k);
            this.rigSideSaw2.width = sSz;
            this.rigSideSaw2.height = sSz;
            this.rigSideSaw2.rotation = -st.elapsed * 14;
            this.rigSideSaw2.visible = true;
          } else {
            sg.lineStyle(2, 0xfbbf24, 0.95);
            sg.beginFill(0x94a3b8, 0.95);
            sg.drawCircle(26 * k, -66 * k, 14 * k);
            sg.drawCircle(26 * k, 66 * k, 14 * k);
            sg.endFill();
            sg.lineStyle(0);
          }
        }
      }

      // Rig-class specific chassis lookup (uses uploaded custom sprite when available!)
      const rigId = p.rigId || 'standard';
      const customRigTex = rigId !== 'standard' ? this.getAssetTexture(`rig.${rigId}`) : null;

      // Only draw procedural hull attachments as fallback if custom sprite isn't loaded yet
      if (!customRigTex) {
        if (rigId === 'pyro') {
          sg.lineStyle(1.4, 0xfdba74, 0.9);
          sg.beginFill(0xc2410c, 0.95);
          sg.drawRoundedRect(-54 * k, -66 * k, 72 * k, 18 * k, 7 * k);
          sg.drawRoundedRect(-54 * k, 48 * k, 72 * k, 18 * k, 7 * k);
          sg.endFill();
          sg.lineStyle(0);
        } else if (rigId === 'cryo') {
          sg.lineStyle(1.5, 0xe0f2fe, 0.95);
          sg.beginFill(0x0284c7, 0.92);
          sg.drawRoundedRect(-52 * k, -66 * k, 74 * k, 17 * k, 8 * k);
          sg.drawRoundedRect(-52 * k, 49 * k, 74 * k, 17 * k, 8 * k);
          sg.endFill();
          sg.lineStyle(0);
        } else if (rigId === 'tesla') {
          const sparkA = 0.55 + 0.45 * Math.sin(st.elapsed * 16);
          sg.lineStyle(2, 0x22d3ee, sparkA);
          sg.beginFill(0x1e3a8a, 0.95);
          sg.drawCircle(-26 * k, -64 * k, 15 * k);
          sg.drawCircle(-26 * k, 64 * k, 15 * k);
          sg.drawCircle(24 * k, -60 * k, 12 * k);
          sg.drawCircle(24 * k, 60 * k, 12 * k);
          sg.endFill();
          sg.lineStyle(0);
        } else if (rigId === 'seismo') {
          sg.lineStyle(2, 0xfacc15, 0.95);
          sg.beginFill(0x44403c, 0.98);
          sg.drawPolygon([84 * k, -72 * k, 118 * k, -54 * k, 124 * k, 0, 118 * k, 54 * k, 84 * k, 72 * k, 74 * k, 0]);
          sg.endFill();
          sg.lineStyle(0);
        } else if (rigId === 'harvester') {
          sg.lineStyle(2.4, 0xfacc15, 0.92);
          sg.moveTo(64 * k, -52 * k);
          sg.lineTo(118 * k, -64 * k);
          sg.lineTo(136 * k, -38 * k);
          sg.moveTo(64 * k, 52 * k);
          sg.lineTo(118 * k, 64 * k);
          sg.lineTo(136 * k, 38 * k);
          sg.lineStyle(0);
        } else if (rigId === 'gravity') {
          const gp = 0.75 + 0.25 * Math.sin(st.elapsed * 9);
          sg.lineStyle(2.2, 0xc084fc, 0.95);
          sg.moveTo(68 * k, -42 * k);
          sg.lineTo(126 * k, -28 * k);
          sg.moveTo(68 * k, 42 * k);
          sg.lineTo(126 * k, 28 * k);
          sg.lineStyle(0);
          sg.beginFill(0xa855f7, 0.45 * gp);
          sg.drawCircle(118 * k, 0, 26 * k);
          sg.beginFill(0xf5d0fe, 0.95);
          sg.drawCircle(118 * k, 0, 12 * k * gp);
          sg.endFill();
        } else if (rigId === 'laser') {
          sg.lineStyle(2, 0xfb7185, 0.95);
          sg.beginFill(0x334155, 0.98);
          sg.drawPolygon([76 * k, -30 * k, 116 * k, -18 * k, 116 * k, 18 * k, 76 * k, 30 * k]);
          sg.endFill();
          sg.lineStyle(0);
          sg.beginFill(0xfb7185, 0.95);
          sg.drawCircle(116 * k, 0, 11 * k);
          sg.endFill();
        }
      }
      // Live thermal laser cutting beam (always shown when laser rig is drilling!)
      if (rigId === 'laser' && p.laserCutActive) {
        sg.lineStyle(10 * k, 0xfb7185, 0.35);
        sg.moveTo(118 * k, 0);
        sg.lineTo(220 * k, 0);
        sg.lineStyle(4 * k, 0xfff1f2, 0.95);
        sg.moveTo(118 * k, 0);
        sg.lineTo(220 * k, 0);
        sg.lineStyle(0);
        this._addLight(p.x + Math.cos(p.angle) * 44, p.y + Math.sin(p.angle) * 44, 65, 0xfb7185, 0.55);
      }

      // Chassis, Drill, Turret textures
      const chTex = customRigTex || this.getAssetTexture('rig.chassis');
      const drTex = this.getAssetTexture('rig.drill');
      const tuTex = this.getAssetTexture('rig.turret');
      const sp = window.RIG_SPRITES;
      const an = window.RIG_ANCHORS;

      const hideStdDrill = Boolean(customRigTex) || rigId === 'laser' || rigId === 'gravity';
      if (drTex && sp && !hideStdDrill) {
        const dScale = 1 + Math.min(0.28, (p.sizeScale - 1) * 0.18);
        const vibY = p.drillingBlock ? Math.sin(p.spinPhase * 1.1) * 0.35 : 0;
        const baseDrillTint = rigId === 'cryo' ? 0xbae6fd : (rigId === 'tesla' ? 0x67e8f9 : (rigId === 'harvester' ? 0xfef08a : 0xffffff));
        const drillTint = p.heat > 0.45
          ? (p.heat > 0.8 ? 0xffa07a : 0xffd6b0)
          : baseDrillTint;
        if (p.drillCount >= 2) {
          this.rigDrill1.texture = drTex;
          this.rigDrill1.anchor.set(sp.drill.pivotX / sp.drill.w, sp.drill.pivotY / sp.drill.h);
          this.rigDrill1.position.set(an.front.x * k, (-28 + vibY) * k);
          this.rigDrill1.width = sp.drill.w * k * dScale * 0.88;
          this.rigDrill1.height = sp.drill.h * k * dScale * 0.88;
          this.rigDrill1.tint = drillTint;
          this.rigDrill1.visible = true;

          this.rigDrill2.texture = drTex;
          this.rigDrill2.anchor.set(sp.drill.pivotX / sp.drill.w, sp.drill.pivotY / sp.drill.h);
          this.rigDrill2.position.set(an.front.x * k, (28 - vibY) * k);
          this.rigDrill2.width = sp.drill.w * k * dScale * 0.88;
          this.rigDrill2.height = sp.drill.h * k * dScale * 0.88;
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
      } else {
        this.rigDrill1.visible = false;
        this.rigDrill2.visible = false;
      }

      const rigTints = {
        standard: 0xffffff,
        twin: 0xffe4b5,
        pyro: 0xffb4a2,
        cryo: 0xbbe8ff,
        tesla: 0x99d6ff,
        laser: 0xffc2d4,
        seismo: 0xd6d3a5,
        harvester: 0xbef7d4,
        gravity: 0xd8b4fe
      };
      if (chTex && sp) {
        let chAx, chAy, chW, chH;
        if (customRigTex) {
          chAx = 0.46; chAy = 0.5;
          chW = 260 * k;
          chH = chW * (customRigTex.height / Math.max(1, customRigTex.width));
        } else {
          chAx = sp.chassis.pivotX / sp.chassis.w;
          chAy = sp.chassis.pivotY / sp.chassis.h;
          chW = sp.chassis.w * k;
          chH = sp.chassis.h * k;
        }
        const topTint = (p.hpHitTimer || 0) > 0.20
          ? 0xffb4a2
          : (customRigTex ? 0xffffff : (rigTints[rigId] || 0xffffff));

        // Slice 1 (y=0): dark steel undercarriage / tracks silhouette
        this.rigChassisBase.texture = chTex;
        this.rigChassisBase.anchor.set(chAx, chAy);
        this.rigChassisBase.position.set(0, 0);
        this.rigChassisBase.width = chW * 1.02;
        this.rigChassisBase.height = chH * 1.02;
        this.rigChassisBase.tint = 0x342d28;
        this.rigChassisBase.visible = true;

        // Slice 2 (y=-3px): mid-height armored chassis wall
        this.rigChassisMid.texture = chTex;
        this.rigChassisMid.anchor.set(chAx, chAy);
        this.rigChassisMid.position.set(0, 0);
        this.rigChassisMid.width = chW * 1.01;
        this.rigChassisMid.height = chH * 1.01;
        this.rigChassisMid.tint = 0x8d837a;
        this.rigChassisMid.visible = true;

        // Slice 3 (y=-6px): crisp top hull deck
        this.rigChassis.texture = chTex;
        this.rigChassis.anchor.set(chAx, chAy);
        this.rigChassis.position.set(0, 0);
        this.rigChassis.width = chW;
        this.rigChassis.height = chH;
        this.rigChassis.tint = topTint;
      }

      if (tuTex && sp) {
        const caR = Math.cos(p.angle), saR = Math.sin(p.angle);
        const txBase = (an.turret.x * caR - an.turret.y * saR) * k;
        const tyBase = (an.turret.x * saR + an.turret.y * caR) * k;
        const turRecoil = (p.turretRecoil || 0) * 14 * k;
        const turX = txBase - Math.cos(p.turretAngle) * turRecoil;
        const turY = tyBase - Math.sin(p.turretAngle) * turRecoil;

        if (this.rigTurretShadow) {
          this.rigTurretShadow.position.set(txBase, tyBase + 3.8);
          this.rigTurretShadow.width = sp.turret.w * k * 0.92;
          this.rigTurretShadow.height = sp.turret.h * k * 0.72;
          this.rigTurretShadow.alpha = 0.52;
        }
        this.rigTurret.texture = tuTex;
        this.rigTurret.anchor.set(sp.turret.pivotX / sp.turret.w, sp.turret.pivotY / sp.turret.h);
        this.rigTurret.position.set(turX, turY);
        this.rigTurret.rotation = p.turretAngle;
        this.rigTurret.width = sp.turret.w * k;
        this.rigTurret.height = sp.turret.h * k;
        this.rigTurret.tint = rigTints[rigId] || 0xffffff;
      }

      // Aegis hexagonal energy barrier + boost afterburner overlay
      const ov = this.rigOverlayGfx;
      ov.clear();
      if (p.aegisReady) {
        const hexR = 126 * k;
        const spin = st.elapsed * 0.9;
        const pulse = 0.72 + Math.sin(st.elapsed * 5.5) * 0.16;
        const pts = [];
        for (let h = 0; h < 6; h++) {
          const ha = spin + h * (Math.PI / 3);
          pts.push(Math.cos(ha) * hexR, Math.sin(ha) * hexR);
        }
        ov.lineStyle(2.4, 0x38bdf8, pulse);
        ov.beginFill(0x38bdf8, 0.08);
        ov.drawPolygon(pts);
        ov.endFill();
        // Glowing hex vertex emitters
        ov.lineStyle(0);
        for (let h = 0; h < 6; h++) {
          ov.beginFill(0xe0f2fe, pulse);
          ov.drawCircle(pts[h * 2], pts[h * 2 + 1], 3.2);
          ov.endFill();
        }
      }
      if (p.boostTimer > 0) {
        const fl = (0.8 + Math.random() * 0.4) * 58 * k;
        const isPhase = p.perks.phase_dash > 0;
        ov.beginFill(isPhase ? 0x06b6d4 : 0xea580c, 0.88);
        ov.drawPolygon([-92 * k, -20 * k, -92 * k - fl, 0, -92 * k, 20 * k]);
        ov.endFill();
        ov.beginFill(isPhase ? 0xe0f2fe : 0xfef08a, 0.95);
        ov.drawPolygon([-92 * k, -9 * k, -92 * k - fl * 0.62, 0, -92 * k, 9 * k]);
        ov.endFill();
      }

      // Thin diegetic hull HP bar directly beneath the rig (with white lost-HP trail, zero screen flash!)
      if (this.rigHpGfx) {
        const hg = this.rigHpGfx;
        hg.clear();
        const maxHp = Math.max(1, p.maxHp || 1);
        const hpRatio = Math.max(0, Math.min(1, (p.hp || 0) / maxHp));
        const trailVal = p.hpTrail !== undefined ? p.hpTrail : p.hp;
        const trailRatio = Math.max(hpRatio, Math.min(1, trailVal / maxHp));
        const showBar = hpRatio < 0.995 || trailRatio > hpRatio + 0.005 || (p.hpHitTimer || 0) > 0;
        if (showBar) {
          const bw = 48;
          const bh = 4.5;
          const bx = rx - bw * 0.5;
          const by = ry + Math.max(29, 134 * k);
          const isLow = hpRatio < 0.28;
          const borderCol = isLow ? 0xef4444 : ((p.hpHitTimer || 0) > 0.14 ? 0xfef2f2 : 0x57534e);
          // Dark steel plate background
          hg.lineStyle(1, borderCol, 0.9);
          hg.beginFill(0x0c0a09, 0.84);
          hg.drawRoundedRect(bx - 1, by - 1, bw + 2, bh + 2, 2);
          hg.endFill();
          hg.lineStyle(0);
          // White damage trail showing the exact chunk of armor just lost
          if (trailRatio > hpRatio + 0.004) {
            hg.beginFill(0xfef2f2, 0.95);
            hg.drawRoundedRect(bx, by, bw * trailRatio, bh, 1.5);
            hg.endFill();
          }
          // Active hull HP fill
          const fillCol = hpRatio > 0.55 ? 0x22c55e : (hpRatio > 0.28 ? 0xf59e0b : 0xef4444);
          const fillAlpha = isLow ? (0.82 + Math.sin(st.elapsed * 9) * 0.16) : 0.96;
          if (hpRatio > 0) {
            hg.beginFill(fillCol, fillAlpha);
            hg.drawRoundedRect(bx, by, Math.max(2, bw * hpRatio), bh, 1.5);
            hg.endFill();
          }
        }
      }

      // Warm atmospheric mining headlight cone in front of drill rig (gives clear depth & subterranean mood)
      const frontOff = 96 * k;
      const sideOff = 24 * k;
      const ca = Math.cos(p.angle), sa = Math.sin(p.angle);

      const hlMain = this.lightPool.acquire(this.coneTex);
      hlMain.blendMode = PIXI.BLEND_MODES.ADD;
      hlMain.anchor.set(0, 0.5);
      hlMain.position.set(rx + ca * (frontOff * 0.85), ry + sa * (frontOff * 0.85));
      hlMain.rotation = p.angle;
      hlMain.width = 260;
      hlMain.height = 148;
      hlMain.tint = 0xffd98e;
      hlMain.alpha = 0.145;

      const hlLeft = this.lightPool.acquire(this.coneTex);
      hlLeft.blendMode = PIXI.BLEND_MODES.ADD;
      hlLeft.anchor.set(0, 0.5);
      hlLeft.position.set(rx + ca * frontOff - sa * sideOff, ry + sa * frontOff + ca * sideOff);
      hlLeft.rotation = p.angle - 0.08;
      hlLeft.width = 225;
      hlLeft.height = 104;
      hlLeft.tint = 0xffe4aa;
      hlLeft.alpha = 0.115;

      const hlRight = this.lightPool.acquire(this.coneTex);
      hlRight.blendMode = PIXI.BLEND_MODES.ADD;
      hlRight.anchor.set(0, 0.5);
      hlRight.position.set(rx + ca * frontOff + sa * sideOff, ry + sa * frontOff - ca * sideOff);
      hlRight.rotation = p.angle + 0.08;
      hlRight.width = 225;
      hlRight.height = 104;
      hlRight.tint = 0xffe4aa;
      hlRight.alpha = 0.115;

      if (this.lightmapPool) {
        const lmCone = this.lightmapPool.acquire(this.coneTex);
        lmCone.blendMode = PIXI.BLEND_MODES.ADD;
        lmCone.anchor.set(0, 0.5);
        lmCone.position.set(rx + ca * (frontOff * 0.65), ry + sa * (frontOff * 0.65));
        lmCone.rotation = p.angle;
        lmCone.width = 320;
        lmCone.height = 196;
        lmCone.tint = 0xffe9b5;
        lmCone.alpha = 0.78;

        const lmRig = this.lightmapPool.acquire(this.glowTex);
        lmRig.blendMode = PIXI.BLEND_MODES.ADD;
        lmRig.position.set(rx, ry);
        lmRig.width = 245;
        lmRig.height = 245;
        lmRig.tint = 0xffe4b5;
        lmRig.alpha = 0.60;
      }

      if ((p.nuggetFlash || 0) > 0) {
        const nf = Math.min(1, p.nuggetFlash / 0.14);
        this._addLight(rx, ry, 54, 0xfef08a, 0.34 * nf);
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

      // Pyro-Rig: roaring volumetric painted flame jet + trailing industrial smoke billows!
      if (p.flameActive > 0) {
        const a = p.turretAngle;
        const ca = Math.cos(a), sa = Math.sin(a);
        const px = -sa, py = ca;
        const sx = p.x + ca * 20;
        const sy = p.y + sa * 20;
        const t = st.elapsed || 0;
        const intensity = Math.min(1, p.flameActive / 0.16);
        const flameTex = this.getAssetTexture('fx.flamePuff');
        const smokeTex = this.getAssetTexture('fx.smokeCloud');

        if (flameTex) {
          // 1) Dark swirling industrial smoke curling off the outer flame tip
          if (smokeTex) {
            for (let i = 0; i < 5; i++) {
              const phase = (t * 2.4 + i * 0.2) % 1;
              const dist = 82 + phase * 108;
              const sway = Math.sin(t * 7.5 + i * 2.1) * (12 + phase * 22);
              const sp = this.fxSpritePool.acquire(smokeTex);
              sp.blendMode = PIXI.BLEND_MODES.NORMAL;
              sp.anchor.set(0.5);
              sp.position.set(sx + ca * dist + px * sway, sy + sa * dist + py * sway);
              const sz = 44 + phase * 48;
              sp.width = sz;
              sp.height = sz;
              sp.rotation = a + phase * 2.1 + i * 1.3;
              sp.tint = 0x574c44;
              sp.alpha = (1 - phase) * 0.34 * intensity;
            }
          }
          // 2) 16 overlapping roaring volumetric fire billows (white-hot nozzle -> amber mid -> ember red tips)
          const puffs = 16;
          for (let i = 0; i < puffs; i++) {
            const phase = (t * 3.8 + i / puffs) % 1;
            const dist = 12 + phase * 158;
            const spread = Math.sin(t * 14 + i * 1.9) * (3 + phase * 20);
            const sp = this.fxSpritePool.acquire(flameTex);
            sp.blendMode = PIXI.BLEND_MODES.ADD;
            sp.anchor.set(0.5);
            sp.position.set(sx + ca * dist + px * spread, sy + sa * dist + py * spread);
            const sz = 24 + phase * 58;
            sp.width = sz * 1.15;
            sp.height = sz * 0.92;
            sp.rotation = a + Math.sin(t * 6 + i) * 0.65 + phase * (i % 2 === 0 ? 1.8 : -1.8);
            sp.tint = phase < 0.28 ? 0xfff7cc : (phase < 0.65 ? 0xffae42 : 0xf95a22);
            sp.alpha = Math.sin(Math.min(1, phase * 4.5) * Math.PI * 0.5) * (1 - phase * 0.82) * 0.92 * intensity;
          }
        } else {
          // Fallback before texture finishes loading
          const ft = t * 26;
          const layers = [
            { len: 164, spread: 42, col: 0xf97316, alpha: 0.58 * intensity },
            { len: 100, spread: 20, col: 0xfef08a, alpha: 0.85 * intensity }
          ];
          for (let li = 0; li < layers.length; li++) {
            const L = layers[li];
            const sway = Math.sin(ft + li * 2.1) * (8 - li * 2);
            const tipL = L.len * (0.92 + Math.sin(ft * 1.4 + li) * 0.1);
            fx.beginFill(L.col, L.alpha);
            fx.drawPolygon([
              sx + px * 5, sy + py * 5,
              sx + ca * tipL * 0.55 + px * L.spread * 0.7, sy + sa * tipL * 0.55 + py * L.spread * 0.7,
              sx + ca * tipL + px * sway, sy + sa * tipL + py * sway,
              sx + ca * tipL * 0.55 - px * L.spread * 0.7, sy + sa * tipL * 0.55 - py * L.spread * 0.7,
              sx - px * 5, sy - py * 5
            ]);
            fx.endFill();
          }
        }
        this._addLight(sx + ca * 28, sy + sa * 28, 72, 0xfef08a, 0.42 * intensity);
        this._addLight(sx + ca * 92, sy + sa * 92, 165, 0xf97316, 0.64 * intensity);
      }

      // Cryo-Cutter: continuous crystalline frost beam (+ optional ricochet leg)
      if (p.cryoBeam && p.cryoBeam.life > 0) {
        const cb = p.cryoBeam;
        const alpha = Math.min(1, cb.life / Math.max(0.01, cb.maxLife || 0.22));
        const drawIceLeg = (x1, y1, x2, y2) => {
          fx.lineStyle(11, 0x0284c7, 0.32 * alpha);
          fx.moveTo(x1, y1);
          fx.lineTo(x2, y2);
          fx.lineStyle(5, 0x67e8f9, 0.82 * alpha);
          fx.moveTo(x1, y1);
          fx.lineTo(x2, y2);
          fx.lineStyle(2, 0xffffff, 0.95 * alpha);
          fx.moveTo(x1, y1);
          fx.lineTo(x2, y2);
          fx.lineStyle(0);
          fx.beginFill(0xe0f2fe, 0.9 * alpha);
          fx.drawCircle(x2, y2, 7.5 * alpha);
          fx.endFill();
          this._addLight((x1 + x2) * 0.5, (y1 + y2) * 0.5, 68, 0x38bdf8, 0.30 * alpha);
          this._addLight(x2, y2, 74, 0x67e8f9, 0.56 * alpha);
        };
        drawIceLeg(p.x, p.y, cb.x2, cb.y2);
        if (cb.x3 !== null && cb.y3 !== null) {
          drawIceLeg(cb.x2, cb.y2, cb.x3, cb.y3);
        }
      }

      // Orbiting winged micro-drones (also active as built-in saw drone for Mag-Harvester!)
      if (p.perks.drone > 0 || p.rigId === 'harvester') {
        const droneTex = this.getAssetTexture('props.drone');
        const baseCnt = p.perks.drone > 0 ? Math.min(5, Math.max(1, p.perks.drone)) : 0;
        const count = Math.min(6, baseCnt + (p.rigId === 'harvester' ? 1 : 0));
        const orbitR = 54 + (p.sizeScale - 1) * 14;
        for (let i = 0; i < count; i++) {
          const a = p.droneAngle + (i / count) * Math.PI * 2;
          const dx = p.x + Math.cos(a) * orbitR;
          const dy = p.y + Math.sin(a) * orbitR;
          const tang = a + Math.PI * 0.5;
          const ct = Math.cos(tang), stt = Math.sin(tang);
          const isHarv = p.rigId === 'harvester';
          // Thruster trail arc behind drone (moveTo prevents Pixi from drawing a line between drones!)
          const trailStart = a - 0.36;
          fx.lineStyle(1.8, isHarv ? 0x34d399 : 0x38bdf8, 0.35);
          fx.moveTo(p.x + Math.cos(trailStart) * orbitR, p.y + Math.sin(trailStart) * orbitR);
          fx.arc(p.x, p.y, orbitR, trailStart, a - 0.06);
          fx.lineStyle(0);
          if (droneTex) {
            const sp = this.fxSpritePool.acquire(droneTex);
            sp.position.set(dx, dy);
            sp.width = 24;
            sp.height = 24;
            sp.rotation = tang;
            sp.tint = isHarv ? 0xa7f3d0 : 0xffffff;
          } else {
            // Swept-wing micro-drone hull
            fx.lineStyle(1.4, isHarv ? 0xfef08a : 0xe0f2fe, 0.95);
            fx.beginFill(isHarv ? 0x059669 : 0x0284c7, 0.95);
            fx.drawPolygon([
              dx + ct * 10, dy + stt * 10,
              dx - ct * 5 - stt * 8, dy - stt * 5 + ct * 8,
              dx - ct * 2, dy - stt * 2,
              dx - ct * 5 + stt * 8, dy - stt * 5 - ct * 8
            ]);
            fx.endFill();
            fx.lineStyle(0);
            fx.beginFill(0xffffff, 1);
            fx.drawCircle(dx + ct * 2, dy + stt * 2, 2.4);
            fx.endFill();
          }
          this._addLight(dx, dy, 24, isHarv ? 0x34d399 : 0x38bdf8, 0.34);
        }
      }

      // Player bullets (standard tracer, Seismo mortar shell, Grav-Collapser singularity orb)
      const bulletTex = this.getAssetTexture('props.bullet');
      const mortarTex = this.getAssetTexture('props.mortarShell');
      const gravOrbTex = this.getAssetTexture('props.gravOrb');
      for (let i = 0; i < st.bullets.length; i++) {
        const b = st.bullets[i];
        if (b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) continue;
        if (b.isMortar) {
          if (mortarTex) {
            const ang = Math.atan2(b.vy || 0, b.vx || 1);
            const sp = this.fxSpritePool.acquire(mortarTex);
            const w = 34;
            const asp = (mortarTex.height > 0 && mortarTex.width > 0) ? (mortarTex.height / mortarTex.width) : 0.36;
            sp.position.set(b.x, b.y);
            sp.width = w;
            sp.height = w * asp;
            sp.rotation = ang;
          } else {
            fx.beginFill(0xf97316, 0.35);
            fx.drawCircle(b.x, b.y, 12);
            fx.beginFill(0xfacc15, 0.95);
            fx.drawCircle(b.x, b.y, 6.8);
            fx.beginFill(0xffffff, 1);
            fx.drawCircle(b.x, b.y, 3.2);
            fx.endFill();
          }
          this._addLight(b.x, b.y, 38, 0xf97316, 0.55);
          continue;
        }
        if (b.isGravOrb) {
          const gp = 0.8 + 0.2 * Math.sin(st.elapsed * 18 + i);
          if (gravOrbTex) {
            const sp = this.fxSpritePool.acquire(gravOrbTex);
            sp.position.set(b.x, b.y);
            sp.width = 19 * gp;
            sp.height = 19 * gp;
            sp.rotation = st.elapsed * 8 + i * 1.1;
            sp.tint = 0xbfa0ff;
            sp.alpha = 0.85;
          } else {
            fx.lineStyle(2, 0xe879f9, 0.85);
            fx.beginFill(0x581c87, 0.85);
            fx.drawCircle(b.x, b.y, 9.5 * gp);
            fx.endFill();
            fx.lineStyle(0);
            fx.beginFill(0xf5d0fe, 1);
            fx.drawCircle(b.x, b.y, 4 * gp);
            fx.endFill();
          }
          this._addLight(b.x, b.y, 40, 0xc084fc, 0.52);
          continue;
        }
        const col = parseHex(b.color, b.isCryo ? 0x38bdf8 : 0xfde047);
        const spd = Math.hypot(b.vx || 0, b.vy || 0) || 1;
        if (bulletTex) {
          const ang = Math.atan2(b.vy || 0, b.vx || 1);
          const sz = Math.max(22, (b.r || 3.5) * 6.5);
          const asp = (bulletTex.height > 0 && bulletTex.width > 0) ? (bulletTex.height / bulletTex.width) : 0.24;
          const sp = this.fxSpritePool.acquire(bulletTex);
          sp.position.set(b.x, b.y);
          sp.width = sz;
          sp.height = sz * asp;
          sp.rotation = ang;
          sp.tint = b.isCryo ? 0x7dd3fc : 0xffffff;
        } else {
          const tx = b.x - (b.vx / spd) * 16;
          const ty = b.y - (b.vy / spd) * 16;
          fx.lineStyle(Math.max(2.5, (b.r || 3.5) * 1.15), col, 0.65);
          fx.moveTo(tx, ty);
          fx.lineTo(b.x, b.y);
          fx.lineStyle(0);
          fx.beginFill(0xffffff, 1);
          fx.drawCircle(b.x, b.y, b.r || 3.5);
          fx.endFill();
        }
        this._addLight(b.x, b.y, 18, col, 0.36);
      }

      // Enemy spit & lava bomb projectiles
      const spitTex = this.getAssetTexture('props.spitAcid');
      const lavaBombTex = this.getAssetTexture('props.lavaBomb');
      for (let i = 0; i < st.enemyBullets.length; i++) {
        const eb = st.enemyBullets[i];
        if (eb.x < minX || eb.x > maxX || eb.y < minY || eb.y > maxY) continue;
        const col = parseHex(eb.color, 0x84cc16);
        const tex = (eb.isLavaBomb && lavaBombTex) ? lavaBombTex : spitTex;
        if (tex) {
          const ang = Math.atan2(eb.vy || 0, eb.vx || 1);
          const sz = eb.isLavaBomb ? Math.max(30, (eb.r || 9) * 3.8) : Math.max(20, (eb.r || 4.5) * 4.2);
          const asp = (tex.height > 0 && tex.width > 0) ? (tex.height / tex.width) : 0.45;
          const sp = this.fxSpritePool.acquire(tex);
          sp.position.set(eb.x, eb.y);
          sp.width = sz;
          sp.height = sz * asp;
          sp.rotation = ang;
          sp.tint = eb.isLavaBomb ? 0xffffff : (eb.color === '#d946ef' ? 0xf0abfc : 0xffffff);
        } else {
          fx.beginFill(col, 0.95);
          fx.drawCircle(eb.x, eb.y, eb.r || 4.5);
          fx.endFill();
        }
        this._addLight(eb.x, eb.y, eb.isLavaBomb ? 32 : 20, col, 0.42);
      }

      // Boomerangs (uses sawBoomerang sprite when uploaded, else serrated buzzsaw)
      const sawTex = this.getAssetTexture('props.sawBoomerang');
      for (let i = 0; i < st.boomerangs.length; i++) {
        const bm = st.boomerangs[i];
        const br = bm.r || 12;
        const spin = st.elapsed * 22 + i * 1.3;
        if (sawTex) {
          const sp = this.propPool.acquire(sawTex);
          sp.position.set(bm.x, bm.y);
          sp.width = br * 2.6;
          sp.height = br * 2.6;
          sp.rotation = spin;
          fx.lineStyle(1.4, 0xfbbf24, 0.32);
          fx.drawCircle(bm.x, bm.y, br * 1.25);
          fx.lineStyle(0);
        } else {
          const sawPts = [];
          const blades = 6;
          for (let k = 0; k < blades * 2; k++) {
            const ka = spin + (k / (blades * 2)) * Math.PI * 2;
            const rad = k % 2 === 0 ? br * 1.18 : br * 0.58;
            sawPts.push(bm.x + Math.cos(ka) * rad, bm.y + Math.sin(ka) * rad);
          }
          fx.lineStyle(1.8, 0xfbbf24, 0.95);
          fx.beginFill(0xcbd5e1, 0.92);
          fx.drawPolygon(sawPts);
          fx.endFill();
          fx.lineStyle(0);
          fx.beginFill(0xf59e0b, 1);
          fx.drawCircle(bm.x, bm.y, br * 0.28);
          fx.endFill();
        }
        this._addLight(bm.x, bm.y, 26, 0xf59e0b, 0.25);
      }

      // Homing missiles
      const missileTex = this.getAssetTexture('props.missile');
      for (let i = 0; i < st.missiles.length; i++) {
        const ms = st.missiles[i];
        const ang = Math.atan2(ms.vy || 0, ms.vx || 1);
        if (missileTex) {
          const sp = this.fxSpritePool.acquire(missileTex);
          const w = 34;
          const asp = (missileTex.height > 0 && missileTex.width > 0) ? (missileTex.height / missileTex.width) : 0.34;
          sp.position.set(ms.x, ms.y);
          sp.width = w;
          sp.height = w * asp;
          sp.rotation = ang;
        } else {
          fx.lineStyle(3.5, 0xf97316, 0.9);
          fx.moveTo(ms.x - Math.cos(ang) * 12, ms.y - Math.sin(ang) * 12);
          fx.lineTo(ms.x + Math.cos(ang) * 6, ms.y + Math.sin(ang) * 6);
          fx.lineStyle(0);
        }
        this._addLight(ms.x, ms.y, 24, 0xf97316, 0.45);
      }

      // Dynamites
      const dynamiteTex = this.getAssetTexture('props.dynamite');
      for (let i = 0; i < st.dynamites.length; i++) {
        const dy = st.dynamites[i];
        if (dynamiteTex) {
          const sp = this.fxSpritePool.acquire(dynamiteTex);
          sp.position.set(dy.x, dy.y);
          sp.width = 22;
          sp.height = 22;
          sp.rotation = Math.sin(st.elapsed * 10 + i) * 0.14;
        } else {
          fx.beginFill(0xef4444, 1);
          fx.drawRoundedRect(dy.x - 5, dy.y - 8, 10, 16, 2);
          fx.endFill();
        }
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
        this._addLight((ls.x1 + ls.x2) * 0.5, (ls.y1 + ls.y2) * 0.5, 68 * a, 0x22d3ee, 0.32 * a);
        this._addLight(ls.x2, ls.y2, 58 * a, 0x67e8f9, 0.68 * a);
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
        if (i < 8) {
          this._addLight(mx, my, 52 * a, 0x38bdf8, 0.40 * a);
          this._addLight(ar.x2, ar.y2, 42 * a, 0x7dd3fc, 0.46 * a);
        }
      }

      // Shockwave rings (crisp double-wave energy blast + dynamic cavern flash)
      for (let i = 0; i < st.rings.length; i++) {
        const rg = st.rings[i];
        const a = Math.max(0, rg.life / Math.max(0.01, rg.maxLife));
        const curR = rg.r + (rg.maxR - rg.r) * (1 - a);
        const col = parseHex(rg.color, 0xfb923c);
        fx.lineStyle(Math.max(1.8, (rg.width || 5) * a), col, a * 0.92);
        fx.drawCircle(rg.x, rg.y, curR);
        if (curR > 12) {
          fx.lineStyle(Math.max(1, (rg.width || 5) * 0.45 * a), 0xffffff, a * 0.55);
          fx.drawCircle(rg.x, rg.y, curR * 0.84);
        }
        fx.lineStyle(0);
        if (a > 0.22) {
          this._addLight(rg.x, rg.y, curR * 1.45, col, 0.48 * a);
        }
      }
    },

    _drawParticles(st, minX, maxX, minY, maxY) {
      // Gleaming 2.5D bouncing gold & amber nuggets arcing above their floor shadows then magnetizing into hull
      if (st.goldNuggets && st.goldNuggets.length > 0) {
        const nugTex = this.nuggetTex || this.shardTex;
        for (let i = 0; i < st.goldNuggets.length; i++) {
          const n = st.goldNuggets[i];
          if (n.x < minX || n.x > maxX || n.y < minY || n.y > maxY) continue;
          const z = Math.max(0, n.z || 0);
          const sz = (n.size || 5.2) * 2.15;
          const popScale = 1 + Math.min(0.28, z * 0.008);

          // Grounded oval shadow on the tunnel floor beneath the arcing nugget
          const sh = this.shadowPool.acquire(this.shadowTex);
          sh.position.set(n.x, n.y + 4);
          const shScale = Math.max(0.45, 1 - z / 72);
          sh.width = sz * 1.15 * shScale;
          sh.height = sz * 0.62 * shScale;
          sh.alpha = 0.52 * shScale;

          const sp = this.fxSpritePool.acquire(nugTex);
          sp.blendMode = PIXI.BLEND_MODES.NORMAL;
          sp.position.set(n.x, n.y - z);
          sp.width = sz * popScale;
          sp.height = sz * 0.92 * popScale;
          sp.rotation = n.rot || 0;
          sp.tint = n.isAmber ? 0xffb366 : 0xfff5a8;
          sp.alpha = 1;

          // Subtle golden sparkle halo & motion trail while homing into the rig
          const gl = this.lightPool.acquire(this.glowTex);
          gl.blendMode = PIXI.BLEND_MODES.ADD;
          gl.position.set(n.x, n.y - z);
          const spd = Math.hypot(n.vx || 0, n.vy || 0);
          const gSz = sz * (n.delay <= 0 ? 1.85 : 1.35);
          gl.width = gSz * Math.min(2.4, 1.0 + spd / 360);
          gl.height = gSz * 0.85;
          gl.rotation = Math.atan2(n.vy || 0, n.vx || 1);
          gl.tint = n.isAmber ? 0xfb923c : 0xfde047;
          gl.alpha = n.delay <= 0 ? 0.56 : 0.36;
        }
      }

      for (let i = 0; i < st.particles.length; i++) {
        const pt = st.particles[i];
        if (pt.x < minX || pt.x > maxX || pt.y < minY || pt.y > maxY) continue;
        const a = Math.max(0, pt.life / Math.max(0.01, pt.maxLife || 0.4));
        const col = parseHex(pt.color, 0xfbbf24);
        const kind = pt.kind || 'shard';
        const z = Math.max(0, pt.z || 0);

        if (kind === 'smoke') {
          const sTex = this.getAssetTexture('fx.smokeCloud') || this.smokeTex;
          const sp = this.debrisPool.acquire(sTex);
          sp.blendMode = PIXI.BLEND_MODES.NORMAL;
          sp.position.set(pt.x, pt.y);
          const sz = (pt.size || 6) * (3.1 - a * 1.4);
          sp.width = sz;
          sp.height = sz;
          sp.rotation = (pt.rot || i * 1.3) + (1 - a) * 0.9;
          sp.tint = col;
          sp.alpha = a * 0.52;
        } else if (kind === 'casing') {
          const sh = this.shadowPool.acquire(this.shadowTex);
          sh.position.set(pt.x, pt.y + 3);
          const shS = Math.max(0.45, 1 - z / 65);
          sh.width = 7.5 * shS;
          sh.height = 4.2 * shS;
          sh.alpha = Math.min(0.45, a * 0.55) * shS;

          const sp = this.debrisPool.acquire(PIXI.Texture.WHITE);
          sp.blendMode = PIXI.BLEND_MODES.NORMAL;
          sp.position.set(pt.x, pt.y - z);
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
          // Physical spinning 2.5D bouncing rock shard arcing above its small floor shadow
          const sz = (pt.size || 4) * 2.1 * (0.45 + 0.55 * a);
          const sh = this.shadowPool.acquire(this.shadowTex);
          sh.position.set(pt.x, pt.y + 3.5);
          const shS = Math.max(0.45, 1 - z / 68);
          sh.width = sz * 1.15 * shS;
          sh.height = sz * 0.65 * shS;
          sh.alpha = Math.min(0.48, a * 0.58) * shS;

          const sp = this.debrisPool.acquire(this.shardTex);
          sp.blendMode = PIXI.BLEND_MODES.NORMAL;
          sp.position.set(pt.x, pt.y - z);
          const popS = 1 + Math.min(0.24, z * 0.007);
          sp.width = sz * popS;
          sp.height = sz * 0.82 * popS;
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

      // Virtual touch joystick (sleek, thinner & 30-40% opacity so eyes stay on the drill rig)
      if (mineGame.pointer && mineGame.pointer.active) {
        const ptr = mineGame.pointer;
        g.lineStyle(1.4, 0xfbbf24, 0.30);
        g.beginFill(0x0c0a09, 0.12);
        g.drawCircle(ptr.startX, ptr.startY, 44);
        g.endFill();
        g.lineStyle(1.3, 0xfef08a, 0.38);
        g.beginFill(0xfbbf24, 0.33);
        g.drawCircle(ptr.startX + ptr.dx * ptr.mag * 36, ptr.startY + ptr.dy * ptr.mag * 36, 14);
        g.endFill();
        g.lineStyle(0);
      }

      // Subtle Overdrive warm screen edge shimmer (compact badge under timer carries the main indicator)
      if ((p.overdriveBurstTimer || 0) > 0) {
        const odPulse = 0.10 + Math.sin((st.elapsed || 0) * 8) * 0.04;
        const odFade = Math.min(1, p.overdriveBurstTimer / 0.8);
        g.lineStyle(4, 0xf59e0b, odPulse * odFade);
        g.drawRect(2, 2, w - 4, h - 4);
        g.lineStyle(0);
      }

      // Directional Edge Arrows orbiting well clear of the drill & sparks (+28px farther, softer when far!)
      const rigSx = p.x + this.world.position.x;
      const rigSy = p.y + this.world.position.y;
      const maxOrbitR = Math.min(126, Math.min(w, h) * 0.32);
      const drawRigArrow = (tx, ty, fillCol, strokeCol, distMin, radiusPx) => {
        const d = Math.hypot(tx - p.x, ty - p.y);
        if (d < distMin) return;
        const ang = Math.atan2(ty - p.y, tx - p.x);
        const r = Math.min(maxOrbitR, (radiusPx || 104));
        const ax = rigSx + Math.cos(ang) * r;
        const ay = rigSy + Math.sin(ang) * r;
        if (ax < 14 || ax > w - 14 || ay < 64 || ay > h - 14) return;
        // Fade arrow alpha smoothly when objective is far away so it never distracts
        const distAlpha = d > 420 ? Math.max(0.42, 0.86 - (d - 420) / 920) : 0.88;
        g.beginFill(fillCol, distAlpha);
        g.lineStyle(1.4, strokeCol, Math.min(0.92, distAlpha + 0.08));
        g.drawPolygon([
          ax + Math.cos(ang) * 9.5, ay + Math.sin(ang) * 9.5,
          ax + Math.cos(ang + 2.35) * 7.0, ay + Math.sin(ang + 2.35) * 7.0,
          ax + Math.cos(ang - 2.35) * 7.0, ay + Math.sin(ang - 2.35) * 7.0
        ]);
        g.endFill();
        g.lineStyle(0);
      };
      if (st.extraction) {
        drawRigArrow(st.extraction.x, st.extraction.y, 0x10b981, 0xd1fae5, 140, 102);
      }
      if (st.supplyPod && !st.supplyPod.collected) {
        drawRigArrow(st.supplyPod.x, st.supplyPod.y, 0x38bdf8, 0xe0f2fe, 150, 110);
      }
      if (st.coreCrystal && !st.coreCrystal.broken) {
        const dCore = Math.hypot(st.coreCrystal.x - p.x, st.coreCrystal.y - p.y);
        if (dCore < TILE * 36) {
          drawRigArrow(st.coreCrystal.x, st.coreCrystal.y, 0xfacc15, 0xfef9c3, 140, 114);
        }
      }
      if (st.enemies && st.enemies.length) {
        for (let i = 0; i < st.enemies.length; i++) {
          const e = st.enemies[i];
          if (e.boss && e.hp > 0) {
            drawRigArrow(e.x, e.y, 0xef4444, 0xfecaca, 210, 106);
            break;
          }
        }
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

      // Compact Mini-Radar (bottom-left)
      this._drawMiniRadar(g, st, w, h);

      // Event banner: rendered in DOM (#hudEventBannerWrap strictly below XP bar) so it can NEVER be clipped by HUD; fallback strictly below #mineHudXpWrap
      const domBannerWrap = document.getElementById('hudEventBannerWrap');
      if (!domBannerWrap && st.eventBanner && st.eventBanner.life > 0) {
        this.bannerText.visible = true;
        this.bannerText.text = st.eventBanner.text;
        this.bannerText.style.fill = st.eventBanner.color || '#fde047';
        this.bannerText.scale.set(1);
        const maxW = Math.max(180, w - 42);
        if (this.bannerText.width > maxW) {
          this.bannerText.scale.set(maxW / this.bannerText.width);
        }
        const bAlpha = Math.min(1, st.eventBanner.life * 2);
        const pillW = Math.min(w - 18, this.bannerText.width + 24);
        const pillH = Math.max(26, this.bannerText.height + 10);
        let bannerTop = 182;
        const anchorEl = document.getElementById('mineHudXpWrap') || document.getElementById('mineHudTop');
        const viewEl = this.app && this.app.view;
        if (anchorEl && viewEl) {
          const aRect = anchorEl.getBoundingClientRect();
          const cvRect = viewEl.getBoundingClientRect();
          if (aRect.height > 0) {
            bannerTop = Math.max(132, Math.round(aRect.bottom - cvRect.top + 14));
          }
        }
        const bannerY = bannerTop + pillH / 2;
        const borderCol = parseHex(st.eventBanner.color, 0xfbbf24);
        g.lineStyle(1.5, borderCol, 0.85 * bAlpha);
        g.beginFill(0x0c0a09, 0.82 * bAlpha);
        g.drawRoundedRect(w / 2 - pillW / 2, bannerY - pillH / 2, pillW, pillH, 8);
        g.endFill();
        g.lineStyle(0);
        this.bannerText.position.set(w / 2, bannerY);
        this.bannerText.alpha = bAlpha;
      } else {
        this.bannerText.visible = false;
      }
    },

    _drawMiniRadar(g, st, w, h) {
      if (!st || !st.player) return;
      const p = st.player;
      const rad = w < 420 ? 38 : 44;
      const rx = rad + 14;
      const ry = h - (w >= 768 ? rad + 54 : rad + 26);
      const range = 640 + (st.radarLvl || 0) * 180;
      const scale = (rad - 5) / range;

      // Dark backing & brass industrial bezel
      g.lineStyle(3, 0x451a03, 0.92);
      g.beginFill(0x0c0a09, 0.78);
      g.drawCircle(rx, ry, rad + 1.5);
      g.endFill();

      g.lineStyle(1.5, 0xd97706, 0.85);
      g.drawCircle(rx, ry, rad);

      // Inner range ring & crosshair
      g.lineStyle(1, 0x34d399, 0.16);
      g.drawCircle(rx, ry, rad * 0.5);
      g.moveTo(rx - rad + 4, ry);
      g.lineTo(rx + rad - 4, ry);
      g.moveTo(rx, ry - rad + 4);
      g.lineTo(rx, ry + rad - 4);

      // Cardinal ticks on bezel
      // Mini-radar marker for Supply Pod (Антена постачання)
      if (st.supplyPod && !st.supplyPod.collected) {
        const pdx = (st.supplyPod.x - st.player.x) / range;
        const pdy = (st.supplyPod.y - st.player.y) / range;
        const pdist = Math.hypot(pdx, pdy);
        const clamped = pdist > 0.92 ? 0.92 / pdist : 1;
        const px = rx + pdx * clamped * (rad - 5);
        const py = ry + pdy * clamped * (rad - 5);
        const pulse = 0.7 + Math.sin((st.elapsed || 0) * 6) * 0.3;
        g.beginFill(0x34d399, pulse);
        g.drawCircle(px, py, 3.6);
        g.endFill();
      }
      if (st.coreCrystal && !st.coreCrystal.broken) {
        const cdx = (st.coreCrystal.x - st.player.x) / range;
        const cdy = (st.coreCrystal.y - st.player.y) / range;
        const cdist = Math.hypot(cdx, cdy);
        if (cdist < 2.2) {
          const clamped = cdist > 0.92 ? 0.92 / cdist : 1;
          const cx = rx + cdx * clamped * (rad - 5);
          const cy = ry + cdy * clamped * (rad - 5);
          const pulse = 0.72 + Math.sin((st.elapsed || 0) * 5.5) * 0.28;
          g.beginFill(0xfacc15, pulse);
          g.drawPolygon([cx, cy - 4, cx + 3.5, cy, cx, cy + 4, cx - 3.5, cy]);
          g.endFill();
        }
      }
      g.lineStyle(1.5, 0xfbbf24, 0.7);
      for (let i = 0; i < 4; i++) {
        const a = i * (Math.PI * 0.5);
        g.moveTo(rx + Math.cos(a) * (rad - 3), ry + Math.sin(a) * (rad - 3));
        g.lineTo(rx + Math.cos(a) * (rad + 1), ry + Math.sin(a) * (rad + 1));
      }

      // Rotating radar sweep
      const sweepA = (st.elapsed * 2.1) % (Math.PI * 2);
      g.lineStyle(0);
      g.beginFill(0x10b981, 0.12);
      g.moveTo(rx, ry);
      g.arc(rx, ry, rad - 2, sweepA - 0.55, sweepA);
      g.lineTo(rx, ry);
      g.endFill();
      g.lineStyle(1.3, 0x34d399, 0.55);
      g.moveTo(rx, ry);
      g.lineTo(rx + Math.cos(sweepA) * (rad - 2), ry + Math.sin(sweepA) * (rad - 2));
      g.lineStyle(0);

      const maxR2 = (rad - 5) * (rad - 5);

      // Gold & Amber veins
      if (st.veins) {
        for (let i = 0; i < st.veins.length; i++) {
          const v = st.veins[i];
          if (v.collected) continue;
          const dx = (v.x - p.x) * scale;
          const dy = (v.y - p.y) * scale;
          if (dx * dx + dy * dy > maxR2) continue;
          g.beginFill(v.type === 'amber' ? 0xf97316 : 0xfacc15, 0.85);
          g.drawCircle(rx + dx, ry + dy, 1.8);
          g.endFill();
        }
      }

      // Monster burrows
      if (st.burrows) {
        for (let i = 0; i < st.burrows.length; i++) {
          const b = st.burrows[i];
          if (b.alive === false || b.destroyed) continue;
          const dx = (b.x - p.x) * scale;
          const dy = (b.y - p.y) * scale;
          if (dx * dx + dy * dy > maxR2) continue;
          g.beginFill(0xa855f7, b.sealed ? 0.65 : 0.95);
          g.drawCircle(rx + dx, ry + dy, b.sealed ? 2.4 : 3.0);
          g.endFill();
        }
      }

      // Treasure chests
      if (st.chests) {
        for (let i = 0; i < st.chests.length; i++) {
          const ch = st.chests[i];
          if (ch.opened) continue;
          const dx = (ch.x - p.x) * scale;
          const dy = (ch.y - p.y) * scale;
          if (dx * dx + dy * dy > maxR2) continue;
          g.beginFill(0xfef08a, 0.95);
          g.drawRect(rx + dx - 2.2, ry + dy - 2.2, 4.4, 4.4);
          g.endFill();
        }
      }

      // Buried rare relics (pulsing cyan diamonds)
      if (st.artifactCoords) {
        const pulse = 0.65 + 0.35 * Math.sin(st.elapsed * 5.5);
        for (let i = 0; i < st.artifactCoords.length; i++) {
          const ac = st.artifactCoords[i];
          if (ac.collected) continue;
          const ax = ac.c * TILE + TILE * 0.5;
          const ay = ac.r * TILE + TILE * 0.5;
          const dx = (ax - p.x) * scale;
          const dy = (ay - p.y) * scale;
          if (dx * dx + dy * dy > maxR2) continue;
          const bx = rx + dx, by = ry + dy;
          const sz = 3.2 + pulse * 1.1;
          g.beginFill(0x22d3ee, 0.95);
          g.drawPolygon([bx, by - sz, bx + sz, by, bx, by + sz, bx - sz, by]);
          g.endFill();
        }
      }

      // Enemies (subtle dots) & Boss (clamped pulsing beacon)
      if (st.enemies) {
        for (let i = 0; i < st.enemies.length; i++) {
          const e = st.enemies[i];
          const dx = (e.x - p.x) * scale;
          const dy = (e.y - p.y) * scale;
          const d2 = dx * dx + dy * dy;
          if (e.boss || e.isBoss) {
            const dist = Math.sqrt(d2) || 1;
            const clamp = dist > (rad - 4) ? (rad - 4) / dist : 1;
            const bx = rx + dx * clamp;
            const by = ry + dy * clamp;
            const bp = 0.6 + 0.4 * Math.sin(st.elapsed * 8);
            g.lineStyle(1.4, 0xfef08a, 0.9);
            g.beginFill(0xef4444, 0.95);
            g.drawCircle(bx, by, 3.6 + bp * 1.4);
            g.endFill();
            g.lineStyle(0);
          } else if (d2 <= maxR2) {
            g.beginFill(0xef4444, 0.55);
            g.drawCircle(rx + dx, ry + dy, 1.4);
            g.endFill();
          }
        }
      }

      // Extraction Pod (emerald beacon, clamped to rim when far)
      if (st.extraction) {
        const dx = (st.extraction.x - p.x) * scale;
        const dy = (st.extraction.y - p.y) * scale;
        const dist = Math.hypot(dx, dy) || 1;
        const clamp = dist > (rad - 4) ? (rad - 4) / dist : 1;
        const ex = rx + dx * clamp;
        const ey = ry + dy * clamp;
        const ep = 0.6 + 0.4 * Math.sin(st.elapsed * 6.5);
        g.lineStyle(1.4, 0xd1fae5, 0.95);
        g.beginFill(0x10b981, 0.95);
        g.drawCircle(ex, ey, 3.2 + ep * 1.2);
        g.endFill();
        g.lineStyle(0);
      }

      // Player heading arrow at center
      const pa = p.angle || 0;
      g.beginFill(0xfbbf24, 1);
      g.lineStyle(1, 0x0c0a09, 0.9);
      g.drawPolygon([
        rx + Math.cos(pa) * 5.2, ry + Math.sin(pa) * 5.2,
        rx + Math.cos(pa + 2.35) * 4.2, ry + Math.sin(pa + 2.35) * 4.2,
        rx + Math.cos(pa - 2.35) * 4.2, ry + Math.sin(pa - 2.35) * 4.2
      ]);
      g.endFill();
      g.lineStyle(0);
    }
  };

  window.MinePixiEngine = MinePixiEngine;
})();
