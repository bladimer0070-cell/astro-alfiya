import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
// Unlock native 120fps on ProMotion / high-refresh-rate displays (60fps floor)
gsap.ticker.fps(120);
gsap.ticker.lagSmoothing(0);

const THEME = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
const IS_DARK = THEME === 'dark';

/* =========================================================
   0. LUXURY PRELOADER: LEFT-TO-RIGHT FILL -> PARTICLE DISSOLVE
   ========================================================= */
function runParticlePreloader() {
  const preloader = document.getElementById('preloader');
  const pCanvas = document.getElementById('preloader-canvas');
  if (!preloader || !pCanvas) return;

  const ctx = pCanvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let W = window.innerWidth;
  let H = window.innerHeight;
  pCanvas.width = W * dpr;
  pCanvas.height = H * dpr;
  ctx.scale(dpr, dpr);

  const word = 'АЛЬФИЯ';
  const fontSize = Math.min(Math.max(W * 0.085, 48), 108);
  const fillColor = IS_DARK ? '#f5efe4' : '#6e1423';
  const ghostColor = IS_DARK ? 'rgba(212, 183, 136, 0.22)' : 'rgba(110, 20, 35, 0.16)';
  const particleRGB = IS_DARK ? '224, 200, 158' : '110, 20, 35';

  const startDrawing = () => {
    // Measure & pre-sample word pixels on an offscreen canvas for crisp particle burst
    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const octx = off.getContext('2d');
    octx.font = `500 ${fontSize}px "Playfair Display", Georgia, serif`;
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillStyle = '#000';
    octx.fillText(word, W / 2, H / 2);

    const textWidth = octx.measureText(word).width;
    const textLeft = (W - textWidth) / 2 - 12;
    const textRight = (W + textWidth) / 2 + 12;

    const imgData = octx.getImageData(0, 0, W, H).data;
    const particles = [];
    const step = W < 640 ? 3 : 4;

    const minY = Math.max(0, Math.floor(H / 2 - fontSize));
    const maxY = Math.min(H, Math.ceil(H / 2 + fontSize));
    const minX = Math.max(0, Math.floor(textLeft));
    const maxX = Math.min(W, Math.ceil(textRight));

    for (let y = minY; y < maxY; y += step) {
      for (let x = minX; x < maxX; x += step) {
        if (imgData[(y * W + x) * 4 + 3] > 110) {
          const normX = (x - textLeft) / Math.max(1, textRight - textLeft);
          particles.push({
            x,
            y,
            vx: 0.4 + Math.random() * 2.2 + normX * 1.4,
            vy: (Math.random() - 0.62) * 2.4,
            size: 1.0 + Math.random() * 1.5,
            alpha: 0.85 + Math.random() * 0.15,
            delay: normX * 0.18 + Math.random() * 0.12,
          });
        }
      }
    }

    const fillDuration = 0.82; // seconds to sweep left -> right
    const dissolveDuration = 0.78; // seconds to scatter into particles
    const t0 = performance.now();

    function frame(now) {
      const elapsed = (now - t0) / 1000;
      ctx.clearRect(0, 0, W, H);

      if (elapsed < fillDuration) {
        // Phase 1: Left-to-right liquid color fill
        const p = Math.min(1, elapsed / fillDuration);
        const eased = 1 - Math.pow(1 - p, 3);
        const clipX = textLeft + (textRight - textLeft) * eased;

        ctx.font = `400 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Faint ghost word
        ctx.fillStyle = ghostColor;
        ctx.fillText(word, W / 2, H / 2);

        // Filled portion clipped left-to-right
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, clipX, H);
        ctx.clip();
        ctx.fillStyle = fillColor;
        ctx.fillText(word, W / 2, H / 2);
        ctx.restore();

        requestAnimationFrame(frame);
      } else {
        // Phase 2: Dissolve smoothly into floating stardust particles
        const dTime = elapsed - fillDuration;
        const dp = Math.min(1, dTime / dissolveDuration);

        for (let i = 0; i < particles.length; i++) {
          const pt = particles[i];
          const local = Math.max(0, (dTime - pt.delay) / (dissolveDuration - 0.12));
          if (local <= 0) {
            ctx.fillStyle = `rgba(${particleRGB}, ${pt.alpha})`;
            ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
          } else if (local < 1) {
            const easeOut = 1 - Math.pow(1 - local, 2);
            const px = pt.x + pt.vx * easeOut * 48;
            const py = pt.y + pt.vy * easeOut * 42 - easeOut * 14;
            const a = pt.alpha * (1 - local);
            ctx.fillStyle = `rgba(${particleRGB}, ${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(px, py, pt.size * (1 - local * 0.45), 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (dp > 0.35 && !preloader.classList.contains('done')) {
          preloader.classList.add('done');
        }
        if (dp < 1.15) {
          requestAnimationFrame(frame);
        } else {
          preloader.remove();
        }
      }
    }

    requestAnimationFrame(frame);
  };

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(startDrawing);
  } else {
    startDrawing();
  }
}
runParticlePreloader();

/* =========================================================
   1. RENDERER, CAMERA & STUDIO HDRI ENVIRONMENT
   ========================================================= */
const canvas = document.getElementById('astro-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
  stencil: false,
});
// Cap DPR at 1.5 for rock-solid 60-120fps on Retina & mobile with crisp edges
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = IS_DARK ? 1.45 : 1.28;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(IS_DARK ? 0x091b3a : 0xf8f5ef, 13.5, 25.0);

const camera = new THREE.PerspectiveCamera(
  38,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 0, 14);

// High-contrast studio HDRI lightbox for liquid-chrome / platinum reflections
function createStudioEnvironment() {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(IS_DARK ? 0x0d2654 : 0xe4ddd0);

  // Main overhead studio softbox
  const topBox = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 12),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  topBox.position.set(0, 10, 3);
  topBox.rotation.x = Math.PI / 2;
  envScene.add(topBox);

  // Crisp left cool-platinum strip
  const leftStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 18),
    new THREE.MeshBasicMaterial({ color: IS_DARK ? 0xdbe9ff : 0xeef5ff, side: THREE.DoubleSide })
  );
  leftStrip.position.set(-11, 2, 5);
  leftStrip.rotation.y = Math.PI / 2.3;
  envScene.add(leftStrip);

  // Warm champagne-white right strip
  const rightStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff8ec, side: THREE.DoubleSide })
  );
  rightStrip.position.set(11, 1, 6);
  rightStrip.rotation.y = -Math.PI / 2.3;
  envScene.add(rightStrip);

  // Deep navy negative-fill panels so liquid platinum has dramatic dark contrast bands
  const negFill1 = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 14),
    new THREE.MeshBasicMaterial({ color: 0x060a14, side: THREE.DoubleSide })
  );
  negFill1.position.set(-4, -9, -2);
  negFill1.rotation.x = -Math.PI / 3;
  envScene.add(negFill1);

  const negFill2 = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 12),
    new THREE.MeshBasicMaterial({ color: 0x0a1120, side: THREE.DoubleSide })
  );
  negFill2.position.set(4, 0, -11);
  envScene.add(negFill2);

  // Clean wide softbox panels (no ring torus, so reflections stay silky and fluid!)
  const frontSoft = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 14),
    new THREE.MeshBasicMaterial({ color: 0xf4f7fc, side: THREE.DoubleSide })
  );
  frontSoft.position.set(0, 4, 14);
  frontSoft.rotation.x = 0.25;
  envScene.add(frontSoft);

  const tex = pmrem.fromScene(envScene, 0.045).texture;
  pmrem.dispose();
  return tex;
}

scene.environment = createStudioEnvironment();

const keyLight = new THREE.DirectionalLight(0xffffff, IS_DARK ? 3.2 : 2.6);
keyLight.position.set(7, 9, 12);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xc2dcff, IS_DARK ? 2.8 : 2.0);
rimLight.position.set(-9, -4, 7);
scene.add(rimLight);

const warmFill = new THREE.PointLight(0xfff1dc, IS_DARK ? 1.5 : 1.7, 38);
warmFill.position.set(3, -8, 9);
scene.add(warmFill);

/* =========================================================
   2. REAL BRUSHED JEWELRY METAL (NO PLASTIC CLEARCOAT!)
      - clearcoat: 0 eliminates the white plastic/toy highlight
      - procedural brushed-metal roughness/bump map gives real gold-earring luster
      - Fire signs (Aries 0, Leo 4, Sagittarius 8) in luxury brushed Bordeaux metal!
   ========================================================= */
function createBrushedMetalTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Fine horizontal satin-brushed grain like luxury gold earrings / watches
  for (let y = 0; y < size; y++) {
    const shade = 112 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

const brushedTex = createBrushedMetalTexture();
// Classical 4-element zodiac palette per Alfiya:
const FIRE_SIGNS = new Set([0, 4, 8]);     // Овен, Лев, Стрелец -> Bordeaux red metal + gold rim
const WATER_SIGNS = new Set([3, 7, 11]);   // Рак, Скорпион, Рыбы -> Luminous metallic sky-blue
const EARTH_SIGNS = new Set([1, 5, 9]);    // Телец, Дева, Козерог -> Champagne brushed gold
const AIR_SIGNS = new Set([2, 6, 10]);     // Близнецы, Весы, Водолей -> Brushed silver

let currentStylePreset = 3; // Locked to Alfiya's choice: #3 (Faceted Jewelry)
let includeSilver = true;

function getMaterialParams(signIndex, preset, withSilver) {
  const isFire = FIRE_SIGNS.has(signIndex);
  const isWater = WATER_SIGNS.has(signIndex);
  const isAir = AIR_SIGNS.has(signIndex);

  let color = '#c69e57'; // Earth -> Gold
  if (isFire) color = IS_DARK ? '#b53447' : '#85182b';
  else if (isWater) color = IS_DARK ? '#73bdf7' : '#56a3e8';
  else if (isAir) color = IS_DARK ? '#e5ebf5' : '#c2cad8';
  else if (IS_DARK) color = '#dfc18e';

  const flatShading = preset === 3;
  const roughness = preset === 1 ? 0.2 : preset === 3 ? 0.3 : (isFire || isWater) ? 0.28 : 0.24;
  return { color, flatShading, roughness, isFire, isWater, isAir };
}

function makeSignMaterial(signIndex, preset = currentStylePreset, withSilver = includeSilver) {
  const { color, flatShading, roughness, isFire } = getMaterialParams(signIndex, preset, withSilver);
  const isFocal = signIndex <= 4;
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    metalness: 0.95,
    roughness,
    roughnessMap: brushedTex,
    bumpMap: brushedTex,
    bumpScale: preset === 3 ? 0.018 : 0.012,
    flatShading,
    envMapIntensity: isFire ? 2.15 : 2.3,
    transparent: !isFocal,
    opacity: 1,
  });
}

const platinumRingMat = new THREE.MeshStandardMaterial({
  color: new THREE.Color('#c8a35f'),
  metalness: 0.95,
  roughness: 0.24,
  roughnessMap: brushedTex,
  envMapIntensity: 2.1,
  transparent: true,
  opacity: 0,
});

const accentRingMat = new THREE.MeshStandardMaterial({
  color: new THREE.Color(IS_DARK ? '#dfc18e' : '#7a1728'),
  metalness: 0.92,
  roughness: 0.28,
  roughnessMap: brushedTex,
  envMapIntensity: 2.0,
  transparent: true,
  opacity: 0,
});

/* =========================================================
   3. CALLIGRAPHIC 3D ZODIAC SCULPTURES (SMOOTH EXTRUDED SVG)
      Clean, thick, sculpted editorial glyphs with plush rounded bevels!
   ========================================================= */
const svgLoader = new SVGLoader();

// Each zodiac sign crafted as clean calligraphic vector paths (100x100 viewBox)
// Using thick, graceful strokes converted via SVGLoader.pointsToStroke / filled shapes
const ZODIAC_SVGS = [
  // 0: ♈ ARIES — sculptural twin horns & tapered pillar
  `<svg viewBox="0 0 100 100"><path d="M18 36 C16 18 34 12 44 24 C49 30 50 42 50 86 M82 36 C84 18 66 12 56 24 C51 30 50 42 50 56" fill="none" stroke="#000" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  // 1: ♉ TAURUS — full orb + crescent crown
  `<svg viewBox="0 0 100 100"><path d="M22 18 C28 38 72 38 78 18" fill="none" stroke="#000" stroke-width="11" stroke-linecap="round"/><circle cx="50" cy="60" r="24" fill="none" stroke="#000" stroke-width="11"/></svg>`,

  // 2: ♊ GEMINI — classical twin arches & columns
  `<svg viewBox="0 0 100 100"><path d="M18 20 C36 28 64 28 82 20 M18 80 C36 72 64 72 82 80 M37 25 L37 75 M63 25 L63 75" fill="none" stroke="#000" stroke-width="10.5" stroke-linecap="round"/></svg>`,

  // 3: ♋ CANCER — yin-yang celestial arcs
  `<svg viewBox="0 0 100 100"><circle cx="29" cy="36" r="12" fill="none" stroke="#000" stroke-width="10"/><path d="M29 24 C50 22 68 30 82 44" fill="none" stroke="#000" stroke-width="10" stroke-linecap="round"/><circle cx="71" cy="64" r="12" fill="none" stroke="#000" stroke-width="10"/><path d="M71 76 C50 78 32 70 18 56" fill="none" stroke="#000" stroke-width="10" stroke-linecap="round"/></svg>`,

  // 4: ♌ LEO — bold ring + soaring arch & curl
  `<svg viewBox="0 0 100 100"><circle cx="29" cy="62" r="13" fill="none" stroke="#000" stroke-width="10.5"/><path d="M40 54 C36 30 50 16 64 20 C78 24 76 46 66 64 C60 76 70 84 82 76" fill="none" stroke="#000" stroke-width="10.5" stroke-linecap="round"/></svg>`,

  // 5: ♍ VIRGO — triple classical arches + crossed loop
  `<svg viewBox="0 0 100 100"><path d="M16 26 L23 26 L23 76 M23 36 C28 22 44 22 44 38 L44 76 M44 36 C50 22 65 22 65 38 L65 72 C65 80 74 84 82 78 M65 44 C78 36 84 48 76 62 C68 74 56 80 48 86" fill="none" stroke="#000" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  // 6: ♎ LIBRA — horizon beam + rising dome
  `<svg viewBox="0 0 100 100"><path d="M16 74 L84 74 M16 54 L34 54 C32 32 68 32 66 54 L84 54" fill="none" stroke="#000" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  // 7: ♏ SCORPIO — triple arches + upturned dart
  `<svg viewBox="0 0 100 100"><path d="M16 26 L23 26 L23 74 M23 36 C28 22 44 22 44 38 L44 74 M44 36 C50 22 65 22 65 38 L65 70 C65 80 76 80 84 68 M74 66 L85 66 L83 78" fill="none" stroke="#000" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  // 8: ♐ SAGITTARIUS — bold diagonal arrow + crossbar
  `<svg viewBox="0 0 100 100"><path d="M22 78 L78 22 M52 22 L78 22 L78 48 M28 46 L54 72" fill="none" stroke="#000" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  // 9: ♑ CAPRICORN — sharp V-crest + graceful loop
  `<svg viewBox="0 0 100 100"><path d="M16 26 L26 26 L40 72 L56 26 C68 24 76 36 68 52 C60 66 54 74 66 80 C78 84 86 72 78 62 C70 54 58 62 56 72" fill="none" stroke="#000" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  // 10: ♒ AQUARIUS — twin sculpted calligraphic waves
  `<svg viewBox="0 0 100 100"><path d="M14 40 C22 26 30 26 38 40 C46 54 54 54 62 40 C70 26 78 26 86 40 M14 66 C22 52 30 52 38 66 C46 80 54 80 62 66 C70 52 78 52 86 66" fill="none" stroke="#000" stroke-width="10.5" stroke-linecap="round"/></svg>`,

  // 11: ♓ PISCES — twin crescents + central bridge
  `<svg viewBox="0 0 100 100"><path d="M24 18 C42 36 42 64 24 82 M76 18 C58 36 58 64 76 82 M20 50 L80 50" fill="none" stroke="#000" stroke-width="10.5" stroke-linecap="round"/></svg>`,
];

const goldTrimMat = new THREE.MeshStandardMaterial({
  color: new THREE.Color('#cfa860'),
  metalness: 0.97,
  roughness: 0.2,
  roughnessMap: brushedTex,
  envMapIntensity: 2.35,
  transparent: false,
});

