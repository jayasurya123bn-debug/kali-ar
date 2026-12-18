/* ==========================================================================
   KALI AR — HORIZONTAL LANDSCAPE TWO-THUMB WEB AR FPS
   Vanilla JS + Firebase Realtime Database Compat SDK v10
   ========================================================================== */

/**
 * --------------------------------------------------------------------------
 * FIREBASE CONFIGURATION (PASTE YOUR FIREBASE CONSOLE KEYS HERE)
 * --------------------------------------------------------------------------
 * Replace these values with your own Firebase Console Web App keys if needed.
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
   TACTICAL WEAPONS, THROWABLES & GEAR
   ========================================================================== */
const GUN_ORDER = ['ar15', 'mp5', 'sniper', 'shotgun'];

const GUNS = {
  ar15: {
    id: 'ar15',
    name: 'ASSAULT RIFLE',
    color: '#ff5522',
    damage: 20,
    maxAmmo: 30,
    fireRateMs: 130,
    reloadMs: 1250,
    fireMode: 'auto',
    recoilClass: 'recoil-medium',
    beamWidth: 5,
    sparkCount: 14,
    heavyShake: false
  },
  mp5: {
    id: 'mp5',
    name: 'TACTICAL SMG',
    color: '#00ff88',
    damage: 10,
    maxAmmo: 40,
    fireRateMs: 75,
    reloadMs: 1150,
    fireMode: 'auto',
    recoilClass: 'recoil-high',
    beamWidth: 4,
    sparkCount: 10,
    heavyShake: false
  },
  sniper: {
    id: 'sniper',
    name: 'HEAVY SNIPER',
    color: '#ffdd00',
    damage: 75,
    maxAmmo: 5,
    fireRateMs: 1100,
    reloadMs: 1900,
    fireMode: 'tap',
    recoilClass: 'recoil-heavy',
    beamWidth: 7,
    sparkCount: 24,
    heavyShake: true,
    hasScope: true
  },
  shotgun: {
    id: 'shotgun',
    name: 'COMBAT SHOTGUN',
    color: '#aa00ff',
    damage: 45,
    maxAmmo: 6,
    fireRateMs: 720,
    reloadMs: 1650,
    fireMode: 'tap',
    recoilClass: 'recoil-heavy',
    beamWidth: 11,
    sparkCount: 28,
    heavyShake: true,
    pelletSpread: true
  }
};

const THROWABLES = {
  smoke: { id: 'smoke', name: 'SMOKE BOMB', color: '#d8e2ec', radiusMeters: BLAST_RADII.smoke, durationMs: 6000, cooldownMs: 10000 },
  flashbang: { id: 'flashbang', name: 'FLASHBANG', color: '#ffdd00', radiusMeters: BLAST_RADII.flashbang, durationMs: 4000, cooldownMs: 12000 },
  emp: { id: 'emp', name: 'EMP GRENADE', color: '#00aaff', radiusMeters: BLAST_RADII.emp, durationMs: 5000, cooldownMs: 15000 },
  frag: { id: 'frag', name: 'FRAG GRENADE', color: '#ff3344', radiusMeters: BLAST_RADII.frag, durationMs: 900, cooldownMs: 14000 }
};

const TACTICAL = {
  shield: { id: 'shield', name: 'TACTICAL SHIELD', color: '#00ffcc', maxShield: 50, durationMs: 8000, cooldownMs: 16000 },
  medkit: { id: 'medkit', name: 'FIELD MEDKIT', color: '#00ff88', healAmount: 40, durationMs: 3000, cooldownMs: 14000 }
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
  isMuted: false,

  hp: 100,
  maxHp: 100,
  shield: 0,
  maxShield: 50,
  score: 0,
  isDead: false,
  respawnTimerId: null,

  currentGun: 'ar15',
  isScoped: false,
  ammo: { ar15: 30, mp5: 40, sniper: 5, shotgun: 6 },
  lastFireTime: 0,
  isReloading: false,
  reloadAnimFrame: null,
  isHoldingFire: false,
  autoFireIntervalId: null,

  cooldowns: {},
  isEmpJammed: false,
  empTimerId: null,
  smokeTimerId: null,
  flashTimerId: null,
  shieldTimerId: null,
  medkitIntervalId: null,
  medkitTimerId: null,

  // Hardware & Sensors
  cameraStream: null,
  facingMode: 'environment',
  cameraStatus: 'Standby',
  gpsWatchId: null,
  gpsStatus: 'Standby',
  gyroStatus: 'Standby', // Standby | Active | Unavailable | Denied
  gyroActive: false,

  // Motion & Orientation
  compassHeading: 0,
  smoothedHeading: 0,
  pitchDeg: 0,
  rollDeg: 0,
  lastHeadingSyncTime: 0,
  lastSyncedHeading: 0,
  lastShakeReloadTime: 0,

  // Test Modes
  testModeEnabled: false,
  mockGpsTimerId: null,
  location: { lat: null, lng: null, accuracy: null, heading: 0 },

  // Multiplayer & Radar (Firestore Enterprise 'kali-ar-db')
  firebaseReady: false,
  db: null,
  auth: null,
  authUser: null,
  serverTimeOffset: 0,
  players: {},
  unsubRoomMeta: null,
  unsubRoomPlayers: null,
  unsubRoomEvents: null,
  selfPlayerRef: null,
  processedEventIds: new Set(),
  mockTargets: {},
  radarShockwaves: [],
  radarSweepAngle: 0,
  radarRafId: null,
  cooldownRafId: null
};

/* ==========================================================================
   DOM REFERENCES
   ========================================================================== */
const el = {
  screenLobby: document.getElementById('screen-lobby'),
  screenGame: document.getElementById('screen-game'),
  screenEliminated: document.getElementById('screen-eliminated'),
  rotateOverlay: document.getElementById('rotate-overlay'),
  btnRotateFullscreen: document.getElementById('btn-rotate-fullscreen'),

  httpsWarning: document.getElementById('https-warning'),
  firebaseWarning: document.getElementById('firebase-warning'),
  lobbyError: document.getElementById('lobby-error'),

  authSignedOut: document.getElementById('auth-signed-out'),
  authSignedIn: document.getElementById('auth-signed-in'),
  authEmail: document.getElementById('auth-email'),
  authPassword: document.getElementById('auth-password'),
  btnEmailSignin: document.getElementById('btn-email-signin'),
  btnEmailSignup: document.getElementById('btn-email-signup'),
  btnGoogleSignin: document.getElementById('btn-google-signin'),
  btnSignOut: document.getElementById('btn-sign-out'),
  authUserLabel: document.getElementById('auth-user-label'),

  playerNameInput: document.getElementById('player-name-input'),
  btnEnableHw: document.getElementById('btn-enable-hw'),
  camStatusBadge: document.getElementById('cam-status-badge'),
  gpsStatusBadge: document.getElementById('gps-status-badge'),
  gyroStatusBadge: document.getElementById('gyro-status-badge'),
  toggleTestModeLobby: document.getElementById('toggle-test-mode-lobby'),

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

  // Game HUD & FP Weapon
  arCamera: document.getElementById('ar-camera'),
  cameraFallbackTag: document.getElementById('camera-fallback-tag'),
  fpWeaponStage: document.getElementById('fp-weapon-stage'),
  fpWeaponParallax: document.getElementById('fp-weapon-parallax'),
  fpWeaponRig: document.getElementById('fp-weapon-rig'),
  muzzleAnchor: document.getElementById('weapon-muzzle-anchor'),
  ejectAnchor: document.getElementById('weapon-eject-anchor'),
  gunSvgs: {
    ar15: document.getElementById('model-ar15'),
    mp5: document.getElementById('model-mp5'),
    sniper: document.getElementById('model-sniper'),
    shotgun: document.getElementById('model-shotgun')
  },
  combatFxCanvas: document.getElementById('combat-fx-canvas'),
  sniperScopeOverlay: document.getElementById('sniper-scope-overlay'),
  smokeOverlay: document.getElementById('smoke-overlay'),
  flashbangOverlay: document.getElementById('flashbang-overlay'),
  empOverlay: document.getElementById('emp-overlay'),
  shieldOverlay: document.getElementById('shield-overlay'),
  medkitOverlay: document.getElementById('medkit-overlay'),
  damageVignette: document.getElementById('damage-vignette'),
  hitmarker: document.getElementById('hitmarker'),

  hudViewport: document.getElementById('hud-viewport'),
  hpValue: document.getElementById('hp-value'),
  hpFill: document.getElementById('hp-fill'),
  shieldValue: document.getElementById('shield-value'),
  shieldFill: document.getElementById('shield-fill'),
  hudAngleReadout: document.getElementById('hud-angle-readout'),
  hudScoreBadge: document.getElementById('hud-score-badge'),
  hudWeaponName: document.getElementById('hud-weapon-name'),
  hudAmmoCount: document.getElementById('hud-ammo-count'),
  hudRoomBadge: document.getElementById('hud-room-badge'),

  btnSwitchCamera: document.getElementById('btn-switch-camera'),
  btnFullscreen: document.getElementById('btn-fullscreen'),
  btnMute: document.getElementById('btn-mute'),
  btnToggleLeaderboard: document.getElementById('btn-toggle-leaderboard'),
  btnExitMatch: document.getElementById('btn-exit-match'),

  radarCanvas: document.getElementById('gps-radar'),
  radarEmpStatic: document.getElementById('radar-emp-static'),
  radarGpsDot: document.getElementById('radar-gps-dot'),
  radarGpsLabel: document.getElementById('radar-gps-label'),
  radarDistanceReadout: document.getElementById('radar-distance-readout'),

  targetSelect: document.getElementById('target-select'),
  btnHitTest: document.getElementById('btn-hit-test'),
  btnToggleTestHud: document.getElementById('btn-toggle-test-hud'),
  selfTestRange: document.getElementById('self-test-range'),
  hudToast: document.getElementById('hud-toast'),
  crosshair: document.getElementById('crosshair'),
  btnScopeAds: document.getElementById('btn-scope-ads'),

  reloadBarContainer: document.getElementById('reload-bar-container'),
  reloadProgressFill: document.getElementById('reload-progress-fill'),
  btnReload: document.getElementById('btn-reload'),
  btnFire: document.getElementById('btn-fire'),

  invButtons: document.querySelectorAll('.inv-btn'),
  wheelSlots: document.querySelectorAll('.wheel-slot'),
  btnCycleWeapon: document.getElementById('btn-cycle-weapon'),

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
  setupDesktopFallbackParallax();
  selectGun('ar15', false);
  updateHardwareBadges();
  CombatFX.init();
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
    navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('SW failed:', err));
  }
}

