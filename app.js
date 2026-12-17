/* ==========================================================================
   KALI AR v2.0 — WEB AR MULTIPLAYER LASER TAG & TACTICAL COMBAT ENGINE
   Vanilla JS + Firebase Realtime Database Compat SDK v10 (No build step)
   ========================================================================== */

/**
 * --------------------------------------------------------------------------
 * FIREBASE CONFIGURATION (PASTE YOUR FIREBASE CONSOLE KEYS HERE)
 * --------------------------------------------------------------------------
 * How to configure for your own Firebase project:
 * 1. Go to https://console.firebase.google.com/ and open/create your project.
 * 2. Build -> Realtime Database -> Create Database (start in test mode for dev).
 * 3. Project Settings (gear icon) -> General -> Your apps -> Add Web App (</>).
 * 4. Replace the values in `firebaseConfig` below with your project's keys.
 */
const firebaseConfig = {
  apiKey: "AIzaSyChajpav0nDLrI3s8GayJlRqRYqw3lx4Mk",
  authDomain: "kali-ar.firebaseapp.com",
  databaseURL: "https://kali-ar-default-rtdb.firebaseio.com",
  projectId: "kali-ar",
  storageBucket: "kali-ar.firebasestorage.app",
  messagingSenderId: "970057276401",
  appId: "1:970057276401:web:5ba2ca4ebb0193098c4250",
  measurementId: "G-RLSHWGJEJ6"
};

/**
 * --------------------------------------------------------------------------
 * CONFIGURABLE THROWABLE BLAST RADII (IN METERS)
 * --------------------------------------------------------------------------
 */
const BLAST_RADII = {
  smoke: 15,
  flashbang: 12,
  emp: 20,
  frag: 10
};

/* ==========================================================================
   ARSENAL DEFINITIONS (6 GUNS, 4 THROWABLES, 2 TACTICAL)
   ========================================================================== */
const GUNS = {
  pulse: {
    id: 'pulse',
    name: 'PULSE PISTOL',
    color: '#00ffcc',
    damage: 15,
    maxAmmo: 20,
    fireRateMs: 160,
    reloadMs: 1050,
    fireMode: 'tap',
    beamClass: ''
  },
  smg: {
    id: 'smg',
    name: 'DUAL SMG',
    color: '#00ff66',
    damage: 8,
    maxAmmo: 40,
    fireRateMs: 85,
    reloadMs: 1350,
    fireMode: 'auto',
    beamClass: ''
  },
  plasma: {
    id: 'plasma',
    name: 'PLASMA BLASTER',
    color: '#ff0055',
    damage: 30,
    maxAmmo: 8,
    fireRateMs: 420,
    reloadMs: 1400,
    fireMode: 'tap',
    beamClass: 'wide'
  },
  rail: {
    id: 'rail',
    name: 'RAIL SNIPER',
    color: '#ffdd00',
    damage: 75,
    maxAmmo: 3,
    fireRateMs: 1000,
    reloadMs: 1850,
    fireMode: 'tap',
    beamClass: 'piercing',
    zoomOverlay: true
  },
  scatter: {
    id: 'scatter',
    name: 'SCATTER SHOTGUN',
    color: '#aa00ff',
    damage: 45,
    maxAmmo: 5,
    fireRateMs: 680,
    reloadMs: 1600,
    fireMode: 'tap',
    beamClass: 'wide',
    heavyShake: true
  },
  arc: {
    id: 'arc',
    name: 'ARC TESLA GUN',
    color: '#00aaff',
    damage: 12,
    maxAmmo: 50,
    fireRateMs: 130,
    reloadMs: 1700,
    fireMode: 'beam',
    beamClass: 'arc'
  }
};

const THROWABLES = {
  smoke: {
    id: 'smoke',
    name: 'SMOKE BOMB',
    color: '#d8e2ec',
    radiusMeters: BLAST_RADII.smoke,
    durationMs: 6000,
    cooldownMs: 10000
  },
  flashbang: {
    id: 'flashbang',
    name: 'FLASHBANG',
    color: '#ffdd00',
    radiusMeters: BLAST_RADII.flashbang,
    durationMs: 4000,
    cooldownMs: 12000
  },
  emp: {
    id: 'emp',
    name: 'EMP GRENADE',
    color: '#00aaff',
    radiusMeters: BLAST_RADII.emp,
    durationMs: 5000,
    cooldownMs: 15000
  },
  frag: {
    id: 'frag',
    name: 'PLASMA FRAG',
    color: '#ff0055',
    radiusMeters: BLAST_RADII.frag,
    durationMs: 800,
    cooldownMs: 14000
  }
};

const TACTICAL = {
  shield: {
    id: 'shield',
    name: 'ENERGY SHIELD',
    color: '#00ffcc',
    maxShield: 50,
    durationMs: 8000,
    cooldownMs: 16000
  },
  medkit: {
    id: 'medkit',
    name: 'NANO MEDKIT',
    color: '#00ff66',
    healAmount: 40,
    durationMs: 3000,
    cooldownMs: 14000
  }
};

/* ==========================================================================
   APPLICATION STATE
   ========================================================================== */
const state = {
  playerId: getOrCreatePlayerId(),
  playerName: localStorage.getItem('kali_player_name') || '',
  roomCode: null,
  isHost: false,
  isSoloTest: false,
  inMatch: false,

  hp: 100,
  maxHp: 100,
  shield: 0,
  maxShield: 50,
  score: 0,
  isDead: false,
  respawnTimerId: null,

  // Active Arsenal selection
  selectedKind: 'gun', // 'gun' | 'throwable' | 'tactical'
  selectedId: 'pulse',
  currentGun: 'pulse',
  ammo: {
    pulse: GUNS.pulse.maxAmmo,
    smg: GUNS.smg.maxAmmo,
    plasma: GUNS.plasma.maxAmmo,
    rail: GUNS.rail.maxAmmo,
    scatter: GUNS.scatter.maxAmmo,
    arc: GUNS.arc.maxAmmo
  },
  lastFireTime: 0,
  isReloading: false,
  reloadAnimFrame: null,
  isHoldingFire: false,
  autoFireIntervalId: null,
  arcRafId: null,

  // Cooldowns { itemId: expiresAtMs }
  cooldowns: {},

  // Active Status Effects
  isEmpJammed: false,
  empTimerId: null,
  smokeTimerId: null,
  flashTimerId: null,
  shieldTimerId: null,
  medkitIntervalId: null,
  medkitTimerId: null,

  // Camera
  cameraStream: null,
  facingMode: 'environment',
  cameraStatus: 'Standby',

  // GPS & Compass
  gpsWatchId: null,
  gpsStatus: 'Standby',
  mockGpsEnabled: false,
  friendlyFireTest: false,
  mockGpsTimerId: null,
  location: { lat: null, lng: null, accuracy: null, heading: 0 },
  compassHeading: 0,

  // Multiplayer & Radar FX
  firebaseReady: false,
  db: null,
  players: {},
  roomMetaRef: null,
  roomPlayersRef: null,
  roomEventsRef: null,
  selfPlayerRef: null,
  processedEventIds: new Set(),
  mockTargets: {},
  radarShockwaves: [], // { type, color, origin, maxRadiusMeters, startTime, durationMs }
  radarSweepAngle: 0,
  radarRafId: null
};

/* ==========================================================================
   DOM ELEMENTS
   ========================================================= */
