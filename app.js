/* ==========================================================================
   KALI AR — WEB AR MULTIPLAYER LASER TAG ENGINE
   Vanilla JS + Firebase Realtime Database Compat SDK v10
   ========================================================================== */

/**
 * --------------------------------------------------------------------------
 * FIREBASE CONFIGURATION (PASTE YOUR FIREBASE CONSOLE KEYS HERE)
 * --------------------------------------------------------------------------
 * How to get these keys:
 * 1. Go to https://console.firebase.google.com/ and create/select a project.
 * 2. Build -> Realtime Database -> Create Database (start in test mode for dev).
 * 3. Project Settings (gear icon) -> General -> Your apps -> Add Web App (</>).
 * 4. Copy the `firebaseConfig` object below and replace the placeholder values.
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

/* ==========================================================================
   WEAPON DEFINITIONS
   ========================================================================== */
const WEAPONS = {
  pulse: {
    id: 'pulse',
    name: 'PULSE PISTOL',
    color: '#00ffcc',
    damage: 15,
    maxAmmo: 20,
    fireRateMs: 160,
    reloadMs: 1100,
    wideBeam: false
  },
  plasma: {
    id: 'plasma',
    name: 'PLASMA BLASTER',
    color: '#ff0055',
    damage: 30,
    maxAmmo: 8,
    fireRateMs: 420,
    reloadMs: 1400,
    wideBeam: false
  },
  rail: {
    id: 'rail',
    name: 'RAIL SNIPER',
    color: '#ffdd00',
    damage: 60,
    maxAmmo: 3,
    fireRateMs: 950,
    reloadMs: 1800,
    wideBeam: false
  },
  scatter: {
    id: 'scatter',
    name: 'SCATTER SHOT',
    color: '#aa00ff',
    damage: 40,
    maxAmmo: 5,
    fireRateMs: 650,
    reloadMs: 1600,
    wideBeam: true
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
  score: 0,
  isDead: false,
  respawnTimerId: null,

  currentWeapon: 'pulse',
  ammo: {
    pulse: WEAPONS.pulse.maxAmmo,
    plasma: WEAPONS.plasma.maxAmmo,
    rail: WEAPONS.rail.maxAmmo,
    scatter: WEAPONS.scatter.maxAmmo
  },
  lastFireTime: 0,
  isReloading: false,
  reloadAnimFrame: null,

  // Camera
  cameraStream: null,
  facingMode: 'environment',
  cameraStatus: 'Standby', // Standby | Locked | Denied

  // GPS & Compass
  gpsWatchId: null,
  gpsStatus: 'Standby', // Standby | Searching | Locked | Denied
  mockGpsEnabled: false,
  mockGpsTimerId: null,
  location: {
    lat: null,
    lng: null,
    accuracy: null,
    heading: 0
  },
  compassHeading: 0,

  // Multiplayer
  firebaseReady: false,
  db: null,
  players: {}, // { playerId: { name, hp, maxHp, score, weapon, lastHitBy, location, updatedAt } }
  roomMetaRef: null,
  roomPlayersRef: null,
  selfPlayerRef: null,
  mockTargets: {},
  radarSweepAngle: 0,
  radarRafId: null
};

/* ==========================================================================
   DOM ELEMENTS
   ========================================================================== */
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

  // Game HUD
  arCamera: document.getElementById('ar-camera'),
  cameraFallbackTag: document.getElementById('camera-fallback-tag'),
  hudViewport: document.getElementById('hud-viewport'),
  laserBeam: document.getElementById('laser-beam'),
  muzzleFlash: document.getElementById('muzzle-flash'),
  damageVignette: document.getElementById('damage-vignette'),
  hitmarker: document.getElementById('hitmarker'),

  hpValue: document.getElementById('hp-value'),
  hpFill: document.getElementById('hp-fill'),
  hudWeaponName: document.getElementById('hud-weapon-name'),
  hudAmmoCount: document.getElementById('hud-ammo-count'),
  hudRoomBadge: document.getElementById('hud-room-badge'),
  btnSwitchCamera: document.getElementById('btn-switch-camera'),
  btnToggleLeaderboard: document.getElementById('btn-toggle-leaderboard'),
  btnExitMatch: document.getElementById('btn-exit-match'),

  radarCanvas: document.getElementById('gps-radar'),
  radarGpsDot: document.getElementById('radar-gps-dot'),
  radarGpsLabel: document.getElementById('radar-gps-label'),
  radarDistanceReadout: document.getElementById('radar-distance-readout'),
  btnToggleMockGpsHud: document.getElementById('btn-toggle-mock-gps-hud'),

  targetSelect: document.getElementById('target-select'),
  btnHitTest: document.getElementById('btn-hit-test'),
  hudToast: document.getElementById('hud-toast'),
  crosshair: document.getElementById('crosshair'),

  reloadBarContainer: document.getElementById('reload-bar-container'),
  reloadProgressFill: document.getElementById('reload-progress-fill'),
  btnReload: document.getElementById('btn-reload'),
  btnFire: document.getElementById('btn-fire'),
  weaponButtons: document.querySelectorAll('.weapon-btn'),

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
  selectWeapon('pulse', false);
  updateHardwareBadges();
  startRadarLoop();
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

  el.toggleMockGpsLobby.addEventListener('change', (e) => {
    setMockGpsMode(e.target.checked);
  });

  el.btnToggleMockGpsHud.addEventListener('click', () => {
    setMockGpsMode(!state.mockGpsEnabled);
  });

  el.btnCreateRoom.addEventListener('click', () => {
    SoundFX.unlock();
    createRoom();
  });

  el.btnJoinRoom.addEventListener('click', () => {
    SoundFX.unlock();
    joinRoom();
  });

  el.btnSoloTest.addEventListener('click', () => {
    SoundFX.unlock();
    launchSoloTestArena();
  });

  el.btnCopyCode.addEventListener('click', () => copyRoomCode(state.roomCode));
  el.hudRoomBadge.addEventListener('click', () => copyRoomCode(state.roomCode));

  el.btnStartMatch.addEventListener('click', () => {
    SoundFX.unlock();
    startMultiplayerMatch();
  });

  el.btnLeaveRoom.addEventListener('click', () => {
    leaveRoom();
  });

  el.btnExitMatch.addEventListener('click', () => {
    leaveRoom();
  });

  el.btnSwitchCamera.addEventListener('click', () => {
    switchCamera();
  });

  el.btnToggleLeaderboard.addEventListener('click', () => {
    renderLeaderboard();
    el.leaderboardModal.classList.remove('hidden');
  });

  el.btnCloseLeaderboard.addEventListener('click', () => {
    el.leaderboardModal.classList.add('hidden');
  });

  el.leaderboardModal.addEventListener('click', (e) => {
    if (e.target === el.leaderboardModal) {
      el.leaderboardModal.classList.add('hidden');
    }
  });

  el.btnFire.addEventListener('click', () => {
    SoundFX.unlock();
    fireWeapon();
  });

  el.btnReload.addEventListener('click', () => {
    SoundFX.unlock();
    startReload();
  });

  el.btnHitTest.addEventListener('click', () => {
    SoundFX.unlock();
    const targetId = el.targetSelect.value;
    if (!targetId) {
      showHudToast('Select a target in TARGET LOCK first');
      return;
    }
    onTargetHit(targetId);
  });

  el.weaponButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.unlock();
      selectWeapon(btn.dataset.weapon, true);
    });
  });

  // Keyboard shortcuts for desktop testing
  document.addEventListener('keydown', (e) => {
    if (!state.inMatch || state.isDead) return;
    if (e.code === 'Space') {
      e.preventDefault();
      SoundFX.unlock();
      fireWeapon();
    } else if (e.key === 'r' || e.key === 'R') {
      SoundFX.unlock();
      startReload();
    } else if (['1', '2', '3', '4'].includes(e.key)) {
      const keys = ['pulse', 'plasma', 'rail', 'scatter'];
      selectWeapon(keys[Number(e.key) - 1], true);
    }
  });

  // Optional compass heading for radar rotation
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
  toastTimer = setTimeout(() => {
    el.hudToast.classList.add('hidden');
  }, 2200);
}