function checkHttpsSecurity() {
  const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  if (window.location.protocol === 'http:' && !isLocal) el.httpsWarning.classList.remove('hidden');
}

function isFirebaseConfigured() {
  return (
    firebaseConfig &&
    firebaseConfig.apiKey &&
    !firebaseConfig.apiKey.includes('YOUR_') &&
    firebaseConfig.projectId &&
    !firebaseConfig.projectId.includes('YOUR_')
  );
}

function initFirebase() {
  if (!isFirebaseConfigured()) {
    el.firebaseWarning.classList.remove('hidden');
    state.firebaseReady = false;
    return;
  }
  if (!window.fbSdk) {
    window.addEventListener('fb-sdk-ready', initFirebase, { once: true });
    return;
  }
  try {
    const sdk = window.fbSdk;
    const app = sdk.getApps().length ? sdk.getApps()[0] : sdk.initializeApp(firebaseConfig);
    state.auth = sdk.getAuth(app);
    state.db = sdk.getFirestore(app, 'kali-ar-db');
    state.firebaseReady = true;
    el.firebaseWarning.classList.add('hidden');

    sdk.onAuthStateChanged(state.auth, async (user) => {
      state.authUser = user || null;
      if (user) {
        state.playerId = user.uid;
        const label = user.displayName || user.email || user.uid;
        el.authUserLabel.textContent = label;
        el.authSignedOut.classList.add('hidden');
        el.authSignedIn.classList.remove('hidden');
        if (!el.playerNameInput.value.trim()) {
          const fallbackName = (user.displayName || (user.email ? user.email.split('@')[0] : 'OPERATOR')).slice(0, 16);
          el.playerNameInput.value = fallbackName;
          state.playerName = fallbackName;
          localStorage.setItem('kali_player_name', fallbackName);
        }
        try {
          await sdk.setDoc(sdk.doc(state.db, 'users', user.uid), {
            uid: user.uid,
            displayName: (state.playerName || user.displayName || 'Operator').slice(0, 32),
            email: user.email || '',
            updatedAt: sdk.serverTimestamp()
          }, { merge: true });
        } catch (err) {
          console.warn('User profile sync skipped:', err);
        }
      } else {
        el.authSignedIn.classList.add('hidden');
        el.authSignedOut.classList.remove('hidden');
      }
    });
  } catch (err) {
    showLobbyError('Firebase init failed: ' + err.message);
    state.firebaseReady = false;
  }
}

async function ensureFirebaseAuth() {
  if (state.authUser) return true;
  showLobbyError('Please sign in with Email/Password or Google first to play online.');
  return false;
}

async function signInWithEmail() {
  clearLobbyError();
  if (!state.firebaseReady || !window.fbSdk) { showLobbyError('Firebase not ready.'); return; }
  const email = el.authEmail.value.trim();
  const password = el.authPassword.value;
  if (!email || !password) { showLobbyError('Enter email and password.'); return; }
  try {
    await window.fbSdk.signInWithEmailAndPassword(state.auth, email, password);
  } catch (err) {
    showLobbyError('Sign in failed: ' + err.message);
  }
}

async function signUpWithEmail() {
  clearLobbyError();
  if (!state.firebaseReady || !window.fbSdk) { showLobbyError('Firebase not ready.'); return; }
  const email = el.authEmail.value.trim();
  const password = el.authPassword.value;
  if (!email || password.length < 6) { showLobbyError('Enter a valid email and 6+ character password.'); return; }
  try {
    await window.fbSdk.createUserWithEmailAndPassword(state.auth, email, password);
  } catch (err) {
    showLobbyError('Registration failed: ' + err.message);
  }
}

async function signInWithGoogle() {
  clearLobbyError();
  if (!state.firebaseReady || !window.fbSdk) { showLobbyError('Firebase not ready.'); return; }
  try {
    const provider = new window.fbSdk.GoogleAuthProvider();
    await window.fbSdk.signInWithPopup(state.auth, provider);
  } catch (err) {
    showLobbyError('Google Sign-In failed: ' + err.message);
  }
}

async function signOutOperator() {
  if (!state.auth || !window.fbSdk) return;
  if (state.roomCode && !state.isSoloTest) await leaveRoom();
  await window.fbSdk.signOut(state.auth);
}

function restoreInputs() {
  el.playerNameInput.value = state.playerName || '';
}

/* ==========================================================================
   TRUE FULLSCREEN & LANDSCAPE LOCK
   ========================================================================== */
async function enterLandscapeFullscreen() {
  const root = document.documentElement;
  try {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      if (root.requestFullscreen) await root.requestFullscreen();
      else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
    }
  } catch (err) {
    console.warn('Fullscreen request skipped:', err);
  }

  try {
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock('landscape');
    }
  } catch (err) {
    // Orientation lock is unsupported on desktop & iOS Safari; rotate overlay covers it
    console.warn('Orientation lock unsupported:', err);
  }
}

async function toggleFullscreen() {
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } catch (_) {}
  } else {
    await enterLandscapeFullscreen();
  }
}

/* ==========================================================================
   MOBILE MOTION, GYROSCOPE & ACCELEROMETER SENSORS
   ========================================================================== */
async function requestMotionSensors() {
  if (typeof DeviceOrientationEvent === 'undefined' && typeof DeviceMotionEvent === 'undefined') {
    state.gyroStatus = 'Unavailable';
    updateHardwareBadges();
    return false;
  }

  try {
    // iOS 13+ Safari explicit permission request inside user click
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const perm = await DeviceOrientationEvent.requestPermission();
      if (perm !== 'granted') {
        state.gyroStatus = 'Denied';
        updateHardwareBadges();
        showLobbyError('Motion/Gyro permission denied. Falling back to touch/mouse sway.');
        return false;
      }
    }
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      await DeviceMotionEvent.requestPermission().catch(() => {});
    }

    attachMotionListeners();
    return true;
  } catch (err) {
    console.warn('Motion permission error:', err);
    state.gyroStatus = 'Denied';
    updateHardwareBadges();
    return false;
  }
}

let motionListenersBound = false;
function attachMotionListeners() {
  if (motionListenersBound) return;
  motionListenersBound = true;

  let sensorTimeout = setTimeout(() => {
    if (!state.gyroActive) {
      state.gyroStatus = 'Unavailable';
      updateHardwareBadges();
    }
  }, 1500);

  window.addEventListener('deviceorientation', (e) => {
    if (e.alpha == null && e.beta == null && e.gamma == null && typeof e.webkitCompassHeading !== 'number') {
      return;
    }
    clearTimeout(sensorTimeout);
    if (!state.gyroActive) {
      state.gyroActive = true;
      state.gyroStatus = 'Active';
      updateHardwareBadges();
    }

    // Compass Heading (0-360°): iOS provides webkitCompassHeading; Android uses 360 - alpha
    let rawHeading = 0;
    if (typeof e.webkitCompassHeading === 'number') {
      rawHeading = e.webkitCompassHeading;
    } else if (typeof e.alpha === 'number') {
      rawHeading = (360 - e.alpha) % 360;
    }

    // Smooth shortest-angle interpolation
    const diff = ((rawHeading - state.smoothedHeading + 540) % 360) - 180;
    state.smoothedHeading = (state.smoothedHeading + diff * 0.25 + 360) % 360;
    state.compassHeading = Math.round(state.smoothedHeading);

    // Pitch & Roll adjusted for landscape orientation
    const angle = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    const beta = e.beta || 0;
    const gamma = e.gamma || 0;

    let pitch = beta;
    let roll = gamma;
    if (angle === 90) {
      pitch = -gamma;
      roll = beta;
    } else if (angle === -90 || angle === 270) {
      pitch = gamma;
      roll = -beta;
    }

    state.pitchDeg = Math.max(-89, Math.min(89, Math.round(pitch)));
    state.rollDeg = Math.max(-45, Math.min(45, roll));

    applyWeaponParallax(state.rollDeg * 0.45, (state.pitchDeg - 10) * 0.25, state.rollDeg * 0.14);
    updateAngleHud();
    maybeSyncHeadingToFirebase();
  });

  // Accelerometer Step-Bob & Shake-to-Reload
  let bobPhase = 0;
  window.addEventListener('devicemotion', (e) => {
    const acc = e.accelerationIncludingGravity;
    if (!acc || !state.inMatch || state.isDead) return;
    const mag = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2);

    // Subtle walk step-bobbing when moving in real life
    const motionDelta = Math.abs(mag - 9.81);
    if (motionDelta > 0.6 && motionDelta < 12) {
      bobPhase += 0.35;
      const amp = Math.min(6, motionDelta * 0.9);
      document.documentElement.style.setProperty('--bob-x', `${(Math.sin(bobPhase) * amp).toFixed(1)}px`);
      document.documentElement.style.setProperty('--bob-y', `${(Math.abs(Math.cos(bobPhase)) * amp).toFixed(1)}px`);
    } else {
      document.documentElement.style.setProperty('--bob-x', '0px');
      document.documentElement.style.setProperty('--bob-y', '0px');
    }

    if (state.isReloading) return;
    const now = performance.now();
    if (mag > 26 && now - state.lastShakeReloadTime > 1500) {
      const g = GUNS[state.currentGun];
      if (state.ammo[g.id] < g.maxAmmo) {
        state.lastShakeReloadTime = now;
        startReload();
        showHudToast('FLICK RELOAD!');
      }
    }
  });
}

function setupDesktopFallbackParallax() {
  window.addEventListener('mousemove', (e) => {
    if (state.gyroActive || !state.inMatch) return;
    const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    state.compassHeading = Math.round((180 + nx * 90 + 360) % 360);
    state.smoothedHeading = state.compassHeading;
    state.pitchDeg = Math.round(-ny * 25);
    applyWeaponParallax(-nx * 16, -ny * 12, nx * 4);
    updateAngleHud();
  });
}