const el = {
  screenLobby: document.getElementById('screen-lobby'),
  screenGame: document.getElementById('screen-game'),
  screenEliminated: document.getElementById('screen-eliminated'),

  httpsWarning: document.getElementById('https-warning'),
  firebaseWarning: document.getElementById('firebase-warning'),
  lobbyError: document.getElementById('lobby-error'),

  playerNameInput: document.getElementById('player-name-input'),
  btnEnableHw: document.getElementById('btn-enable-hw'),
  camStatusBadge: document.getElementById('cam-status-badge'),
  gpsStatusBadge: document.getElementById('gps-status-badge'),
  toggleMockGpsLobby: document.getElementById('toggle-mock-gps-lobby'),
  toggleFriendlyFireLobby: document.getElementById('toggle-friendly-fire-lobby'),

  roomEntryPanel: document.getElementById('room-entry-panel'),
  roomLobbyPanel: document.getElementById('room-lobby-panel'),
  btnCreateRoom: document.getElementById('btn-create-room'),
  joinCodeInput: document.getElementById('join-code-input'),
  btnJoinRoom: document.getElementById('btn-join-room'),
  btnSoloTest: document.getElementById('btn-solo-test'),

  lobbyRoomCode: document.getElementById('lobby-room-code'),
  btnCopyCode: document.getElementById('btn-copy-code'),
  lobbyPlayerCount: document.getElementById('lobby-player-count'),
  lobbyPlayersList: document.getElementById('lobby-players-list'),
  btnStartMatch: document.getElementById('btn-start-match'),
  waitingHostMsg: document.getElementById('waiting-host-msg'),
  btnLeaveRoom: document.getElementById('btn-leave-room'),

  // Game HUD & FX
  arCamera: document.getElementById('ar-camera'),
  cameraFallbackTag: document.getElementById('camera-fallback-tag'),
  hudViewport: document.getElementById('hud-viewport'),
  laserBeam: document.getElementById('laser-beam'),
  muzzleFlash: document.getElementById('muzzle-flash'),
  arcLightningCanvas: document.getElementById('arc-lightning-canvas'),
  railZoomOverlay: document.getElementById('rail-zoom-overlay'),
  smokeOverlay: document.getElementById('smoke-overlay'),
  flashbangOverlay: document.getElementById('flashbang-overlay'),
  empOverlay: document.getElementById('emp-overlay'),
  fragBurstOverlay: document.getElementById('frag-burst-overlay'),
  shieldOverlay: document.getElementById('shield-overlay'),
  medkitOverlay: document.getElementById('medkit-overlay'),
  damageVignette: document.getElementById('damage-vignette'),
  hitmarker: document.getElementById('hitmarker'),

  hpValue: document.getElementById('hp-value'),
  hpFill: document.getElementById('hp-fill'),
  shieldValue: document.getElementById('shield-value'),
  shieldFill: document.getElementById('shield-fill'),
  hudWeaponName: document.getElementById('hud-weapon-name'),
  hudAmmoCount: document.getElementById('hud-ammo-count'),
  hudRoomBadge: document.getElementById('hud-room-badge'),
  btnSwitchCamera: document.getElementById('btn-switch-camera'),
  btnToggleLeaderboard: document.getElementById('btn-toggle-leaderboard'),
  btnExitMatch: document.getElementById('btn-exit-match'),

  radarCanvas: document.getElementById('gps-radar'),
  radarEmpStatic: document.getElementById('radar-emp-static'),
  radarGpsDot: document.getElementById('radar-gps-dot'),
  radarGpsLabel: document.getElementById('radar-gps-label'),
  radarDistanceReadout: document.getElementById('radar-distance-readout'),
  btnToggleMockGpsHud: document.getElementById('btn-toggle-mock-gps-hud'),

  targetSelect: document.getElementById('target-select'),
  btnHitTest: document.getElementById('btn-hit-test'),
  btnToggleFriendlyFireHud: document.getElementById('btn-toggle-friendly-fire-hud'),
  selfTestRange: document.getElementById('self-test-range'),
  hudToast: document.getElementById('hud-toast'),
  crosshair: document.getElementById('crosshair'),

  reloadBarContainer: document.getElementById('reload-bar-container'),
  reloadProgressFill: document.getElementById('reload-progress-fill'),
  btnReload: document.getElementById('btn-reload'),
  btnFire: document.getElementById('btn-fire'),
  btnFireLabel: document.getElementById('btn-fire-label'),

  arsenalDrawer: document.getElementById('arsenal-drawer'),
  btnCollapseArsenal: document.getElementById('btn-collapse-arsenal'),
  arsenalTabs: document.querySelectorAll('.arsenal-tab'),
  tabGuns: document.getElementById('tab-guns'),
  tabThrowables: document.getElementById('tab-throwables'),
  tabTactical: document.getElementById('tab-tactical'),
  arsenalItems: document.querySelectorAll('.arsenal-item'),

  leaderboardModal: document.getElementById('leaderboard-modal'),
  btnCloseLeaderboard: document.getElementById('btn-close-leaderboard'),
  leaderboardList: document.getElementById('leaderboard-list'),

  eliminatedByText: document.getElementById('eliminated-by-text'),
  respawnCountdown: document.getElementById('respawn-countdown')
};

/* ==========================================================================
   INITIALIZATION
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  registerServiceWorker();
  checkHttpsSecurity();
  initFirebase();
  restoreInputs();
  bindEvents();
  selectArsenalItem('gun', 'pulse', false);
  updateHardwareBadges();
  startRadarLoop();
  startCooldownLoop();
});

function getOrCreatePlayerId() {
  let id = sessionStorage.getItem('kali_player_id');
  if (!id) {
    id = 'op_' + Math.random().toString(36).substring(2, 10);
    sessionStorage.setItem('kali_player_id', id);
  }
  return id;
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service Worker registration failed:', err);
    });
  }
}

function checkHttpsSecurity() {
  const isLocalhost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  if (window.location.protocol === 'http:' && !isLocalhost) {
    el.httpsWarning.classList.remove('hidden');
  }
}

function isFirebaseConfigured() {
  return (
    firebaseConfig &&
    firebaseConfig.apiKey &&
    !firebaseConfig.apiKey.includes('YOUR_') &&
    firebaseConfig.databaseURL &&
    !firebaseConfig.databaseURL.includes('YOUR_')
  );
}

function initFirebase() {
  if (!isFirebaseConfigured()) {
    el.firebaseWarning.classList.remove('hidden');
    state.firebaseReady = false;
    return;
  }

  try {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    state.db = firebase.database();
    state.firebaseReady = true;
    el.firebaseWarning.classList.add('hidden');
  } catch (err) {
    console.error('Firebase init error:', err);
    showLobbyError('Firebase initialization failed: ' + err.message);
    state.firebaseReady = false;
  }
}

function restoreInputs() {
  el.playerNameInput.value = state.playerName || '';
}

/* ==========================================================================
   EVENT BINDINGS
   ========================================================================== */
function bindEvents() {
  el.playerNameInput.addEventListener('input', () => {
    state.playerName = el.playerNameInput.value.trim();
    localStorage.setItem('kali_player_name', state.playerName);
  });

  el.btnEnableHw.addEventListener('click', async () => {
    SoundFX.unlock();
    clearLobbyError();
    await Promise.all([requestCamera(), requestGps()]);
  });

  el.toggleMockGpsLobby.addEventListener('change', (e) => setMockGpsMode(e.target.checked));
  el.btnToggleMockGpsHud.addEventListener('click', () => setMockGpsMode(!state.mockGpsEnabled));

  el.toggleFriendlyFireLobby.addEventListener('change', (e) => setFriendlyFireMode(e.target.checked));
  el.btnToggleFriendlyFireHud.addEventListener('click', () => setFriendlyFireMode(!state.friendlyFireTest));

  el.btnCreateRoom.addEventListener('click', () => { SoundFX.unlock(); createRoom(); });
  el.btnJoinRoom.addEventListener('click', () => { SoundFX.unlock(); joinRoom(); });
  el.btnSoloTest.addEventListener('click', () => { SoundFX.unlock(); launchSoloTestArena(); });

  el.btnCopyCode.addEventListener('click', () => copyRoomCode(state.roomCode));
  el.hudRoomBadge.addEventListener('click', () => copyRoomCode(state.roomCode));

  el.btnStartMatch.addEventListener('click', () => { SoundFX.unlock(); startMultiplayerMatch(); });
  el.btnLeaveRoom.addEventListener('click', () => leaveRoom());
  el.btnExitMatch.addEventListener('click', () => leaveRoom());
  el.btnSwitchCamera.addEventListener('click', () => switchCamera());

  el.btnToggleLeaderboard.addEventListener('click', () => {
    renderLeaderboard();
    el.leaderboardModal.classList.remove('hidden');
  });
  el.btnCloseLeaderboard.addEventListener('click', () => el.leaderboardModal.classList.add('hidden'));
  el.leaderboardModal.addEventListener('click', (e) => {
    if (e.target === el.leaderboardModal) el.leaderboardModal.classList.add('hidden');
  });

  // Fire / Use Button (supports single tap + hold-to-fire for SMG & Arc Beam)
  el.btnFire.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    SoundFX.unlock();
    startFireOrUse();
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((evt) => {
    el.btnFire.addEventListener(evt, () => stopHoldFire());
  });

  el.btnReload.addEventListener('click', () => {
    SoundFX.unlock();
    startReload();
  });

  el.btnHitTest.addEventListener('click', () => {
    SoundFX.unlock();
    const targetId = el.targetSelect.value;
    if (!targetId) {
      showHudToast('Select a target in TARGET & TEST first');
      return;
    }
    onTargetHit(targetId);
  });

  // Collapsible 3-Tab Arsenal Drawer
  el.btnCollapseArsenal.addEventListener('click', () => {
    const collapsed = el.arsenalDrawer.classList.toggle('collapsed');
    el.btnCollapseArsenal.textContent = collapsed ? '▴' : '▾';
  });

  el.arsenalTabs.forEach((tab) => {
    tab.addEventListener('click', () => switchArsenalTab(tab.dataset.tab));
  });

  el.arsenalItems.forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.unlock();
      selectArsenalItem(btn.dataset.kind, btn.dataset.id, true);
    });
  });

  // Desktop keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (!state.inMatch || state.isDead) return;
    if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      SoundFX.unlock();
      startFireOrUse();
    } else if (e.key === 'r' || e.key === 'R') {
      SoundFX.unlock();
      startReload();
    }
  });
  document.addEventListener('keyup', (e) => {
    if (e.code === 'Space') stopHoldFire();
  });

  window.addEventListener('deviceorientation', (e) => {
    if (typeof e.webkitCompassHeading === 'number') {
      state.compassHeading = e.webkitCompassHeading;
    } else if (typeof e.alpha === 'number') {
      state.compassHeading = (360 - e.alpha) % 360;
    }
  });
}

