import {
  BufferGeometry, CanvasTexture, Color, CustomToneMapping, DirectionalLight, DoubleSide, Fog, Group,
  HemisphereLight, InterleavedBuffer, InterleavedBufferAttribute, BufferAttribute, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, MeshStandardMaterial, BoxGeometry, PlaneGeometry, PCFShadowMap, PerspectiveCamera,
  PointLight, Scene as Stage, ShaderChunk, SRGBColorSpace, Vector3, WebGLRenderer
} from 'three';
import * as Trail from '../../board/trail.mjs';
import * as Scene from '../../board/scene.mjs';
import * as Ground from '../../board/ground.mjs';
import * as Pegs from '../../board/pegs.mjs';
import * as Camera from '../../board/camera.mjs';
import * as End from '../../board/finish.mjs';
import { STRIDE } from '../../board/meshes.mjs';

// The trail in 3D, in a browser: the same ground, woods, pegs and finish as
// the desktop game's (board/), drawn with three.js in place of Qt. What
// qml/scene/ does there is done here.
//
// `now` is the game's clock, in milliseconds. It runs only while something is
// under way, and nothing is drawn without a reason: a frame costs battery.

const RAD = Math.PI / 180;
const { PITCH, FOV } = Camera;
const LIFE_EVERY = 33;                 // the fire and the animals, between moves
const LIFE_LASTS = 60000;              // and they rest too when nobody has touched the page for so long

// Filmic, then a little more colour and contrast, as the place asks for.
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `uniform vec2 grade;
  vec3 CustomToneMapping( vec3 color ) {
    vec3 x = color * toneMappingExposure;
    x = ( x * ( 6.2 * x + 0.5 ) ) / ( x * ( 6.2 * x + 1.7 ) + 0.06 );
    x = pow( x, vec3( 0.8 ) );
    x = mix( vec3( dot( x, vec3( 0.299, 0.587, 0.114 ) ) ), x, grade.x );
    x = clamp( ( x - 0.3 ) * grade.y + 0.3, 0.0, 1.0 );
    return pow( x, vec3( 2.2 ) );
  }`);
const grade = { value: [1, 1] };
function graded(material) {
  material.onBeforeCompile = (shader) => { shader.uniforms.grade = grade; };
  return material;
}
const matte = (options) => graded(new MeshLambertMaterial(options));
const shiny = (options) => graded(new MeshStandardMaterial(options));
const painted = matte({ vertexColors: true });

function geometry(mesh) {
  const g = new BufferGeometry(), buffer = new InterleavedBuffer(mesh.vertices, STRIDE);
  g.setAttribute('position', new InterleavedBufferAttribute(buffer, 3, 0));
  g.setAttribute('normal', new InterleavedBufferAttribute(buffer, 3, 3));
  g.setAttribute('uv', new InterleavedBufferAttribute(buffer, 2, 6));
  g.setAttribute('color', new InterleavedBufferAttribute(buffer, 3, 8));
  if (mesh.indices) g.setIndex(new BufferAttribute(mesh.indices, 1));
  return g;
}
function model(mesh, material, casts, receives) {
  const m = new Mesh(geometry(mesh), material);
  m.castShadow = !!casts;
  m.receiveShadow = !!receives;
  return m;
}
function clear(group) {
  group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  group.clear();
}