function applyWeaponParallax(xPx, yPx, rotDeg) {
  const cx = Math.max(-20, Math.min(20, xPx));
  const cy = Math.max(-16, Math.min(16, yPx));
  const cr = Math.max(-6, Math.min(6, rotDeg));
  document.documentElement.style.setProperty('--sway-x', `${cx.toFixed(1)}px`);
  document.documentElement.style.setProperty('--sway-y', `${cy.toFixed(1)}px`);
  document.documentElement.style.setProperty('--sway-rot', `${cr.toFixed(2)}deg`);
}

function updateAngleHud() {
  const hdgStr = String(state.compassHeading).padStart(3, '0');
  const pitchSign = state.pitchDeg >= 0 ? '+' : '';
  el.hudAngleReadout.textContent = `HDG ${hdgStr}° | PITCH ${pitchSign}${state.pitchDeg}°`;
}

function maybeSyncHeadingToFirebase() {
  if (!state.selfPlayerRef || !state.roomCode || state.isSoloTest || !window.fbSdk) return;
  const now = performance.now();
  const delta = Math.abs(state.compassHeading - state.lastSyncedHeading);
  if (now - state.lastHeadingSyncTime > 550 && delta >= 5) {
    state.lastHeadingSyncTime = now;
    state.lastSyncedHeading = state.compassHeading;
    window.fbSdk.updateDoc(state.selfPlayerRef, { 'location.heading': state.compassHeading }).catch(() => {});
  }
}

/* ==========================================================================
   EVENT BINDINGS
   ========================================================================== */
function bindEvents() {
  el.btnEmailSignin.addEventListener('click', () => { SoundFX.unlock(); signInWithEmail(); });
  el.btnEmailSignup.addEventListener('click', () => { SoundFX.unlock(); signUpWithEmail(); });
  el.btnGoogleSignin.addEventListener('click', () => { SoundFX.unlock(); signInWithGoogle(); });
  el.btnSignOut.addEventListener('click', () => signOutOperator());

  el.playerNameInput.addEventListener('input', () => {
    state.playerName = el.playerNameInput.value.trim();
    localStorage.setItem('kali_player_name', state.playerName);
  });

  el.btnEnableHw.addEventListener('click', async () => {
    SoundFX.unlock();
    clearLobbyError();
    await Promise.all([requestCamera(), requestGps(), requestMotionSensors()]);
  });

  el.toggleTestModeLobby.addEventListener('change', (e) => setTestMode(e.target.checked));
  el.btnToggleTestHud.addEventListener('click', () => setTestMode(!state.testModeEnabled));

  el.btnCreateRoom.addEventListener('click', () => { SoundFX.unlock(); createRoom(); });
  el.btnJoinRoom.addEventListener('click', () => { SoundFX.unlock(); joinRoom(); });
  el.btnSoloTest.addEventListener('click', async () => {
    SoundFX.unlock();
    await enterLandscapeFullscreen();
    launchSoloTestArena();
  });

  el.btnCopyCode.addEventListener('click', () => copyRoomCode(state.roomCode));
  el.hudRoomBadge.addEventListener('click', () => copyRoomCode(state.roomCode));

  el.btnStartMatch.addEventListener('click', async () => {
    SoundFX.unlock();
    await enterLandscapeFullscreen();
    startMultiplayerMatch();
  });

  el.btnRotateFullscreen.addEventListener('click', () => enterLandscapeFullscreen());
  el.btnFullscreen.addEventListener('click', () => toggleFullscreen());
  el.btnMute.addEventListener('click', () => toggleMute());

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

  el.btnFire.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    SoundFX.unlock();
    startFire();
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((evt) => {
    el.btnFire.addEventListener(evt, () => stopHoldFire());
  });

  el.btnReload.addEventListener('click', () => { SoundFX.unlock(); startReload(); });
  el.btnScopeAds.addEventListener('click', () => { SoundFX.unlock(); toggleScope(!state.isScoped); });

  el.btnHitTest.addEventListener('click', () => {
    SoundFX.unlock();
    if (!state.testModeEnabled && !state.isSoloTest) { showHudToast('Enable Test Mode to use HIT test'); return; }
    const targetId = el.targetSelect.value;
    if (!targetId) { showHudToast('Select a target first'); return; }
    onTargetHit(targetId);
  });

  el.btnCycleWeapon.addEventListener('click', () => {
    SoundFX.unlock();
    const idx = GUN_ORDER.indexOf(state.currentGun);
    selectGun(GUN_ORDER[(idx + 1) % GUN_ORDER.length], true);
  });

  el.wheelSlots.forEach((slot) => {
    slot.addEventListener('click', () => {
      SoundFX.unlock();
      selectGun(slot.dataset.gun, true);
    });
  });

  el.invButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.unlock();
      if (!state.inMatch || state.isDead) return;
      if (btn.dataset.kind === 'throwable') throwGrenade(btn.dataset.id);
      else if (btn.dataset.kind === 'tactical') activateTactical(btn.dataset.id);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (!state.inMatch || state.isDead) return;
    if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      SoundFX.unlock();
      startFire();
    } else if (e.key === 'r' || e.key === 'R') {
      SoundFX.unlock();
      startReload();
    } else if (['1', '2', '3', '4'].includes(e.key)) {
      selectGun(GUN_ORDER[Number(e.key) - 1], true);
    }
  });
  document.addEventListener('keyup', (e) => { if (e.code === 'Space') stopHoldFire(); });
}

function toggleMute() {
  state.isMuted = !state.isMuted;
  el.btnMute.textContent = state.isMuted ? 'MUTE' : 'SFX';
  el.btnMute.classList.toggle('muted', state.isMuted);
  showHudToast(state.isMuted ? 'AUDIO MUTED' : 'AUDIO ENABLED');
}

/* ==========================================================================
   COMBAT FX CANVAS ENGINE (TRACERS, MUZZLE FLASH, SHELLS, SMOKE, SPARKS)
   ========================================================================== */
const CombatFX = {
  canvas: null,
  ctx: null,
  tracers: [],
  flashes: [],
  particles: [],
  shells: [],
  smokePuffs: [],
  rafId: null,

  init() {
    this.canvas = el.combatFxCanvas;
    this.ctx = this.canvas.getContext('2d');
    const resize = () => {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);
  },

  start() {
    if (this.rafId !== null) return;
    this.rafId = requestAnimationFrame(() => this.loop());
  },

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.ctx && this.canvas) this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  },

  getAnchorCenter(elem, fallbackX, fallbackY) {
    if (!elem) return { x: fallbackX, y: fallbackY };
    const r = elem.getBoundingClientRect();
    if (r.width === 0 && r.height === 0 && r.left === 0 && r.top === 0) return { x: fallbackX, y: fallbackY };
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  },

  spawnGunshot(gun) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const target = { x: w / 2, y: h / 2 };
    const inScopeOverlay = state.isScoped && Boolean(gun.hasScope);
    const muzzle = inScopeOverlay ? { x: w * 0.5, y: h * 0.85 } : this.getAnchorCenter(el.muzzleAnchor, w * 0.68, h * 0.72);
    const eject = inScopeOverlay ? { x: w * 0.7, y: h * 0.85 } : this.getAnchorCenter(el.ejectAnchor, w * 0.82, h * 0.74);

    const beamCount = gun.pelletSpread ? 5 : 1;
    for (let i = 0; i < beamCount; i++) {
      const spreadX = gun.pelletSpread ? (Math.random() - 0.5) * 64 : (Math.random() - 0.5) * 4;
      const spreadY = gun.pelletSpread ? (Math.random() - 0.5) * 64 : (Math.random() - 0.5) * 4;
      this.tracers.push({
        x1: muzzle.x, y1: muzzle.y, x2: target.x + spreadX, y2: target.y + spreadY,
        color: gun.color, width: gun.pelletSpread ? 3.5 : gun.beamWidth, life: 1, decay: gun.id === 'sniper' ? 0.05 : 0.09
      });
    }

    if (!inScopeOverlay) {
      this.flashes.push({ x: muzzle.x, y: muzzle.y, color: gun.color, radius: gun.id === 'shotgun' || gun.id === 'sniper' ? 68 : 44, life: 1 });
      for (let i = 0; i < gun.sparkCount; i++) {
        const angle = Math.PI + (Math.random() - 0.5) * 1.4;
        const speed = 3 + Math.random() * 9;
        this.particles.push({
          x: muzzle.x, y: muzzle.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1.5,
          size: 1.5 + Math.random() * 2.5, color: Math.random() > 0.4 ? gun.color : '#fff2b2',
          life: 1, decay: 0.05 + Math.random() * 0.04, gravity: 0.18
        });
      }
      for (let i = 0; i < 4; i++) {
        this.smokePuffs.push({
          x: muzzle.x + (Math.random() - 0.5) * 10, y: muzzle.y + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.65) * 1.4, vy: -0.9 - Math.random() * 1.3,
          radius: 10 + Math.random() * 14, life: 0.65, decay: 0.014
        });
      }
      this.shells.push({
        x: eject.x, y: eject.y, vx: 2.8 + Math.random() * 2.8, vy: -5.5 - Math.random() * 2.5,
        angle: Math.random() * Math.PI, spin: (Math.random() - 0.5) * 0.45, life: 1
      });
    }
  },

  spawnTargetImpact(color) {
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height / 2;
    this.flashes.push({ x: cx, y: cy, color: color || '#ffffff', radius: 34, life: 0.9 });
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 7;
      this.particles.push({
        x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        size: 2 + Math.random() * 2.5, color: Math.random() > 0.3 ? color : '#ffffff',
        life: 1, decay: 0.045, gravity: 0.14
      });
    }
  },

  spawnFragExplosion() {
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height / 2;
    this.flashes.push({ x: cx, y: cy, color: '#ff4422', radius: 220, life: 1 });
    for (let i = 0; i < 55; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 14;
      this.particles.push({
        x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 5, color: ['#ff3322', '#ffaa00', '#ff0055', '#ffffff'][i % 4],
        life: 1, decay: 0.025 + Math.random() * 0.02, gravity: 0.22
      });
    }
  },

  loop() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    this.smokePuffs = this.smokePuffs.filter((s) => s.life > 0);
    for (const s of this.smokePuffs) {
      s.x += s.vx; s.y += s.vy; s.radius += 0.45; s.life -= s.decay;
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life * 0.45);
      const grad = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.radius);
      grad.addColorStop(0, 'rgba(210, 220, 232, 0.7)');
      grad.addColorStop(1, 'rgba(130, 145, 165, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    this.tracers = this.tracers.filter((t) => t.life > 0);
    for (const t of this.tracers) {
      ctx.save();
      ctx.globalAlpha = t.life;
      ctx.lineCap = 'round';
      ctx.shadowColor = t.color; ctx.shadowBlur = 22;
      ctx.strokeStyle = t.color; ctx.lineWidth = t.width * 2.2;
      ctx.beginPath(); ctx.moveTo(t.x1, t.y1); ctx.lineTo(t.x2, t.y2); ctx.stroke();
      ctx.shadowBlur = 0; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.5, t.width * 0.65); ctx.stroke();
      ctx.restore();
      t.life -= t.decay;
    }

    this.flashes = this.flashes.filter((f) => f.life > 0);
    for (const f of this.flashes) {
      ctx.save();
      ctx.globalAlpha = f.life;
      const r = f.radius * (1.2 - f.life * 0.25);
      const grad = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, r);
      grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.35, f.color); grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = f.color; ctx.globalAlpha = f.life * 0.55;
      ctx.fillRect(f.x - r * 1.6, f.y - 2, r * 3.2, 4);
      ctx.restore();
      f.life -= 0.16;
    }

    this.shells = this.shells.filter((sh) => sh.life > 0 && sh.y < h + 40);
    for (const sh of this.shells) {
      sh.x += sh.vx; sh.y += sh.vy; sh.vy += 0.36; sh.angle += sh.spin; sh.life -= 0.02;
      ctx.save();
      ctx.translate(sh.x, sh.y); ctx.rotate(sh.angle); ctx.globalAlpha = Math.max(0, sh.life);
      ctx.fillStyle = '#e5b84b'; ctx.strokeStyle = '#785512'; ctx.lineWidth = 1;
      ctx.fillRect(-5, -2.2, 10, 4.4); ctx.strokeRect(-5, -2.2, 10, 4.4);
      ctx.restore();
    }

    this.particles = this.particles.filter((p) => p.life > 0);
    for (const p of this.particles) {
      p.x += p.vx; p.y += p.vy; p.vy += p.gravity; p.life -= p.decay;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    if (state.inMatch) this.rafId = requestAnimationFrame(() => this.loop());
    else this.rafId = null;
  }
};