function copyRoomCode(code) {
  if (!code) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).then(() => {
      showHudToast(`Copied Room #${code}`);
    }).catch(() => {
      showHudToast(`Room #${code}`);
    });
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
   GPS & MOCK GPS IMPLEMENTATION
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
        if (!settled) {
          settled = true;
          resolve(true);
        }
      },
      (err) => {
        console.warn('GPS error:', err);
        if (state.mockGpsEnabled) return;
        state.gpsStatus = err.code === 1 ? 'Denied' : 'Searching';
        updateHardwareBadges();
        if (err.code === 1) {
          showLobbyError('GPS permission denied. Enable location or turn on Mock GPS (Test Mode).');
        }
        if (!settled) {
          settled = true;
          resolve(false);
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 1000,
        timeout: 10000
      }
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
    // Stop real watch while mocking
    if (state.gpsWatchId !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(state.gpsWatchId);
      state.gpsWatchId = null;
    }

    const baseLat = state.location.lat ?? 37.7749;
    const baseLng = state.location.lng ?? -122.4194;
    state.location = {
      lat: baseLat,
      lng: baseLng,
      accuracy: 4,
      heading: 0
    };
    state.gpsStatus = 'Locked';
    seedMockTargets(baseLat, baseLng);
    updateHardwareBadges();
    syncLocationToFirebase();

    // Gently move mock targets & slight player jitter for realistic radar testing
    let tick = 0;
    state.mockGpsTimerId = setInterval(() => {
      tick += 0.25;
      if (state.mockTargets.mock_drone_1) {
        state.mockTargets.mock_drone_1.location.lat = baseLat + Math.sin(tick) * 0.00018;
        state.mockTargets.mock_drone_1.location.lng = baseLng + Math.cos(tick) * 0.00018;
      }
      if (state.mockTargets.mock_drone_2) {
        state.mockTargets.mock_drone_2.location.lat = baseLat - Math.cos(tick * 0.7) * 0.00028;
        state.mockTargets.mock_drone_2.location.lng = baseLng + Math.sin(tick * 0.7) * 0.00024;
      }
      refreshTargetDropdown();
    }, 1000);

    showHudToast('Mock GPS Active (Test Mode)');
  } else {
    state.mockTargets = {};
    refreshTargetDropdown();
    requestGps();
  }
}

