/* AR AROMA — реалистичные 3D-флаконы (Three.js).
   Шесть разных флаконов под объёмы 10, 20, 30, 50, 100 и 250 мл собираются кодом:
   толстое стекло с преломлением, жидкость цвета аромата, металлическое кольцо, распылитель, крышка, этикетка.
   Один WebGL-холст переезжает между местами на странице (первый экран, разборка, карточка аромата),
   поэтому телефон не тормозит. Картинки для каталога рисуются тем же кодом один раз при загрузке. */
window.AR3D = (function () {
  const T = window.THREE;
  if (!T) return null;
  const supportsGL = (() => {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
    catch (e) { return false; }
  })();
  if (!supportsGL) return null;

  // ---------- размеры флаконов (см) ----------
  // type: tube — тонкий дорожный, round — круглый «камушек», box — прямоугольный с толстым дном, flask — большой графин
  const SPEC = {
    10:  { type: 'tube',  r: 0.85, h: 7.4, base: 0.45, cap: { type: 'cyl', r: 0.92, h: 2.5, mat: 'gold' } },
    20:  { type: 'round', r: 1.8,  h: 4.8, base: 0.6, neck: 0.7, cap: { type: 'dome', r: 1.05, h: 1.9, mat: 'gold' } },
    30:  { type: 'box',   w: 3.5,  h: 4.8, d: 2.1, base: 0.65, rad: 0.5, cap: { type: 'cyl', r: 1.0, h: 2.1, mat: 'black' } },
    50:  { type: 'box',   w: 4.3,  h: 6.0, d: 2.6, base: 0.9, rad: 0.42, cap: { type: 'box', w: 2.4, h: 2.4, d: 2.0, mat: 'black' } },
    100: { type: 'box',   w: 5.3,  h: 7.8, d: 3.3, base: 1.15, rad: 0.48, cap: { type: 'box', w: 3.1, h: 3.0, d: 2.6, mat: 'black' } },
    250: { type: 'flask', r: 3.55, h: 10.8, base: 1.2, neck: 1.0, cap: { type: 'cyl', r: 1.6, h: 3.3, mat: 'gold' } }
  };
  const COLLAR_H = 0.42, STEM_H = 0.3, ACT_H = 0.8;

  // ---------- профили круглых флаконов ----------
  function profile(s) {
    const pts = [];
    const push = (x, y) => pts.push(new T.Vector2(Math.max(0, x), y));
    if (s.type === 'tube') {
      const r = s.r, h = s.h, rb = 0.3, neck = 0.5;
      push(0, 0);
      for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI / 2; push(r - rb + Math.cos(a) * rb, rb + Math.sin(a) * rb); }
      push(r, h - 0.55);
      for (let i = 1; i <= 8; i++) { const t = i / 8; push(neck + (r - neck) * Math.cos(t * Math.PI / 2), h - 0.55 + 0.55 * Math.sin(t * Math.PI / 2)); }
      push(0, h);
    } else if (s.type === 'round') {
      const r = s.r, h = s.h, rb = 0.6, sh = 1.5, neck = s.neck;
      push(0, 0);
      for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI / 2; push(r - rb + Math.cos(a) * rb, rb + Math.sin(a) * rb); }
      push(r, h - sh);
      for (let i = 1; i <= 14; i++) { const t = i / 14; push(neck + (r - neck) * Math.cos(t * Math.PI / 2), h - sh + sh * Math.sin(t * Math.PI / 2)); }
      push(0, h);
    } else { // flask
      const r = s.r, h = s.h, neck = s.neck;
      push(0, 0);
      for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI / 2; push(r * 0.86 - 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5); }
      for (let i = 1; i <= 24; i++) {
        const t = i / 24, y = 0.5 + t * (h * 0.66 - 0.5);
        push(r * (0.86 + 0.14 * Math.sin(t * Math.PI * 0.85)), y);
      }
      const y0 = h * 0.66, rx = r * (0.86 + 0.14 * Math.sin(Math.PI * 0.85));
      for (let i = 1; i <= 18; i++) {
        const t = i / 18, e = 1 - Math.pow(1 - t, 2.2);
        push(neck + (rx - neck) * (1 - e), y0 + (h - 0.35 - y0) * Math.sin(t * Math.PI / 2));
      }
      push(neck, h); push(0, h);
    }
    return pts;
  }
  function radiusAt(pts, y) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if ((a.y <= y && b.y >= y) && b.y !== a.y) { const t = (y - a.y) / (b.y - a.y); return a.x + (b.x - a.x) * t; }
    }
    return 0;
  }
  function liquidProfile(pts, base, top, wall) {
    const out = [new T.Vector2(0, base)];
    const n = 28;
    for (let i = 0; i <= n; i++) {
      const y = base + (top - base) * (i / n);
      let r = radiusAt(pts, y) - wall;
      if (i === 0) r *= 0.92;
      out.push(new T.Vector2(Math.max(0.05, r), y));
    }
    out.push(new T.Vector2(0, top));
    return out;
  }

  // ---------- текстуры ----------
  function hexToRgb(hex) { if (!/^#[0-9a-f]{6}$/i.test(hex)) hex = '#c7741a'; const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  const dark0 = (bg) => parseInt(bg.slice(1, 3), 16) < 90;
  function paintBackdrop(ctx, size, color, bg) {
    const [r, g, b] = hexToRgb(color);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, size, size);
    let gr = ctx.createRadialGradient(size * 0.5, size * 0.46, 0, size * 0.5, size * 0.46, size * 0.42);
    gr.addColorStop(0, `rgba(${r},${g},${b},${dark0(bg) ? 0.5 : 0.62})`);
    gr.addColorStop(0.55, `rgba(${r},${g},${b},0.22)`);
    gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, size, size);
    gr = ctx.createRadialGradient(size * 0.72, size * 0.24, 0, size * 0.72, size * 0.24, size * 0.3);
    gr.addColorStop(0, dark0(bg) ? 'rgba(200,110,145,0.2)' : 'rgba(244,190,206,0.45)'); gr.addColorStop(1, 'rgba(244,190,206,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, size, size);
    gr = ctx.createRadialGradient(size * 0.36, size * 0.32, 0, size * 0.36, size * 0.32, size * 0.2);
    gr.addColorStop(0, dark0(bg) ? 'rgba(255,220,235,0.12)' : 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, size, size);
    // крупные буквы за флаконом: в стекле они красиво преломляются
    ctx.save();
    ctx.font = `600 ${size * 0.34}px "Playfair Display", Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const dark = parseInt(bg.slice(1, 3), 16) < 90;
    ctx.fillStyle = dark ? `rgba(${Math.min(255, r + 90)},${Math.min(255, g + 70)},${Math.min(255, b + 70)},0.14)` : `rgba(${Math.round(r * 0.5)},${Math.round(g * 0.5)},${Math.round(b * 0.5)},0.16)`;
    ctx.fillText('AR', size * 0.5, size * 0.47);
    ctx.restore();
  }
  function shadowTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(70,35,45,0.34)'); g.addColorStop(0.45, 'rgba(70,35,45,0.12)'); g.addColorStop(1, 'rgba(70,35,45,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function labelTexture(perfume, vol, wide) {
    const W = wide ? 512 : 256, H = wide ? 300 : 420;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(44,26,34,0.9)';
    const rr = 18; x.beginPath(); x.moveTo(rr, 0); x.arcTo(W, 0, W, H, rr); x.arcTo(W, H, 0, H, rr); x.arcTo(0, H, 0, 0, rr); x.arcTo(0, 0, W, 0, rr); x.fill();
    x.strokeStyle = 'rgba(224,184,114,0.85)'; x.lineWidth = 3; x.strokeRect(12, 12, W - 24, H - 24);
    x.fillStyle = '#e0b872'; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (wide) {
      x.font = '500 30px Manrope, Arial, sans-serif'; x.fillText('A R   A R O M A', W / 2, 58);
      let fs = 64; const name = perfume ? perfume.name : 'AR AROMA';
      x.font = `600 ${fs}px "Playfair Display", Georgia, serif`;
      while (x.measureText(name).width > W - 70 && fs > 26) { fs -= 2; x.font = `600 ${fs}px "Playfair Display", Georgia, serif`; }
      x.fillStyle = '#fbf3e4'; x.fillText(name, W / 2, H / 2 + 4);
      x.fillStyle = '#e0b872'; x.font = '500 30px Manrope, Arial, sans-serif'; x.fillText(`${vol} ML`, W / 2, H - 56);
    } else {
      x.font = '600 120px "Playfair Display", Georgia, serif'; x.fillText('AR', W / 2, H * 0.38);
      x.font = '500 40px Manrope, Arial, sans-serif'; x.fillStyle = '#fbf3e4'; x.fillText(`${vol} ML`, W / 2, H * 0.72);
    }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }

  // ---------- студия: сцена, свет, фон ----------
  function Studio(renderer, bg) {
    const scene = new T.Scene();
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new T.RoomEnvironment(), 0.035).texture;
    scene.environmentIntensity = 1.0;
    const camera = new T.PerspectiveCamera(28, 1, 0.1, 200);
    const key = new T.DirectionalLight(0xffffff, 1.6); key.position.set(4, 9, 7); scene.add(key);
    const rim = new T.DirectionalLight(0xfff1dc, 1.2); rim.position.set(-6, 4, -5); scene.add(rim);
    scene.add(new T.AmbientLight(0xffffff, 0.25));

    const bgCanvas = document.createElement('canvas'); bgCanvas.width = bgCanvas.height = 512;
    const bgCtx = bgCanvas.getContext('2d');
    const bgTex = new T.CanvasTexture(bgCanvas); bgTex.colorSpace = T.SRGBColorSpace;
    const backdrop = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: bgTex, toneMapped: false, depthWrite: false }));
    backdrop.renderOrder = -10; scene.add(backdrop);
    const shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, toneMapped: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.01; scene.add(shadow);

    const mats = {
      gold: new T.MeshPhysicalMaterial({ color: 0xd6b06a, metalness: 1, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.1 }),
      silver: new T.MeshPhysicalMaterial({ color: 0xdcdcdc, metalness: 1, roughness: 0.18 }),
      black: new T.MeshPhysicalMaterial({ color: 0x141110, metalness: 0.1, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 }),
      tube: new T.MeshStandardMaterial({ color: 0xd8d4cc, roughness: 0.35 })
    };
    const liquidCache = {};
    function liquidMat(color, thickness) {
      const key = color + '|' + thickness.toFixed(2);
      if (!liquidCache[key]) {
        const c = new T.Color(color);
        // прозрачная цветная жидкость: свет проходит сквозь неё и окрашивается
        liquidCache[key] = new T.MeshPhysicalMaterial({ color: c.clone().lerp(new T.Color('#ffffff'), 0.5), roughness: 0.04, metalness: 0,
          transmission: 1, thickness, ior: 1.36, attenuationColor: c, attenuationDistance: Math.max(0.9, thickness * 1.7),
          clearcoat: 0.3, specularIntensity: 1, envMapIntensity: 1 });
      }
      return liquidCache[key];
    }
    // стенки флакона: только блики стекла (складываются со светом), плюс лёгкий зеленоватый оттенок
    const shellMat = new T.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: 0.015, transparent: true, blending: T.AdditiveBlending,
      clearcoat: 1, clearcoatRoughness: 0.01, specularIntensity: 1, envMapIntensity: 1.9, depthWrite: false });
    const shellBack = shellMat.clone(); shellBack.side = T.BackSide; shellBack.envMapIntensity = 0.9;
    const tintMat = new T.MeshBasicMaterial({ color: 0xcfe3dc, transparent: true, opacity: 0.08, depthWrite: false });
    // толстое дно: цельное стекло с преломлением
    function glassMat(thickness) {
      return new T.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.03, transmission: 1, thickness, ior: 1.5,
        clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, envMapIntensity: 1.3,
        attenuationColor: new T.Color('#dff2ea'), attenuationDistance: 6, userData: { own: true } });
    }
    // ---------- сборка флакона ----------
    function build(vol, perfume) {
      const s = SPEC[vol] || SPEC[100];
      const color = perfume ? perfume.color : '#c7741a';
      const root = new T.Group();
      const parts = {};
      let glassGeo, liqGeo, frontZ, labelW, labelH, labelY, wide;
      const fillTop = s.base + (s.h - s.base) * (s.type === 'box' ? 0.78 : 0.74);

      if (s.type === 'box') {
        glassGeo = new T.RoundedBoxGeometry(s.w, s.h, s.d, 6, s.rad);
        glassGeo.translate(0, s.h / 2, 0);
        const wall = 0.24, lh = fillTop - s.base;
        liqGeo = new T.RoundedBoxGeometry(s.w - wall * 2, lh, s.d - wall * 2, 4, Math.min(s.rad * 0.7, (s.d - wall * 2) / 2 - 0.01));
        liqGeo.translate(0, s.base + lh / 2, 0);
        frontZ = s.d / 2 + 0.006; labelW = s.w * 0.64; labelH = labelW * 300 / 512; labelY = s.base + (s.h - s.base) * 0.42; wide = true;
      } else {
        const pts = profile(s);
        glassGeo = new T.LatheGeometry(pts, 72);
        liqGeo = new T.LatheGeometry(liquidProfile(pts, s.base, fillTop, s.type === 'tube' ? 0.16 : 0.3), 56);
        if (s.type === 'tube') { labelW = 1.05; labelH = labelW * 420 / 256; labelY = s.h * 0.46; wide = false; }
        else { labelW = s.r * 1.02; labelH = labelW * 300 / 512; labelY = s.type === 'flask' ? s.h * 0.4 : s.h * 0.4; wide = true; }
        frontZ = radiusAt(pts, labelY) + 0.012;
      }
      const thick = s.type === 'box' ? s.d * 0.9 : (s.r || 1) * 1.4;
      const glass = new T.Group();
      const shellB = new T.Mesh(glassGeo, shellBack); shellB.renderOrder = 1;
      const shellF = new T.Mesh(glassGeo, shellMat); shellF.renderOrder = 2;
      const tint = new T.Mesh(glassGeo, tintMat); tint.renderOrder = 1;
      glass.add(shellB, tint, shellF);
      // толстое стеклянное дно
      let baseGeo;
      if (s.type === 'box') { baseGeo = new T.RoundedBoxGeometry(s.w - 0.03, s.base, s.d - 0.03, 4, Math.min(s.rad, s.base / 2 - 0.01)); baseGeo.translate(0, s.base / 2 + 0.01, 0); }
      else {
        const pts = profile(s), bp = [new T.Vector2(0, 0.01)];
        for (let i = 0; i <= 10; i++) { const y = 0.01 + (s.base - 0.02) * (i / 10); bp.push(new T.Vector2(Math.max(0.05, radiusAt(pts, y) - 0.015), y)); }
        bp.push(new T.Vector2(0, s.base - 0.01));
        baseGeo = new T.LatheGeometry(bp, 64);
      }
      glass.add(new T.Mesh(baseGeo, glassMat(s.base * 1.6)));
      const liquid = new T.Mesh(liqGeo, liquidMat(color, thick * 0.8));
      // этикетка (для круглых — слегка изогнутая)
      let labelGeo;
      if (s.type === 'box') labelGeo = new T.PlaneGeometry(labelW, labelH);
      else {
        const R = frontZ, ang = labelW / R;
        labelGeo = new T.CylinderGeometry(R, R, labelH, 24, 1, true, -ang / 2, ang);
      }
      const label = new T.Mesh(labelGeo, new T.MeshBasicMaterial({ map: labelTexture(perfume, vol, wide), transparent: true, toneMapped: false, side: T.FrontSide }));
      if (s.type === 'box') label.position.set(0, labelY, frontZ); else label.position.set(0, labelY, 0);

      const glassGroup = new T.Group(); glassGroup.add(glass, label);
      // кольцо горлышка
      const neckR = s.type === 'box' ? 0.62 : Math.min(0.62, (s.neck || 0.5) + 0.12);
      const collar = new T.Group();
      const ring = new T.Mesh(new T.CylinderGeometry(neckR, neckR, COLLAR_H, 48), mats.gold);
      ring.position.y = s.h + COLLAR_H / 2 - 0.02;
      const lip = new T.Mesh(new T.TorusGeometry(neckR - 0.02, 0.05, 12, 48), mats.gold);
      lip.rotation.x = Math.PI / 2; lip.position.y = s.h + COLLAR_H - 0.02;
      collar.add(ring, lip);
      // распылитель: шток + головка с отверстием
      const pump = new T.Group();
      const stem = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, STEM_H, 16), mats.silver);
      stem.position.y = s.h + COLLAR_H + STEM_H / 2 - 0.02;
      const actR = Math.min(0.46, neckR - 0.08);
      const act = new T.Mesh(new T.CylinderGeometry(actR, actR, ACT_H, 40), s.cap.mat === 'gold' ? mats.silver : mats.gold);
      act.position.y = s.h + COLLAR_H + STEM_H + ACT_H / 2 - 0.02;
      const hole = new T.Mesh(new T.CircleGeometry(0.07, 16), new T.MeshBasicMaterial({ color: 0x111111 }));
      hole.position.set(0, act.position.y + 0.1, actR + 0.002);
      pump.add(stem, act, hole);
      // трубочка до дна
      const tubeLen = s.h + 0.1 - s.base - 0.15;
      const tube = new T.Mesh(new T.CylinderGeometry(0.085, 0.085, tubeLen, 12), mats.tube);
      tube.position.y = s.base + 0.15 + tubeLen / 2;
      const tubeG = new T.Group(); tubeG.add(tube);
      // крышка
      const c = s.cap, capY = s.h + 0.04;
      let capGeo;
      if (c.type === 'box') { capGeo = new T.RoundedBoxGeometry(c.w, c.h, c.d, 5, 0.32); capGeo.translate(0, c.h / 2, 0); }
      else if (c.type === 'dome') {
        const p = [new T.Vector2(0, 0), new T.Vector2(c.r, 0), new T.Vector2(c.r, c.h * 0.55)];
        for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI / 2; p.push(new T.Vector2(c.r * Math.cos(a), c.h * 0.55 + c.h * 0.45 * Math.sin(a))); }
        capGeo = new T.LatheGeometry(p, 56);
      } else {
        const p = [new T.Vector2(0, 0), new T.Vector2(c.r, 0), new T.Vector2(c.r, c.h - 0.12), new T.Vector2(c.r - 0.12, c.h), new T.Vector2(0, c.h)];
        capGeo = new T.LatheGeometry(p, 56);
      }
      const cap = new T.Group();
      const capMesh = new T.Mesh(capGeo, mats[c.mat]); capMesh.position.y = capY; cap.add(capMesh);
      if (c.mat === 'black') { // золотой ободок на чёрной крышке
        const band = c.type === 'box'
          ? new T.Mesh(new T.BoxGeometry(c.w + 0.02, 0.1, c.d + 0.02), mats.gold)
          : new T.Mesh(new T.CylinderGeometry(c.r + 0.01, c.r + 0.01, 0.1, 48), mats.gold);
        band.position.y = capY + 0.22; cap.add(band);
      }
      const liquidG = new T.Group(); liquidG.add(liquid);
      root.add(glassGroup, liquidG, tubeG, collar, pump, cap);
      // порядок деталей = порядок подписей в разборке
      parts.list = [cap, pump, collar, tubeG, liquidG, glassGroup];
      // точки, к которым крепятся номера в разборке (в координатах детали)
      const halfW = s.type === 'box' ? s.w / 2 : (s.r || 1);
      const capHalf = c.type === 'box' ? c.w / 2 : c.r;
      parts.anchors = [
        new T.Vector3(capHalf, capY + c.h * 0.5, 0),
        new T.Vector3(actR, s.h + COLLAR_H + STEM_H + ACT_H / 2, 0),
        new T.Vector3(neckR, s.h + COLLAR_H / 2, 0),
        new T.Vector3(0.1, s.base + tubeLen * 0.5, 0),
        new T.Vector3(halfW * 0.85, (s.base + fillTop) / 2, 0),
        new T.Vector3(-halfW - 0.4, s.h * 0.86, 0)
      ];
      root.userData = { spec: s, vol, height: s.h + c.h + 0.1, width: s.type === 'box' ? s.w : s.r * 2, depth: s.type === 'box' ? s.d : s.r * 2, parts, color };
      return root;
    }

    let bgColor = bg;
    function setBackdrop(color) {
      paintBackdrop(bgCtx, 512, color, bgColor);
      bgTex.needsUpdate = true;
    }
    // кадр: камера по размеру флакона
    function frame(obj, aspect, zoom = 1, lift = 0) {
      const u = obj.userData;
      const vfov = T.MathUtils.degToRad(camera.fov);
      const H = u.height * 1.32, W = Math.max(u.width, u.depth) * 1.7;
      const dH = (H / 2) / Math.tan(vfov / 2);
      const dW = (W / 2) / (Math.tan(vfov / 2) * aspect);
      return { dist: Math.max(dH, dW) * zoom, cy: u.height * 0.5 + lift };
    }
    function place(dist, cy, aspect) {
      camera.aspect = aspect;
      camera.position.set(0, cy + dist * 0.12, dist);
      camera.lookAt(0, cy, 0);
      camera.updateProjectionMatrix();
      const bz = -6, D = dist + 6;
      const vh = 2 * D * Math.tan(T.MathUtils.degToRad(camera.fov) / 2) * 1.25;
      const vw = vh * aspect;
      backdrop.position.set(0, cy, bz); backdrop.scale.set(vw, vh, 1);
      backdrop.lookAt(camera.position);
      const m = Math.max(vw, vh);
      bgTex.repeat.set(vw / m, vh / m); bgTex.offset.set((1 - vw / m) / 2, (1 - vh / m) / 2);
    }
    return { scene, camera, build, setBackdrop, frame, place, shadow, mats, setBg(c) { bgColor = c; }, dispose() { pmrem.dispose(); } };
  }

  function makeRenderer(canvas, opts = {}) {
    const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', ...opts });
    r.outputColorSpace = T.SRGBColorSpace;
    r.toneMapping = T.NeutralToneMapping !== undefined ? T.NeutralToneMapping : T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    return r;
  }

  // ======================= ГЛАВНЫЙ ХОЛСТ =======================
  function create(opts) {
    const canvas = document.createElement('canvas');
    canvas.className = 'gl';
    let renderer;
    try { renderer = makeRenderer(canvas); } catch (e) { return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    let lost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; document.documentElement.classList.add('gl-lost'); }, false);
    canvas.addEventListener('webglcontextrestored', () => { lost = false; document.documentElement.classList.remove('gl-lost'); }, false);
    const st = Studio(renderer, opts.bg || '#f8f1ec');
    const { scene, camera } = st;

    let mode = 'hero', slot = null, visible = false, aspect = 1;
    let current = null, perfume = null, vol = 100;
    let rotY = -0.5, rotVel = 0.35, dragging = false, lastX = 0, autoSpin = 0.32;
    let explode = 0, anaExplode = 0, labelCb = null;
    let cam = { dist: 20, cy: 4 }, camTarget = { dist: 20, cy: 4 };
    const zoomFor = { hero: 1, sheet: 1, anatomy: 1 };

    // ---- лепестки сакуры вокруг флакона ----
    const petalShape = new T.Shape();
    petalShape.moveTo(0, -0.5);
    petalShape.bezierCurveTo(0.42, -0.32, 0.5, 0.18, 0.2, 0.46);
    petalShape.lineTo(0, 0.36); // выемка на кончике, как у настоящего лепестка сакуры
    petalShape.lineTo(-0.2, 0.46);
    petalShape.bezierCurveTo(-0.5, 0.18, -0.42, -0.32, 0, -0.5);
    const petalGeo = new T.ShapeGeometry(petalShape, 10);
    // лёгкий изгиб лепестка
    const pp = petalGeo.attributes.position;
    for (let i = 0; i < pp.count; i++) { const x = pp.getX(i); pp.setZ(i, x * x * 0.5); }
    petalGeo.computeVertexNormals();
    const petalMat = new T.MeshStandardMaterial({ color: 0xf7c6d4, emissive: 0xf2a3bb, emissiveIntensity: 0.18, roughness: 0.65, side: T.DoubleSide });
    const NP = 28;
    const petals = new T.InstancedMesh(petalGeo, petalMat, NP);
    petals.frustumCulled = false;
    const pd = Array.from({ length: NP }, () => ({ a: Math.random() * Math.PI * 2, r: 0.75 + Math.random() * 0.9, sp: 0.55 + Math.random() * 0.6,
      off: Math.random(), rx: Math.random() * 6, ry: Math.random() * 6, s: 0.7 + Math.random() * 0.6, sw: Math.random() * 6 }));
    const pm4 = new T.Matrix4(), pq = new T.Quaternion(), pe = new T.Euler(), pv = new T.Vector3(), ps = new T.Vector3();
    scene.add(petals);
    function updatePetals(t) {
      const u = current.userData, H = u.height, W = Math.max(u.width, u.depth) * 0.5, sz = H * 0.05;
      petals.visible = mode !== 'anatomy';
      pd.forEach((d, i) => {
        const k = ((t * d.sp * 0.09 + d.off) % 1);
        const ang = d.a + t * 0.18 * (i % 2 ? 1 : -1);
        const R = W * 1.25 + d.r * H * 0.28;
        pv.set(Math.cos(ang) * R + Math.sin(t * 0.8 + d.sw) * H * 0.04, H * (1.25 - k * 1.35), Math.sin(ang) * R * 0.7);
        pe.set(d.rx + t * 0.9 * d.sp, d.ry + t * 0.6, Math.sin(t + d.sw) * 0.8);
        pq.setFromEuler(pe);
        const fade = Math.min(1, k * 8, (1 - k) * 6);
        ps.setScalar(sz * d.s * Math.max(0.001, fade));
        pm4.compose(pv, pq, ps); petals.setMatrixAt(i, pm4);
      });
      petals.instanceMatrix.needsUpdate = true;
    }

    const io = new IntersectionObserver((es) => { es.forEach((e) => { if (e.target === slot) visible = e.isIntersecting; }); }, { rootMargin: '80px' });
    const ro = new ResizeObserver(() => resize());

    function resize() {
      if (!slot) return;
      const w = Math.max(1, slot.clientWidth), h = Math.max(1, slot.clientHeight);
      renderer.setSize(w, h, false);
      aspect = w / h;
      retarget(true);
    }
    function layoutExplode() {
      // где окажется каждая деталь при полной разборке (портрет — столбиком, широкий экран — веером)
      const u = current.userData, s = u.spec, wide = aspect > 1.05;
      const H = s.h;
      if (wide) return [
        { y: H * 0.55, x: 0, r: 0.5 },          // крышка
        { y: H * 0.34, x: 0 },                  // распылитель
        { y: H * 0.17, x: 0 },                  // кольцо
        { x: u.width * 0.95 + 0.8, y: 0.4 },    // трубочка
        { x: -(u.width * 1.15 + 0.6), y: 0 },   // жидкость
        { y: 0 }                                // стекло
      ];
      return [
        { y: H * 0.62, r: 0.5 }, { y: H * 0.4 }, { y: H * 0.2 },
        { x: u.width * 0.5 + 0.7, y: 0.2 },
        { y: -(H * 0.86), x: 0 },
        { y: 0 }
      ];
    }
    function retarget(snap) {
      if (!current) return;
      let f;
      if (mode === 'anatomy') {
        const wide = aspect > 1.05, u = current.userData;
        f = st.frame(current, aspect, 1, 0);
        // запас под разобранные детали
        const grow = 1 + explode * (wide ? 0.75 : 0.9);
        const lift = explode * (wide ? u.height * 0.1 : -u.height * 0.12);
        f.dist *= grow; f.cy += lift;
      } else f = st.frame(current, aspect, zoomFor[mode] || 1, 0);
      camTarget = f;
      if (snap) cam = { ...f };
    }

    function setBottle(v, p, animate = true) {
      vol = v; perfume = p || perfume;
      const next = st.build(vol, perfume);
      next.rotation.y = rotY;
      const prev = current;
      current = next;
      scene.add(next);
      st.setBackdrop(perfume ? perfume.color : '#c7741a');
      retarget(!animate || !prev);
      if (prev) {
        if (animate && window.gsap) {
          gsap.to(prev.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.28, ease: 'power2.in', onComplete: () => { scene.remove(prev); disposeObj(prev); } });
          next.scale.setScalar(0.001);
          gsap.to(next.scale, { x: 1, y: 1, z: 1, duration: 0.6, delay: 0.18, ease: 'back.out(1.6)' });
          rotVel += 2.2; // лёгкий разворот при смене
        } else { scene.remove(prev); disposeObj(prev); }
      }
      applyExplode();
    }
    function setPerfume(p) { setBottle(vol, p, true); }
    function disposeObj(o) {
      o.traverse((m) => {
        if (m.geometry) m.geometry.dispose();
        if (m.material && m.material.map) m.material.map.dispose();
        if (m.material && m.material.userData.own) m.material.dispose();
      });
    }
    function applyExplode() {
      if (!current) return;
      const L = layoutExplode(), list = current.userData.parts.list;
      list.forEach((g, i) => {
        const a = Math.min(1, Math.max(0, (explode - i * 0.06) / 0.62));
        const e = a < 0.5 ? 4 * a * a * a : 1 - Math.pow(-2 * a + 2, 3) / 2;
        const t = L[i];
        g.position.set((t.x || 0) * e, (t.y || 0) * e, (t.z || 0) * e);
        g.rotation.y = (t.r || 0) * e;
      });
      st.shadow.material.opacity = 1 - explode * 0.6;
    }

    function mount(el, m) {
      if (slot) io.unobserve(slot), ro.unobserve(slot);
      slot = el; mode = m;
      el.appendChild(canvas);
      el.classList.add('has-gl');
      io.observe(el); ro.observe(el);
      visible = true;
      resize();
      explode = m === 'anatomy' ? anaExplode : 0; applyExplode();
    }
    // прогресс разборки запоминаем всегда, даже если холст сейчас стоит в другом месте
    function setExplode(p) { anaExplode = p; if (mode !== 'anatomy') return; explode = p; applyExplode(); retarget(false); }

    // вращение пальцем
    canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; rotVel = 0; });
    window.addEventListener('pointermove', (e) => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; rotY += dx * 0.012; rotVel = dx * 0.6; });
    window.addEventListener('pointerup', () => { dragging = false; });
    window.addEventListener('pointercancel', () => { dragging = false; });

    const clock = new T.Clock();
    const v3 = new T.Vector3();
    function tick() {
      requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.05);
      if (lost || !visible || !slot || document.hidden || !current) return;
      if (!dragging) {
        rotVel += (autoSpin - rotVel) * Math.min(1, dt * 1.6);
        rotY += rotVel * dt;
      }
      const t = clock.elapsedTime;
      current.rotation.y = mode === 'anatomy' ? -0.55 + Math.sin(t * 0.5) * 0.25 + (rotY % (Math.PI * 2)) * 0 : rotY;
      current.position.y = mode === 'anatomy' ? 0 : Math.sin(t * 1.1) * 0.06;
      cam.dist += (camTarget.dist - cam.dist) * Math.min(1, dt * 4);
      cam.cy += (camTarget.cy - cam.cy) * Math.min(1, dt * 4);
      st.place(cam.dist, cam.cy, aspect);
      updatePetals(t);
      st.shadow.scale.set(current.userData.width * 2.2, current.userData.depth * 2.2 + 1, 1);
      renderer.render(scene, camera);
      if (labelCb && mode === 'anatomy') {
        const w = slot.clientWidth, h = slot.clientHeight;
        current.updateMatrixWorld(true);
        const P = current.userData.parts;
        const out = P.list.map((g, k) => {
          v3.copy(P.anchors[k]); g.localToWorld(v3);
          v3.project(camera);
          return { x: (v3.x * 0.5 + 0.5) * w, y: (-v3.y * 0.5 + 0.5) * h };
        });
        labelCb(out);
      }
    }
    requestAnimationFrame(tick);

    return {
      canvas, mount, setBottle, setPerfume, setExplode,
      setTheme(bg, dark) { st.setBg(bg); st.setBackdrop(perfume ? perfume.color : '#c7741a'); st.shadow.material.color.set(dark ? '#000000' : '#ffffff'); renderer.toneMappingExposure = dark ? 0.95 : 1; },
      onLabels(cb) { labelCb = cb; },
      get vol() { return vol; }, get perfume() { return perfume; }
    };
  }

  // ======================= КАРТИНКИ ДЛЯ КАТАЛОГА =======================
  // Рисуем каждый аромат во флаконе 100 мл отдельным маленьким холстом и отдаём картинку.
  function snapshots(perfumes, onEach, opts = {}) {
    const W = opts.w || 420, H = opts.h || 520;
    const canvas = document.createElement('canvas');
    let r;
    try { r = makeRenderer(canvas, { preserveDrawingBuffer: true }); } catch (e) { return; }
    r.setPixelRatio(1); r.setSize(W, H, false);
    const st = Studio(r, opts.bg || '#fdf9f6');
    let i = 0;
    function step() {
      if (i >= perfumes.length || (opts.alive && !opts.alive())) { st.dispose(); r.dispose(); r.forceContextLoss && r.forceContextLoss(); return; }
      const p = perfumes[i++];
      const obj = st.build(opts.vol || 100, p);
      obj.rotation.y = -0.42;
      st.scene.add(obj);
      st.setBackdrop(p.color);
      const f = st.frame(obj, W / H, 0.92, 0);
      st.place(f.dist, f.cy, W / H);
      st.shadow.scale.set(obj.userData.width * 2.2, obj.userData.depth * 2.2 + 1, 1);
      r.render(st.scene, st.camera);
      let url;
      try { url = canvas.toDataURL('image/webp', 0.86); if (url.indexOf('image/webp') < 0) url = canvas.toDataURL('image/jpeg', 0.88); } catch (e) { url = null; }
      st.scene.remove(obj);
      obj.traverse((m) => { if (m.geometry) m.geometry.dispose(); });
      if (url) onEach(p.id, url);
      (window.requestIdleCallback || ((f) => setTimeout(f, 30)))(step);
    }
    step();
  }

  return { create, snapshots, SPEC };
})();