/* ==========================================================================
   LOBBY ALERTS & CAMERA / GPS / TEST MODE
   ========================================================================== */
function showLobbyError(msg) { el.lobbyError.textContent = msg; el.lobbyError.classList.remove('hidden'); }
function clearLobbyError() { el.lobbyError.textContent = ''; el.lobbyError.classList.add('hidden'); }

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

async function requestCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    state.cameraStatus = 'Denied';
    el.arCamera.classList.add('camera-off');
    updateHardwareBadges();
    return false;
  }
  stopCameraStream();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: state.facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    });
    state.cameraStream = stream;
    el.arCamera.srcObject = stream;
    el.arCamera.classList.remove('camera-off');
    state.cameraStatus = 'Locked';
    updateHardwareBadges();
    return true;
  } catch (err) {
    state.cameraStatus = 'Denied';
    el.arCamera.classList.add('camera-off');
    updateHardwareBadges();
    showLobbyError('Camera blocked/unavailable — using tactical grid fallback.');
    return false;
  }
}

function stopCameraStream() {
  if (state.cameraStream) {
    state.cameraStream.getTracks().forEach((t) => t.stop());
    state.cameraStream = null;
  }
}

async function switchCamera() {
  state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment';
  const ok = await requestCamera();
  if (ok) showHudToast(state.facingMode === 'environment' ? 'REAR OPTIC' : 'FRONT OPTIC');
}

function requestGps() {
  if (state.testModeEnabled) {
    state.gpsStatus = 'Locked';
    updateHardwareBadges();
    return Promise.resolve(true);
  }
  if (!('geolocation' in navigator)) {
    state.gpsStatus = 'Denied';
    updateHardwareBadges();
    return Promise.resolve(false);
  }
  state.gpsStatus = 'Searching';
  updateHardwareBadges();
  if (state.gpsWatchId !== null) navigator.geolocation.clearWatch(state.gpsWatchId);

  return new Promise((resolve) => {
    let settled = false;
    state.gpsWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (state.testModeEnabled) return;
        state.location = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 0),
          heading: state.compassHeading
        };
        state.gpsStatus = 'Locked';
        updateHardwareBadges();
        syncLocationToFirebase();
        if (!settled) { settled = true; resolve(true); }
      },
      (err) => {
        if (state.testModeEnabled) return;
        state.gpsStatus = err.code === 1 ? 'Denied' : 'Searching';
        updateHardwareBadges();
        if (!settled) { settled = true; resolve(false); }
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 }
    );
  });
}

function setTestMode(enabled) {
  state.testModeEnabled = enabled;
  el.toggleTestModeLobby.checked = enabled;
  el.btnToggleTestHud.textContent = enabled ? 'TEST: ON' : 'TEST: OFF';
  el.btnToggleTestHud.classList.toggle('active', enabled);

  if (state.mockGpsTimerId) { clearInterval(state.mockGpsTimerId); state.mockGpsTimerId = null; }

  if (enabled) {
    if (state.gpsWatchId !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(state.gpsWatchId);
      state.gpsWatchId = null;
    }
    const baseLat = state.location.lat ?? 37.7749;
    const baseLng = state.location.lng ?? -122.4194;
    state.location = { lat: baseLat, lng: baseLng, accuracy: 4, heading: state.compassHeading };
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
    if (state.inMatch) showHudToast('Mock GPS & Friendly-Fire ON');
  } else {
    state.mockTargets = {};
    refreshTargetDropdown();
    requestGps();
    if (state.inMatch) showHudToast('Test Mode OFF');
  }
}

function seedMockTargets(baseLat, baseLng) {
  state.mockTargets = {
    mock_drone_near: { name: 'HOSTILE-01', hp: 100, maxHp: 100, shield: 0, score: 0, weapon: 'mp5', location: { lat: baseLat + 0.00006, lng: baseLng + 0.00006, accuracy: 4 } },
    mock_drone_far: { name: 'HOSTILE-02', hp: 100, maxHp: 100, shield: 25, score: 0, weapon: 'sniper', location: { lat: baseLat - 0.00022, lng: baseLng + 0.00018, accuracy: 5 } }
  };
  refreshTargetDropdown();
}