function seedMockTargets(baseLat, baseLng) {
  state.mockTargets = {
    mock_drone_1: {
      name: 'MOCK-DRONE-A',
      hp: 100,
      maxHp: 100,
      score: 0,
      weapon: 'plasma',
      location: { lat: baseLat + 0.00012, lng: baseLng + 0.00014, accuracy: 5, heading: 180 }
    },
    mock_drone_2: {
      name: 'MOCK-DRONE-B',
      hp: 100,
      maxHp: 100,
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

  // HUD Radar status dot & label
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
  if (status === 'Locked') {
    badgeEl.classList.add('badge-locked');
  } else if (status === 'Denied') {
    badgeEl.classList.add('badge-denied');
  } else {
    badgeEl.classList.add('badge-searching');
  }
}

/* ==========================================================================
   HAVERSINE DISTANCE, BEARING & MINI-RADAR RENDERING
   ========================================================================== */
function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function toDeg(rad) {
  return (rad * 180) / Math.PI;
}

/**
 * Haversine distance in meters between two GPS coordinates
 */
function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Initial bearing in degrees (0 = North, 90 = East)
 */
function calculateBearing(lat1, lng1, lat2, lng2) {
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function getAllCombinedTargets() {
  const combined = { ...state.players };
  if (state.mockGpsEnabled || state.isSoloTest) {
    Object.assign(combined, state.mockTargets);
  }
  return combined;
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

    // Subtle radial background
    const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius);
    bgGrad.addColorStop(0, 'rgba(0, 255, 204, 0.14)');
    bgGrad.addColorStop(1, 'rgba(2, 10, 14, 0.92)');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    // Concentric rings
    ctx.strokeStyle = 'rgba(0, 255, 204, 0.24)';
    ctx.lineWidth = 1;
    [0.33, 0.66, 1].forEach((frac) => {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * frac, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Cross lines
    ctx.beginPath();
    ctx.moveTo(cx - radius, cy);
    ctx.lineTo(cx + radius, cy);
    ctx.moveTo(cx, cy - radius);
    ctx.lineTo(cx, cy + radius);
    ctx.stroke();

    // Rotating scanner sweep wedge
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

    // Plot nearby targets using real GPS Haversine + Bearing
    let nearestDist = null;
    const hasMyLoc = state.location.lat !== null && state.location.lng !== null;
    const combined = getAllCombinedTargets();
    const entries = Object.entries(combined).filter(([id]) => id !== state.playerId);

    // Dynamic radar range: 60m default, expands to fit further friends up to 500m
    let maxRange = 60;
    const computedPoints = [];

    if (hasMyLoc) {
      for (const [id, p] of entries) {
        if (!p || !p.location || p.location.lat == null || p.location.lng == null) continue;
        const dist = haversineDistance(
          state.location.lat,
          state.location.lng,
          p.location.lat,
          p.location.lng
        );
        const bearing = calculateBearing(
          state.location.lat,
          state.location.lng,
          p.location.lat,
          p.location.lng
        );
        if (nearestDist === null || dist < nearestDist) nearestDist = dist;
        if (dist > maxRange) maxRange = Math.min(500, Math.ceil(dist / 50) * 50);
        computedPoints.push({ id, player: p, dist, bearing });
      }
    }

    const headingOffset = state.compassHeading || state.location.heading || 0;
    for (const pt of computedPoints) {
      const relAngleDeg = (pt.bearing - headingOffset - 90);
      const relAngleRad = toRad(relAngleDeg);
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

    // Center player marker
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

    // Update nearest distance readout
    if (nearestDist !== null) {
      el.radarDistanceReadout.textContent =
        nearestDist >= 1000
          ? `${(nearestDist / 1000).toFixed(1)}km`
          : `${Math.round(nearestDist)}m`;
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
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  },

  unlock() {
    this.ensureContext();
  },

  playFire(weaponId) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (weaponId === 'pulse') {
      // Crisp high-to-mid sci-fi pew
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1150, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.13);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (weaponId === 'plasma') {
      // Thick sawtooth sweep zap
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
    } else if (weaponId === 'rail') {
      // High-voltage crack + sub-bass boom
      const oscHigh = ctx.createOscillator();
      const oscLow = ctx.createOscillator();
      const gainHigh = ctx.createGain();
      const gainLow = ctx.createGain();

      oscHigh.type = 'square';
      oscHigh.frequency.setValueAtTime(2200, now);
      oscHigh.frequency.exponentialRampToValueAtTime(160, now + 0.32);
      gainHigh.gain.setValueAtTime(0.22, now);
      gainHigh.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      oscLow.type = 'sine';
      oscLow.frequency.setValueAtTime(160, now);
      oscLow.frequency.exponentialRampToValueAtTime(42, now + 0.38);
      gainLow.gain.setValueAtTime(0.4, now);
      gainLow.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

      oscHigh.connect(gainHigh).connect(ctx.destination);
      oscLow.connect(gainLow).connect(ctx.destination);
      oscHigh.start(now);
      oscLow.start(now);
      oscHigh.stop(now + 0.35);
      oscLow.stop(now + 0.42);
    } else if (weaponId === 'scatter') {
      // Wide detuned multi-oscillator blast + noise burst
      [340, 415, 275].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.22);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      });
      this._noiseBurst(0.16, 1800, 0.22);
    }
  },

  playReload() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.28);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  },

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

  _noiseBurst(durationSec, cutoffHz, volume) {
    const ctx = this.ctx;
    const bufferSize = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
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
   WEAPONS, FIRING & RELOAD LOGIC
   ========================================================================== */
function selectWeapon(weaponId, playSound) {
  if (!WEAPONS[weaponId] || state.isReloading) return;
  state.currentWeapon = weaponId;
  const w = WEAPONS[weaponId];

  document.documentElement.style.setProperty('--weapon-color', w.color);
  el.crosshair.setAttribute('data-weapon', weaponId);
  el.hudWeaponName.textContent = w.name;

  el.weaponButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.weapon === weaponId);
  });

  updateAmmoHud();
  syncWeaponToFirebase();
  if (playSound) SoundFX.playReload();
}

