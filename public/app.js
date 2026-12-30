(() => {
  const STORAGE_KEY = 'eft-radar-local-prefs-v2';

  const state = {
    mode: 'detecting', // 'server' | 'browser'
    maps: [],
    baseMaps: [],
    activeMapId: 'shoreline',
    activeFloor: null,
    mapStyle: 'satellite', // 'satellite' | 'vector'
    theme: 'topo', // 'topo' | 'nvg' | 'obsidian'
    headingUp: true,
    manualBearing: 0,
    currentBearing: 0,
    showLabels: true,
    showExtracts: true,
    showTransits: true,
    showBosses: true,
    showHazards: true,
    showSwitches: true,
    showLocks: false,
    showNearestGuide: true,
    pinMode: false,
    pinKind: 'loot',
    customPins: {}, // { [mapId]: [{ id, kind, label, x, z }] }
    extractFactions: { pmc: true, scav: true, shared: true },
    followPlayer: true,
    drawerOpen: true,
    brightness: 100,
    config: null,
    watcher: null,
    logWatcher: null,
    browserWatcher: null,
    browserLogWatcher: null,
    lastPosition: null,
    trail: [],
    events: [],
    ws: null,
    reconnectTimer: null,
    renderToken: 0,
    svgRoot: null,
    // Raid timer state
    timerRunning: false,
    timerEndsAtMs: null,
    timerRemainingSec: 45 * 60
  };

  const dom = {
    mapViewportClip: document.getElementById('map-viewport-clip'),
    mapRotator: document.getElementById('map-rotator'),
    modeSubtitle: document.getElementById('mode-subtitle'),
    mapSelect: document.getElementById('map-select'),
    btnStyleSat: document.getElementById('btn-style-sat'),
    btnStyleVec: document.getElementById('btn-style-vec'),
    headingUpToggle: document.getElementById('heading-up-toggle'),
    btnRotCcw: document.getElementById('btn-rot-ccw'),
    btnRotNorth: document.getElementById('btn-rot-north'),
    btnRotCw: document.getElementById('btn-rot-cw'),
    btnCenter: document.getElementById('btn-center'),
    btnFit: document.getElementById('btn-fit'),
    btnClearTrail: document.getElementById('btn-clear-trail'),
    followToggle: document.getElementById('follow-toggle'),
    headerAutoDelete: document.getElementById('header-autodelete-toggle'),
    autoDeleteToggle: document.getElementById('auto-delete-toggle'),
    raidTimerBtn: document.getElementById('raid-timer-btn'),
    sessionModeTag: document.getElementById('session-mode-tag'),
    raidTimerText: document.getElementById('raid-timer-text'),
    themeSelect: document.getElementById('theme-select'),
    btnOpenInfo: document.getElementById('btn-open-info'),
    btnCloseInfo: document.getElementById('btn-close-info'),
    infoModal: document.getElementById('info-modal'),
    btnToggleDrawer: document.getElementById('btn-toggle-drawer'),
    hudDrawer: document.getElementById('hud-drawer'),
    raidStatus: document.getElementById('raid-status'),
    wsStatus: document.getElementById('ws-status'),
    watcherStatus: document.getElementById('watcher-status'),
    watcherCounts: document.getElementById('watcher-counts'),
    compassRoseBtn: document.getElementById('compass-rose-btn'),
    mapNorthRose: document.getElementById('map-north-rose'),
    compassModeLabel: document.getElementById('compass-mode-label'),
    floorBar: document.getElementById('floor-bar'),
    floorButtons: document.getElementById('floor-buttons'),
    filterPmc: document.getElementById('filter-pmc'),
    filterScav: document.getElementById('filter-scav'),
    filterShared: document.getElementById('filter-shared'),
    filterTransits: document.getElementById('filter-transits'),
    filterBosses: document.getElementById('filter-bosses'),
    filterHazards: document.getElementById('filter-hazards'),
    filterSwitches: document.getElementById('filter-switches'),
    filterLocks: document.getElementById('filter-locks'),
    filterLabels: document.getElementById('filter-labels'),
    btnDropPin: document.getElementById('btn-drop-pin'),
    cursorCoords: document.getElementById('cursor-coords'),
    hudPlayerSummary: document.getElementById('hud-player-summary'),
    hudNearestWrap: document.getElementById('hud-nearest-wrap'),
    btnNearestGuide: document.getElementById('btn-nearest-guide'),
    hudSource: document.getElementById('hud-source'),
    boundsBadge: document.getElementById('bounds-badge'),
    compassNeedle: document.getElementById('compass-needle'),
    debugYaw: document.getElementById('debug-yaw'),
    debugCardinal: document.getElementById('debug-cardinal'),
    debugPitch: document.getElementById('debug-pitch'),
    debugTimestamp: document.getElementById('debug-timestamp'),
    debugX: document.getElementById('debug-x'),
    debugY: document.getElementById('debug-y'),
    debugZ: document.getElementById('debug-z'),
    debugQuat: document.getElementById('debug-quat'),
    debugCrs: document.getElementById('debug-crs'),
    debugBearing: document.getElementById('debug-bearing'),
    debugFilename: document.getElementById('debug-filename'),
    pveMapMeta: document.getElementById('pve-map-meta'),
    bossRosterList: document.getElementById('boss-roster-list'),
    customPinsList: document.getElementById('custom-pins-list'),
    btnClearPins: document.getElementById('btn-clear-pins'),
    pinTypeButtons: Array.from(document.querySelectorAll('[data-pin-kind]')),
    serverWatcherControls: document.getElementById('server-watcher-controls'),
    browserWatcherControls: document.getElementById('browser-watcher-controls'),
    browserConnectBanner: document.getElementById('browser-connect-banner'),
    connectBannerSub: document.getElementById('connect-banner-sub'),
    btnBannerPick: document.getElementById('btn-banner-pick'),
    btnBannerReconnect: document.getElementById('btn-banner-reconnect'),
    btnPickFolder: document.getElementById('btn-pick-folder'),
    btnReconnectFolder: document.getElementById('btn-reconnect-folder'),
    browserFolderStatus: document.getElementById('browser-folder-status'),
    browserUnsupportedBox: document.getElementById('browser-unsupported-box'),
    watchFolderInput: document.getElementById('watch-folder-input'),
    btnApplyFolder: document.getElementById('btn-apply-folder'),
    btnPresetTest: document.getElementById('btn-preset-test'),
    btnPresetTarkov: document.getElementById('btn-preset-tarkov'),
    watchResolvedPath: document.getElementById('watch-resolved-path'),
    watchErrorBanner: document.getElementById('watch-error-banner'),
    watchErrorText: document.getElementById('watch-error-text'),
    btnCreateFolder: document.getElementById('btn-create-folder'),
    serverLogsControls: document.getElementById('server-logs-controls'),
    browserLogsControls: document.getElementById('browser-logs-controls'),
    logsStatusBadge: document.getElementById('logs-status-badge'),
    browserLogsBadge: document.getElementById('browser-logs-badge'),
    logsFolderInput: document.getElementById('logs-folder-input'),
    btnApplyLogs: document.getElementById('btn-apply-logs'),
    btnPresetLogs: document.getElementById('btn-preset-logs'),
    logsResolvedPath: document.getElementById('logs-resolved-path'),
    logsErrorBanner: document.getElementById('logs-error-banner'),
    logsErrorText: document.getElementById('logs-error-text'),
    btnPickLogs: document.getElementById('btn-pick-logs'),
    btnReconnectLogs: document.getElementById('btn-reconnect-logs'),
    browserLogsStatus: document.getElementById('browser-logs-status'),
    autoSwitchMapToggle: document.getElementById('auto-switch-map-toggle'),
    autoClearTrailToggle: document.getElementById('auto-clear-trail-toggle'),
    boundsMapName: document.getElementById('bounds-map-name'),
    boundMinX: document.getElementById('bound-minX'),
    boundMaxX: document.getElementById('bound-maxX'),
    boundMinZ: document.getElementById('bound-minZ'),
    boundMaxZ: document.getElementById('bound-maxZ'),
    boundCoordRot: document.getElementById('bound-coordRot'),
    boundYawOffset: document.getElementById('bound-yawOffset'),
    btnSaveBounds: document.getElementById('btn-save-bounds'),
    btnResetBounds: document.getElementById('btn-reset-bounds'),
    mapBrightness: document.getElementById('map-brightness'),
    brightnessValue: document.getElementById('brightness-value'),
    eventLog: document.getElementById('event-log'),
    tabButtons: Array.from(document.querySelectorAll('.tab-btn')),
    tabPanes: Array.from(document.querySelectorAll('.tab-pane'))
  };

  // Leaflet instance & layers (recreated when map CRS changes)
  let map = null;
  let baseLayer = null;
  let playerMarker = null;
  let labelsLayer = null;
  let extractsLayer = null;
  let transitsLayer = null;
  let bossesLayer = null;
  let hazardsLayer = null;
  let switchesLayer = null;
  let locksLayer = null;
  let pinsLayer = null;
  let trailPolyline = null;
  let trailNodesLayer = null;
  let nearestLine = null;
  let activeCrsKey = null;

  function loadLocalPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {
      // ignore
    }
    return {
      activeMap: 'shoreline',
      theme: 'topo',
      mapStyle: 'satellite',
      headingUp: true,
      autoDelete: false,
      autoSwitchMap: true,
      autoClearTrail: true,
      customPins: {},
      mapOverrides: {}
    };
  }

  function saveLocalPrefs(partial) {
    try {
      const merged = { ...loadLocalPrefs(), ...partial };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    } catch (_) {
      // ignore
    }
  }

  function getActiveMap() {
    return state.maps.find((m) => m.id === state.activeMapId) || state.maps[0] || null;
  }

  function usesTarkovCRS(mapDef) {
    return Boolean(mapDef && Array.isArray(mapDef.transform) && mapDef.transform.length === 4);
  }

  function applyLatLngRotation(latLng, rotation) {
    if (!rotation) return latLng;
    const rad = (rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const x = latLng.lng;
    const y = latLng.lat;
    return L.latLng(x * sin + y * cos, x * cos - y * sin);
  }

  function createTarkovCRS(mapDef) {
    const [sx, mx, sy, my] = mapDef.transform;
    const rot = Number(mapDef.coordinateRotation) || 0;
    return L.extend({}, L.CRS.Simple, {
      transformation: new L.Transformation(sx, mx, sy * -1, my),
      projection: L.extend({}, L.Projection.LonLat, {
        project: (latLng) => L.Projection.LonLat.project(applyLatLngRotation(latLng, rot)),
        unproject: (pt) => applyLatLngRotation(L.Projection.LonLat.unproject(pt), -rot)
      })
    });
  }

  function worldToLeaflet(x, z, mapDef) {
    const { minX, maxX, minZ, maxZ } = mapDef.bounds;
    const inBounds = x >= minX && x <= maxX && z >= minZ && z <= maxZ;
    if (usesTarkovCRS(mapDef)) {
      return { lat: z, lng: x, inBounds };
    }
    const spanX = maxX - minX || 1;
    const spanZ = maxZ - minZ || 1;
    const u = (x - minX) / spanX;
    const v = (z - minZ) / spanZ;
    return { lat: v * mapDef.height, lng: u * mapDef.width, inBounds };
  }

  function leafletToWorld(lat, lng, mapDef) {
    if (usesTarkovCRS(mapDef)) {
      return { x: lng, z: lat };
    }
    const u = lng / (mapDef.width || 1);
    const v = lat / (mapDef.height || 1);
    return {
      x: mapDef.bounds.minX + u * (mapDef.bounds.maxX - mapDef.bounds.minX),
      z: mapDef.bounds.minZ + v * (mapDef.bounds.maxZ - mapDef.bounds.minZ)
    };
  }

  function getSvgLatLngBounds(mapDef) {
    if (usesTarkovCRS(mapDef)) {
      const { minX, maxX, minZ, maxZ } = mapDef.bounds;
      return L.latLngBounds([minZ, minX], [maxZ, maxX]);
    }
    return L.latLngBounds([0, 0], [mapDef.height, mapDef.width]);
  }

  function getTileLatLngBounds(mapDef) {
    if (Array.isArray(mapDef.tileBounds) && mapDef.tileBounds.length === 2) {
      const [[x0, z0], [x1, z1]] = mapDef.tileBounds;
      return L.latLngBounds([z0, x0], [z1, x1]);
    }
    return getSvgLatLngBounds(mapDef);
  }

  function computeDisplayYaw(worldYaw, mapDef) {
    const coordRot = Number(mapDef?.coordinateRotation) || 0;
    const offset = Number(mapDef?.yawOffset) || 0;
    return (((worldYaw - coordRot + offset) % 360) + 360) % 360;
  }

  function yawToCardinal(yaw) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const idx = Math.round((((yaw % 360) + 360) % 360) / 45) % 8;
    return dirs[idx];
  }

  function bearingBetween(x1, z1, x2, z2, mapDef) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const worldYaw = ((Math.atan2(dx, dz) * 180) / Math.PI + 360) % 360;
    return computeDisplayYaw(worldYaw, mapDef);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ========================================================================
     MAP LIFECYCLE & DYNAMIC ROTATION ENGINE
     ======================================================================== */
  function ensureLeafletMap(mapDef) {
    const crsKey = usesTarkovCRS(mapDef)
      ? `${mapDef.id}:${mapDef.transform.join(',')}:${mapDef.coordinateRotation || 0}`
      : 'simple';

    if (map && activeCrsKey === crsKey) {
      return;
    }

    if (map) {
      map.remove();
      map = null;
      baseLayer = null;
      playerMarker = null;
    }

    activeCrsKey = crsKey;
    const crs = usesTarkovCRS(mapDef) ? createTarkovCRS(mapDef) : L.CRS.Simple;

    map = L.map('map', {
      crs,
      minZoom: usesTarkovCRS(mapDef) ? Math.min(0, (mapDef.minZoom || 1) - 1) : -3,
      maxZoom: usesTarkovCRS(mapDef) ? (mapDef.maxZoom || 6) + 1 : 4,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 90,
      attributionControl: false
    });

    hazardsLayer = L.layerGroup().addTo(map);
    labelsLayer = L.layerGroup().addTo(map);
    locksLayer = L.layerGroup().addTo(map);
    switchesLayer = L.layerGroup().addTo(map);
    bossesLayer = L.layerGroup().addTo(map);
    extractsLayer = L.layerGroup().addTo(map);
    transitsLayer = L.layerGroup().addTo(map);
    pinsLayer = L.layerGroup().addTo(map);
    trailNodesLayer = L.layerGroup().addTo(map);
    trailPolyline = L.polyline([], {
      color: '#e6b355',
      weight: 2.5,
      opacity: 0.88,
      dashArray: '6 5'
    }).addTo(map);
    nearestLine = L.polyline([], {
      color: '#34d399',
      weight: 2,
      opacity: 0.85,
      dashArray: '4 7'
    }).addTo(map);

    map.on('mousemove', (e) => {
      const active = getActiveMap();
      if (!active) return;
      const w = leafletToWorld(e.latlng.lat, e.latlng.lng, active);
      dom.cursorCoords.textContent = `X: ${w.x.toFixed(1)}   Z: ${w.z.toFixed(1)}`;
    });

    map.on('click', (e) => {
      const active = getActiveMap();
      if (!active) return;
      if (state.pinMode || (e.originalEvent && e.originalEvent.shiftKey)) {
        const w = leafletToWorld(e.latlng.lat, e.latlng.lng, active);
        addCustomPin(active.id, w.x, w.z);
        if (state.pinMode) {
          state.pinMode = false;
          syncLayerChips();
        }
      }
    });

    syncDraggingForRotation();
  }

  function setMapBearing(angleDeg, animate = true) {
    const normalized = ((angleDeg % 360) + 360) % 360;
    // Choose shortest angular path from currentBearing to prevent 359° -> 1° full spins
    let delta = normalized - (((state.currentBearing % 360) + 360) % 360);
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    state.currentBearing += delta;

    dom.mapRotator.classList.toggle('no-transition', !animate);
    dom.mapRotator.style.setProperty('--map-rot', `${state.currentBearing}deg`);
    dom.mapRotator.style.setProperty('--counter-rot', `${-state.currentBearing}deg`);
    dom.mapNorthRose.setAttribute('transform', `rotate(${state.currentBearing} 32 32)`);

    const displayRot = Math.round(((state.currentBearing % 360) + 360) % 360);
    dom.compassModeLabel.textContent = state.headingUp ? 'GPS UP' : displayRot === 0 ? 'NORTH' : `${displayRot}°`;
    dom.debugBearing.textContent = state.headingUp
      ? `${displayRot}° (Heading-Up)`
      : displayRot === 0
        ? '0° (North-Up)'
        : `${displayRot}° (Manual)`;

    syncDraggingForRotation();
  }

  function syncDraggingForRotation() {
    if (!map) return;
    const isRotated = Math.abs(state.currentBearing % 360) > 0.25;
    if (isRotated) {
      map.dragging.disable();
    } else {
      map.dragging.enable();
    }
  }

  // Smooth rotated pointer-drag panning whenever the map is rotated
  (() => {
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    dom.mapViewportClip.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !map) return;
      if (Math.abs(state.currentBearing % 360) <= 0.25) return;
      if (e.target.closest('.surface, button, input, select')) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      dom.mapViewportClip.classList.add('dragging');
      dom.mapViewportClip.setPointerCapture(e.pointerId);
    });

    dom.mapViewportClip.addEventListener('pointermove', (e) => {
      if (!dragging || !map) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      const rad = (state.currentBearing * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      // Transform screen pointer delta into rotated map plane
      const mapDx = dx * cos + dy * sin;
      const mapDy = -dx * sin + dy * cos;
      map.panBy([-mapDx, -mapDy], { animate: false });
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      dom.mapViewportClip.classList.remove('dragging');
      try {
        dom.mapViewportClip.releasePointerCapture(e.pointerId);
      } catch (_) {
        // ignore
      }
    };
    dom.mapViewportClip.addEventListener('pointerup', endDrag);
    dom.mapViewportClip.addEventListener('pointercancel', endDrag);
  })();

  /* ========================================================================
     MAP IMAGERY (SATELLITE TILES & ARCHITECTURAL VECTOR SVG)
     ======================================================================== */
  async function renderMapAsset(fitToView = true) {
    const mapDef = getActiveMap();
    if (!mapDef) return;

    ensureLeafletMap(mapDef);
    const token = ++state.renderToken;
    const hasSat = Boolean(mapDef.tilePath && usesTarkovCRS(mapDef));

    dom.btnStyleSat.disabled = !hasSat;
    const effectiveStyle = state.mapStyle === 'satellite' && hasSat ? 'satellite' : 'vector';
    dom.btnStyleSat.classList.toggle('active', effectiveStyle === 'satellite');
    dom.btnStyleVec.classList.toggle('active', effectiveStyle === 'vector');

    state.activeFloor = mapDef.defaultLayer || null;
    state.svgRoot = null;

    if (baseLayer) {
      map.removeLayer(baseLayer);
      baseLayer = null;
    }

    const svgBounds = getSvgLatLngBounds(mapDef);
    const tileBounds = getTileLatLngBounds(mapDef);

    if (effectiveStyle === 'satellite') {
      baseLayer = L.tileLayer(mapDef.tilePath, {
        tileSize: mapDef.tileSize || 256,
        minZoom: 0,
        maxZoom: (mapDef.maxZoom || 6) + 1,
        minNativeZoom: mapDef.minZoom || 1,
        maxNativeZoom: mapDef.maxZoom || 6,
        bounds: tileBounds,
        noWrap: true
      }).addTo(map);
      baseLayer.bringToBack();
    } else if (mapDef.isVectorSvg) {
      const imageUrl = mapDef.image.replace(/^\/+/, '');
      try {
        const res = await fetch(imageUrl);
        const svgText = await res.text();
        if (token !== state.renderToken) return;
        const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
        const svgEl = doc.documentElement;
        if (svgEl && svgEl.tagName.toLowerCase() === 'svg') {
          if (!svgEl.getAttribute('viewBox')) {
            svgEl.setAttribute('viewBox', `0 0 ${mapDef.width} ${mapDef.height}`);
          }
          svgEl.setAttribute('preserveAspectRatio', 'none');
          state.svgRoot = svgEl;
          baseLayer = L.svgOverlay(svgEl, svgBounds, { interactive: false }).addTo(map);
          applyFloorVisibility(mapDef);
        } else {
          baseLayer = L.imageOverlay(imageUrl, svgBounds).addTo(map);
        }
      } catch (_) {
        if (token !== state.renderToken) return;
        baseLayer = L.imageOverlay(imageUrl, svgBounds).addTo(map);
      }
      if (baseLayer) baseLayer.bringToBack();
    } else {
      const imageUrl = mapDef.image.replace(/^\/+/, '');
      baseLayer = L.imageOverlay(imageUrl, svgBounds).addTo(map);
      baseLayer.bringToBack();
    }

    if (fitToView) {
      fitCurrentMap(mapDef);
    }

    dom.hudSource.textContent = mapDef.author
      ? `Maps: ${mapDef.author} · tarkov.dev (CC BY-NC-SA)`
      : 'Maps: tarkov.dev (CC BY-NC-SA)';

    if (!state.timerRunning) {
      state.timerRemainingSec = (mapDef.raidDuration || 40) * 60;
      renderRaidTimer();
    }

    syncBoundsInputs(mapDef);
    renderFloorButtons(mapDef);
    renderBossRoster(mapDef);
    renderAllOverlays(mapDef);
    redrawTrail();
    redrawPlayer(false);
  }

  function fitCurrentMap(mapDef) {
    if (!map || !mapDef) return;
    const b = getSvgLatLngBounds(mapDef);
    // Because #map-rotator is 165vmax, fit comfortably centered around viewport middle
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rw = dom.mapRotator.clientWidth || vw;
    const rh = dom.mapRotator.clientHeight || vh;
    const padX = Math.max(20, (rw - vw) / 2 + 42);
    const padY = Math.max(20, (rh - vh) / 2 + 86);
    const rightExtra = state.drawerOpen ? 360 : 0;
    map.fitBounds(b, {
      paddingTopLeft: [padX, padY],
      paddingBottomRight: [padX + rightExtra, padY + 40]
    });
  }

  /* ========================================================================
     PVE OVERLAYS, FLOORS, EXTRACTS, TRANSITS, BOSSES, MINES, KEYS & PINS
     ======================================================================== */
  function renderFloorButtons(mapDef) {
    const layers = mapDef.layers || [];
    if (layers.length <= 1) {
      dom.floorBar.classList.add('hidden');
      dom.floorButtons.innerHTML = '';
      return;
    }
    dom.floorBar.classList.remove('hidden');
    dom.floorButtons.innerHTML = '';
    const activeLayer = state.activeFloor || mapDef.defaultLayer || layers[0].svgLayer;
    for (const layer of layers) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `floor-btn ${layer.svgLayer === activeLayer ? 'active' : ''}`;
      btn.textContent = layer.name;
      btn.addEventListener('click', () => {
        state.activeFloor = layer.svgLayer;
        // Switching to upper/underground floor automatically switches to Vector so indoor floor plans show
        if (layer.svgLayer !== mapDef.defaultLayer && state.mapStyle === 'satellite') {
          state.mapStyle = 'vector';
          saveLocalPrefs({ mapStyle: 'vector' });
          renderMapAsset(false).then(() => {
            state.activeFloor = layer.svgLayer;
            applyFloorVisibility(mapDef);
            renderFloorButtons(mapDef);
          });
          return;
        }
        applyFloorVisibility(mapDef);
        renderFloorButtons(mapDef);
      });
      dom.floorButtons.appendChild(btn);
    }
  }

  function applyFloorVisibility(mapDef) {
    const svg = state.svgRoot;
    if (!svg || !mapDef.layers || !mapDef.layers.length) return;
    const baseLayerId = mapDef.defaultLayer || 'Ground_Level';
    const selectedId = state.activeFloor || baseLayerId;
    for (const layer of mapDef.layers) {
      const group = svg.getElementById(layer.svgLayer);
      if (!group) continue;
      if (selectedId === baseLayerId) {
        group.style.display = layer.svgLayer === baseLayerId ? '' : 'none';
        group.style.opacity = '1';
      } else if (layer.svgLayer === selectedId) {
        group.style.display = '';
        group.style.opacity = '1';
      } else if (layer.svgLayer === baseLayerId) {
        group.style.display = '';
        group.style.opacity = '0.35';
      } else {
        group.style.display = 'none';
      }
    }
  }

  function formatDistanceAndBearing(x, z, mapDef) {
    if (!state.lastPosition) return '';
    const px = state.lastPosition.position.x;
    const pz = state.lastPosition.position.z;
    const dist = Math.round(Math.hypot(x - px, z - pz));
    const brg = bearingBetween(px, pz, x, z, mapDef);
    return ` · ${dist}m ${Math.round(brg)}° ${yawToCardinal(brg)}`;
  }

  function renderAllOverlays(mapDef) {
    if (!map || !mapDef) return;
    renderLabels(mapDef);
    renderHazards(mapDef);
    renderBosses(mapDef);
    renderSwitches(mapDef);
    renderLocks(mapDef);
    renderExtractsAndTransits(mapDef);
    renderCustomPins(mapDef);
    updateNearestExtract(mapDef);
  }

  function renderLabels(mapDef) {
    labelsLayer.clearLayers();
    if (!state.showLabels || !Array.isArray(mapDef.labels)) return;
    for (const lbl of mapDef.labels) {
      const mapped = worldToLeaflet(lbl.x, lbl.z, mapDef);
      const fontSize = Math.max(9.5, Math.min(12.5, Math.round((lbl.size || 70) / 7)));
      L.marker([mapped.lat, mapped.lng], {
        icon: L.divIcon({
          className: 'map-poi-label',
          html: `<span class="map-poi-text" style="font-size:${fontSize}px">${escapeHtml(lbl.text)}</span>`,
          iconSize: [0, 0]
        }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 150
      }).addTo(labelsLayer);
    }
  }

  function renderHazards(mapDef) {
    hazardsLayer.clearLayers();
    if (!state.showHazards || !Array.isArray(mapDef.hazards)) return;
    for (const h of mapDef.hazards) {
      const isMine = h.type === 'minefield';
      const color = isMine ? '#ef4444' : '#f97316';
      if (Array.isArray(h.outline) && h.outline.length >= 3) {
        const pts = h.outline.map(([x, z]) => {
          const p = worldToLeaflet(x, z, mapDef);
          return [p.lat, p.lng];
        });
        const poly = L.polygon(pts, {
          color,
          weight: 1.5,
          dashArray: '4 4',
          fillColor: color,
          fillOpacity: 0.24
        });
        poly.bindTooltip(
          () => `<strong>⚠ ${escapeHtml(h.name)}</strong><br/><span style="color:#fca5a5">Lethal Hazard Zone${formatDistanceAndBearing(h.x, h.z, mapDef)}</span>`,
          { sticky: true, className: 'tactical-tip' }
        );
        poly.addTo(hazardsLayer);
      } else {
        const p = worldToLeaflet(h.x, h.z, mapDef);
        L.circleMarker([p.lat, p.lng], {
          radius: 5,
          color,
          fillColor: color,
          fillOpacity: 0.35
        })
          .bindTooltip(`⚠ ${escapeHtml(h.name)}`, { className: 'tactical-tip' })
          .addTo(hazardsLayer);
      }
    }
  }

  function renderBosses(mapDef) {
    bossesLayer.clearLayers();
    if (!state.showBosses || !Array.isArray(mapDef.bosses)) return;
    for (const boss of mapDef.bosses) {
      for (const z of boss.zones || []) {
        const p = worldToLeaflet(z.x, z.z, mapDef);
        const escortText = boss.escorts && boss.escorts.length ? `<br/><span style="color:#94a3b8">Escorts: ${escapeHtml(boss.escorts.join(', '))}</span>` : '';
        const marker = L.marker([p.lat, p.lng], {
          icon: L.divIcon({
            className: 'map-boss-marker',
            html: `<span class="boss-pill">☠ ${escapeHtml(boss.name)} ${boss.spawnChance}%</span>`,
            iconSize: [0, 0]
          }),
          zIndexOffset: 520
        });
        marker.bindTooltip(
          () =>
            `<strong>${escapeHtml(boss.name)} (${boss.spawnChance}% PvE)</strong><br/>` +
            `<span style="color:#fca5a5">${escapeHtml(z.zone)}${formatDistanceAndBearing(z.x, z.z, mapDef)}</span>` +
            escortText,
          { direction: 'top', offset: [0, -10], className: 'tactical-tip' }
        );
        marker.addTo(bossesLayer);
      }
    }
  }

  function renderSwitches(mapDef) {
    switchesLayer.clearLayers();
    if (!state.showSwitches || !Array.isArray(mapDef.switches)) return;
    for (const sw of mapDef.switches) {
      const p = worldToLeaflet(sw.x, sw.z, mapDef);
      L.marker([p.lat, p.lng], {
        icon: L.divIcon({
          className: 'map-switch-marker',
          html: `<span class="switch-pill">⚡ ${escapeHtml(sw.name)}</span>`,
          iconSize: [0, 0]
        }),
        zIndexOffset: 420
      })
        .bindTooltip(
          () => `<strong>⚡ ${escapeHtml(sw.name)}</strong><br/><span style="color:#67e8f9">Power / Extract Switch${formatDistanceAndBearing(sw.x, sw.z, mapDef)}</span>`,
          { direction: 'top', offset: [0, -10], className: 'tactical-tip' }
        )
        .addTo(switchesLayer);
    }
  }

  function renderLocks(mapDef) {
    locksLayer.clearLayers();
    if (!state.showLocks || !Array.isArray(mapDef.locks)) return;
    for (const lock of mapDef.locks) {
      const p = worldToLeaflet(lock.x, lock.z, mapDef);
      const powerTag = lock.needsPower ? ' · ⚡ Power' : '';
      L.marker([p.lat, p.lng], {
        icon: L.divIcon({
          className: 'map-lock-marker',
          html: `<span class="lock-pill">🔑 ${escapeHtml(lock.shortName || lock.keyName)}</span>`,
          iconSize: [0, 0]
        }),
        zIndexOffset: 380
      })
        .bindTooltip(
          () => `<strong>🔑 ${escapeHtml(lock.keyName)}</strong><br/><span style="color:#fde047">Locked ${escapeHtml(lock.lockType)}${powerTag}${formatDistanceAndBearing(lock.x, lock.z, mapDef)}</span>`,
          { direction: 'top', offset: [0, -10], className: 'tactical-tip' }
        )
        .addTo(locksLayer);
    }
  }

  function renderExtractsAndTransits(mapDef) {
    extractsLayer.clearLayers();
    transitsLayer.clearLayers();
    if (!mapDef) return;

    if (state.showExtracts && Array.isArray(mapDef.extracts)) {
      const factionLabels = { pmc: 'PMC Extract', scav: 'Scav Extract', shared: 'Shared / Co-op Extract' };
      for (const ex of mapDef.extracts) {
        const faction = ex.faction === 'pmc' || ex.faction === 'scav' ? ex.faction : 'shared';
        if (!state.extractFactions[faction]) continue;
        const p = worldToLeaflet(ex.x, ex.z, mapDef);
        L.marker([p.lat, p.lng], {
          icon: L.divIcon({
            className: 'map-extract-marker',
            html: `<span class="extract-pill ${faction}"><span class="pin-dot"></span>${escapeHtml(ex.name)}</span>`,
            iconSize: [0, 0]
          }),
          zIndexOffset: 460
        })
          .bindTooltip(
            () => `<strong>${escapeHtml(ex.name)}</strong><br/><span style="color:#94a3b8">${factionLabels[faction]}${formatDistanceAndBearing(ex.x, ex.z, mapDef)}</span>`,
            { direction: 'top', offset: [0, -10], className: 'tactical-tip' }
          )
          .addTo(extractsLayer);
      }
    }

    if (state.showTransits && Array.isArray(mapDef.transits)) {
      for (const tr of mapDef.transits) {
        const p = worldToLeaflet(tr.x, tr.z, mapDef);
        const shortLabel = tr.toMap ? `⇄ ${tr.toMap}` : tr.name;
        L.marker([p.lat, p.lng], {
          icon: L.divIcon({
            className: 'map-transit-marker',
            html: `<span class="transit-pill"><span class="pin-diamond"></span>${escapeHtml(shortLabel)}</span>`,
            iconSize: [0, 0]
          }),
          zIndexOffset: 500
        })
          .bindTooltip(
            () => `<strong>${escapeHtml(tr.name)}</strong><br/><span style="color:#c084fc">Map Transit${formatDistanceAndBearing(tr.x, tr.z, mapDef)}</span>`,
            { direction: 'top', offset: [0, -10], className: 'tactical-tip' }
          )
          .addTo(transitsLayer);
      }
    }
  }

  function updateNearestExtract(mapDef) {
    if (!map || !nearestLine) return;
    nearestLine.setLatLngs([]);

    if (!mapDef || !state.lastPosition || !Array.isArray(mapDef.extracts) || !mapDef.extracts.length) {
      dom.hudNearestWrap.classList.add('hidden');
      return;
    }

    const px = state.lastPosition.position.x;
    const pz = state.lastPosition.position.z;
    const eligible = mapDef.extracts.filter((ex) => {
      const f = ex.faction === 'pmc' || ex.faction === 'scav' ? ex.faction : 'shared';
      return state.extractFactions[f];
    });
    const list = eligible.length ? eligible : mapDef.extracts;

    let best = null;
    let bestDist = Infinity;
    for (const ex of list) {
      const d = Math.hypot(ex.x - px, ex.z - pz);
      if (d < bestDist) {
        bestDist = d;
        best = ex;
      }
    }

    if (!best) {
      dom.hudNearestWrap.classList.add('hidden');
      return;
    }

    const brg = bearingBetween(px, pz, best.x, best.z, mapDef);
    dom.hudNearestWrap.classList.remove('hidden');
    dom.btnNearestGuide.textContent = `${best.name} · ${Math.round(bestDist)}m ${yawToCardinal(brg)}`;
    dom.btnNearestGuide.classList.toggle('guide-on', state.showNearestGuide);

    if (state.showNearestGuide) {
      const p1 = worldToLeaflet(px, pz, mapDef);
      const p2 = worldToLeaflet(best.x, best.z, mapDef);
      nearestLine.setLatLngs([[p1.lat, p1.lng], [p2.lat, p2.lng]]);
    }
  }

  /* ========================================================================
     PVE BOSS ROSTER PANEL & CUSTOM TACTICAL PINS
     ======================================================================== */
  function renderBossRoster(mapDef) {
    dom.pveMapMeta.textContent = `${mapDef.raidDuration || 40}m · ${(mapDef.bosses || []).length} bosses · ${(mapDef.hazards || []).length} hazards`;
    dom.bossRosterList.innerHTML = '';

    const bosses = mapDef.bosses || [];
    if (!bosses.length) {
      dom.bossRosterList.innerHTML = '<li class="event-empty">No PvE boss spawn data for this sector.</li>';
      return;
    }

    for (const boss of bosses) {
      const li = document.createElement('li');
      li.className = 'boss-card';
      const zonesText = (boss.zones || []).map((z) => z.zone).slice(0, 3).join(', ') || 'Roams map';
      const escText = boss.escorts && boss.escorts.length ? ` · Escorts: ${boss.escorts.join(', ')}` : '';
      li.innerHTML = `
        <div class="boss-card-top">
          <span class="boss-name">☠ ${escapeHtml(boss.name)}</span>
          <span class="boss-chance ${boss.spawnChance >= 50 ? 'high' : ''}">${boss.spawnChance}%</span>
        </div>
        <div class="boss-meta">${escapeHtml(zonesText)}${escapeHtml(escText)}</div>
      `;
      li.addEventListener('click', () => {
        if (!state.showBosses) {
          state.showBosses = true;
          syncLayerChips();
        }
        const firstZone = boss.zones && boss.zones[0];
        if (firstZone && map) {
          const p = worldToLeaflet(firstZone.x, firstZone.z, mapDef);
          map.panTo([p.lat, p.lng], { animate: true });
        }
      });
      dom.bossRosterList.appendChild(li);
    }
  }

  function addCustomPin(mapId, x, z) {
    const kindLabels = { loot: 'Loot / Body', quest: 'Quest Spot', danger: 'Danger' };
    const list = state.customPins[mapId] || [];
    const pin = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: state.pinKind,
      label: `${kindLabels[state.pinKind] || 'Pin'} #${list.length + 1}`,
      x: Number(x.toFixed(1)),
      z: Number(z.toFixed(1))
    };
    list.push(pin);
    state.customPins[mapId] = list;
    saveLocalPrefs({ customPins: state.customPins });
    renderCustomPins(getActiveMap());
  }

  function removeCustomPin(mapId, pinId) {
    const list = state.customPins[mapId] || [];
    state.customPins[mapId] = list.filter((p) => p.id !== pinId);
    saveLocalPrefs({ customPins: state.customPins });
    renderCustomPins(getActiveMap());
  }

  function renderCustomPins(mapDef) {
    if (pinsLayer) pinsLayer.clearLayers();
    dom.customPinsList.innerHTML = '';
    if (!mapDef) return;

    const list = state.customPins[mapDef.id] || [];
    if (!list.length) {
      dom.customPinsList.innerHTML =
        '<li class="event-empty">Click <strong>+ Pin</strong> or <strong>Shift+Click</strong> anywhere on the map to mark loot bodies or quest spots.</li>';
      return;
    }

    const icons = { loot: '🎒', quest: '★', danger: '⚠' };
    for (const pin of list) {
      const p = worldToLeaflet(pin.x, pin.z, mapDef);
      const marker = L.marker([p.lat, p.lng], {
        icon: L.divIcon({
          className: 'map-custom-pin',
          html: `<span class="custom-pin-pill">${icons[pin.kind] || '📍'} ${escapeHtml(pin.label)}</span>`,
          iconSize: [0, 0]
        }),
        zIndexOffset: 700
      });
      marker.bindTooltip(
        () => `<strong>${escapeHtml(pin.label)}</strong><br/><span style="color:#94a3b8">Click pin to remove${formatDistanceAndBearing(pin.x, pin.z, mapDef)}</span>`,
        { direction: 'top', offset: [0, -10], className: 'tactical-tip' }
      );
      marker.on('click', () => removeCustomPin(mapDef.id, pin.id));
      marker.addTo(pinsLayer);

      const li = document.createElement('li');
      li.className = 'event-item pin-item';
      li.innerHTML = `
        <div class="event-item-top">
          <span class="event-file">${icons[pin.kind] || '📍'} ${escapeHtml(pin.label)}</span>
          <span class="tag-ign">X:${pin.x} Z:${pin.z}</span>
        </div>
        <div class="event-summary">${escapeHtml(formatDistanceAndBearing(pin.x, pin.z, mapDef).replace(/^ · /, '') || 'Click to pan · Click map pin to delete')}</div>
      `;
      li.addEventListener('click', () => {
        if (map) map.panTo([p.lat, p.lng], { animate: true });
      });
      dom.customPinsList.appendChild(li);
    }
  }

  /* ========================================================================
     PLAYER MARKER, TRAIL & RAID TIMER
     ======================================================================== */
  function createPlayerIcon(displayYaw) {
    const html = `
      <div class="player-marker-root">
        <div class="player-pulse"></div>
        <div class="player-rotator" style="transform: rotate(${displayYaw}deg)">
          <svg viewBox="0 0 84 84" width="84" height="84" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="fovBeam" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.02" />
                <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.52" />
              </linearGradient>
            </defs>
            <path d="M42 42 L15 5 A42 42 0 0 1 69 5 Z" fill="url(#fovBeam)" />
            <circle cx="42" cy="42" r="11" fill="#070a0f" fill-opacity="0.88" stroke="#e6b355" stroke-width="2.2" />
            <polygon points="42,16 54,51 42,44 30,51" fill="#e6b355" stroke="#070a0f" stroke-width="2" stroke-linejoin="round" />
            <circle cx="42" cy="42" r="3.2" fill="#ffffff" />
          </svg>
        </div>
      </div>
    `;
    return L.divIcon({
      className: 'player-marker-wrapper',
      html,
      iconSize: [84, 84],
      iconAnchor: [42, 42]
    });
  }

  function redrawTrail() {
    const mapDef = getActiveMap();
    if (!map || !mapDef) return;
    trailNodesLayer.clearLayers();
    const latLngs = [];

    for (let i = 0; i < state.trail.length; i += 1) {
      const pt = state.trail[i];
      const mapped = worldToLeaflet(pt.x, pt.z, mapDef);
      latLngs.push([mapped.lat, mapped.lng]);
      if (i < state.trail.length - 1) {
        L.circleMarker([mapped.lat, mapped.lng], {
          radius: 3.5,
          color: '#e6b355',
          weight: 1.5,
          fillColor: '#070a0f',
          fillOpacity: 0.95
        })
          .bindTooltip(`#${i + 1} · X:${pt.x.toFixed(1)} Z:${pt.z.toFixed(1)}`, {
            direction: 'top',
            className: 'tactical-tip'
          })
          .addTo(trailNodesLayer);
      }
    }
    trailPolyline.setLatLngs(latLngs);
  }

  function redrawPlayer(allowFollow = true) {
    const mapDef = getActiveMap();
    const pos = state.lastPosition;
    if (!map || !mapDef || !pos) return;

    const mapped = worldToLeaflet(pos.position.x, pos.position.z, mapDef);
    const displayYaw = computeDisplayYaw(pos.yaw, mapDef);
    const displayCardinal = yawToCardinal(displayYaw);

    if (!playerMarker) {
      playerMarker = L.marker([mapped.lat, mapped.lng], {
        icon: createPlayerIcon(displayYaw),
        zIndexOffset: 1000
      }).addTo(map);
    } else {
      playerMarker.setLatLng([mapped.lat, mapped.lng]);
      const el = playerMarker.getElement();
      const rotator = el ? el.querySelector('.player-rotator') : null;
      if (rotator) {
        rotator.style.transform = `rotate(${displayYaw}deg)`;
      } else {
        playerMarker.setIcon(createPlayerIcon(displayYaw));
      }
    }

    dom.compassNeedle.setAttribute('transform', `rotate(${displayYaw} 50 50)`);
    dom.debugYaw.textContent = `${displayYaw.toFixed(1)}°`;
    dom.debugCardinal.textContent = displayCardinal;
    dom.debugPitch.textContent = `PITCH ${Number(pos.pitch || 0).toFixed(1)}°`;
    dom.debugTimestamp.textContent = pos.timestamp || pos.parsedAt;

    dom.debugX.textContent = pos.position.x.toFixed(2);
    dom.debugY.textContent = pos.position.y.toFixed(2);
    dom.debugZ.textContent = pos.position.z.toFixed(2);

    const q = pos.quaternion;
    dom.debugQuat.textContent = `${q.qx.toFixed(3)}, ${q.qy.toFixed(3)}, ${q.qz.toFixed(3)}, ${q.qw.toFixed(3)}`;
    dom.debugCrs.textContent = `lat ${mapped.lat.toFixed(1)}, lng ${mapped.lng.toFixed(1)}`;
    dom.debugFilename.textContent = pos.filename;
    dom.debugFilename.title = pos.filename;

    dom.boundsBadge.textContent = mapped.inBounds ? 'IN BOUNDS' : 'OUT OF BOUNDS';
    dom.boundsBadge.className = `pill-badge ${mapped.inBounds ? 'green' : 'red'}`;

    dom.hudPlayerSummary.textContent =
      `X:${pos.position.x.toFixed(1)} Y:${pos.position.y.toFixed(1)} Z:${pos.position.z.toFixed(1)} · ${displayYaw.toFixed(1)}° ${displayCardinal}`;

    // Dynamic Heading-Up GPS rotation: rotate entire map so displayYaw points straight UP (12 o'clock)
    if (state.headingUp) {
      setMapBearing(-displayYaw, true);
    }

    updateNearestExtract(mapDef);
    renderCustomPins(mapDef);

    if (allowFollow && state.followPlayer) {
      map.panTo([mapped.lat, mapped.lng], { animate: true, duration: 0.35 });
    }
  }

  function startRaidTimerFromMs(startedAtMs, durationMin) {
    const dur = (durationMin || getActiveMap()?.raidDuration || 40) * 60;
    const elapsedSec = startedAtMs ? Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000)) : 0;
    state.timerRemainingSec = Math.max(0, dur - elapsedSec);
    state.timerEndsAtMs = Date.now() + state.timerRemainingSec * 1000;
    state.timerRunning = state.timerRemainingSec > 0;
    renderRaidTimer();
  }

  function renderRaidTimer() {
    let sec = state.timerRemainingSec;
    if (state.timerRunning && state.timerEndsAtMs) {
      sec = Math.max(0, Math.ceil((state.timerEndsAtMs - Date.now()) / 1000));
      state.timerRemainingSec = sec;
      if (sec === 0) state.timerRunning = false;
    }
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    dom.raidTimerText.textContent = `${mm}:${ss}`;
    dom.raidTimerBtn.classList.toggle('running', state.timerRunning && sec >= 600);
    dom.raidTimerBtn.classList.toggle('warn', state.timerRunning && sec < 600 && sec >= 300);
    dom.raidTimerBtn.classList.toggle('critical', state.timerRunning && sec < 300);
  }

  setInterval(() => {
    if (state.timerRunning) renderRaidTimer();
  }, 1000);

  /* ========================================================================
     WATCHER UI, LOGS, CONFIG & WEBSOCKET / BROWSER MODES
     ======================================================================== */
  function populateMapDropdown() {
    dom.mapSelect.innerHTML = '';
    for (const m of state.maps) {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.name;
      if (m.id === state.activeMapId) opt.selected = true;
      dom.mapSelect.appendChild(opt);
    }
  }

  function syncBoundsInputs(mapDef) {
    dom.boundsMapName.textContent = mapDef.name.toUpperCase();
    dom.boundMinX.value = mapDef.bounds.minX;
    dom.boundMaxX.value = mapDef.bounds.maxX;
    dom.boundMinZ.value = mapDef.bounds.minZ;
    dom.boundMaxZ.value = mapDef.bounds.maxZ;
    dom.boundCoordRot.value = mapDef.coordinateRotation || 0;
    dom.boundYawOffset.value = mapDef.yawOffset || 0;
  }

  function updateWatcherUI(watcher, config) {
    if (watcher) state.watcher = watcher;
    if (config) state.config = config;
    const w = state.watcher;
    const c = state.config;

    if (c) {
      if (state.mode === 'server' && document.activeElement !== dom.watchFolderInput) {
        dom.watchFolderInput.value = c.watchFolder || '';
      }
      if (c.resolvedWatchPath) dom.watchResolvedPath.textContent = `Resolved: ${c.resolvedWatchPath}`;
      dom.autoDeleteToggle.checked = Boolean(c.autoDelete);
      dom.headerAutoDelete.checked = Boolean(c.autoDelete);
      dom.autoSwitchMapToggle.checked = c.autoSwitchMap !== false;
      dom.autoClearTrailToggle.checked = c.autoClearTrail !== false;
      if (state.mode === 'server' && document.activeElement !== dom.logsFolderInput) {
        dom.logsFolderInput.value = c.logsFolder || '';
      }
      if (c.resolvedLogsPath) {
        dom.logsResolvedPath.textContent = `Resolved: ${c.resolvedLogsPath}`;
      }
    }

    if (w) {
      dom.watcherCounts.textContent = `${w.processedCount || 0} OK · ${w.ignoredCount || 0} IGN · ${w.deletedCount || 0} DEL`;
      if (w.active) {
        dom.watcherStatus.className = 'status-dot-pill ok';
        dom.watcherStatus.innerHTML = '<span class="pulse-dot"></span><span>WATCHING</span>';
        dom.watchErrorBanner.classList.add('hidden');
        dom.browserConnectBanner.classList.add('hidden');
        if (state.mode === 'browser') {
          dom.browserFolderStatus.textContent = `Active: ${w.watchPath}${w.canDelete ? '' : ' (read-only)'}`;
        }
      } else if (state.mode === 'browser') {
        dom.watcherStatus.className = 'status-dot-pill warn';
        dom.watcherStatus.innerHTML = '<span class="pulse-dot"></span><span>PICK FOLDER</span>';
        dom.browserConnectBanner.classList.remove('hidden');
      } else {
        dom.watcherStatus.className = 'status-dot-pill err';
        dom.watcherStatus.innerHTML = '<span class="pulse-dot"></span><span>OFFLINE</span>';
        if (w.error) {
          dom.watchErrorText.textContent = w.error;
          dom.watchErrorBanner.classList.remove('hidden');
        }
      }
    }
  }

  function updateLogWatcherUI(logStatus) {
    if (logStatus) state.logWatcher = logStatus;
    const lw = state.logWatcher;
    if (!lw) return;

    const badgeText = lw.active ? 'ACTIVE' : lw.error ? 'ERROR' : 'OFF';
    const badgeClass = `pill-badge ${lw.active ? 'green' : lw.error ? 'red' : 'muted'}`;
    dom.logsStatusBadge.textContent = badgeText;
    dom.logsStatusBadge.className = badgeClass;
    dom.browserLogsBadge.textContent = badgeText;
    dom.browserLogsBadge.className = badgeClass;

    if (state.mode === 'server') {
      if (lw.error) {
        dom.logsErrorText.textContent = lw.error;
        dom.logsErrorBanner.classList.remove('hidden');
      } else {
        dom.logsErrorBanner.classList.add('hidden');
      }
      if (lw.active && lw.activeFile) {
        dom.logsResolvedPath.textContent = `Active: ${lw.activeFile}`;
      }
    } else if (state.mode === 'browser' && lw.active) {
      dom.browserLogsStatus.textContent = `Active: ${lw.activeFile || lw.logsDir}`;
    }

    if (!lw.active) {
      dom.raidStatus.classList.add('hidden');
      return;
    }

    const rs = lw.raidState || { phase: 'menu' };
    if (rs.sessionMode) {
      dom.sessionModeTag.textContent = rs.sessionMode.toUpperCase();
    }

    const matchedMap = state.maps.find((m) => m.id === rs.mapId);
    const mapName = matchedMap ? matchedMap.name.toUpperCase() : (rs.mapId || '').toUpperCase();

    dom.raidStatus.classList.remove('hidden');
    if (rs.phase === 'in_raid') {
      dom.raidStatus.className = 'status-dot-pill ok';
      dom.raidStatus.innerHTML = `<span class="pulse-dot"></span><span>IN RAID${mapName ? ` · ${escapeHtml(mapName)}` : ''}</span>`;
      if (rs.startedAtMs && !state.timerRunning) {
        startRaidTimerFromMs(rs.startedAtMs, matchedMap?.raidDuration);
      }
    } else if (rs.phase === 'loading') {
      dom.raidStatus.className = 'status-dot-pill sky';
      dom.raidStatus.innerHTML = `<span class="pulse-dot"></span><span>LOADING${mapName ? ` · ${escapeHtml(mapName)}` : ''}</span>`;
    } else {
      dom.raidStatus.className = 'status-dot-pill muted-pill';
      dom.raidStatus.innerHTML = '<span class="pulse-dot"></span><span>MENU</span>';
    }
  }

  function renderEventLog() {
    dom.eventLog.innerHTML = '';
    if (!state.events.length) {
      dom.eventLog.innerHTML = '<li class="event-empty">Waiting for new .png screenshots…</li>';
      return;
    }
    for (const ev of state.events.slice(0, 35)) {
      const li = document.createElement('li');
      const kind = ev.type === 'ignored' ? 'ignored' : ev.type === 'raid' ? 'raid' : '';
      li.className = `event-item ${kind}`;
      const badge =
        ev.type === 'ignored'
          ? '<span class="tag-ign">IGNORED</span>'
          : ev.type === 'raid'
            ? '<span class="tag-raid">RAID</span>'
            : ev.deleted
              ? '<span class="tag-del">DELETED</span>'
              : '';
      li.innerHTML = `
        <div class="event-item-top">
          <span class="event-file" title="${escapeHtml(ev.filename)}">${escapeHtml(ev.filename)}</span>
          ${badge}
        </div>
        <div class="event-summary">${escapeHtml(ev.summary)}</div>
      `;
      dom.eventLog.appendChild(li);
    }
  }

  function setWsPill(mode, label) {
    dom.wsStatus.className = `status-dot-pill ${mode}`;
    dom.wsStatus.innerHTML = `<span class="pulse-dot"></span><span>${label}</span>`;
  }

  function mergeBrowserOverrides(baseMaps, overrides) {
    return baseMaps.map((m) => {
      const ov = overrides && overrides[m.id];
      if (!ov) return { ...m, bounds: { ...m.bounds } };
      return {
        ...m,
        bounds: {
          minX: Number.isFinite(ov.minX) ? ov.minX : m.bounds.minX,
          maxX: Number.isFinite(ov.maxX) ? ov.maxX : m.bounds.maxX,
          minZ: Number.isFinite(ov.minZ) ? ov.minZ : m.bounds.minZ,
          maxZ: Number.isFinite(ov.maxZ) ? ov.maxZ : m.bounds.maxZ
        },
        coordinateRotation: Number.isFinite(ov.coordinateRotation)
          ? ov.coordinateRotation
          : m.coordinateRotation || 0,
        yawOffset: Number.isFinite(ov.yawOffset) ? ov.yawOffset : m.yawOffset || 0
      };
    });
  }

  async function updateConfig(partial) {
    if (state.mode === 'browser') {
      saveLocalPrefs(partial);
      const prefs = loadLocalPrefs();
      if (typeof partial.autoDelete === 'boolean' && state.browserWatcher) {
        state.browserWatcher.setAutoDelete(partial.autoDelete);
      }
      updateWatcherUI(state.browserWatcher?.getStatus() || null, prefs);
      return;
    }
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(partial)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    applyPayload(await res.json(), false);
  }

  async function saveBounds(reset = false) {
    const mapDef = getActiveMap();
    if (!mapDef) return;
    if (state.mode === 'browser') {
      const prefs = loadLocalPrefs();
      prefs.mapOverrides = prefs.mapOverrides || {};
      if (reset) {
        delete prefs.mapOverrides[mapDef.id];
      } else {
        const minX = Number(dom.boundMinX.value);
        const maxX = Number(dom.boundMaxX.value);
        const minZ = Number(dom.boundMinZ.value);
        const maxZ = Number(dom.boundMaxZ.value);
        const coordinateRotation = Number(dom.boundCoordRot.value) || 0;
        const yawOffset = Number(dom.boundYawOffset.value) || 0;
        if (![minX, maxX, minZ, maxZ].every(Number.isFinite) || minX === maxX || minZ === maxZ) return;
        prefs.mapOverrides[mapDef.id] = { minX, maxX, minZ, maxZ, coordinateRotation, yawOffset };
      }
      saveLocalPrefs(prefs);
      state.maps = mergeBrowserOverrides(state.baseMaps, prefs.mapOverrides);
      await renderMapAsset(false);
      return;
    }

    const body = reset
      ? { reset: true }
      : {
          minX: Number(dom.boundMinX.value),
          maxX: Number(dom.boundMaxX.value),
          minZ: Number(dom.boundMinZ.value),
          maxZ: Number(dom.boundMaxZ.value),
          coordinateRotation: Number(dom.boundCoordRot.value) || 0,
          yawOffset: Number(dom.boundYawOffset.value) || 0
        };
    const res = await fetch(`/api/maps/${encodeURIComponent(mapDef.id)}/bounds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) return;
    const result = await res.json();
    state.maps = result.maps;
    await renderMapAsset(false);
  }

  function applyPayload(payload, fitMap = false) {
    const prevMapId = state.activeMapId;
    if (payload.maps) state.maps = payload.maps;
    if (payload.config && payload.config.activeMap) state.activeMapId = payload.config.activeMap;
    populateMapDropdown();
    updateWatcherUI(payload.watcher, payload.config);
    if (payload.logWatcher) updateLogWatcherUI(payload.logWatcher);
    if (payload.trail) state.trail = payload.trail;
    if (payload.lastPosition) state.lastPosition = payload.lastPosition;
    if (payload.recentEvents) {
      state.events = payload.recentEvents;
      renderEventLog();
    }
    if (fitMap || prevMapId !== state.activeMapId || !baseLayer) {
      renderMapAsset(fitMap || prevMapId !== state.activeMapId);
    } else {
      redrawTrail();
      redrawPlayer(false);
    }
  }

  function connectWebSocket() {
    if (state.reconnectTimer) {
      clearTimeout(state.reconnectTimer);
      state.reconnectTimer = null;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}`);
    state.ws = ws;
    setWsPill('warn', 'SYNC');

    ws.addEventListener('open', () => setWsPill('ok', 'LIVE'));
    ws.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch (_) {
        return;
      }
      if (msg.type === 'init') {
        applyPayload(msg.data, true);
      } else if (msg.type === 'position') {
        state.lastPosition = msg.data;
        state.trail.push({
          x: msg.data.position.x,
          y: msg.data.position.y,
          z: msg.data.position.z,
          yaw: msg.data.yaw,
          timestamp: msg.data.timestamp,
          filename: msg.data.filename
        });
        if (msg.event) {
          state.events.unshift(msg.event);
          renderEventLog();
        }
        redrawTrail();
        redrawPlayer(true);
      } else if (msg.type === 'ignored') {
        if (msg.event) {
          state.events.unshift(msg.event);
          renderEventLog();
        }
      } else if (msg.type === 'watcher_status') {
        updateWatcherUI(msg.data, null);
      } else if (msg.type === 'log_watcher_status') {
        updateLogWatcherUI(msg.data);
      } else if (msg.type === 'raid_event') {
        if (msg.logWatcher) updateLogWatcherUI(msg.logWatcher);
        if (msg.clearedTrail) {
          state.trail = [];
          redrawTrail();
        }
        if (msg.switchedMap && msg.switchedMap !== state.activeMapId) {
          state.activeMapId = msg.switchedMap;
          populateMapDropdown();
          renderMapAsset(true);
        }
        if (msg.data?.type === 'raid_started') {
          startRaidTimerFromMs(Date.now(), getActiveMap()?.raidDuration);
        } else if (msg.data?.type === 'raid_ended') {
          state.timerRunning = false;
          renderRaidTimer();
        }
        if (msg.event) {
          state.events.unshift(msg.event);
          renderEventLog();
        }
      } else if (msg.type === 'config_updated') {
        applyPayload(msg.data, false);
      } else if (msg.type === 'maps_updated') {
        state.maps = msg.data;
        renderMapAsset(false);
      } else if (msg.type === 'trail_cleared') {
        state.trail = [];
        redrawTrail();
      }
    });

    ws.addEventListener('close', () => {
      setWsPill('err', 'OFFLINE');
      state.reconnectTimer = setTimeout(connectWebSocket, 1500);
    });
    ws.addEventListener('error', () => ws.close());
  }

  function pushLocalPosition(entry) {
    state.lastPosition = entry;
    state.trail.push({
      x: entry.position.x,
      y: entry.position.y,
      z: entry.position.z,
      yaw: entry.yaw,
      timestamp: entry.timestamp,
      filename: entry.filename
    });
    if (state.trail.length > 250) state.trail.shift();
    state.events.unshift({
      type: 'position',
      filename: entry.filename,
      summary: `${entry.seeded ? 'Loaded latest · ' : ''}X:${entry.position.x.toFixed(1)} Y:${entry.position.y.toFixed(1)} Z:${entry.position.z.toFixed(1)} | ${entry.yaw.toFixed(1)}°`,
      deleted: Boolean(entry.deleted),
      timestamp: entry.parsedAt
    });
    renderEventLog();
    redrawTrail();
    redrawPlayer(!entry.seeded);
  }

  async function initBrowserDirectMode() {
    state.mode = 'browser';
    dom.modeSubtitle.textContent = 'BROWSER DIRECT · PVE HUD';
    dom.serverWatcherControls.classList.add('hidden');
    dom.browserWatcherControls.classList.remove('hidden');
    dom.serverLogsControls.classList.add('hidden');
    dom.browserLogsControls.classList.remove('hidden');
    setWsPill('ok', 'LOCAL');

    const prefs = loadLocalPrefs();
    const res = await fetch('data/tarkov-maps.json');
    state.baseMaps = await res.json();
    state.maps = mergeBrowserOverrides(state.baseMaps, prefs.mapOverrides);
    state.activeMapId = prefs.activeMap || 'shoreline';
    populateMapDropdown();
    await renderMapAsset(true);

    const supported = window.BrowserFolderWatcher && window.BrowserFolderWatcher.isSupported();
    if (!supported) {
      dom.browserUnsupportedBox.classList.remove('hidden');
      dom.btnPickFolder.disabled = true;
      dom.btnBannerPick.disabled = true;
      dom.btnPickLogs.disabled = true;
      dom.connectBannerSub.textContent = 'Local folder access requires Chrome, Edge, or Brave.';
    }

    const bw = new window.BrowserFolderWatcher({
      onPosition: (entry) => pushLocalPosition(entry),
      onIgnored: (info) => {
        state.events.unshift({ type: 'ignored', filename: info.filename, summary: info.reason, timestamp: info.timestamp });
        renderEventLog();
      },
      onStatus: (status) => updateWatcherUI(status, null)
    });
    bw.setAutoDelete(Boolean(prefs.autoDelete));
    state.browserWatcher = bw;

    const blw = new window.BrowserLogWatcher({
      onRaidEvent: async (ev) => {
        const p = loadLocalPrefs();
        if (ev.type === 'map_loading' && ev.mapId) {
          const matched = state.maps.find((m) => m.id === ev.mapId);
          if (matched && p.autoSwitchMap !== false && state.activeMapId !== ev.mapId) {
            state.activeMapId = ev.mapId;
            saveLocalPrefs({ activeMap: ev.mapId });
            populateMapDropdown();
            await renderMapAsset(true);
          }
          if (ev.isNewRaid && p.autoClearTrail !== false && state.trail.length) {
            state.trail = [];
            redrawTrail();
          }
          state.events.unshift({ type: 'raid', filename: `LOG // Loading ${matched?.name || ev.mapId}`, summary: 'Auto-switched map', timestamp: new Date().toISOString() });
          renderEventLog();
        } else if (ev.type === 'raid_started') {
          startRaidTimerFromMs(Date.now(), getActiveMap()?.raidDuration);
          state.events.unshift({ type: 'raid', filename: 'LOG // Raid Started', summary: 'Raid timer started', timestamp: new Date().toISOString() });
          renderEventLog();
        } else if (ev.type === 'raid_ended') {
          state.timerRunning = false;
          renderRaidTimer();
        }
      },
      onStatus: (status) => updateLogWatcherUI(status)
    });
    state.browserLogWatcher = blw;

    const saved = supported ? await bw.initSavedHandle() : null;
    if (saved) {
      dom.btnReconnectFolder.classList.remove('hidden');
      dom.btnBannerReconnect.classList.remove('hidden');
      dom.btnBannerReconnect.textContent = `Reconnect "${saved.name}"`;
    }
    const savedLogs = supported ? await blw.initSavedHandle() : null;
    if (savedLogs) dom.btnReconnectLogs.classList.remove('hidden');

    updateWatcherUI(bw.getStatus(), prefs);
    updateLogWatcherUI(blw.getStatus());
  }

  function applyTheme(theme) {
    state.theme = theme || 'topo';
    document.documentElement.setAttribute('data-theme', state.theme);
    dom.themeSelect.value = state.theme;
    saveLocalPrefs({ theme: state.theme });
  }

  function syncLayerChips() {
    dom.filterPmc.classList.toggle('active', state.showExtracts && state.extractFactions.pmc);
    dom.filterScav.classList.toggle('active', state.showExtracts && state.extractFactions.scav);
    dom.filterShared.classList.toggle('active', state.showExtracts && state.extractFactions.shared);
    dom.filterTransits.classList.toggle('active', state.showTransits);
    dom.filterBosses.classList.toggle('active', state.showBosses);
    dom.filterHazards.classList.toggle('active', state.showHazards);
    dom.filterSwitches.classList.toggle('active', state.showSwitches);
    dom.filterLocks.classList.toggle('active', state.showLocks);
    dom.filterLabels.classList.toggle('active', state.showLabels);
    dom.btnDropPin.classList.toggle('active', state.pinMode);
    dom.mapViewportClip.classList.toggle('pin-cursor', state.pinMode);
    renderAllOverlays(getActiveMap());
  }

  async function boot() {
    const prefs = loadLocalPrefs();
    state.theme = prefs.theme || 'topo';
    state.mapStyle = prefs.mapStyle || 'satellite';
    state.headingUp = prefs.headingUp !== false;
    state.customPins = prefs.customPins || {};
    applyTheme(state.theme);
    dom.headingUpToggle.checked = state.headingUp;

    const forceBrowser = new URLSearchParams(window.location.search).get('mode') === 'browser';
    if (!forceBrowser) {
      try {
        const res = await fetch('/api/state', { cache: 'no-store' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          state.mode = 'server';
          dom.modeSubtitle.textContent = 'LOCAL SERVER · PVE HUD';
          dom.serverWatcherControls.classList.remove('hidden');
          dom.browserWatcherControls.classList.add('hidden');
          dom.serverLogsControls.classList.remove('hidden');
          dom.browserLogsControls.classList.add('hidden');
          dom.browserConnectBanner.classList.add('hidden');
          connectWebSocket();
          return;
        }
      } catch (_) {
        // Fall through to static browser direct mode
      }
    }
    await initBrowserDirectMode();
  }

  /* ========================================================================
     UI EVENT BINDINGS
     ======================================================================== */
  dom.themeSelect.addEventListener('change', () => applyTheme(dom.themeSelect.value));

  dom.btnStyleSat.addEventListener('click', () => {
    state.mapStyle = 'satellite';
    saveLocalPrefs({ mapStyle: 'satellite' });
    renderMapAsset(false);
  });

  dom.btnStyleVec.addEventListener('click', () => {
    state.mapStyle = 'vector';
    saveLocalPrefs({ mapStyle: 'vector' });
    renderMapAsset(false);
  });

  dom.headingUpToggle.addEventListener('change', () => {
    state.headingUp = dom.headingUpToggle.checked;
    saveLocalPrefs({ headingUp: state.headingUp });
    if (state.headingUp && state.lastPosition) {
      const yaw = computeDisplayYaw(state.lastPosition.yaw, getActiveMap());
      setMapBearing(-yaw, true);
    } else if (!state.headingUp) {
      setMapBearing(state.manualBearing, true);
    }
  });

  dom.compassRoseBtn.addEventListener('click', () => {
    if (state.headingUp) {
      state.headingUp = false;
      state.manualBearing = 0;
      dom.headingUpToggle.checked = false;
      saveLocalPrefs({ headingUp: false });
      setMapBearing(0, true);
    } else {
      state.headingUp = true;
      dom.headingUpToggle.checked = true;
      saveLocalPrefs({ headingUp: true });
      if (state.lastPosition) {
        const yaw = computeDisplayYaw(state.lastPosition.yaw, getActiveMap());
        setMapBearing(-yaw, true);
      }
    }
  });

  dom.btnRotCcw.addEventListener('click', () => {
    state.headingUp = false;
    dom.headingUpToggle.checked = false;
    state.manualBearing = state.currentBearing - 90;
    setMapBearing(state.manualBearing, true);
  });

  dom.btnRotCw.addEventListener('click', () => {
    state.headingUp = false;
    dom.headingUpToggle.checked = false;
    state.manualBearing = state.currentBearing + 90;
    setMapBearing(state.manualBearing, true);
  });

  dom.btnRotNorth.addEventListener('click', () => {
    state.headingUp = false;
    dom.headingUpToggle.checked = false;
    state.manualBearing = 0;
    setMapBearing(0, true);
  });

  // Raid Timer controls (left-click: start/pause, right-click: reset)
  dom.raidTimerBtn.addEventListener('click', () => {
    if (state.timerRunning) {
      state.timerRunning = false;
      state.timerEndsAtMs = null;
    } else {
      if (state.timerRemainingSec <= 0) {
        state.timerRemainingSec = (getActiveMap()?.raidDuration || 40) * 60;
      }
      state.timerEndsAtMs = Date.now() + state.timerRemainingSec * 1000;
      state.timerRunning = true;
    }
    renderRaidTimer();
  });

  dom.raidTimerBtn.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    state.timerRunning = false;
    state.timerEndsAtMs = null;
    state.timerRemainingSec = (getActiveMap()?.raidDuration || 40) * 60;
    renderRaidTimer();
  });

  dom.btnNearestGuide.addEventListener('click', () => {
    state.showNearestGuide = !state.showNearestGuide;
    updateNearestExtract(getActiveMap());
  });

  dom.mapSelect.addEventListener('change', async () => {
    state.activeMapId = dom.mapSelect.value;
    await renderMapAsset(true);
    try {
      await updateConfig({ activeMap: state.activeMapId });
    } catch (_) {
      // ignore
    }
  });

  dom.btnCenter.addEventListener('click', () => {
    const mapDef = getActiveMap();
    if (!map || !mapDef || !state.lastPosition) return;
    const p = worldToLeaflet(state.lastPosition.position.x, state.lastPosition.position.z, mapDef);
    map.setView([p.lat, p.lng], Math.max(map.getZoom(), usesTarkovCRS(mapDef) ? 3 : 0.5), { animate: true });
  });

  dom.btnFit.addEventListener('click', () => fitCurrentMap(getActiveMap()));

  dom.btnClearTrail.addEventListener('click', async () => {
    state.trail = [];
    redrawTrail();
    if (state.mode === 'server') await fetch('/api/trail/clear', { method: 'POST' });
  });

  dom.followToggle.addEventListener('change', () => {
    state.followPlayer = dom.followToggle.checked;
  });

  async function handleAutoDeleteChange(checked) {
    dom.autoDeleteToggle.checked = checked;
    dom.headerAutoDelete.checked = checked;
    await updateConfig({ autoDelete: checked });
  }
  dom.autoDeleteToggle.addEventListener('change', () => handleAutoDeleteChange(dom.autoDeleteToggle.checked));
  dom.headerAutoDelete.addEventListener('change', () => handleAutoDeleteChange(dom.headerAutoDelete.checked));

  // Layer chips
  [
    ['pmc', dom.filterPmc],
    ['scav', dom.filterScav],
    ['shared', dom.filterShared]
  ].forEach(([faction, btn]) => {
    btn.addEventListener('click', () => {
      state.extractFactions[faction] = !state.extractFactions[faction];
      syncLayerChips();
    });
  });

  dom.filterTransits.addEventListener('click', () => { state.showTransits = !state.showTransits; syncLayerChips(); });
  dom.filterBosses.addEventListener('click', () => { state.showBosses = !state.showBosses; syncLayerChips(); });
  dom.filterHazards.addEventListener('click', () => { state.showHazards = !state.showHazards; syncLayerChips(); });
  dom.filterSwitches.addEventListener('click', () => { state.showSwitches = !state.showSwitches; syncLayerChips(); });
  dom.filterLocks.addEventListener('click', () => { state.showLocks = !state.showLocks; syncLayerChips(); });
  dom.filterLabels.addEventListener('click', () => { state.showLabels = !state.showLabels; syncLayerChips(); });
  dom.btnDropPin.addEventListener('click', () => { state.pinMode = !state.pinMode; syncLayerChips(); });

  dom.pinTypeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.pinKind = btn.dataset.pinKind;
      dom.pinTypeButtons.forEach((b) => b.classList.toggle('active-pin-type', b === btn));
    });
  });

  dom.btnClearPins.addEventListener('click', () => {
    const m = getActiveMap();
    if (!m) return;
    state.customPins[m.id] = [];
    saveLocalPrefs({ customPins: state.customPins });
    renderCustomPins(m);
  });

  // Tabs & Drawer
  dom.tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      dom.tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
      dom.tabPanes.forEach((p) => p.classList.toggle('active', p.dataset.pane === target));
    });
  });

  dom.btnToggleDrawer.addEventListener('click', () => {
    state.drawerOpen = !state.drawerOpen;
    dom.hudDrawer.classList.toggle('collapsed', !state.drawerOpen);
    dom.btnToggleDrawer.classList.toggle('active-btn', !state.drawerOpen);
  });

  // Modal
  dom.btnOpenInfo.addEventListener('click', () => dom.infoModal.classList.remove('hidden'));
  dom.btnCloseInfo.addEventListener('click', () => dom.infoModal.classList.add('hidden'));
  dom.infoModal.addEventListener('click', (e) => { if (e.target === dom.infoModal) dom.infoModal.classList.add('hidden'); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') dom.infoModal.classList.add('hidden'); });

  // Folder pickers & server settings
  const handlePickFolder = async () => {
    try { if (state.browserWatcher) await state.browserWatcher.pickFolder(); }
    catch (err) { dom.browserFolderStatus.textContent = err.message; }
  };
  const handleReconnectFolder = async () => {
    try { if (state.browserWatcher) await state.browserWatcher.reconnectSavedFolder(); }
    catch (err) { dom.browserFolderStatus.textContent = err.message; }
  };
  dom.btnPickFolder.addEventListener('click', handlePickFolder);
  dom.btnBannerPick.addEventListener('click', handlePickFolder);
  dom.btnReconnectFolder.addEventListener('click', handleReconnectFolder);
  dom.btnBannerReconnect.addEventListener('click', handleReconnectFolder);

  dom.btnPickLogs.addEventListener('click', async () => {
    try { if (state.browserLogWatcher) await state.browserLogWatcher.pickFolder(); }
    catch (err) { dom.browserLogsStatus.textContent = err.message; }
  });
  dom.btnReconnectLogs.addEventListener('click', async () => {
    try { if (state.browserLogWatcher) await state.browserLogWatcher.reconnectSavedFolder(); }
    catch (err) { dom.browserLogsStatus.textContent = err.message; }
  });

  dom.btnApplyFolder.addEventListener('click', () => {
    const f = dom.watchFolderInput.value.trim();
    if (f) updateConfig({ watchFolder: f });
  });
  dom.watchFolderInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') dom.btnApplyFolder.click(); });
  dom.btnPresetTest.addEventListener('click', () => {
    const t = state.config?.presets?.testFolder || './test-screenshots';
    dom.watchFolderInput.value = t;
    updateConfig({ watchFolder: t, createIfMissing: true });
  });
  dom.btnPresetTarkov.addEventListener('click', () => {
    const t = state.config?.presets?.tarkovDefault || 'Documents\\Escape from Tarkov\\Screenshots';
    dom.watchFolderInput.value = t;
    updateConfig({ watchFolder: t });
  });
  dom.btnCreateFolder.addEventListener('click', () => {
    const f = dom.watchFolderInput.value.trim();
    if (f) updateConfig({ watchFolder: f, createIfMissing: true });
  });

  dom.btnApplyLogs.addEventListener('click', () => updateConfig({ logsFolder: dom.logsFolderInput.value.trim() }));
  dom.logsFolderInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') dom.btnApplyLogs.click(); });
  dom.btnPresetLogs.addEventListener('click', () => {
    const detected = state.config?.presets?.tarkovLogsDefault || '';
    if (!detected) {
      dom.logsErrorText.textContent = 'Could not auto-detect Tarkov Logs folder.';
      dom.logsErrorBanner.classList.remove('hidden');
      return;
    }
    dom.logsFolderInput.value = detected;
    updateConfig({ logsFolder: detected });
  });

  dom.autoSwitchMapToggle.addEventListener('change', () => updateConfig({ autoSwitchMap: dom.autoSwitchMapToggle.checked }));
  dom.autoClearTrailToggle.addEventListener('change', () => updateConfig({ autoClearTrail: dom.autoClearTrailToggle.checked }));

  dom.btnSaveBounds.addEventListener('click', () => saveBounds(false));
  dom.btnResetBounds.addEventListener('click', () => saveBounds(true));

  dom.mapBrightness.addEventListener('input', () => {
    state.brightness = Number(dom.mapBrightness.value) || 100;
    dom.brightnessValue.textContent = `${state.brightness}%`;
    document.documentElement.style.setProperty('--map-bright', `${state.brightness}%`);
  });

  boot();
})();