// ---- One peg: the figure awake and asleep, and how its set moves.
class Peg {
  constructor(player, leader) {
    this.player = player;
    this.leader = leader;              // always the front one
    this.node = new Group();
    this.hole = 0;
    this.from = 0;
    this.nudge = 0;
    this.hopAt = -1e9;
    this.hopFor = 1;
    this.high = 13;
    this.step = false;
    this.front = leader;
    const tone = Pegs.TONES[player], main = new Color(tone.main);
    this.finishes = {
      paint: shiny({ vertexColors: true, roughness: 0.62 }),
      brass: shiny({ color: '#edbf62', metalness: 0.15, roughness: 0.28 }),
      tarnish: shiny({ color: '#9a7b48', metalness: 0.15, roughness: 0.5 }),
      enamel: shiny({ vertexColors: true, roughness: 0.2, emissive: main, emissiveIntensity: 0.16 }),
      glow: shiny({ color: tone.light, emissive: main, emissiveIntensity: 2.2, roughness: 0.3 }),
      soot: shiny({ color: '#4a4d55', roughness: 0.3 }),
      halo: graded(new MeshBasicMaterial({ color: main, transparent: true, opacity: 0.16, depthWrite: false }))
    };
    this.ring = new Mesh(geometry(Pegs.ringMesh), new MeshBasicMaterial({ color: main, toneMapped: false }));
    this.ring.position.y = 3;
    this.node.add(this.ring);
    this.light = new PointLight(tone.light, 1, 260, 2);
    this.node.add(this.light);
  }
  dress(style) {
    this.kind = Pegs.styleOf(style);
    for (const f of [this.awake, this.asleep]) if (f) { clear(f); this.node.remove(f); }
    this.awake = this.figure(true);
    this.asleep = this.leader ? null : this.figure(false);
    const lantern = this.kind === 'lanterns';
    this.light.position.set(lantern ? 13 : 0, lantern ? 34 : 52, lantern ? 4 : 14);
    this.light.intensity = lantern ? 5200 : 2600;
  }
  figure(front) {
    const group = new Group();
    for (const part of Pegs.pegParts(this.kind, front, this.player)) {
      const m = model(part, this.finishes[part.finish], part.finish !== 'halo', false);
      m.name = part.node || '';
      if (part.pivot) m.position.set(...part.pivot);
      group.add(m);
    }
    this.node.add(group);
    return group;
  }
  // Where it stands at `hole`, turned the way the trail runs but never so far
  // that its face is lost.
  spot(k) {
    const h = Trail.holeAt(this.player, k), n = Trail.holeAt(this.player, k < 121 ? k + 1 : 120), way = k < 121 ? 1 : -1;
    return { x: h.x, y: h.y, turn: (n.x - h.x) * way / (Math.hypot(n.x - h.x, n.y - h.y) || 1) * 38 };
  }
  pose(now, place, blinking) {
    const t = (now - this.hopAt) / this.hopFor, aloft = t >= 0 && t < 1, air = aloft ? t : 0;
    const arc = Math.sin(Math.PI * air), along = aloft ? air : 1, side = this.step ? 1 : -1;
    const here = this.spot(this.hole), there = aloft ? this.spot(this.from) : here;
    const x = there.x + (here.x - there.x) * along + this.nudge, z = there.y + (here.y - there.y) * along;
    this.node.position.set(x, Trail.heightAt(place, x, z) - 1 + arc * this.high, z);
    this.node.rotation.y = (there.turn + (here.turn - there.turn) * along) * RAD;
    if (this.asleep) { this.awake.visible = this.front; this.asleep.visible = !this.front; }
    this.ring.visible = this.front && !aloft;
    this.light.visible = this.front;
    // Frogs stretch, toadstools bounce, gnomes waddle, boots roll from heel
    // to toe; a lantern or a brass peg is simply carried.
    const kind = this.kind, size = Pegs.PEG_SIZES[kind];
    const give = kind === 'frogs' ? 0.16 : kind === 'toadstools' ? 0.24 : kind === 'birds' ? 0.05 : 0;
    const f = this.front ? this.awake : this.asleep;
    f.scale.set(size * (1 - give * arc * 0.5), size * (1 + give * arc), size * (1 - give * arc * 0.5));
    f.rotation.set((kind === 'boots' ? 26 * Math.sin(2 * Math.PI * air) : kind === 'frogs' ? -20 * Math.cos(Math.PI * air) * arc : 0) * RAD,
                   0, (kind === 'gnomes' ? 13 * side * arc : 0) * RAD);
    for (const part of f.children) {
      if (part.name === 'eyes') part.visible = !blinking;
      else if (part.name === 'lids') part.visible = !this.front || blinking;
      else if (part.name === 'wingL') part.rotation.z = -95 * arc * RAD;
      else if (part.name === 'wingR') part.rotation.z = 95 * arc * RAD;
      else if (part.name === 'swing') part.rotation.z = 24 * side * Math.sin(2 * Math.PI * air) * RAD;
    }
  }
}