function updateAmmoHud() {
  const w = WEAPONS[state.currentWeapon];
  const current = state.ammo[state.currentWeapon];
  el.hudAmmoCount.textContent = state.isReloading
    ? 'RELOADING'
    : `${current} / ${w.maxAmmo}`;
}

function fireWeapon() {
  if (!state.inMatch || state.isDead || state.isReloading) return;

  const w = WEAPONS[state.currentWeapon];
  const now = performance.now();
  if (now - state.lastFireTime < w.fireRateMs) return;

  if (state.ammo[w.id] <= 0) {
    startReload();
    return;
  }

  state.lastFireTime = now;
  state.ammo[w.id] -= 1;
  updateAmmoHud();

  // Haptic vibration
  if (navigator.vibrate) {
    navigator.vibrate(w.id === 'rail' ? 60 : 30);
  }

  // Audio + Visual Beam + Screen Shake
  SoundFX.playFire(w.id);
  triggerLaserVisuals(w);

  // If a target is currently locked in the Target Lock selector, register hit
  const lockedTargetId = el.targetSelect.value;
  if (lockedTargetId) {
    onTargetHit(lockedTargetId);
  }

  // Auto-reload when ammo hits 0
  if (state.ammo[w.id] <= 0) {
    setTimeout(() => {
      if (state.inMatch && !state.isDead && state.ammo[w.id] <= 0) {
        startReload();
      }
    }, 180);
  }
}