/* ==========================================================================
   LOBBY ALERTS & NAVIGATION
   ========================================================================== */
function showLobbyError(msg) {
  el.lobbyError.textContent = msg;
  el.lobbyError.classList.remove('hidden');
}

function clearLobbyError() {
  el.lobbyError.textContent = '';
  el.lobbyError.classList.add('hidden');
}

function showScreen(screenName) {
  el.screenLobby.classList.toggle('active', screenName === 'lobby');
  el.screenGame.classList.toggle('active', screenName === 'game');
}

let toastTimer = null;
function showHudToast(msg) {
  el.hudToast.textContent = msg;
  el.hudToast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.hudToast.classList.add('hidden'), 2400);
}

function copyRoomCode(code) {
  if (!code) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).then(() => showHudToast(`Copied Room #${code}`)).catch(() => showHudToast(`Room #${code}`));
  } else {
    showHudToast(`Room #${code}`);
  }
}

/* ==========================================================================
   CAMERA IMPLEMENTATION
   ========================================================================== */
async function requestCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    state.cameraStatus = 'Denied';
    el.arCamera.classList.add('camera-off');
    el.cameraFallbackTag.textContent = 'CYBER-GRID FALLBACK // CAMERA API UNAVAILABLE';
    updateHardwareBadges();
    return false;
  }

  stopCameraStream();

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: state.facingMode },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });

    state.cameraStream = stream;
    el.arCamera.srcObject = stream;
    el.arCamera.classList.remove('camera-off');
    state.cameraStatus = 'Locked';
    updateHardwareBadges();
    return true;
  } catch (err) {
    console.warn('Camera permission denied or unavailable:', err);
    state.cameraStatus = 'Denied';
    el.arCamera.classList.add('camera-off');
    el.cameraFallbackTag.textContent = 'CYBER-GRID FALLBACK // CAMERA BLOCKED';
    updateHardwareBadges();
    showLobbyError('Camera blocked or unavailable — using Cyber-Grid fallback background.');
    return false;
  }
}

function stopCameraStream() {
  if (state.cameraStream) {
    state.cameraStream.getTracks().forEach((track) => track.stop());
    state.cameraStream = null;
  }
}

async function switchCamera() {
  state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment';
  const ok = await requestCamera();
  if (ok) {
    showHudToast(state.facingMode === 'environment' ? 'REAR CAMERA' : 'FRONT CAMERA');
  }
}

/* ==========================================================================
   GPS, MOCK GPS & FRIENDLY FIRE TEST MODES
   ========================================================================== */
function requestGps() {
  if (state.mockGpsEnabled) {
    state.gpsStatus = 'Locked';
    updateHardwareBadges();
    return Promise.resolve(true);
  }

  if (!('geolocation' in navigator)) {
    state.gpsStatus = 'Denied';
    updateHardwareBadges();
    showLobbyError('GPS Geolocation is not supported by this browser.');
    return Promise.resolve(false);
  }

  state.gpsStatus = 'Searching';
  updateHardwareBadges();

  if (state.gpsWatchId !== null) {
    navigator.geolocation.clearWatch(state.gpsWatchId);
  }

  return new Promise((resolve) => {
    let settled = false;
    state.gpsWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (state.mockGpsEnabled) return;
        state.location = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 0),
          heading: typeof pos.coords.heading === 'number' && !Number.isNaN(pos.coords.heading)
            ? pos.coords.heading
            : state.compassHeading
        };
        state.gpsStatus = 'Locked';
        updateHardwareBadges();
        syncLocationToFirebase();
        if (!settled) { settled = true; resolve(true); }
      },
      (err) => {
        console.warn('GPS error:', err);
        if (state.mockGpsEnabled) return;
        state.gpsStatus = err.code === 1 ? 'Denied' : 'Searching';
        updateHardwareBadges();
        if (err.code === 1) {
          showLobbyError('GPS permission denied. Enable location or toggle Mock GPS (Test Mode).');
        }
        if (!settled) { settled = true; resolve(false); }
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 }
    );
  });
}

function setMockGpsMode(enabled) {
  state.mockGpsEnabled = enabled;
  el.toggleMockGpsLobby.checked = enabled;
  el.btnToggleMockGpsHud.textContent = enabled ? 'MOCK GPS: ON' : 'MOCK GPS: OFF';
  el.btnToggleMockGpsHud.classList.toggle('active', enabled);

  if (state.mockGpsTimerId) {
    clearInterval(state.mockGpsTimerId);
    state.mockGpsTimerId = null;
  }

  if (enabled) {
    if (state.gpsWatchId !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(state.gpsWatchId);
      state.gpsWatchId = null;
    }

    const baseLat = state.location.lat ?? 37.7749;
    const baseLng = state.location.lng ?? -122.4194;
    state.location = { lat: baseLat, lng: baseLng, accuracy: 4, heading: 0 };
    state.gpsStatus = 'Locked';
    seedMockTargets(baseLat, baseLng);
    updateHardwareBadges();
    syncLocationToFirebase();

    let tick = 0;
    state.mockGpsTimerId = setInterval(() => {
      tick += 0.25;
      if (state.mockTargets.mock_drone_near) {
        state.mockTargets.mock_drone_near.location.lat = baseLat + Math.sin(tick) * 0.00007;
        state.mockTargets.mock_drone_near.location.lng = baseLng + Math.cos(tick) * 0.00007;
      }
      if (state.mockTargets.mock_drone_far) {
        state.mockTargets.mock_drone_far.location.lat = baseLat - Math.cos(tick * 0.6) * 0.00024;
        state.mockTargets.mock_drone_far.location.lng = baseLng + Math.sin(tick * 0.6) * 0.00022;
      }
      refreshTargetDropdown();
    }, 1000);

    showHudToast('Mock GPS Active');
  } else {
    state.mockTargets = {};
    refreshTargetDropdown();
    requestGps();
  }
}

function setFriendlyFireMode(enabled) {
  state.friendlyFireTest = enabled;
  el.toggleFriendlyFireLobby.checked = enabled;
  el.btnToggleFriendlyFireHud.textContent = enabled ? 'SELF-TEST: ON' : 'SELF-TEST: OFF';
  el.btnToggleFriendlyFireHud.classList.toggle('active', enabled);
  if (state.inMatch) {
    showHudToast(enabled ? 'Self-Test ON (Grenades hit self)' : 'Self-Test OFF');
  }
}

function seedMockTargets(baseLat, baseLng) {
  state.mockTargets = {
    mock_drone_near: {
      name: 'DRONE-NEAR',
      hp: 100,
      maxHp: 100,
      shield: 0,
      score: 0,
      weapon: 'plasma',
      location: { lat: baseLat + 0.00006, lng: baseLng + 0.00006, accuracy: 4, heading: 180 }
    },
    mock_drone_far: {
      name: 'DRONE-FAR',
      hp: 100,
      maxHp: 100,
      shield: 25,
      score: 0,
      weapon: 'rail',
      location: { lat: baseLat - 0.00022, lng: baseLng + 0.00018, accuracy: 5, heading: 90 }
    }
  };
  refreshTargetDropdown();
}

function updateHardwareBadges() {
  applyBadgeStyle(el.camStatusBadge, state.cameraStatus);
  applyBadgeStyle(el.gpsStatusBadge, state.gpsStatus);

  el.radarGpsDot.className = 'gps-dot';
  if (state.gpsStatus === 'Locked') {
    el.radarGpsDot.classList.add('gps-locked');
    const acc = state.location.accuracy != null ? `±${state.location.accuracy}m` : 'LOCKED';
    el.radarGpsLabel.textContent = state.mockGpsEnabled ? 'MOCK' : acc;
  } else if (state.gpsStatus === 'Denied') {
    el.radarGpsDot.classList.add('gps-denied');
    el.radarGpsLabel.textContent = 'DENIED';
  } else {
    el.radarGpsDot.classList.add('gps-searching');
    el.radarGpsLabel.textContent = 'SEARCH';
  }
}

function applyBadgeStyle(badgeEl, status) {
  badgeEl.textContent = status;
  badgeEl.className = 'badge';
  if (status === 'Locked') badgeEl.classList.add('badge-locked');
  else if (status === 'Denied') badgeEl.classList.add('badge-denied');
  else badgeEl.classList.add('badge-searching');
}

/* ==========================================================================
   HAVERSINE DISTANCE, BEARING & GPS MINI-RADAR (WITH SHOCKWAVE RINGS)
   ========================================================================== */
function toRad(deg) { return (deg * Math.PI) / 180; }
function toDeg(rad) { return (rad * 180) / Math.PI; }

/**
 * Haversine distance in meters between two lat/lng coordinates.
 */