export class Woods {
  // `canvas` to draw on. Throws where the browser has no WebGL.
  constructor(canvas, { still = false } = {}) {
    this.canvas = canvas;
    this.still = still;                // less motion: no flights, no drifting
    this.now = 0;
    this.life = 0;
    this.busy = () => false;           // set by the table: something is under way
    this.frames = new Set();           // called after each frame drawn
    this.fronts = [0, 0];
    this.backs = [0, 0];
    this.moving = [false, false];
    this.camX = 0;
    this.camY = 0;
    this.lift = 0;
    this.ahead = 150;                  // how far past the peg the camera looks
    this.flight = null;
    this.hopsEnd = -1;
    this.blink = 0;
    this.lifeSeen = [true, true, true];
    this.small = Math.min(screen.width, screen.height) < 600;

    const renderer = this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
    this.sharpness = Math.min(window.devicePixelRatio || 1, 2);
    renderer.toneMapping = CustomToneMapping;
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    this.stage = new Stage();
    this.stage.background = new Color();
    this.stage.fog = new Fog(0, 700, 1900);
    this.camera = new PerspectiveCamera(FOV, 1, 10, 9000);
    this.camera.rotation.x = -PITCH * RAD;
    this.sky = new HemisphereLight('#ffffff', '#ffffff', 1);
    this.sun = new DirectionalLight('#ffffff', 1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(this.small ? 1536 : 2048);
    Object.assign(this.sun.shadow.camera, { left: -950, right: 950, top: 950, bottom: -950, near: 100, far: 3600 });
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 1.5;
    this.sun.shadow.intensity = 0.85;
    this.stage.add(this.sky, this.sun, this.sun.target);
    this.wood = new Group();
    this.finish = new Group();
    this.stage.add(this.wood, this.finish);
    this.units = [0, 1].map((player) => [new Peg(player, true), new Peg(player, false)]);
    for (const pair of this.units) for (const peg of pair) this.stage.add(peg.node);

    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    document.addEventListener('visibilitychange', () => { this.last = 0; this.wake(); });
    this.touched = performance.now();
    for (const type of ['pointermove', 'pointerdown', 'keydown']) {
      addEventListener(type, () => {
        const rested = performance.now() - this.touched > LIFE_LASTS;
        this.touched = performance.now();
        if (rested) this.wake();
      }, { passive: true });
    }
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { this.shadows = true; this.wake(); });
    setInterval(() => this.blinkNow(), 3800);
  }