function updateHardwareBadges() {
  applyBadgeStyle(el.camStatusBadge, state.cameraStatus);
  applyBadgeStyle(el.gpsStatusBadge, state.gpsStatus);
  applyBadgeStyle(el.gyroStatusBadge, state.gyroStatus);

  el.radarGpsDot.className = 'gps-dot';
  if (state.gpsStatus === 'Locked') {
    el.radarGpsDot.classList.add('gps-locked');
    el.radarGpsLabel.textContent = state.testModeEnabled ? 'MOCK' : `±${state.location.accuracy ?? 0}m`;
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
  if (status === 'Locked' || status === 'Active') badgeEl.classList.add('badge-locked');
  else if (status === 'Denied' || status === 'Unavailable') badgeEl.classList.add('badge-denied');
  else badgeEl.classList.add('badge-searching');
}

/* ==========================================================================
   HAVERSINE FORMULA, BEARING & COMPASS-ROTATED GPS MINI-RADAR
   ========================================================================== */
function toRad(deg) { return (deg * Math.PI) / 180; }
function toDeg(rad) { return (rad * 180) / Math.PI; }

function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function calculateBearing(lat1, lng1, lat2, lng2) {
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) - Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function offsetLatMeters(lat, meters) { return lat + meters / 111320; }

function getAllCombinedTargets() {
  const combined = { ...state.players };
  if (state.testModeEnabled || state.isSoloTest) Object.assign(combined, state.mockTargets);
  return combined;
}

function addRadarShockwave(type, origin, radiusMeters) {
  const def = THROWABLES[type];
  if (!def || !origin) return;
  state.radarShockwaves.push({
    color: def.color, origin, maxRadiusMeters: radiusMeters || def.radiusMeters,
    startTime: performance.now(), durationMs: 2200
  });
}

function startRadarLoop() {
  stopRadarLoop();
  const ctx = el.radarCanvas.getContext('2d');
  const size = el.radarCanvas.width;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 5;

  function draw() {
    state.radarSweepAngle = (state.radarSweepAngle + 0.035) % (Math.PI * 2);
    ctx.clearRect(0, 0, size, size);

    const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius);
    bgGrad.addColorStop(0, 'rgba(0, 255, 204, 0.14)');
    bgGrad.addColorStop(1, 'rgba(2, 10, 14, 0.92)');
    ctx.fillStyle = bgGrad;
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = 'rgba(0, 255, 204, 0.24)';
    ctx.lineWidth = 1;
    [0.33, 0.66, 1].forEach((f) => { ctx.beginPath(); ctx.arc(cx, cy, radius * f, 0, Math.PI * 2); ctx.stroke(); });
    ctx.beginPath();
    ctx.moveTo(cx - radius, cy); ctx.lineTo(cx + radius, cy);
    ctx.moveTo(cx, cy - radius); ctx.lineTo(cx, cy + radius);
    ctx.stroke();

    // Forward field-of-view cone pointing UP (direction player faces)
    ctx.save();
    ctx.fillStyle = 'rgba(0, 255, 204, 0.09)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, toRad(-120), toRad(-60));
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Scanner sweep
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.radarSweepAngle);
    const sweepGrad = ctx.createLinearGradient(0, 0, radius, 0);
    sweepGrad.addColorStop(0, 'rgba(0, 255, 204, 0.3)');
    sweepGrad.addColorStop(1, 'rgba(0, 255, 204, 0.02)');
    ctx.fillStyle = sweepGrad;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, radius, -0.35, 0.05); ctx.closePath(); ctx.fill();
    ctx.restore();

    let nearestDist = null;
    const hasMyLoc = state.location.lat !== null && state.location.lng !== null;
    const combined = getAllCombinedTargets();
    const entries = Object.entries(combined).filter(([id]) => id !== state.playerId);

    let maxRange = 50;
    const pts = [];
    if (hasMyLoc) {
      for (const [id, p] of entries) {
        if (!p || !p.location || p.location.lat == null || p.location.lng == null) continue;
        const dist = haversineDistance(state.location.lat, state.location.lng, p.location.lat, p.location.lng);
        const bearing = calculateBearing(state.location.lat, state.location.lng, p.location.lat, p.location.lng);
        if (nearestDist === null || dist < nearestDist) nearestDist = dist;
        if (dist > maxRange) maxRange = Math.min(500, Math.ceil(dist / 50) * 50);
        pts.push({ id, player: p, dist, bearing });
      }
    }

    // Rotate radar world by smoothed compass heading so UP = physical facing direction
    const headingOffset = state.smoothedHeading || 0;

    // North indicator tick around outer rim
    const northRad = toRad(0 - headingOffset - 90);
    const nx = cx + Math.cos(northRad) * (radius - 3);
    const ny = cy + Math.sin(northRad) * (radius - 3);
    ctx.fillStyle = '#ffdd00';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny);

    const now = performance.now();
    state.radarShockwaves = state.radarShockwaves.filter((sw) => now - sw.startTime < sw.durationMs);

    if (hasMyLoc) {
      for (const sw of state.radarShockwaves) {
        const progress = (now - sw.startTime) / sw.durationMs;
        const dist = haversineDistance(state.location.lat, state.location.lng, sw.origin.lat, sw.origin.lng);
        const bearing = calculateBearing(state.location.lat, state.location.lng, sw.origin.lat, sw.origin.lng);
        const rad = toRad(bearing - headingOffset - 90);
        const norm = Math.min(1, dist / maxRange);
        const sx = cx + Math.cos(rad) * (norm * (radius - 6));
        const sy = cy + Math.sin(rad) * (norm * (radius - 6));
        const wavePx = Math.max(8, (sw.maxRadiusMeters / maxRange) * (radius - 6) * progress);

        ctx.save();
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = Math.max(0, 1 - progress);
        ctx.lineWidth = 2.5;
        ctx.shadowColor = sw.color; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(sx, sy, wavePx, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    for (const pt of pts) {
      const rad = toRad(pt.bearing - headingOffset - 90);
      const norm = Math.min(1, pt.dist / maxRange);
      const px = cx + Math.cos(rad) * (norm * (radius - 6));
      const py = cy + Math.sin(rad) * (norm * (radius - 6));
      const isSelected = el.targetSelect.value === pt.id;
      const dotColor = isSelected ? '#ffdd00' : (pt.player.hp <= 0 ? '#666' : '#ff0055');

      ctx.save();
      ctx.fillStyle = dotColor; ctx.shadowColor = dotColor; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(px, py, isSelected ? 4.8 : 3.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = '#00ffcc'; ctx.shadowColor = '#00ffcc'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(cx, cy - 5); ctx.lineTo(cx - 4, cy + 4); ctx.lineTo(cx + 4, cy + 4); ctx.closePath(); ctx.fill();
    ctx.restore();

    el.radarDistanceReadout.textContent = nearestDist !== null
      ? (nearestDist >= 1000 ? `${(nearestDist / 1000).toFixed(1)}km` : `${Math.round(nearestDist)}m`)
      : '--m';

    if (state.inMatch) state.radarRafId = requestAnimationFrame(draw);
    else state.radarRafId = null;
  }
  state.radarRafId = requestAnimationFrame(draw);
}

function stopRadarLoop() {
  if (state.radarRafId !== null) {
    cancelAnimationFrame(state.radarRafId);
    state.radarRafId = null;
  }
}

/* ==========================================================================
   WEB AUDIO API SOUND DESIGN (RESPECTS MUTE)
   ========================================================================== */
const SoundFX = {
  ctx: null,

  ensureContext() {
    if (state.isMuted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  },

  unlock() { if (!state.isMuted) this.ensureContext(); },

  playFire(gunId) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (gunId === 'ar15') {
      this._sweep(950, 140, 0.09, 'sawtooth', 0.22);
      this._sweep(190, 55, 0.11, 'triangle', 0.3);
      this._noiseBurst(0.06, 3200, 0.24);
    } else if (gunId === 'mp5') {
      this._sweep(1180, 260, 0.055, 'square', 0.16);
      this._noiseBurst(0.045, 4200, 0.18);
    } else if (gunId === 'sniper') {
      this._sweep(2200, 90, 0.28, 'sawtooth', 0.26);
      this._sweep(145, 32, 0.42, 'sine', 0.48);
      this._noiseBurst(0.22, 1800, 0.36);
      setTimeout(() => this._sweep(650, 900, 0.06, 'triangle', 0.12), 420);
    } else if (gunId === 'shotgun') {
      this._sweep(260, 38, 0.32, 'sawtooth', 0.36);
      this._noiseBurst(0.24, 1500, 0.42);
      setTimeout(() => {
        this._sweep(500, 320, 0.045, 'square', 0.1);
        setTimeout(() => this._sweep(360, 620, 0.045, 'square', 0.1), 110);
      }, 280);
    }
  },

  playReload() {
    if (!this.ensureContext()) return;
    this._sweep(340, 200, 0.05, 'square', 0.12);
    setTimeout(() => this._sweep(420, 960, 0.18, 'sine', 0.16), 220);
  },

  playHitConfirm() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [1380, 1840].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.045;
      osc.type = 'sine'; osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.22, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.08);
    });
  },

  playDamageAlert() { if (this.ensureContext()) this._sweep(210, 88, 0.28, 'sawtooth', 0.34); },
  playSmokeHiss() { if (this.ensureContext()) this._noiseBurst(1.4, 2400, 0.22); },

  playFlashbangRing() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this._noiseBurst(0.24, 3400, 0.32);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(3450, now);
    gain.gain.setValueAtTime(0.2, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 3.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now); osc.stop(now + 3.25);
  },

  playEmpZap() { if (this.ensureContext()) { this._sweep(1650, 52, 0.55, 'sawtooth', 0.3); this._noiseBurst(0.32, 1400, 0.2); } },
  playFragExplosion() { if (this.ensureContext()) { this._sweep(140, 26, 0.65, 'sine', 0.48); this._noiseBurst(0.55, 920, 0.4); } },

  playShieldHum() {
    if (!this.ensureContext()) return;
    [220, 330, 440].forEach((f) => this._sweep(f, f * 1.25, 0.38, 'sine', 0.1));
  },

  playMedkitChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.08;
      osc.type = 'sine'; osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.26);
    });
  },

  _sweep(startHz, endHz, durSec, waveType, vol) {
    const ctx = this.ctx;
    if (!ctx || state.isMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = waveType;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endHz), now + durSec);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durSec);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now); osc.stop(now + durSec + 0.02);
  },

  _noiseBurst(durationSec, cutoffHz, volume) {
    const ctx = this.ctx;
    if (!ctx || state.isMuted) return;
    const bufferSize = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = cutoffHz;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }
};

/* ==========================================================================
   WEAPON SELECTION, RECOIL, SCOPE ADS, FIRE & RELOAD
   ========================================================================== */
function selectGun(gunId, playSound) {
  if (!GUNS[gunId] || state.isReloading) return;
  stopHoldFire();
  state.currentGun = gunId;
  const g = GUNS[gunId];

  document.documentElement.style.setProperty('--weapon-color', g.color);
  el.crosshair.setAttribute('data-weapon', gunId);
  el.fpWeaponStage.setAttribute('data-gun', gunId);
  el.hudWeaponName.textContent = g.name;

  Object.entries(el.gunSvgs).forEach(([id, svg]) => svg.classList.toggle('active', id === gunId));
  el.wheelSlots.forEach((slot) => slot.classList.toggle('active', slot.dataset.gun === gunId));

  el.btnScopeAds.textContent = g.hasScope ? 'SCOPE' : 'ADS';
  el.btnScopeAds.classList.remove('hidden');
  if (!g.hasScope && !el.sniperScopeOverlay.classList.contains('hidden')) {
    el.sniperScopeOverlay.classList.add('hidden');
    el.fpWeaponStage.classList.remove('scoped-hidden');
  }

  updateAmmoHud();
  syncWeaponToFirebase();
  if (playSound) SoundFX.playReload();
}

function toggleScope(scoped) {
  const g = GUNS[state.currentGun];
  state.isScoped = Boolean(scoped);
  el.btnScopeAds.classList.toggle('active', state.isScoped);
  el.arCamera.classList.toggle('ads-zoom', state.isScoped);

  if (g.hasScope) {
    el.sniperScopeOverlay.classList.toggle('hidden', !state.isScoped);
    el.fpWeaponStage.classList.toggle('scoped-hidden', state.isScoped);
    el.fpWeaponStage.classList.remove('ads-active');
  } else {
    el.sniperScopeOverlay.classList.add('hidden');
    el.fpWeaponStage.classList.remove('scoped-hidden');
    el.fpWeaponStage.classList.toggle('ads-active', state.isScoped);
  }
}

function updateAmmoHud() {
  const g = GUNS[state.currentGun];
  el.hudAmmoCount.textContent = state.isReloading ? 'RELOAD' : `${state.ammo[g.id]}/${g.maxAmmo}`;
}

function startFire() {
  if (!state.inMatch || state.isDead || state.isReloading) return;
  if (state.isEmpJammed) { showHudToast('WEAPONS JAMMED BY EMP!'); return; }

  const g = GUNS[state.currentGun];
  state.isHoldingFire = true;
  el.btnFire.classList.add('holding');

  fireGunOnce();

  if (g.fireMode === 'auto') {
    clearInterval(state.autoFireIntervalId);
    state.autoFireIntervalId = setInterval(() => {
      if (!state.isHoldingFire || !state.inMatch || state.isDead || state.isEmpJammed || state.isReloading) {
        stopHoldFire();
        return;
      }
      fireGunOnce();
    }, g.fireRateMs);
  }
}

function stopHoldFire() {
  state.isHoldingFire = false;
  el.btnFire.classList.remove('holding');
  clearInterval(state.autoFireIntervalId);
  state.autoFireIntervalId = null;
}

