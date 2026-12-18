const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadAppContext() {
  const makeEl = () => ({
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    style: {},
    setAttribute() {},
    addEventListener() {},
    querySelector: () => makeEl(),
    querySelectorAll: () => [],
    appendChild() {},
    getContext: () => ({
      clearRect() {}, createRadialGradient: () => ({ addColorStop() {} }),
      createLinearGradient: () => ({ addColorStop() {} }),
      beginPath() {}, arc() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {},
      closePath() {}, save() {}, restore() {}, translate() {}, rotate() {},
      fillRect() {}, strokeRect() {}, fillText() {}
    }),
    options: [],
    value: '',
    textContent: ''
  });

  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v))
  };

  const ctx = {
    console,
    Math,
    Date,
    Set,
    Map,
    Number,
    String,
    Boolean,
    Object,
    Array,
    Promise,
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    performance: { now: () => 1000 },
    navigator: {},
    screen: {},
    sessionStorage: storage,
    localStorage: storage,
    document: {
      documentElement: { style: { setProperty() {} } },
      getElementById: () => makeEl(),
      querySelectorAll: () => [],
      addEventListener() {},
      createElement: () => makeEl()
    },
    window: {
      location: { hostname: 'localhost', protocol: 'https:' },
      addEventListener() {},
      innerWidth: 1280,
      innerHeight: 720
    },
    firebase: {
      apps: [],
      database: { ServerValue: { TIMESTAMP: { '.sv': 'timestamp' } } }
    }
  };
  ctx.globalThis = ctx;

  const code = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  vm.createContext(ctx);
  vm.runInContext(code + '\n;globalThis.__testState = state; CombatFX.canvas = { width: 1280, height: 720 };', ctx, { filename: 'app.js' });
  ctx.state = ctx.__testState;
  return ctx;
}

test('computeShieldedDamage absorbs with shield before HP', () => {
  const ctx = loadAppContext();
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.computeShieldedDamage(100, 50, 30))), { nextShield: 20, nextHp: 100 });
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.computeShieldedDamage(100, 20, 45))), { nextShield: 0, nextHp: 75 });
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.computeShieldedDamage(10, 0, 50))), { nextShield: 0, nextHp: 0 });
});

test('haversineDistance and calculateBearing handle zero and cardinal points', () => {
  const ctx = loadAppContext();
  assert.equal(ctx.haversineDistance(37.7749, -122.4194, 37.7749, -122.4194), 0);
  const north = ctx.calculateBearing(0, 0, 1, 0);
  const east = ctx.calculateBearing(0, 0, 0, 1);
  assert.ok(Math.abs(north - 0) < 0.01);
  assert.ok(Math.abs(east - 90) < 0.01);
});

test('handleIncomingEvent ignores stale events and deduplicates recent ones', () => {
  const ctx = loadAppContext();
  ctx.state.inMatch = true;
  ctx.state.firebaseReady = true;
  ctx.state.isSoloTest = false;
  ctx.state.location = { lat: 37.7749, lng: -122.4194, accuracy: 5, heading: 0 };

  const now = Date.now();
  ctx.handleIncomingEvent('evt_stale', {
    type: 'smoke',
    senderId: 'other_player',
    radiusMeters: 15,
    origin: { lat: 37.7749, lng: -122.4194 },
    createdAt: now - 10000
  });
  assert.equal(ctx.state.processedEventIds.has('evt_stale'), false);

  ctx.handleIncomingEvent('evt_1', {
    type: 'smoke',
    senderId: 'other_player',
    radiusMeters: 15,
    origin: { lat: 37.7749, lng: -122.4194 },
    createdAt: now - 1000
  });
  assert.equal(ctx.state.processedEventIds.has('evt_1'), true);
});

test('onTargetHit aborts transaction on dead target without awarding points', async () => {
  const ctx = loadAppContext();
  ctx.state.inMatch = true;
  ctx.state.isDead = false;
  ctx.state.roomCode = '1234';
  ctx.state.score = 0;
  ctx.state.db = {};
  ctx.window.fbSdk = {
    doc: () => ({}),
    serverTimestamp: () => 'ts',
    increment: (n) => n,
    updateDoc: async () => {},
    runTransaction: async (_db, fn) => fn({
      get: async () => ({ exists: () => true, data: () => ({ name: 'DEAD_OP', hp: 0, shield: 0 }) }),
      update: () => { throw new Error('Should not update dead target'); }
    })
  };

  await ctx.onTargetHit('dead_op');
  assert.equal(ctx.state.score, 0);
});

test('enterGameHud resets ammo and cooldowns, leaveRoom clears processedEventIds', async () => {
  const ctx = loadAppContext();
  ctx.state.ammo.sniper = 0;
  ctx.state.cooldowns.frag = 999999;
  ctx.state.processedEventIds.add('evt_old');

  ctx.enterGameHud();
  assert.equal(ctx.state.ammo.sniper, 5);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.state.cooldowns)), {});

  await ctx.leaveRoom();
  assert.equal(ctx.state.processedEventIds.size, 0);
});

test('findLiveTargetInSight selects alive opponent in compass cone and ignores behind/dead', () => {
  const ctx = loadAppContext();
  ctx.state.location = { lat: 0, lng: 0, accuracy: 5, heading: 0 };
  ctx.state.compassHeading = 0; // Facing North
  ctx.state.players = {
    dead_north: { name: 'DEAD', hp: 0, location: { lat: 0.0002, lng: 0 } },
    alive_south: { name: 'SOUTH', hp: 100, location: { lat: -0.0002, lng: 0 } },
    alive_north: { name: 'NORTH', hp: 100, location: { lat: 0.0003, lng: 0 } }
  };
  assert.equal(ctx.findLiveTargetInSight(), 'alive_north');
});