  // ---- What is where.
  setPlace(place) {
    if (place === this.place) return;
    this.place = place;
    const look = this.look = Trail.PLACES[place];
    this.stage.background.set(look.fog);
    this.stage.fog.color.set(look.fog);
    this.renderer.toneMappingExposure = look.exposure * (look.snow ? 1.04 : 0.95);
    grade.value = [look.saturation, look.contrast];
    this.sun.color.set(look.sun);
    this.sun.intensity = look.sunI * 0.94 * Math.PI;
    this.sky.color.set(look.hemiSky);
    this.sky.groundColor.set(look.hemiSky).multiplyScalar(0.72);
    this.sky.intensity = look.hemiI * 0.83 * Math.PI;
    clear(this.wood);
    this.wood.add(this.groundModel(place), this.skirt(look));
    for (const stand of Scene.forest(place)) this.wood.add(model(stand, painted, true, true));
    this.wood.add(model(Scene.holes(place), painted, false, true));
    this.wood.add(model(Scene.undergrowth(place), painted, false, true));
    if (look.water) {
      const lake = model(Scene.lake(), this.water ||= shiny({ vertexColors: true, roughness: 0.28 }), false, true);
      lake.position.y = -13;
      this.wood.add(lake);
    }
    for (const sign of Trail.signs()) this.wood.add(this.sign(sign));
    this.ambient();
    this.placeFinish();
    this.survey();
    this.shadows = true;
    this.wake();
  }
  groundModel(place) {
    const paper = this.paper ||= document.createElement('canvas');
    paper.width = this.small ? 2048 : 3250;
    paper.height = Math.round(paper.width * Trail.WORLD.h / Trail.WORLD.w);
    Ground.paint(paper.getContext('2d'), place, paper.width / Trail.WORLD.w);
    if (this.groundMap) this.groundMap.dispose();
    const map = this.groundMap = new CanvasTexture(paper);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    return model(Scene.ground(place), matte({ map }), false, true);
  }
  // Ground beyond the board, so the horizon never shows an edge.
  skirt(look) {
    const m = new Mesh(new PlaneGeometry(20000, 20000), matte({ color: look.ground }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(Trail.WORLD.w / 2, -140, Trail.WORLD.h / 2);
    return m;
  }
  sign(at) {
    const wood = at.sub ? '#1b1b1b' : this.place === 'winter' ? '#7b6248' : '#7a5c3c';
    const paper = document.createElement('canvas'), g = paper.getContext('2d');
    paper.width = 256; paper.height = 128;
    g.fillStyle = wood; g.fillRect(0, 0, 256, 128);
    if (!at.sub) { g.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 0; i < 6; i++) g.fillRect(0, i * 20 + 16, 256, 4); }
    g.fillStyle = '#F8F8FF'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (at.sub) g.fillRect(0, 58, 256, 10);
    const font = getComputedStyle(document.body).fontFamily;
    g.font = '600 ' + (at.sub ? 46 : 66) + 'px ' + font;
    g.fillText(at.text, 128, at.sub ? 33 : 66, 244);
    if (at.sub) { g.font = '600 33px ' + font; g.fillText(at.sub, 128, 97, 244); }
    const map = new CanvasTexture(paper);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    const group = new Group(), plain = matte({ color: wood });
    const post = new Mesh(new BoxGeometry(5, 52, 5), plain), board = new Mesh(new BoxGeometry(52, 26, 4), plain);
    const face = new Mesh(new PlaneGeometry(52, 26), matte({ map }));
    post.position.set(0, 26, -1);
    board.position.y = 52;
    face.position.set(0, 52, 2.05);
    post.castShadow = board.castShadow = true;
    group.add(post, board, face);
    group.position.set(at.x, Trail.heightAt(this.place, at.x, at.y), at.y);
    return group;
  }
  setPegStyle(style) {
    if (style === this.style) return;
    this.style = style;
    for (const pair of this.units) for (const peg of pair) peg.dress(style);
    this.placeFinish();
    this.shadows = true;
    this.wake();
  }
  // What waits at the end of the trail, to match the pegs in use.
  placeFinish() {
    if (!this.place || !this.style) return;
    const kind = Pegs.styleOf(this.style), at = Trail.finishSpot(), lamp = End.FINISH_LIGHT[kind];
    this.endings ||= {
      paint: shiny({ vertexColors: true, roughness: 0.75 }),
      brass: shiny({ color: '#edbf62', metalness: 0.15, roughness: 0.28, side: DoubleSide }),
      ember: shiny({ vertexColors: true, color: '#ffc56b', emissive: new Color(0.75, 0.24, 0.03), side: DoubleSide })
    };
    clear(this.finish);
    for (const part of End.finishParts(kind)) this.finish.add(model(part, this.endings[part.finish], part.finish !== 'ember', true));
    // Kept, dark, where there is no lamp: a change in the number of lights
    // would make the browser build every material again.
    const light = new PointLight('#ffb060', lamp ? lamp[2] * 5000 : 0, 320, 2);
    if (lamp) light.position.set(0, lamp[0], lamp[1]);
    this.finish.add(light);
    this.finish.scale.setScalar(1.15);
    this.finish.position.set(at.x, Trail.heightAt(this.place, at.x, at.y) - 1, at.y);
  }

  // ---- Life along the trail: a campfire, a fox or a hare, a few birds.
  ambient() {
    const place = this.place, [fireAt, critterAt, birdsAt] = Trail.ambientSpots(), birds = Scene.birdParts();
    const stand = (group, at) => { group.position.set(at.x, Trail.heightAt(place, at.x, at.y), at.y); this.wood.add(group); return group; };

    const fire = stand(new Group(), fireAt);
    fire.scale.setScalar(1.5);
    fire.add(model(Scene.campfireParts(place === 'winter' ? '#7c8592' : '#6d6a62'), painted, true, true));
    this.flames = [['#ffb347', 6, 20, 0, 0], ['#ff7a2a', 4.5, 15, 3, 2], ['#ffd27a', 3.5, 12, -3, -2]].map((f) => {
      const m = model(birds.flame, shiny({ color: f[0], emissive: new Color(0.7, 0.39, 0.14), transparent: true, opacity: 0.92 }));
      m.position.set(f[3], 8, f[4]);
      m.userData = f;
      fire.add(m);
      return m;
    });
    this.smoke = [0, 1, 2, 3, 4, 5].map(() => {
      const m = model(birds.puff, matte({ color: '#c8c8c8', transparent: true, depthWrite: false }));
      fire.add(m);
      return m;
    });
    this.fireLight = new PointLight('#ff9a4a', 1, 420, 2);
    this.fireLight.position.y = 30;
    fire.add(this.fireLight);

    const fox = place !== 'winter', parts = Scene.critterParts(fox, fox ? '#c0652b' : '#e4e7ec', fox ? '#f2e8dc' : '#f7f8fa');
    const critter = this.critter = stand(new Group(), critterAt);
    const body = new Group(), head = model(parts.head, painted, true);
    head.position.set(...parts.headAt);
    body.add(model(parts.body, painted, true), head);
    critter.add(body);
    critter.userData = { fox, body, head, facing: Trail.rng(place.length * 17 + 3)() };

    const flock = stand(new Group(), birdsAt), both = matte({ vertexColors: true, side: DoubleSide });
    this.birds = [0, 1, 2, 3].map(() => {
      const bird = new Group(), left = model(birds.wing, both, true), right = model(birds.wing, both, true);
      right.scale.x = -1;
      bird.add(model(birds.body, painted, true), left, right);
      bird.userData = { left, right };
      flock.add(bird);
      return bird;
    });
  }
  animate() {
    const t = this.still ? 0 : this.life;
    this.flames.forEach((m, i) => {
      const f = m.userData;
      m.scale.set(f[1], f[2] * (1 + 0.18 * Math.sin(t / (70 + i * 23) + i) + 0.08 * Math.sin(t / 37 + i * 3)), f[1]);
    });
    this.fireLight.intensity = 9000 * (0.85 + 0.2 * Math.sin(t / 83) + 0.1 * Math.sin(t / 41));
    this.smoke.forEach((m, i) => {
      const p = (t / 4200 + i / 6) % 1;
      m.position.set(Math.sin(p * 5 + i) * 6 + p * 18, 28 + p * 120, Math.cos(p * 4 + i) * 5);
      m.scale.setScalar(0.6 + p * 2.2);
      m.material.opacity = 0.32 * (1 - p);
    });
    const c = this.critter.userData, cyc = (t / 1000) % 7;
    this.critter.rotation.y = c.facing * Math.PI * 2 + Math.floor(t / 7000) * 1.7;
    c.body.position.y = (cyc > 5.2 && cyc < 5.8 ? Math.sin((cyc - 5.2) / 0.6 * Math.PI) : 0) * (c.fox ? 6 : 10);
    c.head.rotation.set(cyc > 2 && cyc < 3.2 ? 0.35 * Math.sin((cyc - 2) / 1.2 * Math.PI) : 0, Math.sin(t / 1700) * 0.7 * (cyc < 5 ? 1 : 0.2), 0);
    this.birds.forEach((bird, i) => {
      const r = 70 + i * 22, ph = i * 1.6, a = t * (0.00042 + i * 0.00005) + ph;
      const flap = Math.sin(t / 110 + ph * 3) * 0.7 * (Math.sin(t / 2300 + ph) > -0.3 ? 1 : 0.15);
      bird.position.set(Math.cos(a) * r, 150 + i * 14 + Math.sin(t / 900 + ph) * 8, Math.sin(a) * r * 0.7);
      bird.rotation.y = -a;
      bird.userData.left.rotation.z = flap;
      bird.userData.right.rotation.z = -flap;
    });
  }
  // Which of the fire, the animal and the birds can be seen from here.
  survey() {
    this.aim();
    this.lifeSeen = Trail.ambientSpots().map((at, i) => {
      const reach = i === 2 ? 220 : 40, top = i === 2 ? 210 : 150;
      const c = [[-reach, 0], [reach, 0], [-reach, top], [reach, top]].map((c) => this.project(at.x + c[0], at.y, c[1]));
      const xs = c.map((p) => p.x), ys = c.map((p) => p.y);
      return Math.max(...xs) > 0 && Math.min(...xs) < this.width && Math.max(...ys) > 0 && Math.min(...ys) < this.height;
    });
  }
  // A front peg that has eyes blinks now and then.
  blinkNow() {
    if (this.still || document.hidden || performance.now() - this.touched > LIFE_LASTS || !['frogs', 'birds', 'toadstools'].includes(this.style)) return;
    this.lastBlink = 3 - (this.lastBlink || 1);
    this.blink = this.lastBlink;
    this.wake();
    setTimeout(() => { this.blink = 0; this.wake(); }, 130);
  }

  // ---- Frames. One is drawn when something asks (`wake`), and they keep
  // coming while the game's clock has a reason to run.
  get ticking() { return this.busy() || !!this.flight || this.now < this.hopsEnd; }
  wake() {
    if (this.asked || document.hidden) return;
    clearTimeout(this.nap);
    this.nap = 0;
    this.asked = requestAnimationFrame((time) => this.frame(time));
  }
  frame(time) {
    this.asked = 0;
    const gone = this.last ? Math.min(100, time - this.last) : 16;
    const ticking = this.ticking;
    if (ticking) { this.now += gone; this.gauge(gone); }
    if (!this.still) this.life += gone;
    if (this.flight) this.fly();
    this.draw(ticking);
    for (const f of [...this.frames]) f(this.now);
    this.last = time;
    if (this.ticking) this.wake();
    else if (!this.asked && !this.still && this.lifeSeen.includes(true) && time - this.touched < LIFE_LASTS) {
      this.nap = setTimeout(() => { this.nap = 0; this.wake(); }, LIFE_EVERY - 8);
    } else if (!this.asked) this.last = 0;
  }
  draw(moved) {
    if (!this.place) return;
    this.aim();
    this.animate();
    for (const pair of this.units) for (const peg of pair) peg.pose(this.now, this.place, peg.leader && this.blink === peg.player + 1);
    if (moved || this.shadows) { this.renderer.shadowMap.needsUpdate = true; this.shadows = false; }
    this.renderer.render(this.stage, this.camera);
  }
  // Draws fewer points where the device can't keep up.
  gauge(gone) {
    this.pace = (this.pace || 16) * 0.95 + gone * 0.05;
    this.paced = (this.paced || 0) + 1;
    if (this.paced > 60 && this.pace > 30 && this.sharpness > 1) {
      this.sharpness = Math.max(1, this.sharpness - 0.5);
      this.paced = 0;
      this.pace = 16;
      this.resize();
    }
  }
  resize() {
    const box = this.canvas.parentElement;
    this.width = Math.max(1, box.clientWidth);
    this.height = Math.max(1, box.clientHeight);
    this.renderer.setPixelRatio(Camera.drawSize(this.width, this.height, this.sharpness).width / this.width);
    this.renderer.setSize(this.width, this.height, false);
    const reach = Math.tan(FOV * RAD / 2) * this.width / this.height;       // half the width seen, at a distance of 1
    this.tall = this.width < this.height * 0.8;
    this.base = Math.max(700, Math.min(this.tall ? 1350 : 2000, 520 / reach));
    this.ahead = this.tall ? 285 : 150;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    if (this.place) this.survey();
    this.shadows = true;
    this.wake();
  }

  // ---- The camera.
  // The point it looks at, short of the board's near edge on a tall screen.
  get middle() { return this.middleAt(this.camY); }
  middleAt(y) { return Math.min(y + this.ahead, this.tall ? Trail.WORLD.h - 270 : 1e9); }
  aim() {
    const r = this.base * (1 + this.lift * 1.7), z = this.middle;
    this.camera.position.set(this.camX, Math.sin(PITCH * RAD) * r, z + Math.cos(PITCH * RAD) * r);
    this.camera.updateMatrixWorld();
    this.stage.fog.near = r * 0.88;
    this.stage.fog.far = r * 2.6;
    // The sun moves in whole steps, so shadows don't shimmer as it follows.
    const step = 16, x = Math.round(this.camX / step) * step, y = Math.round((z - 100) / step) * step;
    this.sun.target.position.set(x, 0, y);
    this.sun.position.set(x - 760, 1540, y + 690);
  }
  // Where a point of the board lands on the page; `up` lifts it off the ground.
  project(x, y, up = 0) {
    const p = new Vector3(x, Trail.heightAt(this.place, x, y) + up, y).project(this.camera);
    return { x: (p.x + 1) / 2 * this.width, y: (1 - p.y) / 2 * this.height };
  }
  // Whether a peg at `pt` is in plain sight with the camera resting at `at`,
  // or as it is now. `covers` lists the panels over the trail.
  sees(at, pt, covers) {
    const x = at ? at.x : this.camX, z = this.middleAt(at ? at.y : this.camY);
    return Camera.clear({ x, z, r: this.base, width: this.width, height: this.height }, pt, Trail.heightAt(this.place, pt.x, pt.y), covers);
  }
  framesFor(path, back, rival, covers) { return Camera.frames(path, back, rival, (at, pt) => this.sees(at, pt, covers)); }
  rest(pt) {
    this.flight = null;
    this.camX = pt.x; this.camY = pt.y; this.lift = 0;
    this.survey();
    this.shadows = true;
    this.wake();
  }
  // Flies to a point of the board, and settles when it is there.
  lookAt(pt) {
    return new Promise((done) => {
      const dist = Math.hypot(pt.x - this.camX, pt.y - this.camY);
      if (!this.flight && dist < 4) return done(false);
      if (this.flight) this.flight.done(false);
      if (this.still) { this.rest(pt); return done(true); }
      this.flight = { fromX: this.camX, fromY: this.camY, toX: pt.x, toY: pt.y, peak: Math.min(0.55, dist / 2200),
                      duration: Math.max(800, Math.min(1900, 600 + dist * 0.9)), t0: this.now, done };
      this.lifeSeen = [true, true, true];
      this.wake();
    });
  }
  fly() {
    const f = this.flight, t = Math.min(1, (this.now - f.t0) / f.duration);
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    this.camX = f.fromX + (f.toX - f.fromX) * e;
    this.camY = f.fromY + (f.toY - f.fromY) * e;
    this.lift = t < 1 ? f.peak * Math.sin(Math.PI * t) : 0;
    if (t >= 1) { this.flight = null; this.survey(); f.done(true); }
  }
  // Dragging the trail looks along it.
  drag(dx, dy) {
    if (this.flight) return;
    const k = 2 * Math.tan(FOV * RAD / 2) * this.base / this.height;
    this.camX = Math.max(500, Math.min(Trail.WORLD.w - 500, this.camX - dx * k));
    this.camY = Math.max(450, Math.min(Trail.WORLD.h - 450, this.camY - dy * k / Math.sin(PITCH * RAD)));
    this.survey();
    this.shadows = true;
    this.wake();
  }

  // ---- Moving pegs. The back peg leapfrogs the front one, hole by hole.
  setPegs(player, front, back) {
    this.fronts[player] = front;
    this.backs[player] = back;
    this.moving[player] = false;
    this.settle(player);
  }
  // One hop forward for the climbing peg, to `hole`, taking `ms`. It clears
  // its partner with the highest hop of all.
  stepBack(player, hole, ms) {
    const peg = this.units[player][1], before = this.backs[player];
    this.backs[player] = hole;
    this.moving[player] = true;
    peg.from = before;
    peg.step = !peg.step;
    peg.high = before < this.fronts[player] && hole > this.fronts[player] ? 58 : peg.kind === 'frogs' || peg.kind === 'birds' ? 26 : 13;
    peg.hopFor = Math.max(1, ms);
    peg.hopAt = this.now;
    this.hopsEnd = this.now + ms;
    this.settle(player);
  }
  settle(player) {
    const [front, back] = this.units[player], f = this.fronts[player], b = this.backs[player], moving = this.moving[player];
    front.hole = f;
    front.nudge = player === 1 && !f ? 22 : 0;
    back.hole = b;
    back.front = moving;
    back.nudge = b === f && !moving ? (player ? -24 : -46) : 0;
    this.shadows = true;
    this.wake();
  }
}

// Stands in for the trail where the browser can't draw it: the same clock,
// and a flight is over at once.
export class NoWoods {
  constructor() {
    Object.assign(this, { now: 0, busy: () => false, frames: new Set(), fronts: [0, 0], backs: [0, 0], camX: 0, camY: 0, middle: 0, lift: 0 });
    this.width = 1; this.height = 1;
  }
  wake() {
    if (this.asked) return;
    this.asked = requestAnimationFrame((time) => {
      this.asked = 0;
      if (this.busy()) this.now += this.last ? Math.min(100, time - this.last) : 16;
      this.last = time;
      for (const f of [...this.frames]) f(this.now);
      if (this.busy()) this.wake(); else this.last = 0;
    });
  }
  setPlace() {}
  setPegStyle() {}
  drag() {}
  project() { return null; }
  rest() { this.wake(); }
  lookAt() { return Promise.resolve(false); }
  framesFor() { return []; }
  setPegs(player, front, back) { this.fronts[player] = front; this.backs[player] = back; this.wake(); }
  stepBack(player, hole) { this.backs[player] = hole; }
}