function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function calculateBearing(lat1, lng1, lat2, lng2) {
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/**
 * Offset a GPS coordinate northward by `meters` (used for Self-Test distance offset).
 */
function offsetLatMeters(lat, meters) {
  return lat + meters / 111320;
}

function getAllCombinedTargets() {
  const combined = { ...state.players };
  if (state.mockGpsEnabled || state.isSoloTest) {
    Object.assign(combined, state.mockTargets);
  }
  return combined;
}

function addRadarShockwave(type, origin, radiusMeters) {
  const def = THROWABLES[type];
  if (!def || !origin) return;
  state.radarShockwaves.push({
    type,
    color: def.color,
    origin,
    maxRadiusMeters: radiusMeters || def.radiusMeters,
    startTime: performance.now(),
    durationMs: 2200
  });
}

function startRadarLoop() {
  const ctx = el.radarCanvas.getContext('2d');
  const size = el.radarCanvas.width;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 6;

  function draw() {
    state.radarSweepAngle = (state.radarSweepAngle + 0.035) % (Math.PI * 2);
    ctx.clearRect(0, 0, size, size);

    const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius);
    bgGrad.addColorStop(0, 'rgba(0, 255, 204, 0.14)');
    bgGrad.addColorStop(1, 'rgba(2, 10, 14, 0.92)');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(0, 255, 204, 0.24)';
    ctx.lineWidth = 1;
    [0.33, 0.66, 1].forEach((frac) => {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * frac, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.beginPath();
    ctx.moveTo(cx - radius, cy);
    ctx.lineTo(cx + radius, cy);
    ctx.moveTo(cx, cy - radius);
    ctx.lineTo(cx, cy + radius);
    ctx.stroke();

    // Scanner sweep wedge
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.radarSweepAngle);
    const sweepGrad = ctx.createLinearGradient(0, 0, radius, 0);
    sweepGrad.addColorStop(0, 'rgba(0, 255, 204, 0.32)');
    sweepGrad.addColorStop(1, 'rgba(0, 255, 204, 0.02)');
    ctx.fillStyle = sweepGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, -0.35, 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    let nearestDist = null;
    const hasMyLoc = state.location.lat !== null && state.location.lng !== null;
    const combined = getAllCombinedTargets();
    const entries = Object.entries(combined).filter(([id]) => id !== state.playerId);

    let maxRange = 50;
    const computedPoints = [];

    if (hasMyLoc) {
      for (const [id, p] of entries) {
        if (!p || !p.location || p.location.lat == null || p.location.lng == null) continue;
        const dist = haversineDistance(state.location.lat, state.location.lng, p.location.lat, p.location.lng);
        const bearing = calculateBearing(state.location.lat, state.location.lng, p.location.lat, p.location.lng);
        if (nearestDist === null || dist < nearestDist) nearestDist = dist;
        if (dist > maxRange) maxRange = Math.min(500, Math.ceil(dist / 50) * 50);
        computedPoints.push({ id, player: p, dist, bearing });
      }
    }

    const headingOffset = state.compassHeading || state.location.heading || 0;

    // Draw Expanding Throwable Shockwave Rings
    const now = performance.now();
    state.radarShockwaves = state.radarShockwaves.filter((sw) => now - sw.startTime < sw.durationMs);
    if (hasMyLoc) {
      for (const sw of state.radarShockwaves) {
        const progress = (now - sw.startTime) / sw.durationMs;
        const dist = haversineDistance(state.location.lat, state.location.lng, sw.origin.lat, sw.origin.lng);
        const bearing = calculateBearing(state.location.lat, state.location.lng, sw.origin.lat, sw.origin.lng);
        const relAngleRad = toRad(bearing - headingOffset - 90);
        const normDist = Math.min(1, dist / maxRange);
        const sx = cx + Math.cos(relAngleRad) * (normDist * (radius - 6));
        const sy = cy + Math.sin(relAngleRad) * (normDist * (radius - 6));
        const wavePx = Math.max(8, (sw.maxRadiusMeters / maxRange) * (radius - 6) * progress);

        ctx.save();
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = Math.max(0, 1 - progress);
        ctx.lineWidth = 2.5;
        ctx.shadowColor = sw.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(sx, sy, wavePx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Plot nearby friends/targets
    for (const pt of computedPoints) {
      const relAngleRad = toRad(pt.bearing - headingOffset - 90);
      const normDist = Math.min(1, pt.dist / maxRange);
      const px = cx + Math.cos(relAngleRad) * (normDist * (radius - 6));
      const py = cy + Math.sin(relAngleRad) * (normDist * (radius - 6));

      const isSelected = el.targetSelect.value === pt.id;
      const dotColor = isSelected ? '#ffdd00' : (pt.player.hp <= 0 ? '#666' : '#ff0055');

      ctx.save();
      ctx.fillStyle = dotColor;
      ctx.shadowColor = dotColor;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(px, py, isSelected ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Center player triangle
    ctx.save();
    ctx.fillStyle = '#00ffcc';
    ctx.shadowColor = '#00ffcc';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx - 4, cy + 4);
    ctx.lineTo(cx + 4, cy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (nearestDist !== null) {
      el.radarDistanceReadout.textContent =
        nearestDist >= 1000 ? `${(nearestDist / 1000).toFixed(1)}km` : `${Math.round(nearestDist)}m`;
    } else {
      el.radarDistanceReadout.textContent = '--m';
    }

    state.radarRafId = requestAnimationFrame(draw);
  }

  state.radarRafId = requestAnimationFrame(draw);
}

/* ==========================================================================
   WEB AUDIO API SYNTHESIZER (NO EXTERNAL MP3s)
   ========================================================================== */
const SoundFX = {
  ctx: null,

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  },

  unlock() {
    this.ensureContext();
  },

  playFire(gunId) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (gunId === 'pulse') {
      this._sweep(1150, 210, 0.13, 'triangle', 0.28);
    } else if (gunId === 'smg') {
      this._sweep(920, 280, 0.065, 'square', 0.16);
    } else if (gunId === 'plasma') {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.24);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(300, now + 0.24);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (gunId === 'rail') {
      this._sweep(2400, 140, 0.34, 'square', 0.24);
      this._sweep(165, 38, 0.4, 'sine', 0.42);
    } else if (gunId === 'scatter') {
      [340, 415, 275].forEach((freq) => this._sweep(freq, 75, 0.22, 'sawtooth', 0.15));
      this._noiseBurst(0.18, 1900, 0.24);
    } else if (gunId === 'arc') {
      this._sweep(480 + Math.random() * 240, 180, 0.11, 'sawtooth', 0.14);
      this._noiseBurst(0.09, 3400, 0.12);
    }
  },

  playReload() { this._sweep(280, 940, 0.26, 'sine', 0.18); },

  playHitConfirm() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [1320, 1760].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.055;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.09);
    });
  },

  playDamageAlert() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(95, now + 0.28);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  },

  playSmokeHiss() {
    this.ensureContext();
    this._noiseBurst(1.4, 2400, 0.22);
  },

  playFlashbangRing() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this._noiseBurst(0.25, 3200, 0.32);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(3400, now);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 3.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 3.25);
  },

  playEmpZap() {
    this.ensureContext();
    this._sweep(1600, 55, 0.55, 'sawtooth', 0.3);
    this._noiseBurst(0.35, 1400, 0.2);
  },

  playFragExplosion() {
    this.ensureContext();
    this._sweep(150, 28, 0.65, 'sine', 0.45);
    this._noiseBurst(0.55, 950, 0.38);
  },

  playShieldHum() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [220, 330, 440].forEach((f) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.25, now + 0.35);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.44);
    });
  },

  playMedkitChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.08;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  },

  _sweep(startHz, endHz, durSec, waveType, vol) {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = waveType;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endHz), now + durSec);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durSec);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durSec + 0.02);
  },

  _noiseBurst(durationSec, cutoffHz, volume) {
    const ctx = this.ctx;
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoffHz;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }
};

/* ==========================================================================
   ARSENAL SELECTION, TABS & COOLDOWN PROGRESS RINGS
   ========================================================================== */
function switchArsenalTab(tabName) {
  el.arsenalTabs.forEach((t) => t.classList.toggle('active', t.dataset.tab === tabName));
  el.tabGuns.classList.toggle('hidden', tabName !== 'guns');
  el.tabThrowables.classList.toggle('hidden', tabName !== 'throwables');
  el.tabTactical.classList.toggle('hidden', tabName !== 'tactical');
}