function triggerLaserVisuals(weapon) {
  el.laserBeam.classList.remove('firing', 'wide');
  el.muzzleFlash.classList.remove('firing');
  el.hudViewport.classList.remove('shake');

  // Force reflow so rapid shots retrigger animations cleanly
  void el.laserBeam.offsetWidth;

  if (weapon.wideBeam) {
    el.laserBeam.classList.add('wide');
  }
  el.laserBeam.classList.add('firing');
  el.muzzleFlash.classList.add('firing');
  el.hudViewport.classList.add('shake');

  setTimeout(() => {
    el.hudViewport.classList.remove('shake');
  }, 240);
}

function startReload() {
  const w = WEAPONS[state.currentWeapon];
  if (state.isReloading || state.ammo[w.id] >= w.maxAmmo) return;

  state.isReloading = true;
  el.btnFire.disabled = true;
  el.reloadBarContainer.classList.remove('hidden');
  updateAmmoHud();
  SoundFX.playReload();

  const startTime = performance.now();
  function step(now) {
    const elapsed = now - startTime;
    const pct = Math.min(100, (elapsed / w.reloadMs) * 100);
    el.reloadProgressFill.style.width = `${pct}%`;

    if (elapsed < w.reloadMs && state.inMatch) {
      state.reloadAnimFrame = requestAnimationFrame(step);
    } else {
      state.ammo[w.id] = w.maxAmmo;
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
    showLobbyError('Firebase is not configured yet. Paste your keys in app.js or use "Launch Offline Test Arena".');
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
    showLobbyError('Firebase is not configured yet. Paste your keys in app.js or use "Launch Offline Test Arena".');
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

    // Instant join if match is already active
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
  state.score = 0;
  state.isDead = false;

  const playerRef = state.db.ref(`rooms/${code}/players/${state.playerId}`);
  state.selfPlayerRef = playerRef;

  const payload = {
    name: state.playerName,
    hp: state.hp,
    maxHp: state.maxHp,
    score: state.score,
    weapon: state.currentWeapon,
    lastHitBy: '',
    location: {
      lat: state.location.lat,
      lng: state.location.lng,
      accuracy: state.location.accuracy,
      heading: state.location.heading || 0
    },
    updatedAt: firebase.database.ServerValue.TIMESTAMP
  };

  await playerRef.set(payload);
  playerRef.onDisconnect().remove();
}

function attachRoomListeners(code) {
  detachRoomListeners();

  state.roomMetaRef = state.db.ref(`rooms/${code}/meta`);
  state.roomPlayersRef = state.db.ref(`rooms/${code}/players`);

  state.roomMetaRef.on('value', (snap) => {
    const meta = snap.val();
    if (!meta) return;
    state.isHost = meta.hostId === state.playerId;
    updateLobbyHostControls();

    if (meta.status === 'active' && !state.inMatch) {
      enterGameHud();
    }
  });

  state.roomPlayersRef.on('value', (snap) => {
    const players = snap.val() || {};
    state.players = players;

    const me = players[state.playerId];
    if (me && state.inMatch) {
      handleSelfHpSync(me.hp, me.lastHitBy);
      if (typeof me.score === 'number') {
        state.score = me.score;
      }
    }

    renderLobbyPlayersList();
    refreshTargetDropdown();
    if (!el.leaderboardModal.classList.contains('hidden')) {
      renderLeaderboard();
    }
  });
}

function detachRoomListeners() {
  if (state.roomMetaRef) {
    state.roomMetaRef.off();
    state.roomMetaRef = null;
  }
  if (state.roomPlayersRef) {
    state.roomPlayersRef.off();
    state.roomPlayersRef = null;
  }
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
  state.score = 0;
  state.players = {
    [state.playerId]: {
      name: state.playerName,
      hp: 100,
      maxHp: 100,
      score: 0,
      weapon: state.currentWeapon,
      location: state.location
    }
  };
  if (!state.mockGpsEnabled) {
    setMockGpsMode(true);
  }
  enterGameHud();
}

async function leaveRoom() {
  state.inMatch = false;
  clearRespawnTimer();
  el.screenEliminated.classList.add('hidden');
  el.leaderboardModal.classList.add('hidden');

  if (state.selfPlayerRef) {
    try {
      await state.selfPlayerRef.remove();
    } catch (_) {}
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
  el.hudRoomBadge.textContent = `#${state.roomCode || 'TEST'}`;
  updateHpBar(100);
  updateAmmoHud();
  refreshTargetDropdown();
  showScreen('game');

  // Auto-request camera/GPS if still on Standby
  if (state.cameraStatus === 'Standby') {
    requestCamera();
  }
  if (state.gpsStatus === 'Standby' && !state.mockGpsEnabled) {
    requestGps();
  }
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
  state.selfPlayerRef.child('weapon').set(state.currentWeapon).catch(() => {});
}

/* ==========================================================================
   COMBAT SYNC, DAMAGE LISTENER & ELIMINATION / RESPAWN
   ========================================================================== */

/**
 * Clean hook ready for future QR / ArUco marker detection.
 * Calling onTargetHit(targetPlayerId) applies current weapon damage to the target
 * in Firebase Realtime Database (or to Mock Drones in Test Mode) and updates score.
 */
async function onTargetHit(targetPlayerId) {
  if (!state.inMatch || state.isDead || !targetPlayerId || targetPlayerId === state.playerId) {
    return;
  }

  const weapon = WEAPONS[state.currentWeapon];
  const dmg = weapon.damage;

  // Hit confirmation visuals & audio
  SoundFX.playHitConfirm();
  el.hitmarker.classList.remove('active');
  void el.hitmarker.offsetWidth;
  el.hitmarker.classList.add('active');

  // Handle Mock Target in Solo / Mock GPS Test Mode
  if (state.mockTargets[targetPlayerId]) {
    const mock = state.mockTargets[targetPlayerId];
    mock.hp = Math.max(0, mock.hp - dmg);
    state.score += dmg;
    showHudToast(`HIT ${mock.name} (-${dmg} HP)`);

    if (mock.hp === 0) {
      state.score += 50;
      showHudToast(`ELIMINATED ${mock.name} (+50 BONUS)`);
      setTimeout(() => {
        if (state.mockTargets[targetPlayerId]) {
          state.mockTargets[targetPlayerId].hp = 100;
        }
      }, 5000);
    }
    refreshTargetDropdown();
    return;
  }

  // Real-time Firebase transaction on target player
  if (!state.db || !state.roomCode) return;

  const targetRef = state.db.ref(`rooms/${state.roomCode}/players/${targetPlayerId}`);
  try {
    let eliminatedTarget = false;
    let targetName = 'Target';

    const result = await targetRef.transaction((current) => {
      if (!current || current.hp <= 0) return current;
      targetName = current.name || 'Target';
      const nextHp = Math.max(0, (current.hp || 100) - dmg);
      if (nextHp === 0) eliminatedTarget = true;
      return {
        ...current,
        hp: nextHp,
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
      showHudToast(
        eliminatedTarget
          ? `ELIMINATED ${targetName}! (+${points})`
          : `HIT ${targetName} (-${dmg} HP)`
      );
    }
  } catch (err) {
    console.warn('Hit sync error:', err);
  }
}

// Expose cleanly on window for future QR/ArUco computer vision modules
window.onTargetHit = onTargetHit;

function handleSelfHpSync(newHp, lastHitBy) {
  if (typeof newHp !== 'number') return;

  const prevHp = state.hp;
  state.hp = Math.max(0, Math.min(state.maxHp, newHp));
  updateHpBar(state.hp);

  if (newHp < prevHp && !state.isDead) {
    triggerDamageFeedback(lastHitBy);
  }

  if (state.hp <= 0 && !state.isDead) {
    triggerElimination(lastHitBy);
  }
}

function updateHpBar(hp) {
  const pct = Math.max(0, Math.min(100, (hp / state.maxHp) * 100));
  el.hpValue.textContent = String(hp);
  el.hpFill.style.width = `${pct}%`;

  if (pct > 55) {
    el.hpFill.style.background = 'linear-gradient(90deg, #00ffcc, #00ff88)';
  } else if (pct > 25) {
    el.hpFill.style.background = 'linear-gradient(90deg, #ffdd00, #ff8800)';
  } else {
    el.hpFill.style.background = 'linear-gradient(90deg, #ff0055, #ff2a55)';
  }
}

function triggerDamageFeedback(attackerName) {
  SoundFX.playDamageAlert();
  if (navigator.vibrate) {
    navigator.vibrate([120, 40, 160]);
  }

  el.damageVignette.classList.remove('hit');
  el.hudViewport.classList.remove('shake-heavy');
  void el.damageVignette.offsetWidth;
  el.damageVignette.classList.add('hit');
  el.hudViewport.classList.add('shake-heavy');

  setTimeout(() => {
    el.hudViewport.classList.remove('shake-heavy');
  }, 380);

  if (attackerName) {
    showHudToast(`HIT BY ${attackerName.toUpperCase()}!`);
  }
}

function triggerElimination(attackerName) {
  state.isDead = true;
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

async function respawnPlayer() {
  state.isDead = false;
  state.hp = 100;
  el.btnFire.disabled = false;
  el.screenEliminated.classList.add('hidden');
  updateHpBar(100);

  // Refill current weapon on respawn
  state.ammo[state.currentWeapon] = WEAPONS[state.currentWeapon].maxAmmo;
  updateAmmoHud();

  if (state.selfPlayerRef && !state.isSoloTest) {
    try {
      await state.selfPlayerRef.update({
        hp: 100,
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
    if (
      state.location.lat != null &&
      p.location &&
      p.location.lat != null
    ) {
      const m = Math.round(
        haversineDistance(state.location.lat, state.location.lng, p.location.lat, p.location.lng)
      );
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
    if (
      !isMe &&
      state.location.lat != null &&
      p.location &&
      p.location.lat != null
    ) {
      distStr = `${Math.round(
        haversineDistance(state.location.lat, state.location.lng, p.location.lat, p.location.lng)
      )}m`;
    }

    const li = document.createElement('li');
    li.className = 'leaderboard-row';
    li.innerHTML = `
      <div>
        <strong>#${index + 1} ${escapeHtml(p.name || 'Operator')}${isMe ? ' (YOU)' : ''}</strong>
        <div style="font-size:0.65rem;color:var(--text-muted)">
          HP: ${p.hp ?? 100} · DIST: ${distStr}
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