// Convert SVG stroke paths into Alfiya's chosen #3 Faceted Jewelry style + delicate gold rim trim!
function buildCalligraphicSign(index, mat, preset = 3) {
  const group = new THREE.Group();
  const data = svgLoader.parse(ZODIAC_SVGS[index]);
  const isFire = FIRE_SIGNS.has(index);

  const radiusMult = 0.21;
  const radialSegs = 5; // Faceted diamond-cut jewelry profile (#3)
  const zScale = 1.5;

  data.paths.forEach((path) => {
    const strokeStyle = path.userData.style;
    const strokeWidth = parseFloat(strokeStyle.strokeWidth) || 10;

    path.subPaths.forEach((subPath) => {
      const pts = subPath.getSpacedPoints(36);
      if (pts.length < 2) return;

      const pts3D = pts.map((p) => new THREE.Vector3(p.x - 50, -(p.y - 50), 0));
      const isClosed =
        pts[0].distanceTo(pts[pts.length - 1]) < 1.2 && pts.length > 10;

      const baseR = strokeWidth * radiusMult;
      const curve = new THREE.CatmullRomCurve3(pts3D, isClosed, 'centripetal', 0.5);
      const tubularSegs = Math.min(28, Math.max(20, Math.floor(pts.length * 0.65)));
      const tubeGeo = new THREE.TubeGeometry(curve, tubularSegs, baseR, radialSegs, isClosed);

      const posAttr = tubeGeo.attributes.position;
      for (let k = 0; k < posAttr.count; k++) {
        posAttr.setZ(k, posAttr.getZ(k) * zScale);
      }
      tubeGeo.computeVertexNormals();
      group.add(new THREE.Mesh(tubeGeo, mat));

      // Subtle gold rim accent on the Bordeaux fire signs (from #4 that Alfiya loved!)
      if (isFire) {
        const rimGeo = new THREE.TubeGeometry(curve, tubularSegs, baseR * 0.42, 5, isClosed);
        const rimMesh = new THREE.Mesh(rimGeo, goldTrimMat);
        rimMesh.position.z = baseR * zScale * 0.82;
        group.add(rimMesh);
      }

      if (!isClosed) {
        const capGeo = new THREE.OctahedronGeometry(baseR * 1.02, 0);
        capGeo.scale(1, 1, zScale);

        const capStart = new THREE.Mesh(capGeo, isFire ? goldTrimMat : mat);
        capStart.position.copy(pts3D[0]);
        const capEnd = new THREE.Mesh(capGeo, isFire ? goldTrimMat : mat);
        capEnd.position.copy(pts3D[pts3D.length - 1]);
        group.add(capStart, capEnd);
      }
    });
  });

  const scaleFactor = 0.022;
  group.scale.setScalar(scaleFactor);

  const wrapper = new THREE.Group();
  wrapper.add(group);

  const box = new THREE.Box3().setFromObject(wrapper);
  const center = box.getCenter(new THREE.Vector3());
  group.position.sub(center);

  return wrapper;
}

/* =========================================================
   4. CREATE 12 LARGE SCULPTURAL 3D ZODIAC SIGNS
   ========================================================= */
const signsContainer = new THREE.Group();
scene.add(signsContainer);

// Clean, uncluttered Hero: focal sculptures strictly on the right half; ambient signs far on outer edges!
const HERO_POSITIONS = [
  [ 3.1,  2.15,  1.2],   // 0 Aries (focal upper-right)
  [ 6.1,  0.45,  0.6],   // 1 Taurus (focal far-right)
  [ 2.8, -2.25,  1.4],   // 2 Gemini (focal lower-right)
  [ 5.7, -2.45, -0.6],   // 3 Cancer (lower far-right)
  [ 4.4, -0.15,  1.8],   // 4 Leo (centerpiece right)
  [-8.2,  2.8,  -4.2],   // 5 Virgo (whisper-soft outer left edge)
  [ 2.2,  3.5,  -4.6],   // 6 Libra (soft high-right depth)
  [-7.9, -2.9,  -4.0],   // 7 Scorpio (whisper-soft outer bottom-left)
  [ 7.6,  2.6,  -2.8],   // 8 Sagittarius (far upper-right)
  [ 1.6, -3.7,  -4.8],   // 9 Capricorn (soft deep bottom-right)
  [ 7.8, -1.8,  -3.4],   // 10 Aquarius (far lower-right)
  [-8.5,  0.1,  -5.5],   // 11 Pisces (whisper-soft far left edge)
];

// Page 2 (About): ALL 3D sculptures clear the center & portrait completely -> frame only extreme outer margins!
const ABOUT_POSITIONS = [
  [-7.6, -2.1,   0.4],
  [-7.2,  2.4,  -1.4],
  [-8.1,  0.2,  -1.2],
  [ 7.5, -2.4,  -1.2],
  [ 7.4,  2.3,  -0.8],
  [ 7.9,  0.4,  -2.2],
  [-7.8,  3.1,  -2.6],
  [ 7.8, -3.0,  -2.4],
  [-8.4, -1.1,  -2.4],
  [ 7.2, -3.4,  -3.2],
  [ 8.2,  1.6,  -2.8],
  [-7.9,  1.4,  -3.4],
];

// Page 6 (Finale): All 12 opaque 3D sculptures frame the centered CTA cleanly with wide breathing room!
const FINAL_POSITIONS = [
  [-6.2,  2.2,   1.2],
  [ 6.2,  2.1,   1.3],
  [-6.7, -0.2,   0.7],
  [ 6.6, -0.3,   0.8],
  [-5.9, -2.4,   1.4],
  [ 6.0, -2.3,   1.5],
  [-4.9,  3.15, -1.0],
  [ 5.0,  3.1,  -1.1],
  [-5.4, -3.2,  -0.9],
  [ 5.3, -3.15, -1.0],
  [-7.6,  1.1,  -1.8],
  [ 7.6,  1.0,  -1.8],
];

const ASSEMBLE_RADIUS = 2.92;
const zodiacObjects = [];

for (let i = 0; i < 12; i++) {
  const mat = makeSignMaterial(i);
  const mesh = buildCalligraphicSign(i, mat);

  const angle = ((i + 0.5) / 12) * Math.PI * 2;
  const wheelPos = new THREE.Vector3(
    Math.cos(angle) * ASSEMBLE_RADIUS,
    Math.sin(angle) * ASSEMBLE_RADIUS,
    0.18
  );

  signsContainer.add(mesh);

  const isFocal = i <= 4; // 5 crisp foreground sculptures; 7 softer depth sculptures until Page 3!
  zodiacObjects.push({
    mesh,
    mat,
    heroPos: new THREE.Vector3(...HERO_POSITIONS[i]),
    aboutPos: new THREE.Vector3(...ABOUT_POSITIONS[i]),
    finalPos: new THREE.Vector3(...FINAL_POSITIONS[i]),
    wheelPos,
    baseOpacity: isFocal ? 0.96 : 0.18, // Crisp focal right-side signs; ultra-soft ambient depth until Page 3!
    heroScale: i === 4 ? 1.24 : isFocal ? 1.02 : 0.78,
    aboutScale: isFocal ? 0.82 : 0.68,
    finalScale: i < 6 ? 1.08 : 0.86,
    wheelScale: 0.48,
    phase: i * 0.72,
    rotSpeedX: (i % 2 === 0 ? 1 : -1) * (0.12 + (i % 3) * 0.042),
    rotSpeedY: (i % 3 === 0 ? -1 : 1) * (0.18 + (i % 4) * 0.042),
    rotSpeedZ: (i % 2 === 0 ? -1 : 1) * (0.06 + (i % 3) * 0.028),
  });
}

/* =========================================================
   5. ASSEMBLED WHEEL ARCHITECTURE (INSTANCED FOR 120FPS!)
   ========================================================= */
const wheelFrame = new THREE.Group();
scene.add(wheelFrame);

const outerRing = new THREE.Mesh(
  new THREE.TorusGeometry(3.7, 0.11, 16, 64),
  accentRingMat
);
wheelFrame.add(outerRing);

const outerTrimA = new THREE.Mesh(
  new THREE.TorusGeometry(3.84, 0.028, 12, 64),
  platinumRingMat
);
outerTrimA.position.z = 0.05;
wheelFrame.add(outerTrimA);

const outerTrimB = new THREE.Mesh(
  new THREE.TorusGeometry(3.54, 0.022, 12, 64),
  platinumRingMat
);
outerTrimB.position.z = 0.04;
wheelFrame.add(outerTrimB);