function selectArsenalItem(kind, id, playSound) {
  if (state.isReloading) return;
  stopHoldFire();

  state.selectedKind = kind;
  state.selectedId = id;

  el.arsenalItems.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.kind === kind && btn.dataset.id === id);
  });

  if (kind === 'gun' && GUNS[id]) {
    state.currentGun = id;
    const g = GUNS[id];
    document.documentElement.style.setProperty('--weapon-color', g.color);
    el.crosshair.setAttribute('data-weapon', id);
    el.railZoomOverlay.classList.toggle('hidden', !g.zoomOverlay);
    el.hudWeaponName.textContent = g.name;
    el.btnFireLabel.textContent = g.fireMode === 'tap' ? 'FIRE' : 'HOLD';
    el.btnReload.classList.remove('hidden');
    updateAmmoHud();
    syncWeaponToFirebase();
    if (playSound) SoundFX.playReload();
  } else if (kind === 'throwable' && THROWABLES[id]) {
    const t = THROWABLES[id];
    document.documentElement.style.setProperty('--weapon-color', t.color);
    el.railZoomOverlay.classList.add('hidden');
    el.hudWeaponName.textContent = t.name;
    el.hudAmmoCount.textContent = `${t.radiusMeters}m RAD`;
    el.btnFireLabel.textContent = 'THROW';
    el.btnReload.classList.add('hidden');
  } else if (kind === 'tactical' && TACTICAL[id]) {
    const tac = TACTICAL[id];
    document.documentElement.style.setProperty('--weapon-color', tac.color);
    el.railZoomOverlay.classList.add('hidden');
    el.hudWeaponName.textContent = tac.name;
    el.hudAmmoCount.textContent = id === 'shield' ? '+50 SHD' : '+40 HP';
    el.btnFireLabel.textContent = 'USE';
    el.btnReload.classList.add('hidden');
  }
}

function updateAmmoHud() {
  if (state.selectedKind !== 'gun') return;
  const g = GUNS[state.currentGun];
  const current = state.ammo[g.id];
  el.hudAmmoCount.textContent = state.isReloading ? 'RELOADING' : `${current} / ${g.maxAmmo}`;
}

function setCooldown(itemId, durationMs) {
  state.cooldowns[itemId] = performance.now() + durationMs;
}

function getCooldownRemaining(itemId) {
  const exp = state.cooldowns[itemId] || 0;
  return Math.max(0, exp - performance.now());
}