function fireGunOnce() {
  const g = GUNS[state.currentGun];
  const now = performance.now();
  if (now - state.lastFireTime < g.fireRateMs) return;

  if (state.ammo[g.id] <= 0) { stopHoldFire(); startReload(); return; }

  state.lastFireTime = now;
  state.ammo[g.id] -= 1;
  updateAmmoHud();

  if (navigator.vibrate) navigator.vibrate(g.heavyShake ? 70 : 24);

  SoundFX.playFire(g.id);
  CombatFX.spawnGunshot(g);
  triggerWeaponRecoil(g);
  triggerCrosshairPulse();
  triggerScreenShake(Boolean(g.heavyShake));

  const lockedTargetId = el.targetSelect.value || findLiveTargetInSight();
  if (lockedTargetId) onTargetHit(lockedTargetId);

  if (state.ammo[g.id] <= 0) {
    stopHoldFire();
    setTimeout(() => { if (state.inMatch && !state.isDead && state.ammo[g.id] <= 0) startReload(); }, 150);
  }
}

function triggerWeaponRecoil(gun) {
  el.fpWeaponRig.classList.remove('recoil-medium', 'recoil-high', 'recoil-heavy');
  void el.fpWeaponRig.offsetWidth;
  el.fpWeaponRig.classList.add(gun.recoilClass);

  // Brief muzzle flash illumination across the photorealistic gun & gloved hands
  el.fpWeaponStage.classList.add('muzzle-lit');
  setTimeout(() => el.fpWeaponStage.classList.remove('muzzle-lit'), 85);
}

function triggerCrosshairPulse() {
  el.crosshair.classList.add('pulse');
  setTimeout(() => el.crosshair.classList.remove('pulse'), 80);
}

function triggerScreenShake(heavy) {
  const cls = heavy ? 'shake-heavy' : 'shake';
  el.hudViewport.classList.remove('shake', 'shake-heavy');
  void el.hudViewport.offsetWidth;
  el.hudViewport.classList.add(cls);
  setTimeout(() => el.hudViewport.classList.remove(cls), heavy ? 340 : 180);
}

function startReload() {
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

    if (elapsed < g.reloadMs && state.inMatch && !state.isDead) {
      state.reloadAnimFrame = requestAnimationFrame(step);
    } else {
      if (!state.isDead && state.inMatch) state.ammo[g.id] = g.maxAmmo;
      state.isReloading = false;
      state.reloadAnimFrame = null;
      el.btnFire.disabled = state.isDead;
      el.reloadBarContainer.classList.add('hidden');
      el.reloadProgressFill.style.width = '0%';
      updateAmmoHud();
    }
  }
  state.reloadAnimFrame = requestAnimationFrame(step);
}

function cancelReload() {
  if (state.reloadAnimFrame !== null) {
    cancelAnimationFrame(state.reloadAnimFrame);
    state.reloadAnimFrame = null;
  }
  state.isReloading = false;
  el.reloadBarContainer.classList.add('hidden');
  el.reloadProgressFill.style.width = '0%';
}

/* ==========================================================================
   COOLDOWNS, THROWABLES (SCALED FRAG + GPS BLAST) & TACTICAL GEAR
   ========================================================================== */
function setCooldown(id, ms) { state.cooldowns[id] = performance.now() + ms; }
function getCooldownRemaining(id) { return Math.max(0, (state.cooldowns[id] || 0) - performance.now()); }

function startCooldownLoop() {
  stopCooldownLoop();
  const circumference = 94.25;
  function tick() {
    const now = performance.now();
    el.invButtons.forEach((btn) => {
      const id = btn.dataset.id;
      const def = THROWABLES[id] || TACTICAL[id];
      if (!def) return;
      const rem = (state.cooldowns[id] || 0) - now;
      if (rem > 0) {
        btn.classList.add('on-cooldown');
        const fg = btn.querySelector('.cd-ring-fg');
        if (fg) fg.style.strokeDashoffset = String(circumference * (1 - Math.min(1, rem / def.cooldownMs)));
      } else {
        btn.classList.remove('on-cooldown');
      }
    });
    if (state.inMatch) state.cooldownRafId = requestAnimationFrame(tick);
    else state.cooldownRafId = null;
  }
  state.cooldownRafId = requestAnimationFrame(tick);
}

function stopCooldownLoop() {
  if (state.cooldownRafId !== null) {
    cancelAnimationFrame(state.cooldownRafId);
    state.cooldownRafId = null;
  }
}

async function throwGrenade(type) {
  const def = THROWABLES[type];
  if (!def) return;

  const rem = getCooldownRemaining(type);
  if (rem > 0) { showHudToast(`${def.name} cooling down (${Math.ceil(rem / 1000)}s)`); return; }
  if (state.location.lat == null || state.location.lng == null) { showHudToast('Enable GPS or Test Mode first'); return; }

  setCooldown(type, def.cooldownMs);
  if (navigator.vibrate) navigator.vibrate(45);

  let originLat = state.location.lat;
  let originLng = state.location.lng;

  const lockedId = el.targetSelect.value;
  const combined = getAllCombinedTargets();
  if (lockedId && combined[lockedId] && combined[lockedId].location && combined[lockedId].location.lat != null) {
    originLat = combined[lockedId].location.lat;
    originLng = combined[lockedId].location.lng;
  } else if (state.testModeEnabled) {
    originLat = offsetLatMeters(state.location.lat, Number(el.selfTestRange.value || 2));
  }

  const eventPayload = {
    type,
    senderId: state.playerId,
    senderName: state.playerName || 'Operator',
    radiusMeters: def.radiusMeters,
    origin: { lat: originLat, lng: originLng },
    createdAt: Date.now()
  };

  showHudToast(`DEPLOYED ${def.name}`);

  if (state.db && state.roomCode && !state.isSoloTest && window.fbSdk) {
    try {
      const eventsCol = window.fbSdk.collection(state.db, 'rooms', state.roomCode, 'events');
      const pushed = await window.fbSdk.addDoc(eventsCol, eventPayload);
      if (state.testModeEnabled) handleIncomingEvent(pushed.id, eventPayload, true);
    } catch (err) {
      console.warn('Event push failed:', err);
    }
  } else {
    handleIncomingEvent('local_' + Date.now() + '_' + Math.random(), eventPayload, state.testModeEnabled);
  }
}

function handleIncomingEvent(eventId, event, allowSelf = false) {
  if (!event || !event.origin || state.processedEventIds.has(eventId)) return;
  const nowMs = Date.now();
  if (nowMs - (event.createdAt || nowMs) > 5000) return;

  state.processedEventIds.add(eventId);
  addRadarShockwave(event.type, event.origin, event.radiusMeters);

  if (event.senderId === state.playerId && !allowSelf && !state.testModeEnabled) return;
  if (state.location.lat == null || state.location.lng == null) return;

  const distance = haversineDistance(state.location.lat, state.location.lng, event.origin.lat, event.origin.lng);
  const roundedDist = Math.round(distance);
  const def = THROWABLES[event.type];
  if (!def) return;

  if (distance > (event.radiusMeters || def.radiusMeters)) {
    showHudToast(`${def.name} detonated ${roundedDist}m away (Safe)`);
    return;
  }

  if (event.type === 'smoke') {
    clearTimeout(state.smokeTimerId);
    SoundFX.playSmokeHiss();
    el.smokeOverlay.classList.remove('hidden');
    state.smokeTimerId = setTimeout(() => el.smokeOverlay.classList.add('hidden'), def.durationMs);
    showHudToast(`IN SMOKE (${roundedDist}m)!`);
  } else if (event.type === 'flashbang') {
    clearTimeout(state.flashTimerId);
    SoundFX.playFlashbangRing();
    el.flashbangOverlay.classList.remove('hidden');
    el.flashbangOverlay.style.animation = 'none';
    void el.flashbangOverlay.offsetWidth;
    el.flashbangOverlay.style.animation = '';
    state.flashTimerId = setTimeout(() => el.flashbangOverlay.classList.add('hidden'), def.durationMs);
    showHudToast(`FLASHBANGED (${roundedDist}m)!`);
  } else if (event.type === 'emp') {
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
    }, def.durationMs);
    showHudToast(`EMP HIT (${roundedDist}m)!`);
  } else if (event.type === 'frag') {
    const fragDmg = distance <= 5 ? 50 : 25;
    SoundFX.playFragExplosion();
    CombatFX.spawnFragExplosion();
    if (navigator.vibrate) navigator.vibrate([180, 60, 220]);
    applyDamageLocallyAndSync(fragDmg, `${event.senderName || 'Hostile'} (Frag ${roundedDist}m)`);
  }
}