// 72 ticks batched into 1 single InstancedMesh draw call (was 72 draw calls!)
const tickGeo = new THREE.BoxGeometry(0.018, 0.14, 0.05);
const ticksInstanced = new THREE.InstancedMesh(tickGeo, platinumRingMat, 72);
const dummy = new THREE.Object3D();
for (let i = 0; i < 72; i++) {
  const a = (i / 72) * Math.PI * 2;
  const isMajor = i % 6 === 0;
  dummy.position.set(Math.cos(a) * 3.7, Math.sin(a) * 3.7, 0.09);
  dummy.rotation.set(0, 0, a - Math.PI / 2);
  dummy.scale.set(isMajor ? 1.45 : 1, isMajor ? 1.85 : 1, isMajor ? 1.3 : 1);
  dummy.updateMatrix();
  ticksInstanced.setMatrixAt(i, dummy.matrix);
}
ticksInstanced.instanceMatrix.needsUpdate = true;
wheelFrame.add(ticksInstanced);

const midRing = new THREE.Mesh(
  new THREE.TorusGeometry(2.22, 0.055, 14, 64),
  platinumRingMat
);
wheelFrame.add(midRing);

const innerRing = new THREE.Mesh(
  new THREE.TorusGeometry(1.48, 0.065, 14, 56),
  accentRingMat
);
wheelFrame.add(innerRing);

// 12 spokes batched into 1 single InstancedMesh draw call (was 12 draw calls!)
const spokeGeo = new THREE.CylinderGeometry(0.013, 0.013, 1.36, 8);
const spokesInstanced = new THREE.InstancedMesh(spokeGeo, platinumRingMat, 12);
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * Math.PI * 2;
  dummy.position.set(Math.cos(a) * 2.92, Math.sin(a) * 2.92, 0);
  dummy.rotation.set(0, 0, a - Math.PI / 2);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  spokesInstanced.setMatrixAt(i, dummy.matrix);
}
spokesInstanced.instanceMatrix.needsUpdate = true;
wheelFrame.add(spokesInstanced);

// All 8 aspect lines merged into 1 single LineSegments draw call (was 8 draw calls!)
const aspectLineMat = new THREE.LineBasicMaterial({
  color: IS_DARK ? 0xdbe6f8 : 0x1c273b,
  transparent: true,
  opacity: 0,
});
const aspectPairs = [
  [0, 4], [4, 8], [8, 0],
  [1, 7], [3, 9], [2, 6], [6, 10], [5, 11],
];
const aspectVerts = [];
aspectPairs.forEach(([a, b]) => {
  const angA = ((a + 0.5) / 12) * Math.PI * 2;
  const angB = ((b + 0.5) / 12) * Math.PI * 2;
  const r = 1.42;
  aspectVerts.push(
    new THREE.Vector3(Math.cos(angA) * r, Math.sin(angA) * r, 0.02),
    new THREE.Vector3(Math.cos(angB) * r, Math.sin(angB) * r, 0.02)
  );
});
wheelFrame.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(aspectVerts), aspectLineMat));

const centerGem = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 16), platinumRingMat);
wheelFrame.add(centerGem);

/* =========================================================
   6. SCROLL CHOREOGRAPHY (SNAPPY 60-120FPS SCRUB)
   ========================================================= */
let mobileView = window.innerWidth < 980;

const stage = {
  toAbout: 0,
  toAssemble: 0,
  toServices: 0,
  toFinal: 0,
};

gsap.to(stage, {
  toAbout: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '#about',
    start: 'top bottom',
    end: 'center center',
    scrub: 0.35,
  },
});

gsap.to(stage, {
  toAssemble: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '#mechanics',
    start: 'top bottom',
    end: 'center center',
    scrub: 0.35,
  },
});

gsap.to(stage, {
  toServices: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '#services',
    start: 'top bottom',
    end: 'top top',
    scrub: 0.35,
  },
});

gsap.to(stage, {
  toFinal: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '#contact',
    start: 'top bottom',
    end: 'center center',
    scrub: 0.35,
  },
});

/* =========================================================
   7. UNIFIED GSAP-SYNCED RENDER LOOP (ZERO JITTER, 60-120FPS)
   ========================================================= */
const clock = new THREE.Clock();

function smoothstep(x) {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

function animate() {
  if (document.hidden) return;
  const t = clock.getElapsedTime();

  const pAbout = smoothstep(stage.toAbout);
  const pAssemble = smoothstep(stage.toAssemble);
  const pServices = smoothstep(stage.toServices);
  const pFinal = smoothstep(stage.toFinal);

  const mobileScale = mobileView ? 0.56 : 0.84;
  const xMult = mobileView ? 0.5 : 1.0;
  const yMult = mobileView ? 0.82 : 1.0;

  const wheelOffsetX = THREE.MathUtils.lerp(0, mobileView ? 0 : 4.3, pServices);
  const wheelOffsetY = THREE.MathUtils.lerp(0.05, -0.5, pServices);
  const wheelOffsetZ = THREE.MathUtils.lerp(0.6, -3.4, pServices);
  const wheelGlobalRotZ = t * 0.055;

  // Show the golden zodiac wheel on the right of Hero (Page 1), fade cleanly on Page 2, then re-assemble dead center on Page 3!
  const heroWheelVis = Math.max(0, 1 - pAbout * 1.45);
  const ringReveal = smoothstep((pAssemble - 0.35) / 0.65);
  const ringFadeOut = (1 - pServices * 0.55) * (1 - pFinal);
  const assembleRingOpacity = ringReveal * ringFadeOut;
  const finalRingOpacity = Math.max(heroWheelVis * 0.82, assembleRingOpacity);

  accentRingMat.opacity = finalRingOpacity;
  platinumRingMat.opacity = finalRingOpacity;
  aspectLineMat.opacity = finalRingOpacity * 0.5;

  wheelFrame.visible = finalRingOpacity > 0.01;
  if (wheelFrame.visible) {
    if (heroWheelVis > assembleRingOpacity) {
      // Hero right-side zodiac wheel scaled right up to the outer orbital hairline!
      wheelFrame.position.set(mobileView ? 0 : 4.1, mobileView ? -0.25 : -0.05, -0.6);
      wheelFrame.scale.setScalar((mobileView ? 0.64 : 1.04));
      wheelFrame.rotation.x = 0.12;
      wheelFrame.rotation.y = -0.18 + Math.sin(t * 0.25) * 0.08;
      wheelFrame.rotation.z = wheelGlobalRotZ;
    } else {
      wheelFrame.position.set(wheelOffsetX, wheelOffsetY, wheelOffsetZ);
      wheelFrame.scale.setScalar((0.72 + ringReveal * 0.28) * mobileScale);
      wheelFrame.rotation.x = THREE.MathUtils.lerp(0.55, 0.12 + pServices * 0.25, ringReveal);
      wheelFrame.rotation.y = Math.sin(t * 0.25) * 0.14;
      wheelFrame.rotation.z = wheelGlobalRotZ;
    }
  }

  const freeFactor = Math.max(1 - pAssemble, pFinal);
  const cosZ = Math.cos(wheelGlobalRotZ);
  const sinZ = Math.sin(wheelGlobalRotZ);

  for (let i = 0; i < zodiacObjects.length; i++) {
    const obj = zodiacObjects[i];

    const fx = THREE.MathUtils.lerp(obj.heroPos.x, obj.aboutPos.x, pAbout) * xMult;
    const fy = THREE.MathUtils.lerp(obj.heroPos.y, obj.aboutPos.y, pAbout) * yMult;
    const fz = THREE.MathUtils.lerp(obj.heroPos.z, obj.aboutPos.z, pAbout);

    const driftX = Math.sin(t * 0.31 + obj.phase) * 0.25 * freeFactor;
    const driftY = Math.cos(t * 0.35 + obj.phase * 1.25) * 0.27 * freeFactor;
    const driftZ = Math.sin(t * 0.26 + obj.phase * 0.8) * 0.22 * freeFactor;

    const wx = (obj.wheelPos.x * cosZ - obj.wheelPos.y * sinZ) * mobileScale + wheelOffsetX;
    const wy = (obj.wheelPos.x * sinZ + obj.wheelPos.y * cosZ) * mobileScale + wheelOffsetY;
    const wz = obj.wheelPos.z * mobileScale + wheelOffsetZ;

    const finX = obj.finalPos.x * xMult + driftX;
    const finY = obj.finalPos.y * yMult + driftY;
    const finZ = obj.finalPos.z + driftZ;

    const midX = THREE.MathUtils.lerp(fx + driftX, wx, pAssemble);
    const midY = THREE.MathUtils.lerp(fy + driftY, wy, pAssemble);
    const midZ = THREE.MathUtils.lerp(fz + driftZ, wz, pAssemble);

    obj.mesh.position.set(
      THREE.MathUtils.lerp(midX, finX, pFinal),
      THREE.MathUtils.lerp(midY, finY, pFinal),
      THREE.MathUtils.lerp(midZ, finZ, pFinal)
    );

    const freeScale = THREE.MathUtils.lerp(obj.heroScale, obj.aboutScale, pAbout) * mobileScale;
    const midScale = THREE.MathUtils.lerp(freeScale, obj.wheelScale * mobileScale, pAssemble);
    obj.mesh.scale.setScalar(THREE.MathUtils.lerp(midScale, obj.finalScale * mobileScale, pFinal));

    const freeRotX = Math.sin(t * obj.rotSpeedX + obj.phase) * 0.65 + t * obj.rotSpeedX * 0.3;
    const freeRotY = t * obj.rotSpeedY + obj.phase;
    const freeRotZ = Math.sin(t * obj.rotSpeedZ + obj.phase) * 0.4;

    const midRotX = THREE.MathUtils.lerp(freeRotX, wheelFrame.rotation.x, pAssemble);
    const midRotY = THREE.MathUtils.lerp(freeRotY % (Math.PI * 2), wheelFrame.rotation.y, pAssemble);
    const midRotZ = THREE.MathUtils.lerp(freeRotZ, 0, pAssemble);

    obj.mesh.rotation.x = THREE.MathUtils.lerp(midRotX, freeRotX, pFinal);
    obj.mesh.rotation.y = THREE.MathUtils.lerp(midRotY, freeRotY % (Math.PI * 2), pFinal);
    obj.mesh.rotation.z = THREE.MathUtils.lerp(midRotZ, freeRotZ, pFinal);

    const postPage2Opacity = THREE.MathUtils.lerp(obj.baseOpacity, 1.0, pAssemble);
    obj.mat.opacity = postPage2Opacity;
  }

  keyLight.position.x = 7 + Math.sin(t * 0.45) * 3.8;
  keyLight.position.y = 9 + Math.cos(t * 0.35) * 2.5;

  renderer.render(scene, camera);
}

// Single unified RAF synced directly with GSAP ScrollTrigger (zero frame desync!)
gsap.ticker.add(animate);

let lastResizeWidth = window.innerWidth;
let resizeTimer = null;

window.addEventListener('resize', () => {
  const newWidth = window.innerWidth;
  if (mobileView && newWidth === lastResizeWidth) return;
  lastResizeWidth = newWidth;

  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    mobileView = window.innerWidth < 980;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    ScrollTrigger.refresh();
  }, 150);
});