function startCooldownLoop() {
  const circumference = 94.25;
  function tick() {
    const now = performance.now();
    el.arsenalItems.forEach((btn) => {
      if (!btn.classList.contains('has-cooldown')) return;
      const id = btn.dataset.id;
      const def = THROWABLES[id] || TACTICAL[id];
      if (!def) return;
      const rem = (state.cooldowns[id] || 0) - now;
      if (rem > 0) {
        btn.classList.add('on-cooldown');
        const fg = btn.querySelector('.cd-ring-fg');
        if (fg) {
          const frac = Math.min(1, rem / def.cooldownMs);
          fg.style.strokeDashoffset = String(circumference * (1 - frac));
        }
      } else {
        btn.classList.remove('on-cooldown');
      }
    });
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

/* ==========================================================================
   FIRING, AUTO-SPRAY, ARC BEAM & THROWABLE/TACTICAL USE
   ========================================================================== */
function startFireOrUse() {
  if (!state.inMatch || state.isDead) return;

  if (state.selectedKind === 'throwable') {
    throwGrenade(state.selectedId);
    return;
  }
  if (state.selectedKind === 'tactical') {
    activateTactical(state.selectedId);
    return;
  }

  // Primary Guns
  if (state.isEmpJammed) {
    showHudToast('WEAPONS JAMMED BY EMP!');
    return;
  }
  if (state.isReloading) return;

  const g = GUNS[state.currentGun];
  state.isHoldingFire = true;
  el.btnFire.classList.add('holding');

  fireGunOnce();

  if (g.fireMode === 'auto' || g.fireMode === 'beam') {
    clearInterval(state.autoFireIntervalId);
    state.autoFireIntervalId = setInterval(() => {
      if (!state.isHoldingFire || !state.inMatch || state.isDead || state.isEmpJammed || state.isReloading) {
        stopHoldFire();
        return;
      }
      fireGunOnce();
    }, g.fireRateMs);

    if (g.fireMode === 'beam') {
      startArcLightningCanvas();
    }
  }
}

function stopHoldFire() {
  state.isHoldingFire = false;
  el.btnFire.classList.remove('holding');
  clearInterval(state.autoFireIntervalId);
  state.autoFireIntervalId = null;
  stopArcLightningCanvas();
}

function fireGunOnce() {
  const g = GUNS[state.currentGun];
  const now = performance.now();
  if (now - state.lastFireTime < g.fireRateMs) return;

  if (state.ammo[g.id] <= 0) {
    stopHoldFire();
    startReload();
    return;
  }

  state.lastFireTime = now;
  state.ammo[g.id] -= 1;
  updateAmmoHud();

  if (navigator.vibrate) {
    navigator.vibrate(g.id === 'rail' || g.id === 'scatter' ? 65 : 22);
  }

  SoundFX.playFire(g.id);
  if (g.id !== 'arc') {
    triggerLaserVisuals(g);
  } else {
    triggerScreenShake(false);
  }

  const lockedTargetId = el.targetSelect.value;
  if (lockedTargetId) {
    onTargetHit(lockedTargetId);
  }

  if (state.ammo[g.id] <= 0) {
    stopHoldFire();
    setTimeout(() => {
      if (state.inMatch && !state.isDead && state.ammo[g.id] <= 0) startReload();
    }, 150);
  }
}

function triggerLaserVisuals(gun) {
  el.laserBeam.classList.remove('firing', 'wide', 'piercing');
  el.muzzleFlash.classList.remove('firing');
  void el.laserBeam.offsetWidth;

  if (gun.beamClass) el.laserBeam.classList.add(gun.beamClass);
  el.laserBeam.classList.add('firing');
  el.muzzleFlash.classList.add('firing');
  triggerScreenShake(Boolean(gun.heavyShake));
}

function triggerScreenShake(heavy) {
  const cls = heavy ? 'shake-heavy' : 'shake';
  el.hudViewport.classList.remove('shake', 'shake-heavy');
  void el.hudViewport.offsetWidth;
  el.hudViewport.classList.add(cls);
  setTimeout(() => el.hudViewport.classList.remove(cls), heavy ? 380 : 220);
}

function startArcLightningCanvas() {
  const canvas = el.arcLightningCanvas;
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();

  function renderBolt() {
    if (!state.isHoldingFire || state.currentGun !== 'arc' || state.isEmpJammed || state.isDead) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const startX = canvas.width / 2;
    const startY = canvas.height - 150;
    const endX = canvas.width / 2;
    const endY = canvas.height / 2;
    const segments = 14;

    ctx.save();
    ctx.strokeStyle = '#00aaff';
    ctx.shadowColor = '#00ccff';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const jitter = (Math.random() - 0.5) * 34;
      ctx.lineTo(startX + (endX - startX) * t + jitter, startY + (endY - startY) * t);
    }
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Inner bright core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    state.arcRafId = requestAnimationFrame(renderBolt);
  }
  state.arcRafId = requestAnimationFrame(renderBolt);
}

function stopArcLightningCanvas() {
  if (state.arcRafId) {
    cancelAnimationFrame(state.arcRafId);
    state.arcRafId = null;
  }
  const ctx = el.arcLightningCanvas.getContext('2d');
  ctx.clearRect(0, 0, el.arcLightningCanvas.width, el.arcLightningCanvas.height);
}

function startReload() {
  if (state.selectedKind !== 'gun') return;
  const g = GUNS[state.currentGun];
  if (state.isReloading || state.ammo[g.id] >= g.maxAmmo) return;

  stopHoldFire();
  state.isReloading = true;
  el.btnFire.disabled = true;
  el.reloadBarContainer.classList.remove('hidden');
  updateAmmoHud();
  SoundFX.playReload();

  const startTime = performance.now();
  function step(now) {
    const elapsed = now - startTime;
    const pct = Math.min(100, (elapsed / g.reloadMs) * 100);
    el.reloadProgressFill.style.width = `${pct}%`;

    if (elapsed < g.reloadMs && state.inMatch) {
      state.reloadAnimFrame = requestAnimationFrame(step);
    } else {
      state.ammo[g.id] = g.maxAmmo;
      state.isReloading = false;
      el.btnFire.disabled = false;
      el.reloadBarContainer.classList.add('hidden');
      el.reloadProgressFill.style.width = '0%';
      updateAmmoHud();
    }
  }
  state.reloadAnimFrame = requestAnimationFrame(step);
}

/* ==========================================================================
   THROWABLES (GPS BLAST RADIUS + FIREBASE EVENTS) & TACTICAL GEAR
   ========================================================================== */
async function throwGrenade(type) {
  const def = THROWABLES[type];
  if (!def) return;

  const rem = getCooldownRemaining(type);
  if (rem > 0) {
    showHudToast(`${def.name} cooling down (${Math.ceil(rem / 1000)}s)`);
    return;
  }

  if (state.location.lat == null || state.location.lng == null) {
    showHudToast('GPS not locked yet — enable GPS or Mock GPS');
    return;
  }

  setCooldown(type, def.cooldownMs);
  if (navigator.vibrate) navigator.vibrate(45);

  // Determine detonation origin (at locked target if chosen, or at self/test offset)
  let originLat = state.location.lat;
  let originLng = state.location.lng;

  const lockedId = el.targetSelect.value;
  const combined = getAllCombinedTargets();
  if (lockedId && combined[lockedId] && combined[lockedId].location && combined[lockedId].location.lat != null) {
    originLat = combined[lockedId].location.lat;
    originLng = combined[lockedId].location.lng;
  } else if (state.friendlyFireTest) {
    const testMeters = Number(el.selfTestRange.value || 2);
    originLat = offsetLatMeters(state.location.lat, testMeters);
  }

  const eventPayload = {
    type,
    senderId: state.playerId,
    senderName: state.playerName || 'Operator',
    radiusMeters: def.radiusMeters,
    origin: { lat: originLat, lng: originLng },
    createdAt: state.firebaseReady && !state.isSoloTest
      ? firebase.database.ServerValue.TIMESTAMP
      : Date.now()
  };

  showHudToast(`THREW ${def.name}!`);

  if (state.roomEventsRef && !state.isSoloTest) {
    try {
      const pushed = await state.roomEventsRef.push(eventPayload);
      if (state.friendlyFireTest) {
        // Also simulate local evaluation immediately if self-test is enabled
        handleIncomingEvent(pushed.key, { ...eventPayload, createdAt: Date.now() }, true);
      }
    } catch (err) {
      console.warn('Failed to push throwable event:', err);
    }
  } else {
    // Offline Solo Test Mode
    const localId = 'local_' + Date.now() + '_' + Math.random();
    handleIncomingEvent(localId, eventPayload, state.friendlyFireTest);
  }
}

function handleIncomingEvent(eventId, event, allowSelf = false) {
  if (!event || !event.origin || state.processedEventIds.has(eventId)) return;

  // Ignore events older than 5 seconds
  const ageMs = Date.now() - (event.createdAt || Date.now());
  if (ageMs > 5000) return;

  state.processedEventIds.add(eventId);

  // Draw radar shockwave ring regardless of whether we are inside the blast radius
  addRadarShockwave(event.type, event.origin, event.radiusMeters);

  // Ignore our own throwable unless Friendly Fire / Self-Test is toggled ON
  if (event.senderId === state.playerId && !allowSelf && !state.friendlyFireTest) {
    return;
  }

  if (state.location.lat == null || state.location.lng == null) return;

  const distance = haversineDistance(
    state.location.lat,
    state.location.lng,
    event.origin.lat,
    event.origin.lng
  );
  const roundedDist = Math.round(distance);
  const def = THROWABLES[event.type];
  if (!def) return;

  if (distance > (event.radiusMeters || def.radiusMeters)) {
    showHudToast(`${def.name} detonated ${roundedDist}m away (Safe)`);
    return;
  }

  // Inside blast radius -> trigger throwable effect!
  if (event.type === 'smoke') {
    triggerSmokeEffect();
    showHudToast(`IN SMOKE CLOUD (${roundedDist}m)!`);
  } else if (event.type === 'flashbang') {
    triggerFlashbangEffect();
    showHudToast(`FLASHBANGED (${roundedDist}m)!`);
  } else if (event.type === 'emp') {
    triggerEmpEffect();
    showHudToast(`EMP HIT (${roundedDist}m)! JAMMED 5s`);
  } else if (event.type === 'frag') {
    const fragDmg = distance <= 5 ? 50 : 25;
    triggerFragEffect(fragDmg, event.senderName, roundedDist);
  }
}

function triggerSmokeEffect() {
  clearTimeout(state.smokeTimerId);
  SoundFX.playSmokeHiss();
  el.smokeOverlay.classList.remove('hidden');
  state.smokeTimerId = setTimeout(() => {
    el.smokeOverlay.classList.add('hidden');
  }, THROWABLES.smoke.durationMs);
}

function triggerFlashbangEffect() {
  clearTimeout(state.flashTimerId);
  SoundFX.playFlashbangRing();
  el.flashbangOverlay.classList.remove('hidden');
  // Restart animation cleanly
  el.flashbangOverlay.style.animation = 'none';
  void el.flashbangOverlay.offsetWidth;
  el.flashbangOverlay.style.animation = '';
  state.flashTimerId = setTimeout(() => {
    el.flashbangOverlay.classList.add('hidden');
  }, THROWABLES.flashbang.durationMs);
}

function triggerEmpEffect() {
  clearTimeout(state.empTimerId);
  stopHoldFire();
  SoundFX.playEmpZap();
  if (navigator.vibrate) navigator.vibrate([90, 50, 90]);

  state.isEmpJammed = true;
  el.empOverlay.classList.remove('hidden');
  el.radarEmpStatic.classList.remove('hidden');
  el.crosshair.classList.add('jammed');

  state.empTimerId = setTimeout(() => {
    state.isEmpJammed = false;
    el.empOverlay.classList.add('hidden');
    el.radarEmpStatic.classList.add('hidden');
    el.crosshair.classList.remove('jammed');
    showHudToast('SYSTEMS RESTORED');
  }, THROWABLES.emp.durationMs);
}

function triggerFragEffect(damage, senderName, distMeters) {
  SoundFX.playFragExplosion();
  if (navigator.vibrate) navigator.vibrate([180, 60, 220]);

  el.fragBurstOverlay.classList.remove('hidden');
  setTimeout(() => el.fragBurstOverlay.classList.add('hidden'), 750);

  applyDamageLocallyAndSync(damage, `${senderName || 'Opponent'} (Frag ${distMeters}m)`);
}

function activateTactical(id) {
  const def = TACTICAL[id];
  if (!def) return;

  const rem = getCooldownRemaining(id);
  if (rem > 0) {
    showHudToast(`${def.name} cooling down (${Math.ceil(rem / 1000)}s)`);
    return;
  }

  setCooldown(id, def.cooldownMs);

  if (id === 'shield') {
    clearTimeout(state.shieldTimerId);
    SoundFX.playShieldHum();
    state.shield = def.maxShield;
    updateVitalsUI();
    el.shieldOverlay.classList.remove('hidden');
    syncVitalsToFirebase();
    showHudToast('ENERGY SHIELD ACTIVE (+50)');

    state.shieldTimerId = setTimeout(() => {
      state.shield = 0;
      updateVitalsUI();
      el.shieldOverlay.classList.add('hidden');
      syncVitalsToFirebase();
    }, def.durationMs);
  } else if (id === 'medkit') {
    clearInterval(state.medkitIntervalId);
    clearTimeout(state.medkitTimerId);
    SoundFX.playMedkitChime();
    el.medkitOverlay.classList.remove('hidden');
    showHudToast('NANO MEDKIT ACTIVE (+40 HP)');

    let ticks = 0;
    const totalTicks = 6;
    const healPerTick = Math.ceil(def.healAmount / totalTicks);
    state.medkitIntervalId = setInterval(() => {
      ticks += 1;
      if (!state.isDead && state.inMatch) {
        state.hp = Math.min(state.maxHp, state.hp + healPerTick);
        updateVitalsUI();
        syncVitalsToFirebase();
      }
      if (ticks >= totalTicks) {
        clearInterval(state.medkitIntervalId);
        el.medkitOverlay.classList.add('hidden');
      }
    }, 500);

    state.medkitTimerId = setTimeout(() => {
      clearInterval(state.medkitIntervalId);
      el.medkitOverlay.classList.add('hidden');
    }, def.durationMs + 200);
  }
}

/* ==========================================================================
   MULTIPLAYER ROOMS & FIREBASE REALTIME DATABASE SYNC
   ========================================================================== */
function getValidatedPlayerName() {
  const name = el.playerNameInput.value.trim();
  if (!name) {
    showLobbyError('Please enter a Callsign / Player Name first.');
    el.playerNameInput.focus();
    return null;
  }
  state.playerName = name;
  localStorage.setItem('kali_player_name', name);
  return name;
}

async function createRoom() {
  clearLobbyError();
  if (!state.firebaseReady) {
    showLobbyError('Firebase is not configured yet. Paste your keys in app.js or use Offline Test Arena.');
    return;
  }
  const name = getValidatedPlayerName();
  if (!name) return;

  const code = String(Math.floor(1000 + Math.random() * 9000));
  state.roomCode = code;
  state.isHost = true;
  state.isSoloTest = false;

  try {
    await state.db.ref(`rooms/${code}/meta`).set({
      hostId: state.playerId,
      status: 'lobby',
      createdAt: firebase.database.ServerValue.TIMESTAMP
    });

    await registerPlayerInRoom(code);
    attachRoomListeners(code);
    showLobbyRosterUI(code);
  } catch (err) {
    console.error('Create room error:', err);
    showLobbyError('Failed to create room: ' + err.message);
  }
}

async function joinRoom() {
  clearLobbyError();
  if (!state.firebaseReady) {
    showLobbyError('Firebase is not configured yet. Paste your keys in app.js or use Offline Test Arena.');
    return;
  }
  const name = getValidatedPlayerName();
  if (!name) return;

  const code = el.joinCodeInput.value.trim();
  if (!/^\d{4}$/.test(code)) {
    showLobbyError('Enter a valid 4-digit room code.');
    return;
  }

  try {
    const metaSnap = await state.db.ref(`rooms/${code}/meta`).once('value');
    if (!metaSnap.exists()) {
      showLobbyError(`Room #${code} was not found.`);
      return;
    }

    const meta = metaSnap.val();
    state.roomCode = code;
    state.isHost = meta.hostId === state.playerId;
    state.isSoloTest = false;

    await registerPlayerInRoom(code);
    attachRoomListeners(code);

    if (meta.status === 'active') {
      enterGameHud();
    } else {
      showLobbyRosterUI(code);
    }
  } catch (err) {
    console.error('Join room error:', err);
    showLobbyError('Failed to join room: ' + err.message);
  }
}

async function registerPlayerInRoom(code) {
  state.hp = 100;
  state.shield = 0;
  state.score = 0;
  state.isDead = false;

  const playerRef = state.db.ref(`rooms/${code}/players/${state.playerId}`);
  state.selfPlayerRef = playerRef;

  await playerRef.set({
    name: state.playerName,
    hp: state.hp,
    maxHp: state.maxHp,
    shield: state.shield,
    score: state.score,
    weapon: state.currentGun,
    lastHitBy: '',
    location: {
      lat: state.location.lat,
      lng: state.location.lng,
      accuracy: state.location.accuracy,
      heading: state.location.heading || 0
    },
    updatedAt: firebase.database.ServerValue.TIMESTAMP
  });

  playerRef.onDisconnect().remove();
}

function attachRoomListeners(code) {
  detachRoomListeners();

  state.roomMetaRef = state.db.ref(`rooms/${code}/meta`);
  state.roomPlayersRef = state.db.ref(`rooms/${code}/players`);
  state.roomEventsRef = state.db.ref(`rooms/${code}/events`);

  state.roomMetaRef.on('value', (snap) => {
    const meta = snap.val();
    if (!meta) return;
    state.isHost = meta.hostId === state.playerId;
    updateLobbyHostControls();
    if (meta.status === 'active' && !state.inMatch) enterGameHud();
  });

  state.roomPlayersRef.on('value', (snap) => {
    const players = snap.val() || {};
    state.players = players;

    const me = players[state.playerId];
    if (me && state.inMatch) {
      handleSelfVitalsSync(me.hp, me.shield, me.lastHitBy);
      if (typeof me.score === 'number') state.score = me.score;
    }

    renderLobbyPlayersList();
    refreshTargetDropdown();
    if (!el.leaderboardModal.classList.contains('hidden')) renderLeaderboard();
  });

  // Listen for throwable detonation events via child_added
  state.roomEventsRef.limitToLast(15).on('child_added', (snap) => {
    if (!state.inMatch) return;
    handleIncomingEvent(snap.key, snap.val(), false);
  });
}

function detachRoomListeners() {
  if (state.roomMetaRef) { state.roomMetaRef.off(); state.roomMetaRef = null; }
  if (state.roomPlayersRef) { state.roomPlayersRef.off(); state.roomPlayersRef = null; }
  if (state.roomEventsRef) { state.roomEventsRef.off(); state.roomEventsRef = null; }
}

function showLobbyRosterUI(code) {
  el.lobbyRoomCode.textContent = code;
  el.roomEntryPanel.classList.add('hidden');
  el.roomLobbyPanel.classList.remove('hidden');
  updateLobbyHostControls();
}

function updateLobbyHostControls() {
  el.btnStartMatch.classList.toggle('hidden', !state.isHost);
  el.waitingHostMsg.classList.toggle('hidden', state.isHost);
}

function renderLobbyPlayersList() {
  const entries = Object.entries(state.players);
  el.lobbyPlayerCount.textContent = String(entries.length);
  el.lobbyPlayersList.innerHTML = '';

  entries.forEach(([id, p]) => {
    const li = document.createElement('li');
    li.className = 'lobby-player-item';
    const isMe = id === state.playerId;
    li.innerHTML = `
      <span>${escapeHtml(p.name || 'Operator')}${isMe ? ' (YOU)' : ''}</span>
      <span class="host-tag">${(p.weapon || 'pulse').toUpperCase()}</span>
    `;
    el.lobbyPlayersList.appendChild(li);
  });
}

async function startMultiplayerMatch() {
  if (!state.roomCode || !state.db) return;
  try {
    await state.db.ref(`rooms/${state.roomCode}/meta/status`).set('active');
  } catch (err) {
    showLobbyError('Could not start match: ' + err.message);
  }
}

function launchSoloTestArena() {
  clearLobbyError();
  state.playerName = el.playerNameInput.value.trim() || 'OPERATOR_01';
  state.roomCode = 'TEST';
  state.isSoloTest = true;
  state.isHost = true;
  state.hp = 100;
  state.shield = 0;
  state.score = 0;
  state.players = {
    [state.playerId]: {
      name: state.playerName,
      hp: 100,
      maxHp: 100,
      shield: 0,
      score: 0,
      weapon: state.currentGun,
      location: state.location
    }
  };
  if (!state.mockGpsEnabled) setMockGpsMode(true);
  if (!state.friendlyFireTest) setFriendlyFireMode(true);
  enterGameHud();
}

async function leaveRoom() {
  state.inMatch = false;
  stopHoldFire();
  clearRespawnTimer();
  clearAllStatusEffects();
  el.screenEliminated.classList.add('hidden');
  el.leaderboardModal.classList.add('hidden');

  if (state.selfPlayerRef) {
    try { await state.selfPlayerRef.remove(); } catch (_) {}
    state.selfPlayerRef = null;
  }

  detachRoomListeners();
  state.roomCode = null;
  state.players = {};
  state.isSoloTest = false;

  el.roomLobbyPanel.classList.add('hidden');
  el.roomEntryPanel.classList.remove('hidden');
  showScreen('lobby');
}

function enterGameHud() {
  state.inMatch = true;
  state.isDead = false;
  state.hp = 100;
  state.shield = 0;
  el.hudRoomBadge.textContent = `#${state.roomCode || 'TEST'}`;
  updateVitalsUI();
  updateAmmoHud();
  refreshTargetDropdown();
  showScreen('game');

  if (state.cameraStatus === 'Standby') requestCamera();
  if (state.gpsStatus === 'Standby' && !state.mockGpsEnabled) requestGps();
}

function syncLocationToFirebase() {
  if (!state.selfPlayerRef || !state.roomCode || state.isSoloTest) return;
  state.selfPlayerRef.child('location').set({
    lat: state.location.lat,
    lng: state.location.lng,
    accuracy: state.location.accuracy,
    heading: state.location.heading || 0
  }).catch(() => {});
  state.selfPlayerRef.child('updatedAt').set(firebase.database.ServerValue.TIMESTAMP).catch(() => {});
}

function syncWeaponToFirebase() {
  if (!state.selfPlayerRef || !state.roomCode || state.isSoloTest) return;
  state.selfPlayerRef.child('weapon').set(state.currentGun).catch(() => {});
}

function syncVitalsToFirebase() {
  if (!state.selfPlayerRef || !state.roomCode || state.isSoloTest) return;
  state.selfPlayerRef.update({
    hp: state.hp,
    shield: state.shield,
    updatedAt: firebase.database.ServerValue.TIMESTAMP
  }).catch(() => {});
}

/* ==========================================================================
   COMBAT DAMAGE, SHIELD ABSORPTION & ELIMINATION / RESPAWN
   ========================================================================== */
function computeShieldedDamage(currentHp, currentShield, dmg) {
  const absorbed = Math.min(currentShield || 0, dmg);
  const nextShield = Math.max(0, (currentShield || 0) - absorbed);
  const remainingDmg = dmg - absorbed;
  const nextHp = Math.max(0, (currentHp || 100) - remainingDmg);
  return { nextHp, nextShield };
}

/**
 * Clean hook ready for future QR / ArUco marker detection.
 * Applies current gun's damage (shield absorbed first) to `targetPlayerId`.
 */
async function onTargetHit(targetPlayerId) {
  if (!state.inMatch || state.isDead || !targetPlayerId || targetPlayerId === state.playerId) return;

  const gun = GUNS[state.currentGun];
  const dmg = gun.damage;

  SoundFX.playHitConfirm();
  el.hitmarker.classList.remove('active');
  void el.hitmarker.offsetWidth;
  el.hitmarker.classList.add('active');

  if (state.mockTargets[targetPlayerId]) {
    const mock = state.mockTargets[targetPlayerId];
    const res = computeShieldedDamage(mock.hp, mock.shield, dmg);
    mock.hp = res.nextHp;
    mock.shield = res.nextShield;
    state.score += dmg;
    showHudToast(`HIT ${mock.name} (-${dmg})`);

    if (mock.hp === 0) {
      state.score += 50;
      showHudToast(`ELIMINATED ${mock.name} (+50 BONUS)`);
      setTimeout(() => {
        if (state.mockTargets[targetPlayerId]) state.mockTargets[targetPlayerId].hp = 100;
      }, 5000);
    }
    refreshTargetDropdown();
    return;
  }

  if (!state.db || !state.roomCode) return;

  const targetRef = state.db.ref(`rooms/${state.roomCode}/players/${targetPlayerId}`);
  try {
    let eliminatedTarget = false;
    let targetName = 'Target';

    const result = await targetRef.transaction((current) => {
      if (!current || current.hp <= 0) return current;
      targetName = current.name || 'Target';
      const { nextHp, nextShield } = computeShieldedDamage(current.hp, current.shield, dmg);
      if (nextHp === 0) eliminatedTarget = true;
      return {
        ...current,
        hp: nextHp,
        shield: nextShield,
        lastHitBy: state.playerName || 'Opponent',
        updatedAt: Date.now()
      };
    });

    if (result.committed) {
      const points = eliminatedTarget ? dmg + 50 : dmg;
      state.score += points;
      if (state.selfPlayerRef) {
        state.selfPlayerRef.child('score').transaction((s) => (s || 0) + points);
      }
      showHudToast(eliminatedTarget ? `ELIMINATED ${targetName}! (+${points})` : `HIT ${targetName} (-${dmg})`);
    }
  } catch (err) {
    console.warn('Hit sync error:', err);
  }
}

window.onTargetHit = onTargetHit;

function applyDamageLocallyAndSync(dmg, sourceLabel) {
  if (state.isDead) return;
  const { nextHp, nextShield } = computeShieldedDamage(state.hp, state.shield, dmg);
  state.hp = nextHp;
  state.shield = nextShield;
  updateVitalsUI();
  if (state.shield === 0) el.shieldOverlay.classList.add('hidden');

  triggerDamageFeedback(sourceLabel);
  if (state.selfPlayerRef && !state.isSoloTest) {
    state.selfPlayerRef.update({
      hp: state.hp,
      shield: state.shield,
      lastHitBy: sourceLabel,
      updatedAt: firebase.database.ServerValue.TIMESTAMP
    }).catch(() => {});
  }
  if (state.hp <= 0) triggerElimination(sourceLabel);
}

function handleSelfVitalsSync(newHp, newShield, lastHitBy) {
  if (typeof newHp !== 'number') return;

  const prevHp = state.hp;
  const prevShield = state.shield;
  state.hp = Math.max(0, Math.min(state.maxHp, newHp));
  if (typeof newShield === 'number') {
    state.shield = Math.max(0, Math.min(state.maxShield, newShield));
  }
  updateVitalsUI();

  if (state.shield === 0) el.shieldOverlay.classList.add('hidden');

  if ((state.hp < prevHp || state.shield < prevShield) && !state.isDead) {
    triggerDamageFeedback(lastHitBy);
  }

  if (state.hp <= 0 && !state.isDead) {
    triggerElimination(lastHitBy);
  }
}

function updateVitalsUI() {
  const hpPct = Math.max(0, Math.min(100, (state.hp / state.maxHp) * 100));
  el.hpValue.textContent = String(state.hp);
  el.hpFill.style.width = `${hpPct}%`;

  if (hpPct > 55) el.hpFill.style.background = 'linear-gradient(90deg, #00ffcc, #00ff66)';
  else if (hpPct > 25) el.hpFill.style.background = 'linear-gradient(90deg, #ffdd00, #ff8800)';
  else el.hpFill.style.background = 'linear-gradient(90deg, #ff0055, #ff2a55)';

  const shdPct = Math.max(0, Math.min(100, (state.shield / state.maxShield) * 100));
  el.shieldValue.textContent = String(state.shield);
  el.shieldFill.style.width = `${shdPct}%`;
}

function triggerDamageFeedback(attackerName) {
  SoundFX.playDamageAlert();
  if (navigator.vibrate) navigator.vibrate([120, 40, 160]);

  el.damageVignette.classList.remove('hit');
  void el.damageVignette.offsetWidth;
  el.damageVignette.classList.add('hit');
  triggerScreenShake(true);

  if (attackerName) showHudToast(`HIT BY ${attackerName.toUpperCase()}!`);
}

function triggerElimination(attackerName) {
  state.isDead = true;
  stopHoldFire();
  clearAllStatusEffects();
  el.btnFire.disabled = true;
  el.eliminatedByText.textContent = attackerName
    ? `ELIMINATED BY ${attackerName.toUpperCase()}`
    : 'SYSTEM INTEGRITY CRITICAL';

  let secondsLeft = 5;
  el.respawnCountdown.textContent = String(secondsLeft);
  el.screenEliminated.classList.remove('hidden');

  clearRespawnTimer();
  state.respawnTimerId = setInterval(() => {
    secondsLeft -= 1;
    el.respawnCountdown.textContent = String(Math.max(0, secondsLeft));
    if (secondsLeft <= 0) {
      clearRespawnTimer();
      respawnPlayer();
    }
  }, 1000);
}

function clearRespawnTimer() {
  if (state.respawnTimerId) {
    clearInterval(state.respawnTimerId);
    state.respawnTimerId = null;
  }
}

function clearAllStatusEffects() {
  clearTimeout(state.smokeTimerId);
  clearTimeout(state.flashTimerId);
  clearTimeout(state.empTimerId);
  clearTimeout(state.shieldTimerId);
  clearInterval(state.medkitIntervalId);
  clearTimeout(state.medkitTimerId);

  state.isEmpJammed = false;
  el.smokeOverlay.classList.add('hidden');
  el.flashbangOverlay.classList.add('hidden');
  el.empOverlay.classList.add('hidden');
  el.radarEmpStatic.classList.add('hidden');
  el.shieldOverlay.classList.add('hidden');
  el.medkitOverlay.classList.add('hidden');
  el.crosshair.classList.remove('jammed');
}

async function respawnPlayer() {
  state.isDead = false;
  state.hp = 100;
  state.shield = 0;
  el.btnFire.disabled = false;
  el.screenEliminated.classList.add('hidden');
  updateVitalsUI();

  state.ammo[state.currentGun] = GUNS[state.currentGun].maxAmmo;
  updateAmmoHud();

  if (state.selfPlayerRef && !state.isSoloTest) {
    try {
      await state.selfPlayerRef.update({
        hp: 100,
        shield: 0,
        lastHitBy: '',
        updatedAt: firebase.database.ServerValue.TIMESTAMP
      });
    } catch (_) {}
  }
  showHudToast('RESPAWNED // HP 100');
}

/* ==========================================================================
   TARGET LOCK DROPDOWN & LEADERBOARD
   ========================================================================== */
function refreshTargetDropdown() {
  const prevValue = el.targetSelect.value;
  const combined = getAllCombinedTargets();
  const options = ['<option value="">Free Fire (No Lock)</option>'];

  Object.entries(combined).forEach(([id, p]) => {
    if (id === state.playerId) return;
    let distTag = '';
    if (state.location.lat != null && p.location && p.location.lat != null) {
      const m = Math.round(haversineDistance(state.location.lat, state.location.lng, p.location.lat, p.location.lng));
      distTag = ` · ${m}m`;
    }
    options.push(
      `<option value="${escapeHtml(id)}">${escapeHtml(p.name || 'Operator')} (${p.hp ?? 100}HP${distTag})</option>`
    );
  });

  el.targetSelect.innerHTML = options.join('');
  if ([...el.targetSelect.options].some((o) => o.value === prevValue)) {
    el.targetSelect.value = prevValue;
  }
}

function renderLeaderboard() {
  const combined = getAllCombinedTargets();
  const sorted = Object.entries(combined).sort((a, b) => (b[1].score || 0) - (a[1].score || 0));

  el.leaderboardList.innerHTML = '';
  sorted.forEach(([id, p], index) => {
    const isMe = id === state.playerId;
    const scoreVal = isMe ? state.score : (p.score || 0);
    let distStr = '--';
    if (!isMe && state.location.lat != null && p.location && p.location.lat != null) {
      distStr = `${Math.round(haversineDistance(state.location.lat, state.location.lng, p.location.lat, p.location.lng))}m`;
    }

    const li = document.createElement('li');
    li.className = 'leaderboard-row';
    li.innerHTML = `
      <div>
        <strong>#${index + 1} ${escapeHtml(p.name || 'Operator')}${isMe ? ' (YOU)' : ''}</strong>
        <div style="font-size:0.65rem;color:var(--text-muted)">
          HP: ${p.hp ?? 100} · SHD: ${p.shield ?? 0} · DIST: ${distStr}
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="neon-cyan" style="font-weight:900;">${scoreVal} PTS</span>
        ${!isMe ? `<button type="button" class="btn btn-small btn-outline-cyan lb-hit-btn" data-id="${escapeHtml(id)}">HIT</button>` : ''}
      </div>
    `;
    el.leaderboardList.appendChild(li);
  });

  el.leaderboardList.querySelectorAll('.lb-hit-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      onTargetHit(btn.dataset.id);
      renderLeaderboard();
    });
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