function activateTactical(id) {
  const def = TACTICAL[id];
  if (!def) return;
  const rem = getCooldownRemaining(id);
  if (rem > 0) { showHudToast(`${def.name} cooling down (${Math.ceil(rem / 1000)}s)`); return; }
  setCooldown(id, def.cooldownMs);

  if (id === 'shield') {
    clearTimeout(state.shieldTimerId);
    SoundFX.playShieldHum();
    state.shield = def.maxShield;
    updateVitalsUI();
    el.shieldOverlay.classList.remove('hidden');
    syncVitalsToFirebase();
    showHudToast('TACTICAL SHIELD (+50)');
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
    showHudToast('FIELD MEDKIT (+40 HP)');
    let ticks = 0;
    state.medkitIntervalId = setInterval(() => {
      ticks += 1;
      if (!state.isDead && state.inMatch) {
        state.hp = Math.min(state.maxHp, state.hp + 7);
        updateVitalsUI();
        syncVitalsToFirebase();
      }
      if (ticks >= 6) {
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
   FIREBASE MULTIPLAYER ROOMS & COMBAT SYNC
   ========================================================================== */
function getValidatedPlayerName() {
  const name = el.playerNameInput.value.trim();
  if (!name) { showLobbyError('Please enter a Callsign first.'); el.playerNameInput.focus(); return null; }
  state.playerName = name;
  localStorage.setItem('kali_player_name', name);
  return name;
}

async function createRoom() {
  clearLobbyError();
  if (!state.firebaseReady || !window.fbSdk) { showLobbyError('Firebase not configured. Use Offline Test Arena.'); return; }
  if (!(await ensureFirebaseAuth())) return;
  const name = getValidatedPlayerName();
  if (!name) return;

  const sdk = window.fbSdk;
  try {
    let code = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = String(Math.floor(1000 + Math.random() * 9000));
      const roomRef = sdk.doc(state.db, 'rooms', candidate);
      const created = await sdk.runTransaction(state.db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (snap.exists()) return false;
        tx.set(roomRef, { hostId: state.playerId, status: 'lobby', createdAt: sdk.serverTimestamp() });
        return true;
      });
      if (created) { code = candidate; break; }
    }
    if (!code) { showLobbyError('Could not allocate a free room code. Try again.'); return; }

    state.roomCode = code;
    state.isHost = true;
    state.isSoloTest = false;
    await registerPlayerInRoom(code);
    attachRoomListeners(code);
    showLobbyRosterUI(code);
  } catch (err) {
    showLobbyError('Create room failed: ' + err.message);
  }
}

async function joinRoom() {
  clearLobbyError();
  if (!state.firebaseReady || !window.fbSdk) { showLobbyError('Firebase not configured.'); return; }
  if (!(await ensureFirebaseAuth())) return;
  const name = getValidatedPlayerName();
  if (!name) return;

  const code = el.joinCodeInput.value.trim();
  if (!/^\d{4}$/.test(code)) { showLobbyError('Enter a valid 4-digit room code.'); return; }

  const sdk = window.fbSdk;
  try {
    const metaSnap = await sdk.getDoc(sdk.doc(state.db, 'rooms', code));
    if (!metaSnap.exists()) { showLobbyError(`Room #${code} not found.`); return; }
    const meta = metaSnap.data();
    state.roomCode = code;
    state.isHost = meta.hostId === state.playerId;
    state.isSoloTest = false;
    await registerPlayerInRoom(code);
    attachRoomListeners(code);
    if (meta.status === 'active') {
      await enterLandscapeFullscreen();
      enterGameHud();
    } else {
      showLobbyRosterUI(code);
    }
  } catch (err) {
    showLobbyError('Join failed: ' + err.message);
  }
}

async function registerPlayerInRoom(code) {
  const sdk = window.fbSdk;
  state.hp = 100; state.shield = 0; state.score = 0; state.isDead = false;
  const playerRef = sdk.doc(state.db, 'rooms', code, 'players', state.playerId);
  state.selfPlayerRef = playerRef;

  await sdk.setDoc(playerRef, {
    uid: state.playerId,
    name: state.playerName, hp: state.hp, maxHp: state.maxHp, shield: state.shield, score: state.score,
    weapon: state.currentGun, lastHitBy: '',
    location: { lat: state.location.lat, lng: state.location.lng, accuracy: state.location.accuracy, heading: state.compassHeading || 0 },
    updatedAt: sdk.serverTimestamp()
  });
}

function attachRoomListeners(code) {
  detachRoomListeners();
  const sdk = window.fbSdk;

  state.unsubRoomMeta = sdk.onSnapshot(sdk.doc(state.db, 'rooms', code), (snap) => {
    if (!snap.exists()) return;
    const meta = snap.data();
    state.isHost = meta.hostId === state.playerId;
    updateLobbyHostControls();
    if (meta.status === 'active' && !state.inMatch) enterGameHud();
  });

  state.unsubRoomPlayers = sdk.onSnapshot(sdk.collection(state.db, 'rooms', code, 'players'), (snap) => {
    const players = {};
    snap.forEach((d) => { players[d.id] = d.data(); });
    state.players = players;
    const me = players[state.playerId];
    if (me && state.inMatch) {
      handleSelfVitalsSync(me.hp, me.shield, me.lastHitBy);
      if (typeof me.score === 'number') {
        state.score = me.score;
        el.hudScoreBadge.textContent = `${state.score} PTS`;
      }
    }
    renderLobbyPlayersList();
    refreshTargetDropdown();
    if (!el.leaderboardModal.classList.contains('hidden')) renderLeaderboard();
  });

  const eventsQ = sdk.query(
    sdk.collection(state.db, 'rooms', code, 'events'),
    sdk.orderBy('createdAt', 'desc'),
    sdk.limit(15)
  );
  state.unsubRoomEvents = sdk.onSnapshot(eventsQ, (snap) => {
    if (!state.inMatch) return;
    snap.docChanges().forEach((change) => {
      if (change.type === 'added') handleIncomingEvent(change.doc.id, change.doc.data(), false);
    });
  });
}

function detachRoomListeners() {
  if (state.unsubRoomMeta) { state.unsubRoomMeta(); state.unsubRoomMeta = null; }
  if (state.unsubRoomPlayers) { state.unsubRoomPlayers(); state.unsubRoomPlayers = null; }
  if (state.unsubRoomEvents) { state.unsubRoomEvents(); state.unsubRoomEvents = null; }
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
    li.innerHTML = `<span>${escapeHtml(p.name || 'Operator')}${id === state.playerId ? ' (YOU)' : ''}</span><span class="host-tag">${(p.weapon || 'ar15').toUpperCase()}</span>`;
    el.lobbyPlayersList.appendChild(li);
  });
}

async function startMultiplayerMatch() {
  if (!state.roomCode || !state.db || !window.fbSdk) return;
  try { await window.fbSdk.updateDoc(window.fbSdk.doc(state.db, 'rooms', state.roomCode), { status: 'active' }); }
  catch (err) { showLobbyError('Start failed: ' + err.message); }
}

function launchSoloTestArena() {
  clearLobbyError();
  state.playerName = el.playerNameInput.value.trim() || 'GHOST_01';
  state.roomCode = 'TEST';
  state.isSoloTest = true;
  state.isHost = true;
  state.hp = 100; state.shield = 0; state.score = 0;
  state.players = {
    [state.playerId]: { name: state.playerName, hp: 100, maxHp: 100, shield: 0, score: 0, weapon: state.currentGun, location: state.location }
  };
  if (!state.testModeEnabled) setTestMode(true);
  enterGameHud();
}

async function leaveRoom() {
  const departingRoom = !state.isSoloTest ? state.roomCode : null;
  state.inMatch = false;
  stopHoldFire();
  cancelReload();
  el.btnFire.disabled = false;
  CombatFX.stop();
  stopRadarLoop();
  stopCooldownLoop();
  clearRespawnTimer();
  clearAllStatusEffects();
  state.processedEventIds.clear();
  if (state.isScoped) toggleScope(false);
  el.screenEliminated.classList.add('hidden');
  el.leaderboardModal.classList.add('hidden');

  if (state.selfPlayerRef && window.fbSdk) {
    try { await window.fbSdk.deleteDoc(state.selfPlayerRef); } catch (_) {}
    state.selfPlayerRef = null;
  }
  if (departingRoom && state.db && window.fbSdk) {
    try {
      const playersSnap = await window.fbSdk.getDocs(window.fbSdk.collection(state.db, 'rooms', departingRoom, 'players'));
      if (playersSnap.empty) await window.fbSdk.deleteDoc(window.fbSdk.doc(state.db, 'rooms', departingRoom));
    } catch (_) {}
  }
  detachRoomListeners();
  state.roomCode = null; state.players = {}; state.isSoloTest = false;
  el.roomLobbyPanel.classList.add('hidden');
  el.roomEntryPanel.classList.remove('hidden');
  showScreen('lobby');
}

function enterGameHud() {
  state.inMatch = true;
  state.isDead = false;
  state.hp = 100; state.shield = 0;
  state.ammo = { ar15: GUNS.ar15.maxAmmo, mp5: GUNS.mp5.maxAmmo, sniper: GUNS.sniper.maxAmmo, shotgun: GUNS.shotgun.maxAmmo };
  state.cooldowns = {};
  cancelReload();
  el.btnFire.disabled = false;
  el.hudRoomBadge.textContent = `#${state.roomCode || 'TEST'}`;
  el.hudScoreBadge.textContent = `${state.score} PTS`;
  updateVitalsUI();
  updateAmmoHud();
  updateAngleHud();
  refreshTargetDropdown();
  showScreen('game');
  CombatFX.start();
  startRadarLoop();
  startCooldownLoop();

  if (state.cameraStatus === 'Standby') requestCamera();
  if (state.gpsStatus === 'Standby' && !state.testModeEnabled) requestGps();
  if (state.gyroStatus === 'Standby') attachMotionListeners();
}

function syncLocationToFirebase() {
  if (!state.selfPlayerRef || !state.roomCode || state.isSoloTest || !window.fbSdk) return;
  window.fbSdk.updateDoc(state.selfPlayerRef, {
    location: { lat: state.location.lat, lng: state.location.lng, accuracy: state.location.accuracy, heading: state.compassHeading || 0 },
    updatedAt: window.fbSdk.serverTimestamp()
  }).catch(() => {});
}

function syncWeaponToFirebase() {
  if (!state.selfPlayerRef || !state.roomCode || state.isSoloTest || !window.fbSdk) return;
  window.fbSdk.updateDoc(state.selfPlayerRef, { weapon: state.currentGun }).catch(() => {});
}

function syncVitalsToFirebase() {
  if (!state.selfPlayerRef || !state.roomCode || state.isSoloTest || !window.fbSdk) return;
  window.fbSdk.updateDoc(state.selfPlayerRef, {
    hp: state.hp, shield: state.shield, updatedAt: window.fbSdk.serverTimestamp()
  }).catch(() => {});
}

function computeShieldedDamage(currentHp, currentShield, dmg) {
  const absorbed = Math.min(currentShield || 0, dmg);
  return {
    nextShield: Math.max(0, (currentShield || 0) - absorbed),
    nextHp: Math.max(0, (currentHp || 100) - (dmg - absorbed))
  };
}

async function onTargetHit(targetPlayerId) {
  if (!state.inMatch || state.isDead || !targetPlayerId || targetPlayerId === state.playerId) return;
  const gun = GUNS[state.currentGun];
  const dmg = gun.damage;

  SoundFX.playHitConfirm();
  CombatFX.spawnTargetImpact(gun.color);
  el.hitmarker.classList.remove('active');
  void el.hitmarker.offsetWidth;
  el.hitmarker.classList.add('active');

  if (state.mockTargets[targetPlayerId]) {
    const mock = state.mockTargets[targetPlayerId];
    const res = computeShieldedDamage(mock.hp, mock.shield, dmg);
    mock.hp = res.nextHp;
    mock.shield = res.nextShield;
    state.score += dmg;
    el.hudScoreBadge.textContent = `${state.score} PTS`;
    showHudToast(`HIT ${mock.name} (-${dmg})`);
    if (mock.hp === 0) {
      state.score += 50;
      el.hudScoreBadge.textContent = `${state.score} PTS`;
      showHudToast(`ELIMINATED ${mock.name} (+50)`);
      setTimeout(() => { if (state.mockTargets[targetPlayerId]) state.mockTargets[targetPlayerId].hp = 100; }, 5000);
    }
    refreshTargetDropdown();
    return;
  }

  if (!state.db || !state.roomCode || !window.fbSdk) return;
  const sdk = window.fbSdk;
  const targetRef = sdk.doc(state.db, 'rooms', state.roomCode, 'players', targetPlayerId);
  try {
    const outcome = await sdk.runTransaction(state.db, async (tx) => {
      const snap = await tx.get(targetRef);
      if (!snap.exists()) return null;
      const current = snap.data();
      if (current.hp <= 0) return null;
      const { nextHp, nextShield } = computeShieldedDamage(current.hp, current.shield, dmg);
      tx.update(targetRef, {
        hp: nextHp,
        shield: nextShield,
        lastHitBy: (state.playerName || 'Hostile').slice(0, 32),
        updatedAt: sdk.serverTimestamp()
      });
      return { eliminated: nextHp === 0, targetName: current.name || 'Target' };
    });
    if (outcome) {
      const pts = outcome.eliminated ? dmg + 50 : dmg;
      state.score += pts;
      el.hudScoreBadge.textContent = `${state.score} PTS`;
      if (state.selfPlayerRef) sdk.updateDoc(state.selfPlayerRef, { score: sdk.increment(pts) }).catch(() => {});
      showHudToast(outcome.eliminated ? `ELIMINATED ${outcome.targetName}! (+${pts})` : `HIT ${outcome.targetName} (-${dmg})`);
    }
  } catch (err) {
    console.warn('Hit sync error:', err);
  }
}

function applyDamageLocallyAndSync(dmg, sourceLabel) {
  if (state.isDead) return;
  const { nextHp, nextShield } = computeShieldedDamage(state.hp, state.shield, dmg);
  state.hp = nextHp; state.shield = nextShield;
  updateVitalsUI();
  if (state.shield === 0) el.shieldOverlay.classList.add('hidden');
  triggerDamageFeedback(sourceLabel);

  if (state.selfPlayerRef && !state.isSoloTest && window.fbSdk) {
    const sdk = window.fbSdk;
    sdk.runTransaction(state.db, async (tx) => {
      const snap = await tx.get(state.selfPlayerRef);
      if (!snap.exists()) return;
      const current = snap.data();
      if (current.hp <= 0) return;
      const synced = computeShieldedDamage(current.hp, current.shield, dmg);
      tx.update(state.selfPlayerRef, {
        hp: synced.nextHp,
        shield: synced.nextShield,
        lastHitBy: String(sourceLabel || '').slice(0, 32),
        updatedAt: sdk.serverTimestamp()
      });
    }).catch(() => {});
  }
  if (state.hp <= 0) triggerElimination(sourceLabel);
}

function handleSelfVitalsSync(newHp, newShield, lastHitBy) {
  if (typeof newHp !== 'number') return;
  const prevHp = state.hp;
  const prevShield = state.shield;
  state.hp = Math.max(0, Math.min(state.maxHp, newHp));
  if (typeof newShield === 'number') state.shield = Math.max(0, Math.min(state.maxShield, newShield));
  updateVitalsUI();

  if (state.shield === 0) el.shieldOverlay.classList.add('hidden');
  if ((state.hp < prevHp || state.shield < prevShield) && !state.isDead) triggerDamageFeedback(lastHitBy);
  if (state.hp <= 0 && !state.isDead) triggerElimination(lastHitBy);
}

function updateVitalsUI() {
  const hpPct = Math.max(0, Math.min(100, (state.hp / state.maxHp) * 100));
  el.hpValue.textContent = String(state.hp);
  el.hpFill.style.width = `${hpPct}%`;
  el.hpFill.style.background = hpPct > 55
    ? 'linear-gradient(90deg, #00ffcc, #00ff88)'
    : hpPct > 25 ? 'linear-gradient(90deg, #ffdd00, #ff8800)' : 'linear-gradient(90deg, #ff0055, #ff2a55)';

  el.shieldValue.textContent = String(state.shield);
  el.shieldFill.style.width = `${Math.max(0, Math.min(100, (state.shield / state.maxShield) * 100))}%`;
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
  cancelReload();
  clearAllStatusEffects();
  if (state.isScoped) toggleScope(false);
  el.btnFire.disabled = true;
  el.eliminatedByText.textContent = attackerName ? `ELIMINATED BY ${attackerName.toUpperCase()}` : 'SYSTEM INTEGRITY CRITICAL';

  let secondsLeft = 5;
  el.respawnCountdown.textContent = String(secondsLeft);
  el.screenEliminated.classList.remove('hidden');

  clearRespawnTimer();
  state.respawnTimerId = setInterval(() => {
    secondsLeft -= 1;
    el.respawnCountdown.textContent = String(Math.max(0, secondsLeft));
    if (secondsLeft <= 0) { clearRespawnTimer(); respawnPlayer(); }
  }, 1000);
}

function clearRespawnTimer() { if (state.respawnTimerId) { clearInterval(state.respawnTimerId); state.respawnTimerId = null; } }

function clearAllStatusEffects() {
  clearTimeout(state.smokeTimerId); clearTimeout(state.flashTimerId);
  clearTimeout(state.empTimerId); clearTimeout(state.shieldTimerId);
  clearInterval(state.medkitIntervalId); clearTimeout(state.medkitTimerId);

  state.isEmpJammed = false;
  el.smokeOverlay.classList.add('hidden'); el.flashbangOverlay.classList.add('hidden');
  el.empOverlay.classList.add('hidden'); el.radarEmpStatic.classList.add('hidden');
  el.shieldOverlay.classList.add('hidden'); el.medkitOverlay.classList.add('hidden');
  el.crosshair.classList.remove('jammed');
}

async function respawnPlayer() {
  state.isDead = false; state.hp = 100; state.shield = 0;
  el.btnFire.disabled = false;
  el.screenEliminated.classList.add('hidden');
  updateVitalsUI();
  state.ammo[state.currentGun] = GUNS[state.currentGun].maxAmmo;
  updateAmmoHud();

  if (state.selfPlayerRef && !state.isSoloTest && window.fbSdk) {
    try { await window.fbSdk.updateDoc(state.selfPlayerRef, { hp: 100, shield: 0, lastHitBy: '', updatedAt: window.fbSdk.serverTimestamp() }); }
    catch (_) {}
  }
  showHudToast('REDEPLOYED // HP 100');
}

/* ==========================================================================
   TARGET LOCK DROPDOWN & LEADERBOARD
   ========================================================================== */
function findLiveTargetInSight() {
  if (state.location.lat == null || state.location.lng == null) return null;
  const g = GUNS[state.currentGun];
  const maxAngle = g.id === 'sniper' ? (state.isScoped ? 10 : 15) : g.id === 'shotgun' ? 35 : 25;
  const maxRangeM = g.id === 'sniper' ? 250 : g.id === 'shotgun' ? 45 : 120;
  const heading = state.compassHeading || 0;
  const combined = getAllCombinedTargets();

  let bestId = null;
  let bestDist = Infinity;
  for (const [id, p] of Object.entries(combined)) {
    if (id === state.playerId || !p || (p.hp ?? 100) <= 0) continue;
    if (!p.location || p.location.lat == null || p.location.lng == null) continue;
    const dist = haversineDistance(state.location.lat, state.location.lng, p.location.lat, p.location.lng);
    if (dist > maxRangeM) continue;
    const bearing = calculateBearing(state.location.lat, state.location.lng, p.location.lat, p.location.lng);
    const angleDiff = Math.abs(((bearing - heading + 540) % 360) - 180);
    if (angleDiff <= maxAngle && dist < bestDist) {
      bestDist = dist;
      bestId = id;
    }
  }
  return bestId;
}

function refreshTargetDropdown() {
  const prevValue = el.targetSelect.value;
  const combined = getAllCombinedTargets();
  const options = ['<option value="">Live Sight (Auto)</option>'];

  Object.entries(combined).forEach(([id, p]) => {
    if (id === state.playerId) return;
    let distTag = '';
    if (state.location.lat != null && p.location && p.location.lat != null) {
      distTag = ` · ${Math.round(haversineDistance(state.location.lat, state.location.lng, p.location.lat, p.location.lng))}m`;
    }
    options.push(`<option value="${escapeHtml(id)}">${escapeHtml(p.name || 'Operator')} (${p.hp ?? 100}HP${distTag})</option>`);
  });

  el.targetSelect.innerHTML = options.join('');
  if ([...el.targetSelect.options].some((o) => o.value === prevValue)) el.targetSelect.value = prevValue;
}

function renderLeaderboard() {
  const combined = getAllCombinedTargets();
  const sorted = Object.entries(combined).sort((a, b) => (b[1].score || 0) - (a[1].score || 0));
  el.leaderboardList.innerHTML = '';

  sorted.forEach(([id, p], idx) => {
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
        <strong>#${idx + 1} ${escapeHtml(p.name || 'Operator')}${isMe ? ' (YOU)' : ''}</strong>
        <div style="font-size:0.65rem;color:var(--text-muted)">HP: ${p.hp ?? 100} · SHD: ${p.shield ?? 0} · DIST: ${distStr}</div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="neon-cyan" style="font-weight:900;">${scoreVal} PTS</span>
        ${!isMe && (state.testModeEnabled || state.isSoloTest) ? `<button type="button" class="btn btn-small btn-outline-cyan lb-hit-btn" data-id="${escapeHtml(id)}">HIT</button>` : ''}
      </div>
    `;
    el.leaderboardList.appendChild(li);
  });

  el.leaderboardList.querySelectorAll('.lb-hit-btn').forEach((btn) => {
    btn.addEventListener('click', () => { onTargetHit(btn.dataset.id); renderLeaderboard(); });
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