/* =========================================================
   8. INTERACTIVE UI: SLIDING PILLS, PRICE ROLL, FILTER TABS
   ========================================================= */
const tabIndicator = document.querySelector('.tab-indicator');
function syncTabIndicator(tab, instant = false) {
  if (!tabIndicator || !tab) return;
  if (instant) tabIndicator.style.transition = 'none';
  tabIndicator.classList.toggle('is-blue', tab.dataset.filter === 'not-works');
  tabIndicator.style.width = `${tab.offsetWidth}px`;
  tabIndicator.style.height = `${tab.offsetHeight}px`;
  tabIndicator.style.transform = `translate3d(${tab.offsetLeft}px, ${tab.offsetTop}px, 0)`;
  if (instant) {
    void tabIndicator.offsetWidth;
    tabIndicator.style.transition = '';
  }
}

document.querySelectorAll('.filter-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    if (tab.classList.contains('active')) return;
    document.querySelectorAll('.filter-tab').forEach((t) => {
      t.classList.remove('active');
      t.setAttribute('aria-selected', 'false');
    });
    document.querySelectorAll('.filter-panel').forEach((p) => p.classList.remove('active'));

    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    syncTabIndicator(tab);

    const panel = document.getElementById(`panel-${tab.dataset.filter}`);
    if (panel) {
      panel.classList.add('active');
      const chips = panel.querySelectorAll('.q-chip');
      gsap.fromTo(
        chips,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.36, stagger: 0.045, ease: 'power3.out', overwrite: true }
      );
    }
  });
});

let currentLang = 'ru';
const forecastPriceEl = document.getElementById('forecast-price');
const forecastDescEl = document.getElementById('forecast-desc');
const forecastCtaEl = document.getElementById('forecast-cta');
const fIndicator = document.querySelector('.f-indicator');

function syncForecastIndicator(btn, instant = false) {
  if (!fIndicator || !btn) return;
  if (instant) fIndicator.style.transition = 'none';
  fIndicator.style.height = `${btn.offsetHeight}px`;
  fIndicator.style.transform = `translate3d(0, ${btn.offsetTop}px, 0)`;
  if (instant) {
    void fIndicator.offsetWidth;
    fIndicator.style.transition = '';
  }
}

function parsePriceNumber(str) {
  const num = parseInt(String(str).replace(/[^\d]/g, ''), 10);
  return Number.isFinite(num) ? num : 0;
}

function formatPriceNumber(val, lang) {
  const rounded = Math.round(val / 10) * 10;
  if (lang === 'en') return `€${rounded}`;
  return `${Math.round(val / 100) * 100}`.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽';
}

const priceTweenState = { val: 20000 };
let priceTween = null;

function animateForecastPrice(targetStr, lang) {
  const targetNum = parsePriceNumber(targetStr);
  if (priceTween) priceTween.kill();
  priceTween = gsap.to(priceTweenState, {
    val: targetNum,
    duration: 0.38,
    ease: 'power2.out',
    onUpdate: () => {
      forecastPriceEl.textContent = formatPriceNumber(priceTweenState.val, lang);
    },
    onComplete: () => {
      forecastPriceEl.textContent = targetStr;
    },
  });
}

function updateAllPrices(lang) {
  document.querySelectorAll('[data-price-ru]').forEach((el) => {
    el.textContent = lang === 'en' ? el.dataset.priceEn : el.dataset.priceRu;
  });
  const activeOpt = document.querySelector('.f-opt.active');
  if (activeOpt) {
    const targetStr = lang === 'en' ? activeOpt.dataset.priceEn : activeOpt.dataset.priceRu;
    priceTweenState.val = parsePriceNumber(targetStr);
    forecastPriceEl.textContent = targetStr;
    forecastDescEl.textContent = lang === 'en' ? activeOpt.dataset.en : activeOpt.dataset.desc;
    requestAnimationFrame(() => syncForecastIndicator(activeOpt, true));
  }
  const activeTab = document.querySelector('.filter-tab.active');
  if (activeTab) requestAnimationFrame(() => syncTabIndicator(activeTab, true));
}

document.querySelectorAll('.f-opt').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.classList.contains('active')) return;
    document.querySelectorAll('.f-opt').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    syncForecastIndicator(btn);

    const targetPrice = currentLang === 'en' ? btn.dataset.priceEn : btn.dataset.priceRu;
    const targetDesc = currentLang === 'en' ? btn.dataset.en : btn.dataset.desc;
    animateForecastPrice(targetPrice, currentLang);

    gsap.fromTo(
      forecastDescEl,
      { opacity: 0, y: 7 },
      {
        opacity: 1,
        y: 0,
        duration: 0.34,
        ease: 'power2.out',
        overwrite: true,
        onStart: () => {
          forecastDescEl.textContent = targetDesc;
        },
      }
    );
    forecastCtaEl.href = btn.dataset.link;
  });
});

// Position both sliding pills cleanly once layout & fonts are ready + on resize
function syncAllIndicators() {
  syncTabIndicator(document.querySelector('.filter-tab.active'), true);
  syncForecastIndicator(document.querySelector('.f-opt.active'), true);
}
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(syncAllIndicators);
} else {
  window.addEventListener('load', syncAllIndicators);
}
window.addEventListener('resize', syncAllIndicators);

// Cinematic GSAP smooth scroll for all anchor links (#about, #mechanics, #services, #cases, #top)
let anchorScrollTween = null;
const cancelAnchorScroll = () => {
  if (anchorScrollTween) {
    anchorScrollTween.kill();
    anchorScrollTween = null;
  }
};
window.addEventListener('wheel', cancelAnchorScroll, { passive: true });
window.addEventListener('touchstart', cancelAnchorScroll, { passive: true });

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (e) => {
    const href = link.getAttribute('href');
    if (!href || href === '#') return;
    const targetEl = href === '#top' ? document.body : document.querySelector(href);
    if (!targetEl) return;

    e.preventDefault();
    const headerOffset = href === '#top' ? 0 : 72;
    const startY = window.scrollY;
    const targetY =
      href === '#top'
        ? 0
        : Math.max(0, targetEl.getBoundingClientRect().top + window.scrollY - headerOffset);

    const distance = Math.abs(targetY - startY);
    if (distance < 4) return;

    const duration = Math.min(1.4, Math.max(0.85, distance / 1900));
    const scrollObj = { y: startY };
    cancelAnchorScroll();
    anchorScrollTween = gsap.to(scrollObj, {
      y: targetY,
      duration,
      ease: 'power3.inOut',
      onUpdate: () => window.scrollTo(0, scrollObj.y),
      onComplete: () => {
        anchorScrollTween = null;
      },
    });
  });
});

// Universal Messenger Picker Modal (Telegram · WhatsApp · MAX) for every service CTA
const WA_NUMBER = '79168160290';
const MAX_URL = 'https://max.ru/u/f9LHodD0cOJrCoXIJkAV_Lp4_-ABFaa-6InSR6FFR83iYzWFtd-SaGTD3gA';
const messengerModal = document.getElementById('messenger-modal');
const mmTitle = document.getElementById('mm-title');
const mmTg = document.getElementById('mm-tg');
const mmWa = document.getElementById('mm-wa');
const mmMax = document.getElementById('mm-max');

function openMessengerModal(tgUrl, serviceLabel) {
  if (!messengerModal) return;
  const fallbackTitle = currentLang === 'en' ? 'Message Alfiya' : 'Написать Альфие';
  const titleText = serviceLabel || fallbackTitle;
  mmTitle.textContent = titleText;
  const safeTg = typeof tgUrl === 'string' && tgUrl.startsWith('https://t.me/') ? tgUrl : 'https://t.me/m/pHjIf7hjNjM6';
  mmTg.href = safeTg;

  const waText =
    currentLang === 'en'
      ? serviceLabel
        ? `Hello Alfiya! I would like to book: ${serviceLabel}.`
        : 'Hello Alfiya! I would like to ask about a consultation.'
      : serviceLabel
        ? `Здравствуйте, Альфия! Интересует: ${serviceLabel}.`
        : 'Здравствуйте, Альфия! Хочу подобрать формат консультации.';

  mmWa.href = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(waText)}`;
  mmMax.href = MAX_URL;

  messengerModal.classList.add('open');
  messengerModal.setAttribute('aria-hidden', 'false');
}

function closeMessengerModal() {
  if (!messengerModal) return;
  messengerModal.classList.remove('open');
  messengerModal.setAttribute('aria-hidden', 'true');
}

if (messengerModal) {
  messengerModal.querySelectorAll('[data-close-modal]').forEach((el) => {
    el.addEventListener('click', closeMessengerModal);
  });
  messengerModal.querySelectorAll('.mm-btn').forEach((btn) => {
    btn.addEventListener('click', () => setTimeout(closeMessengerModal, 150));
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && messengerModal.classList.contains('open')) closeMessengerModal();
  });
}

function detectServiceLabel(link) {
  if (link.id === 'forecast-cta') {
    const activeOpt = document.querySelector('.f-opt.active .f-title');
    return activeOpt ? activeOpt.textContent.trim() : '';
  }
  if (link.classList.contains('rect-row')) {
    const span = link.querySelector('span');
    return span
      ? `${currentLang === 'en' ? 'Rectification' : 'Ректификация'}: ${span.textContent.trim()}`
      : '';
  }
  const card = link.closest('.service-card');
  if (card) {
    const nameEl = card.querySelector('.service-name');
    if (nameEl) return nameEl.textContent.trim();
  }
  return '';
}

document.querySelectorAll('a[href^="https://t.me/m/"]').forEach((link) => {
  if (link.closest('.messenger-modal') || link.classList.contains('direct-messenger')) return;
  link.addEventListener('click', (e) => {
    e.preventDefault();
    openMessengerModal(link.getAttribute('href'), detectServiceLabel(link));
  });
});

// Subtle editorial scroll-reveal animations for cards & sections
gsap.utils.toArray('.glass-card, .principle-card, .service-card, .case-card, .question-filter-wrap').forEach((el) => {
  gsap.from(el, {
    y: 28,
    opacity: 0,
    duration: 0.85,
    ease: 'power3.out',
    scrollTrigger: {
      trigger: el,
      start: 'top 88%',
      once: true,
    },
  });
});

const I18N = {
  ru: {
    brand: 'Альфия',
    nav_about: 'О подходе',
    nav_mechanics: 'Как это работает',
    nav_services: 'Консультации',
    nav_cases: 'Истории',
    nav_cta: 'Написать',
    hero_eyebrow: 'Практика с 2021 года',
    hero_title_1: 'Альфия,',
    hero_title_2: 'ты же знаешь',
    hero_lead: 'Так мне пишут, когда вопрос не даёт уснуть.<br>Любит ли он. Сгорят ли деньги. Где вещь, которую искали неделю.<br>Отвечаю по карте — точно, детально и по делу.',
    hero_btn_services: 'Выбрать консультацию',
    hero_btn_tg: 'Написать Альфие',
    metric_1: 'разобранных вопросов',
    metric_2_num: '5 лет',
    metric_2: 'очной академии МАА',
    metric_3_num: '20 лет',
    metric_3: 'в собственном бизнесе',
    scroll_hint: 'Листайте вниз',
    sec_about_tag: 'О подходе',
    about_title: 'Не гадание и не «волшебная таблетка».<br><em>Небесная механика</em> и логика фактов.',
    about_p1: 'Двадцать лет я управляла собственной логистической компанией — тысячи контрактов, ответственность и твёрдые решения.<br><br>Если бы астрология не работала на практике, я бы не тратила на неё ни своё время, ни ваше.',
    about_p2: 'Пять лет очного обучения в Московской Академии Астрологии им. М.&nbsp;Б.&nbsp;Левина, углубленная практика разборов у ученика всемирно известного британского астролога Джона Фроули, в том числе по сложным семейным и психологическим вопросам.<br><br>Карта показывает факты, а высшее психологическое образование помогает услышать самого человека.',
    about_quote: 'В приливы и отливы тоже можно не верить — Луне от этого ни холодно ни жарко, а процессы идут.<br><br>На каждый вопрос есть ответ на небе. Его нужно лишь точно расшифровать.',
    pr_1_title: 'Говорю, как есть',
    pr_1_desc: 'Никаких «снятий кармы», ритуалов и красивых сказок ради повторной оплаты.',
    pr_2_title: 'Сначала диалог',
    pr_2_desc: 'На экспресс-разборе не беру оплату, пока не пообщаюсь с вами и не увижу вашу ситуацию в карте.',
    pr_3_title: 'Конфиденциальность',
    pr_3_desc: 'Все разборы строго приватны. Истории публикуются только обезличенно и с согласия.',
    dip_label: 'Подтверждённая квалификация',
    dip_1_meta: '2023 · Очно, 768 ч.',
    dip_1_title: 'Академия Астрологии М.&nbsp;Б.&nbsp;Левина',
    dip_1_sub: 'Астролог-исследователь · Лицензия №&nbsp;040139',
    dip_1_open: 'Открыть сертификат →',
    dip_2_meta: '2003 · Госдиплом',
    dip_2_title: 'Казанский государственный педагогический университет',
    dip_2_sub: 'Высшее образование · Педагог-психолог',
    dip_2_open: 'Открыть диплом →',
    sec_mech_tag: 'Точка сборки',
    mech_title: 'Когда вопрос сформулирован точно —<br><em>карта складывается в ответ</em>',
    wheel_cap_top: '12 ЗНАКОВ ЗОДИАКА · ТОЧНЫЙ РАЗБОР ВАШЕЙ СИТУАЦИИ',
    wheel_cap_bot: 'ОДИН ВОПРОС — ОДИН ТОЧНЫЙ ОТВЕТ',
    tab_works: 'Вопрос задан верно',
    tab_not_works: 'Вопрос задан неверно',
    qw_1: '«Нахожусь в отношениях, серьёзно ли у него ко мне, позовёт ли он меня замуж?»',
    qw_2: '«Поднимут ли мне зарплату? Есть ли карьерный рост на этой работе?»',
    qw_3: '«Безопасно ли покупать этот автомобиль / заходить в сделку?»',
    qw_4: '«Где потерянная вещь (документы, люди, животные), найду ли?»',
    qn_1: '«Выйду ли я когда-нибудь замуж в этой жизни?» — слишком общий вопрос, их разбираем в натальной карте.',
    qn_2: '«Поднимут ли зарплату ровно на 30 000 ₽?» — точные цифры карта не называет.',
    qn_3: '«Сколько мне осталось жить?» — вопросы из любопытства, когда нет реальной ситуации, не рассматриваю.',
    qn_4: '«Найду ли я работу?» (если вы её даже не ищете) — нужна реальная ситуация.',
    sec_serv_tag: 'Консультации',
    serv_title: 'Форматы и стоимость',
    serv_note: 'Я не подбираю дорогой инструмент там, <em>где задачу решает простой.</em><br><br>Если сомневаетесь — напишите, и я подскажу нужный формат.',
    s1_badge: 'Дата рождения не нужна',
    s1_name: 'Экспресс-вопрос (хорар)',
    s1_desc: 'Точный ответ на один конкретный вопрос, который волнует прямо сейчас: отношения, работа, деньги, сделка или поиск потерянной вещи.',
    s1_li1: 'Нужны только: ваш вопрос, город, дата и местное время',
    s1_li2: 'Ответ в удобном мессенджере (текст или голосовое)',
    s1_li3: 'Оплата только после того, как я увижу ваш вопрос в карте',
    btn_ask: 'Задать вопрос',
    s2_badge: 'Известное время рождения',
    s2_name: 'Натальная карта',
    s2_desc: 'Глубокий разбор вашей карты по конкретной сфере: карьера и деньги, отношения, переезд, выбор направления или таланты ребёнка.',
    s2_li1: 'Разбираем то, что важно именно сейчас — без воды',
    s2_li2: 'Онлайн-созвон или подробный разбор в удобном для вас мессенджере',
    s2_li3: 'Время на бирке перепроверяю бесплатно (0 ₽)',
    btn_book: 'Записаться',
    s3_badge: 'Выбирайте глубину прогноза',
    s3_name: 'Прогноз на месяц или год',
    s3_desc: 'Понять, к чему готовиться заранее: где ждать рост и удачное окно для решений, а где лучше переждать и подстелить соломку. Чем больше техник — тем детальнее картина.',
    f1_t: 'Транзит · 1 месяц',
    f2_t: 'Транзит · 1 год',
    f3_t: 'Соляр · Разбор на год',
    f4_t: 'Соляр + Дирекции',
    f5_t: 'Соляр + Транзиты + Дирекции',
    selected_opt: 'Выбранный вариант',
    s5_badge: 'Подбор дня и часа',
    s5_name: 'Подбор удачной даты (Элективная астрология)',
    s5_desc: 'Расчёт самого благоприятного дня и времени в нужном вам диапазоне для важного шага: бракосочетания, открытия бизнеса, запуска проекта, операции, переговоров, публикации объявления или начала путешествия.',
    s4_badge: 'Уточнение времени рождения',
    s4_name: 'Не знаете точное время рождения?',
    s4_desc: 'Без точного времени карта «плывёт», а вместе с ней — и выводы. Ректификация восстанавливает точное время по ключевым событиям вашей жизни.',
    r1_t: 'Диапазон рождения 2–4 часа',
    r2_t: 'Диапазон рождения 4–8 часов',
    r3_t: 'Известно время на бирке (я всё равно перепроверю)',
    rect_price_label: 'Стоимость ректификации (расчёта точного времени):',
    sec_cases_tag: 'Истории',
    cases_title: 'Самый частый вопрос:<br><em>«А это правда работает?»</em>',
    c1_tag: 'Поиск вещи',
    c1_title: 'Портмоне с документами и картами',
    c1_desc: 'Клиент потерял портмоне со всеми правами и картами. По карте я описала место, срок и кто найдёт. День в день он нашёл его сам — в своей машине, за задней стенкой бардачка.',
    c2_tag: 'Крупная покупка',
    c2_title: 'Проверка автомобиля перед сделкой',
    c2_desc: 'Клиентка планировала брать б/у авто в салоне. Карта показала наихудшее состояние. Она не поверила и заказала экспертизу: 8 аварий, несколько владельцев и сваренный заново бампер.',
    c3_tag: 'Поиск вещи',
    c3_title: 'Золотая серёжка, потерянная 2 года назад!',
    c3_desc: 'Точное описание места и времени: золотую серёжку нашли точно в указанный срок, в середине пола, как показала карта.',
    cases_disc: 'Все кейсы обезличены для сохранения конфиденциальности клиентов. Больше живых отзывов — в Telegram-канале.',
    sec_contact_tag: 'Связь',
    final_title: 'Не знаете, какой формат выбрать?<br><em>Напишите мне — разберёмся вместе.</em>',
    final_sub: 'Опишите ситуацию своими словами в удобном мессенджере — Telegram, WhatsApp или MAX.<br>Если вопросов много — выделим главный и подберём подходящий инструмент.',
    final_btn: 'Написать Альфие',
    final_channel: 'Перейти в Telegram-канал',
    footer_brand: '© 2026 Альфия Nega · Все права защищены',
    ft_tg: 'Telegram-канал',
    footer_note: 'Информация на сайте носит ознакомительный характер и не является публичной офертой. *Instagram принадлежит компании Meta, признанной экстремистской и запрещённой в РФ.',
    footer_credit_label: 'Создание сайта —',
    footer_credit_name: 'Студия Пантеон',
    mm_eyebrow: 'Выберите удобный мессенджер',
    mm_sub: 'Отвечу лично и подскажу дальнейшие шаги.',
    mm_tg_sub: 'Быстрый переход в личный чат',
    mm_max_sub: 'Написать Альфие в MAX',
  },
  en: {
    brand: 'Alfiya',
    nav_about: 'Approach',
    nav_mechanics: 'How It Works',
    nav_services: 'Consultations',
    nav_cases: 'Stories',
    nav_cta: 'Message Me',
    hero_eyebrow: 'Practicing since 2021',
    hero_title_1: 'Alfiya,',
    hero_title_2: 'you know the answer',
    hero_lead: 'That is what clients write when a question keeps them awake.<br>Does he love me? Is this deal safe? Where is the lost item?<br>I read the chart — accurately, thoroughly, and straight to the point.',
    hero_btn_services: 'Choose a Reading',
    hero_btn_tg: 'Message Alfiya',
    metric_1: 'questions resolved',
    metric_2_num: '5 yrs',
    metric_2: 'of classical academy',
    metric_3_num: '20 yrs',
    metric_3: 'running a business',
    scroll_hint: 'Scroll down',
    sec_about_tag: 'Approach',
    about_title: 'Not fortune-telling or a “magic pill”.<br><em>Celestial mechanics</em> and grounded logic.',
    about_p1: 'For twenty years I ran my own logistics company — thousands of contracts, real accountability, and tough decisions.<br><br>If astrology did not work in practice, I would never spend my time or yours on it.',
    about_p2: 'Five years of full-time study at the Moscow Academy of Astrology (M.&nbsp;B.&nbsp;Levin) and advanced chart-reading training with a disciple of world-renowned British astrologer John Frawley, including complex family and psychological cases.<br><br>The chart shows the facts, while a degree in psychology helps truly hear the person.',
    about_quote: 'You do not have to believe in ocean tides — the Moon does not mind, yet the tides still move.<br><br>Every real question has an answer written in the sky. It simply needs an accurate reading.',
    pr_1_title: 'Honest, direct answers',
    pr_1_desc: 'No “karma cleansing”, rituals, or sweet illusions designed to sell another session.',
    pr_2_title: 'Dialogue first',
    pr_2_desc: 'For an express question, I never take payment until we talk and I confirm the question is clear in the chart.',
    pr_3_title: 'Strict privacy',
    pr_3_desc: 'Every consultation is strictly confidential. Stories are shared anonymously and only with permission.',
    dip_label: 'Verified Credentials',
    dip_1_meta: '2023 · Full-time, 768 hrs',
    dip_1_title: 'Moscow Academy of Astrology (M.&nbsp;B.&nbsp;Levin)',
    dip_1_sub: 'Research Astrologer · License #040139',
    dip_1_open: 'View certificate →',
    dip_2_meta: '2003 · State Diploma',
    dip_2_title: 'Kazan State Pedagogical University',
    dip_2_sub: 'Higher Education · Educational Psychologist',
    dip_2_open: 'View diploma →',
    sec_mech_tag: 'Point of Alignment',
    mech_title: 'When a question is clear —<br><em>the chart locks into an answer</em>',
    wheel_cap_top: '12 ZODIAC SIGNS · CLEAR BREAKDOWN OF YOUR SITUATION',
    wheel_cap_bot: 'ONE QUESTION — ONE CLEAR ANSWER',
    tab_works: 'Well-formed question',
    tab_not_works: 'Poorly formed question',
    qw_1: '“I am in a relationship — are his feelings serious, and will he propose to me?”',
    qw_2: '“Will I get a raise? Is there real career growth in this job?”',
    qw_3: '“Is it safe to buy this car or enter this business deal?”',
    qw_4: '“Where is the lost item (documents, people, pets), and will I find it?”',
    qn_1: '“Will I ever get married in my life?” — too broad and hypothetical; we explore those in a natal chart reading.',
    qn_2: '“Will my salary increase by exactly $500?” — charts do not give exact figures.',
    qn_3: '“How long will I live?” — I do not read curiosity questions when there is no real situation.',
    qn_4: '“Will I find a job?” (when you are not even looking) — requires a real situation.',
    sec_serv_tag: 'Consultations',
    serv_title: 'Formats & Pricing',
    serv_note: 'I never recommend an expensive reading when <em>a simpler tool solves your question.</em><br><br>Unsure what to pick? Message me and I will guide you.',
    s1_badge: 'No birth date needed',
    s1_name: 'Express Question (Horary)',
    s1_desc: 'A precise answer to one pressing question right now: relationships, career, money, a deal, or finding a lost object.',
    s1_li1: 'All you need: your question, city, date, and local time',
    s1_li2: 'Answer in your preferred messenger (text or voice note)',
    s1_li3: 'Payment only after I confirm your question is visible in the chart',
    btn_ask: 'Ask a Question',
    s2_badge: 'Known birth time',
    s2_name: 'Natal Chart Reading',
    s2_desc: 'An in-depth reading of your birth chart focused on one life area: career & finances, relationships, relocation, or a child’s talents.',
    s2_li1: 'Focused on what matters right now — no fluff',
    s2_li2: 'Live call or detailed breakdown in your preferred messenger',
    s2_li3: 'Hospital tag birth time double-checked for free (€0)',
    btn_book: 'Book Reading',
    s3_badge: 'Choose your forecast depth',
    s3_name: 'Monthly or Annual Forecast',
    s3_desc: 'See what lies ahead: where growth and opportunity open up, and where it is wiser to wait. The more classical techniques combined, the sharper the picture.',
    f1_t: 'Transits · 1 Month',
    f2_t: 'Transits · 1 Year',
    f3_t: 'Solar Return · 1 Year',
    f4_t: 'Solar Return + Directions',
    f5_t: 'Solar Return + Transits + Directions',
    selected_opt: 'Selected option',
    s5_badge: 'Picking the exact date & time',
    s5_name: 'Auspicious Date Selection (Elective Astrology)',
    s5_desc: 'Calculating the most favorable day and hour within your chosen window for a major step: wedding, business launch, new project, surgery, negotiations, listing a property, or starting a trip.',
    s4_badge: 'Birth time precision',
    s4_name: 'Unsure of your exact birth time?',
    s4_desc: 'Without an exact birth time, the chart shifts — and so do predictions. Rectification restores your precise time using key life milestones.',
    r1_t: 'Birth time window 2–4 hours',
    r2_t: 'Birth time window 4–8 hours',
    r3_t: 'Birth time on hospital tag (I will double-check it anyway)',
    rect_price_label: 'Rectification pricing (calculating exact birth time):',
    sec_cases_tag: 'Stories',
    cases_title: 'The most common question:<br><em>“Does this really work?”</em>',
    c1_tag: 'Lost Item',
    c1_title: 'Wallet with IDs and bank cards',
    c1_desc: 'A client lost his wallet with all documents and cards. I described the exact place, timeframe, and who would find it. On the exact day, he found it himself behind the glovebox panel in his car.',
    c2_tag: 'Major Purchase',
    c2_title: 'Inspecting a used car before buying',
    c2_desc: 'A client planned to buy a dealership car. The chart showed the worst possible condition. Skeptical, she ordered an inspection: 8 accidents, multiple owners, and a re-welded bumper.',
    c3_tag: 'Lost Item',
    c3_title: 'Gold earring lost 2 years ago!',
    c3_desc: 'Exact location and timing: the gold earring was found right on the predicted timeframe, in the middle of the floor, just as the chart showed.',
    cases_disc: 'All stories are anonymized to protect client privacy. More verified feedback is available in the Telegram channel.',
    sec_contact_tag: 'Contact',
    final_title: 'Not sure which reading fits?<br><em>Message me — we will choose together.</em>',
    final_sub: 'Describe your situation in your own words via Telegram, WhatsApp, or MAX.<br>If you have many questions, we will pinpoint the most important one first.',
    final_btn: 'Message Alfiya',
    final_channel: 'Open Telegram Channel',
    footer_brand: '© 2026 Alfiya Nega · All rights reserved',
    ft_tg: 'Telegram Channel',
    footer_note: 'Information on this website is for informational purposes only and does not constitute a public offer.',
    footer_credit_label: 'Website by',
    footer_credit_name: 'Pantheon Studio',
    mm_eyebrow: 'Choose your preferred messenger',
    mm_sub: 'I reply personally and will guide you through the next steps.',
    mm_tg_sub: 'Quick link to direct chat',
    mm_max_sub: 'Message Alfiya on MAX',
  },
};

document.querySelectorAll('.lang-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const lang = btn.dataset.lang;
    if (lang === currentLang) return;
    currentLang = lang;

    document.querySelectorAll('.lang-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    document.documentElement.lang = lang;

    const dict = I18N[lang];
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n;
      if (dict[key]) el.innerHTML = dict[key];
    });

    updateAllPrices(lang);
  });
});

// ============================================================
// DIPLOMA LIGHTBOX MODAL
// ============================================================
const DIPLOMAS = [
  {
    src: 'diploma-astro.jpg',
    captionRu: 'Сертификат ООО «Академия Астрологии» (М. Б. Левин) — очное отделение, 768 ч., квалификация «Астролог-исследователь», 2023',
    captionEn: 'Certificate — Moscow Academy of Astrology (M. B. Levin), full-time 768 hrs, Research Astrologer, 2023',
  },
  {
    src: 'diploma-psych.jpg',
    captionRu: 'Государственный диплом о высшем образовании — Казанский государственный педагогический университет, специальность «Психология» (Педагог-психолог), 2003',
    captionEn: 'State University Diploma in Higher Education — Kazan State Pedagogical University, Psychology, 2003',
  },
];

const diplomaLightbox = document.getElementById('diploma-lightbox');
const dlImg = document.getElementById('dl-img');
const dlCaption = document.getElementById('dl-caption');
const dlCounter = document.getElementById('dl-counter');
let currentDiplomaIdx = 0;

function renderDiplomaLightbox(idx) {
  currentDiplomaIdx = (idx + DIPLOMAS.length) % DIPLOMAS.length;
  const item = DIPLOMAS[currentDiplomaIdx];
  if (dlImg) {
    dlImg.src = item.src;
    dlImg.alt = currentLang === 'en' ? item.captionEn : item.captionRu;
  }
  if (dlCaption) {
    dlCaption.textContent = currentLang === 'en' ? item.captionEn : item.captionRu;
  }
  if (dlCounter) {
    dlCounter.textContent = `${currentDiplomaIdx + 1} / ${DIPLOMAS.length}`;
  }
}

function openDiplomaLightbox(idx) {
  if (!diplomaLightbox) return;
  renderDiplomaLightbox(idx);
  diplomaLightbox.classList.add('open');
  diplomaLightbox.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function closeDiplomaLightbox() {
  if (!diplomaLightbox) return;
  diplomaLightbox.classList.remove('open');
  diplomaLightbox.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

if (diplomaLightbox) {
  document.querySelectorAll('.diploma-card[data-diploma-idx]').forEach((card) => {
    card.addEventListener('click', () => {
      openDiplomaLightbox(Number(card.dataset.diplomaIdx) || 0);
    });
  });

  diplomaLightbox.querySelectorAll('[data-close-lightbox]').forEach((el) => {
    el.addEventListener('click', closeDiplomaLightbox);
  });

  diplomaLightbox.querySelectorAll('[data-dl-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      renderDiplomaLightbox(currentDiplomaIdx + Number(btn.dataset.dlNav));
    });
  });

  document.addEventListener('keydown', (e) => {
    if (!diplomaLightbox.classList.contains('open')) return;
    if (e.key === 'Escape') closeDiplomaLightbox();
    if (e.key === 'ArrowLeft') renderDiplomaLightbox(currentDiplomaIdx - 1);
    if (e.key === 'ArrowRight') renderDiplomaLightbox(currentDiplomaIdx + 1);
  });
}
