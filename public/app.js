(() => {
  const STORAGE_KEY = 'eft-radar-local-prefs-v1';

  const state = {
    mode: 'detecting', // 'server' | 'browser'
    maps: [],
    baseMaps: [],
    activeMapId: 'customs',
    activeFloor: null,
    showLabels: true,
    showExtracts: true,
    showTransits: true,
    extractFactions: {
      pmc: true,
      scav: true,
      shared: true
    },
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
    svgRoot: null
  };

  const dom = {
    modeSubtitle: document.getElementById('mode-subtitle'),
    mapSelect: document.getElementById('map-select'),
    btnCenter: document.getElementById('btn-center'),
    btnFit: document.getElementById('btn-fit'),
    btnClearTrail: document.getElementById('btn-clear-trail'),
    labelsToggle: document.getElementById('labels-toggle'),
    extractsToggle: document.getElementById('extracts-toggle'),
    transitsToggle: document.getElementById('transits-toggle'),
    filterPmc: document.getElementById('filter-pmc'),
    filterScav: document.getElementById('filter-scav'),
    filterShared: document.getElementById('filter-shared'),
    filterTransits: document.getElementById('filter-transits'),
    followToggle: document.getElementById('follow-toggle'),
    headerAutoDelete: document.getElementById('header-autodelete-toggle'),
    autoDeleteToggle: document.getElementById('auto-delete-toggle'),
    btnOpenInfo: document.getElementById('btn-open-info'),
    btnCloseInfo: document.getElementById('btn-close-info'),
    infoModal: document.getElementById('info-modal'),
    btnToggleDrawer: document.getElementById('btn-toggle-drawer'),
    hudDrawer: document.getElementById('hud-drawer'),
    raidStatus: document.getElementById('raid-status'),
    wsStatus: document.getElementById('ws-status'),
    watcherStatus: document.getElementById('watcher-status'),
    watcherCounts: document.getElementById('watcher-counts'),
    floorBar: document.getElementById('floor-bar'),
    floorButtons: document.getElementById('floor-buttons'),
    cursorCoords: document.getElementById('cursor-coords'),
    hudPlayerSummary: document.getElementById('hud-player-summary'),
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
    debugUv: document.getElementById('debug-uv'),
    debugFilename: document.getElementById('debug-filename'),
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

  // Initialize Leaflet Map (CRS.Simple)
  const map = L.map('map', {
    crs: L.CRS.Simple,
    minZoom: -3,
    maxZoom: 4,
    zoomSnap: 0.25,
    zoomDelta: 0.5,
    attributionControl: false
  });

  let mapOverlay = null;
  let playerMarker = null;
  const labelsLayer = L.layerGroup().addTo(map);
  const extractsLayer = L.layerGroup().addTo(map);
  const transitsLayer = L.layerGroup().addTo(map);
  const trailPolyline = L.polyline([], {
    color: '#f59e0b',
    weight: 2.5,
    opacity: 0.85,
    dashArray: '6 5'
  }).addTo(map);
  const trailNodesLayer = L.layerGroup().addTo(map);

  function loadLocalPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {
      // ignore
    }
    return {
      activeMap: 'customs',
      autoDelete: false,
      autoSwitchMap: true,
      autoClearTrail: true,
      mapOverrides: {}
    };
  }

  function saveLocalPrefs(prefs) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (_) {
      // ignore
    }
  }

  function getActiveMap() {
    return state.maps.find((m) => m.id === state.activeMapId) || state.maps[0] || null;
  }

  function rotatePoint(x, z, rotationDeg) {
    const rot = Number(rotationDeg) || 0;
    if (!rot) return { rx: x, ry: z };
    const rad = (rot * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    return {
      rx: x * cos - z * sin,
      ry: x * sin + z * cos
    };
  }

  function getRotatedBoundsBox(mapDef) {
    const { minX, maxX, minZ, maxZ } = mapDef.bounds;
    const rot = Number(mapDef.coordinateRotation) || 0;
    const corners = [
      rotatePoint(minX, minZ, rot),
      rotatePoint(minX, maxZ, rot),
      rotatePoint(maxX, minZ, rot),
      rotatePoint(maxX, maxZ, rot)
    ];
    return {
      rMinX: Math.min(...corners.map((c) => c.rx)),
      rMaxX: Math.max(...corners.map((c) => c.rx)),
      rMinY: Math.min(...corners.map((c) => c.ry)),
      rMaxY: Math.max(...corners.map((c) => c.ry))
    };
  }

  function worldToLeaflet(x, z, mapDef) {
    const rot = Number(mapDef.coordinateRotation) || 0;
    const { rx, ry } = rotatePoint(x, z, rot);
    const box = getRotatedBoundsBox(mapDef);
    const spanX = box.rMaxX - box.rMinX || 1;
    const spanY = box.rMaxY - box.rMinY || 1;
    const u = (rx - box.rMinX) / spanX;
    const v = (ry - box.rMinY) / spanY;
    const lng = u * mapDef.width;
    const lat = v * mapDef.height;
    const inBounds = u >= 0 && u <= 1 && v >= 0 && v <= 1;
    return { lat, lng, u, v, inBounds };
  }

  function leafletToWorld(lat, lng, mapDef) {
    const rot = Number(mapDef.coordinateRotation) || 0;
    const box = getRotatedBoundsBox(mapDef);
    const u = lng / (mapDef.width || 1);
    const v = lat / (mapDef.height || 1);
    const rx = box.rMinX + u * (box.rMaxX - box.rMinX);
    const ry = box.rMinY + v * (box.rMaxY - box.rMinY);
    const inv = rotatePoint(rx, ry, -rot);
    return { x: inv.rx, z: inv.ry };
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

  function createPlayerIcon(displayYaw) {
    const html = `
      <div class="player-marker-root">
        <div class="player-pulse"></div>
        <div class="player-rotator" style="transform: rotate(${displayYaw}deg)">
          <svg viewBox="0 0 84 84" width="84" height="84" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="fovBeam" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.02" />
                <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.48" />
              </linearGradient>
            </defs>
            <path d="M42 42 L16 6 A42 42 0 0 1 68 6 Z" fill="url(#fovBeam)" />
            <circle cx="42" cy="42" r="11" fill="#070a0f" fill-opacity="0.88" stroke="#f59e0b" stroke-width="2.2" />
            <polygon points="42,17 54,51 42,44 30,51" fill="#f59e0b" stroke="#070a0f" stroke-width="2" stroke-linejoin="round" />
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

  function applyMapBrightness() {
    if (!mapOverlay) return;
    const el = mapOverlay.getElement();
    if (el) el.style.filter = `brightness(${state.brightness}%)`;
  }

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

  function renderMapLabels(mapDef) {
    labelsLayer.clearLayers();
    if (!state.showLabels || !mapDef || !Array.isArray(mapDef.labels)) return;

    for (const lbl of mapDef.labels) {
      const mapped = worldToLeaflet(lbl.x, lbl.z, mapDef);
      const fontSize = Math.max(9.5, Math.min(13, Math.round((lbl.size || 70) / 7)));
      const icon = L.divIcon({
        className: 'map-poi-label',
        html: `<span class="map-poi-text" style="font-size:${fontSize}px">${escapeHtml(lbl.text)}</span>`,
        iconSize: [0, 0]
      });
      L.marker([mapped.lat, mapped.lng], {
        icon,
        interactive: false,
        keyboard: false,
        zIndexOffset: 200
      }).addTo(labelsLayer);
    }
  }

  function formatDistanceFromPlayer(x, z) {
    if (!state.lastPosition) return '';
    const dx = x - state.lastPosition.position.x;
    const dz = z - state.lastPosition.position.z;
    const dist = Math.hypot(dx, dz);
    return ` · ${Math.round(dist)}m away`;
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

        const mapped = worldToLeaflet(ex.x, ex.z, mapDef);
        const icon = L.divIcon({
          className: 'map-extract-marker',
          html: `<span class="extract-pill ${faction}"><span class="pin-dot"></span>${escapeHtml(ex.name)}</span>`,
          iconSize: [0, 0]
        });

        const marker = L.marker([mapped.lat, mapped.lng], {
          icon,
          zIndexOffset: 450
        });
        marker.bindTooltip(
          () =>
            `<strong>${escapeHtml(ex.name)}</strong><br/>` +
            `<span style="color:#94a3b8">${factionLabels[faction]}${formatDistanceFromPlayer(ex.x, ex.z)}</span><br/>` +
            `<span class="mono" style="font-size:10px;color:#64748b">X:${ex.x} · Z:${ex.z}</span>`,
          { direction: 'top', offset: [0, -10], className: 'tactical-tip' }
        );
        marker.addTo(extractsLayer);
      }
    }

    if (state.showTransits && Array.isArray(mapDef.transits)) {
      for (const tr of mapDef.transits) {
        const mapped = worldToLeaflet(tr.x, tr.z, mapDef);
        const shortLabel = tr.toMap ? `⇄ ${tr.toMap}` : tr.name;
        const icon = L.divIcon({
          className: 'map-transit-marker',
          html: `<span class="transit-pill"><span class="pin-diamond"></span>${escapeHtml(shortLabel)}</span>`,
          iconSize: [0, 0]
        });

        const marker = L.marker([mapped.lat, mapped.lng], {
          icon,
          zIndexOffset: 500
        });
        marker.bindTooltip(
          () =>
            `<strong>${escapeHtml(tr.name)}</strong><br/>` +
            `<span style="color:#c084fc">Map Transit${formatDistanceFromPlayer(tr.x, tr.z)}</span><br/>` +
            `<span class="mono" style="font-size:10px;color:#64748b">X:${tr.x} · Z:${tr.z}</span>`,
          { direction: 'top', offset: [0, -10], className: 'tactical-tip' }
        );
        marker.addTo(transitsLayer);
      }
    }
  }

  async function renderMapAsset(fitToView = true) {
    const mapDef = getActiveMap();
    if (!mapDef) return;

    const token = ++state.renderToken;
    const bounds = [
      [0, 0],
      [mapDef.height, mapDef.width]
    ];

    state.activeFloor = mapDef.defaultLayer || null;
    state.svgRoot = null;

    if (mapOverlay) {
      map.removeLayer(mapOverlay);
      mapOverlay = null;
    }

    const imageUrl = mapDef.image.replace(/^\/+/, '');
    if (mapDef.isVectorSvg) {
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
          mapOverlay = L.svgOverlay(svgEl, bounds, { interactive: false }).addTo(map);
          applyFloorVisibility(mapDef);
        } else {
          mapOverlay = L.imageOverlay(imageUrl, bounds).addTo(map);
        }
      } catch (_) {
        if (token !== state.renderToken) return;
        mapOverlay = L.imageOverlay(imageUrl, bounds).addTo(map);
      }
    } else {
      mapOverlay = L.imageOverlay(imageUrl, bounds).addTo(map);
    }

    if (mapOverlay) {
      mapOverlay.bringToBack();
      applyMapBrightness();
    }

    map.setMaxBounds([
      [-mapDef.height * 0.45, -mapDef.width * 0.45],
      [mapDef.height * 1.45, mapDef.width * 1.45]
    ]);

    if (fitToView) {
      const rightPad = state.drawerOpen ? 390 : 32;
      map.fitBounds(bounds, {
        paddingTopLeft: [48, 86],
        paddingBottomRight: [rightPad, 64]
      });
    }

    dom.hudSource.textContent = mapDef.author
      ? `Maps: ${mapDef.author} · tarkov.dev (CC BY-NC-SA)`
      : 'Maps: tarkov.dev (CC BY-NC-SA)';
    syncBoundsInputs(mapDef);
    renderFloorButtons(mapDef);
    renderMapLabels(mapDef);
    renderExtractsAndTransits(mapDef);
    redrawTrail();
    redrawPlayer(false);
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

  function redrawTrail() {
    const mapDef = getActiveMap();
    if (!mapDef) return;

    trailNodesLayer.clearLayers();
    const latLngs = [];

    for (let i = 0; i < state.trail.length; i += 1) {
      const pt = state.trail[i];
      const mapped = worldToLeaflet(pt.x, pt.z, mapDef);
      latLngs.push([mapped.lat, mapped.lng]);

      if (i < state.trail.length - 1) {
        const dot = L.circleMarker([mapped.lat, mapped.lng], {
          radius: 3.5,
          color: '#f59e0b',
          weight: 1.5,
          fillColor: '#070a0f',
          fillOpacity: 0.95
        });
        dot.bindTooltip(
          `#${i + 1} · X:${pt.x.toFixed(1)} Z:${pt.z.toFixed(1)} · ${pt.yaw.toFixed(0)}°`,
          { direction: 'top', offset: [0, -5] }
        );
        trailNodesLayer.addLayer(dot);
      }
    }

    trailPolyline.setLatLngs(latLngs);
  }

  function redrawPlayer(allowFollow = true) {
    const mapDef = getActiveMap();
    const pos = state.lastPosition;
    if (!mapDef || !pos) return;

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
    dom.debugUv.textContent = `${mapped.u.toFixed(3)}, ${mapped.v.toFixed(3)}`;
    dom.debugFilename.textContent = pos.filename;
    dom.debugFilename.title = pos.filename;

    dom.boundsBadge.textContent = mapped.inBounds ? 'IN BOUNDS' : 'OUT OF BOUNDS';
    dom.boundsBadge.className = `pill-badge ${mapped.inBounds ? 'green' : 'red'}`;

    dom.hudPlayerSummary.textContent =
      `X:${pos.position.x.toFixed(1)} Y:${pos.position.y.toFixed(1)} Z:${pos.position.z.toFixed(1)} · ${displayYaw.toFixed(1)}° ${displayCardinal}`;

    if (allowFollow && state.followPlayer) {
      map.panTo([mapped.lat, mapped.lng], { animate: true, duration: 0.35 });
    }
  }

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

  function updateWatcherUI(watcher, config) {
    if (watcher) state.watcher = watcher;
    if (config) state.config = config;

    const w = state.watcher;
    const c = state.config;

    if (c) {
      if (state.mode === 'server' && document.activeElement !== dom.watchFolderInput) {
        dom.watchFolderInput.value = c.watchFolder || '';
      }
      if (c.resolvedWatchPath) {
        dom.watchResolvedPath.textContent = `Resolved: ${c.resolvedWatchPath}`;
      }
      dom.autoDeleteToggle.checked = Boolean(c.autoDelete);
      dom.headerAutoDelete.checked = Boolean(c.autoDelete);
      dom.autoSwitchMapToggle.checked = c.autoSwitchMap !== false;
      dom.autoClearTrailToggle.checked = c.autoClearTrail !== false;
      if (state.mode === 'server' && document.activeElement !== dom.logsFolderInput) {
        dom.logsFolderInput.value = c.logsFolder || '';
      }
      if (c.resolvedLogsPath) {
        dom.logsResolvedPath.textContent = `Resolved: ${c.resolvedLogsPath}`;
      } else if (state.mode === 'server') {
        dom.logsResolvedPath.textContent = 'Not set (click Auto-Detect or paste your Tarkov Logs folder).';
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
        if (w.error) {
          dom.browserFolderStatus.textContent = `Error: ${w.error}`;
        }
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
    } else if (state.mode === 'browser') {
      if (lw.active) {
        dom.browserLogsStatus.textContent = `Active: ${lw.activeFile || lw.logsDir}`;
      } else if (lw.error) {
        dom.browserLogsStatus.textContent = `Error: ${lw.error}`;
      }
    }

    if (!lw.active) {
      dom.raidStatus.classList.add('hidden');
      return;
    }

    const rs = lw.raidState || { phase: 'menu' };
    const matchedMap = state.maps.find((m) => m.id === rs.mapId);
    const mapName = matchedMap ? matchedMap.name.toUpperCase() : (rs.mapId || '').toUpperCase();

    dom.raidStatus.classList.remove('hidden');
    if (rs.phase === 'in_raid') {
      dom.raidStatus.className = 'status-dot-pill ok';
      dom.raidStatus.innerHTML = `<span class="pulse-dot"></span><span>IN RAID${mapName ? ` · ${escapeHtml(mapName)}` : ''}</span>`;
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

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function setWsPill(mode, label) {
    dom.wsStatus.className = `status-dot-pill ${mode}`;
    dom.wsStatus.innerHTML = `<span class="pulse-dot"></span><span>${label}</span>`;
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

    const prefix = entry.seeded ? 'Loaded latest · ' : '';
    state.events.unshift({
      type: 'position',
      filename: entry.filename,
      summary: `${prefix}X:${entry.position.x.toFixed(1)} Y:${entry.position.y.toFixed(1)} Z:${entry.position.z.toFixed(1)} | ${entry.yaw.toFixed(1)}° ${entry.cardinal}`,
      deleted: Boolean(entry.deleted),
      timestamp: entry.parsedAt
    });
    renderEventLog();
    redrawTrail();
    redrawPlayer(!entry.seeded);
  }

  function pushLocalIgnored(info) {
    state.events.unshift({
      type: 'ignored',
      filename: info.filename,
      summary: info.reason,
      timestamp: info.timestamp
    });
    renderEventLog();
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
      const prefs = loadLocalPrefs();
      if (typeof partial.activeMap === 'string') prefs.activeMap = partial.activeMap;
      if (typeof partial.autoDelete === 'boolean') {
        prefs.autoDelete = partial.autoDelete;
        if (state.browserWatcher) state.browserWatcher.setAutoDelete(partial.autoDelete);
      }
      if (typeof partial.autoSwitchMap === 'boolean') prefs.autoSwitchMap = partial.autoSwitchMap;
      if (typeof partial.autoClearTrail === 'boolean') prefs.autoClearTrail = partial.autoClearTrail;
      saveLocalPrefs(prefs);
      updateWatcherUI(state.browserWatcher?.getStatus() || null, prefs);
      return;
    }

    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(partial)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const payload = await res.json();
    applyPayload(payload, false);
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
        if (![minX, maxX, minZ, maxZ].every(Number.isFinite) || minX === maxX || minZ === maxZ) {
          alert('Bounds must be valid non-equal numbers.');
          return;
        }
        prefs.mapOverrides[mapDef.id] = { minX, maxX, minZ, maxZ, coordinateRotation, yawOffset };
      }
      saveLocalPrefs(prefs);
      state.maps = mergeBrowserOverrides(state.baseMaps, prefs.mapOverrides);
      const updated = getActiveMap();
      if (updated) {
        syncBoundsInputs(updated);
        renderMapLabels(updated);
        renderExtractsAndTransits(updated);
        redrawTrail();
        redrawPlayer(false);
      }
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

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      alert(err.error || 'Invalid bounds values.');
      return;
    }

    const result = await res.json();
    state.maps = result.maps;
    const updated = getActiveMap();
    if (updated) {
      syncBoundsInputs(updated);
      renderMapLabels(updated);
      renderExtractsAndTransits(updated);
      redrawTrail();
      redrawPlayer(false);
    }
  }

  function applyPayload(payload, fitMap = false) {
    const prevMapId = state.activeMapId;
    if (payload.maps) state.maps = payload.maps;
    if (payload.config && payload.config.activeMap) {
      state.activeMapId = payload.config.activeMap;
    }
    populateMapDropdown();
    updateWatcherUI(payload.watcher, payload.config);
    if (payload.logWatcher) updateLogWatcherUI(payload.logWatcher);

    if (payload.trail) state.trail = payload.trail;
    if (payload.lastPosition) state.lastPosition = payload.lastPosition;
    if (payload.recentEvents) {
      state.events = payload.recentEvents;
      renderEventLog();
    }

    if (fitMap || prevMapId !== state.activeMapId || !mapOverlay) {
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
    setWsPill('warn', 'SYNCING');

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
        if (msg.event) {
          state.events.unshift(msg.event);
          renderEventLog();
        }
      } else if (msg.type === 'config_updated') {
        applyPayload(msg.data, false);
      } else if (msg.type === 'maps_updated') {
        state.maps = msg.data;
        const active = getActiveMap();
        if (active) {
          syncBoundsInputs(active);
          renderMapLabels(active);
          renderExtractsAndTransits(active);
          redrawTrail();
          redrawPlayer(false);
        }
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

  async function initBrowserDirectMode() {
    state.mode = 'browser';
    dom.modeSubtitle.textContent = 'BROWSER DIRECT · 100% LOCAL';
    dom.serverWatcherControls.classList.add('hidden');
    dom.browserWatcherControls.classList.remove('hidden');
    dom.serverLogsControls.classList.add('hidden');
    dom.browserLogsControls.classList.remove('hidden');
    setWsPill('ok', 'LOCAL');

    const prefs = loadLocalPrefs();
    const res = await fetch('data/tarkov-maps.json');
    state.baseMaps = await res.json();
    state.maps = mergeBrowserOverrides(state.baseMaps, prefs.mapOverrides);
    state.activeMapId = prefs.activeMap || state.maps[0]?.id || 'customs';
    populateMapDropdown();
    await renderMapAsset(true);

    const WatcherClass = window.BrowserFolderWatcher;
    const supported = WatcherClass && WatcherClass.isSupported();

    if (!supported) {
      dom.browserUnsupportedBox.classList.remove('hidden');
      dom.btnPickFolder.disabled = true;
      dom.btnBannerPick.disabled = true;
      dom.btnPickLogs.disabled = true;
      dom.connectBannerSub.textContent =
        'Local folder access requires Chrome, Edge, or Brave (not supported in Firefox/Safari).';
    }

    const bw = new WatcherClass({
      onPosition: (entry) => pushLocalPosition(entry),
      onIgnored: (info) => pushLocalIgnored(info),
      onStatus: (status) => updateWatcherUI(status, null)
    });
    bw.setAutoDelete(Boolean(prefs.autoDelete));
    state.browserWatcher = bw;

    const LogWatcherClass = window.BrowserLogWatcher;
    const blw = new LogWatcherClass({
      onRaidEvent: (ev) => handleBrowserRaidEvent(ev),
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
    if (savedLogs) {
      dom.btnReconnectLogs.classList.remove('hidden');
    }

    updateWatcherUI(bw.getStatus(), prefs);
    updateLogWatcherUI(blw.getStatus());
  }

  async function handleBrowserRaidEvent(ev) {
    const prefs = loadLocalPrefs();
    let switchedMap = null;
    let clearedTrail = false;

    if (ev.type === 'map_loading' && ev.mapId) {
      const matchedMap = state.maps.find((m) => m.id === ev.mapId);
      if (matchedMap && prefs.autoSwitchMap !== false && state.activeMapId !== ev.mapId) {
        state.activeMapId = ev.mapId;
        prefs.activeMap = ev.mapId;
        saveLocalPrefs(prefs);
        populateMapDropdown();
        await renderMapAsset(true);
        switchedMap = ev.mapId;
      }
      if (ev.isNewRaid && prefs.autoClearTrail !== false && state.trail.length > 0) {
        state.trail = [];
        redrawTrail();
        clearedTrail = true;
      }

      const mapLabel = matchedMap ? matchedMap.name : ev.mapId;
      state.events.unshift({
        type: 'raid',
        filename: `LOG // Loading ${mapLabel}${ev.raidMode ? ` (${ev.raidMode})` : ''}`,
        summary: `${switchedMap ? 'Auto-switched map' : 'Map detected'}${clearedTrail ? ' · Cleared old trail' : ''}`,
        timestamp: new Date().toISOString()
      });
      renderEventLog();
    } else if (ev.type === 'raid_started') {
      state.events.unshift({
        type: 'raid',
        filename: 'LOG // Raid Started',
        summary: 'Deployed · Tap Screenshot key to ping position',
        timestamp: new Date().toISOString()
      });
      renderEventLog();
    } else if (ev.type === 'raid_ended') {
      state.events.unshift({
        type: 'raid',
        filename: 'LOG // Raid Ended',
        summary: 'Returned to main menu',
        timestamp: new Date().toISOString()
      });
      renderEventLog();
    }
  }

  async function boot() {
    const params = new URLSearchParams(window.location.search);
    const forceBrowser = params.get('mode') === 'browser';

    if (!forceBrowser) {
      try {
        const res = await fetch('/api/state', { cache: 'no-store' });
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          state.mode = 'server';
          dom.modeSubtitle.textContent = 'LOCAL SERVER · WS LIVE';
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

  // Modal bindings
  dom.btnOpenInfo.addEventListener('click', () => dom.infoModal.classList.remove('hidden'));
  dom.btnCloseInfo.addEventListener('click', () => dom.infoModal.classList.add('hidden'));
  dom.infoModal.addEventListener('click', (e) => {
    if (e.target === dom.infoModal) dom.infoModal.classList.add('hidden');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') dom.infoModal.classList.add('hidden');
  });

  // Browser folder picker bindings
  async function handlePickFolder() {
    if (!state.browserWatcher) return;
    try {
      await state.browserWatcher.pickFolder();
    } catch (err) {
      dom.browserFolderStatus.textContent = err.message || 'Could not open folder.';
    }
  }

  async function handleReconnectFolder() {
    if (!state.browserWatcher) return;
    try {
      await state.browserWatcher.reconnectSavedFolder();
    } catch (err) {
      dom.browserFolderStatus.textContent = err.message || 'Could not reconnect folder.';
    }
  }

  dom.btnPickFolder.addEventListener('click', handlePickFolder);
  dom.btnBannerPick.addEventListener('click', handlePickFolder);
  dom.btnReconnectFolder.addEventListener('click', handleReconnectFolder);
  dom.btnBannerReconnect.addEventListener('click', handleReconnectFolder);

  // Logs folder picker & server controls
  dom.btnPickLogs.addEventListener('click', async () => {
    if (!state.browserLogWatcher) return;
    try {
      await state.browserLogWatcher.pickFolder();
    } catch (err) {
      dom.browserLogsStatus.textContent = err.message || 'Could not open Logs folder.';
    }
  });

  dom.btnReconnectLogs.addEventListener('click', async () => {
    if (!state.browserLogWatcher) return;
    try {
      await state.browserLogWatcher.reconnectSavedFolder();
    } catch (err) {
      dom.browserLogsStatus.textContent = err.message || 'Could not reconnect Logs folder.';
    }
  });

  dom.btnApplyLogs.addEventListener('click', () => {
    updateConfig({ logsFolder: dom.logsFolderInput.value.trim() });
  });

  dom.logsFolderInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') dom.btnApplyLogs.click();
  });

  dom.btnPresetLogs.addEventListener('click', () => {
    const detected = state.config?.presets?.tarkovLogsDefault || '';
    if (!detected) {
      dom.logsErrorText.textContent = 'Could not auto-detect Tarkov Logs folder. Paste its path manually.';
      dom.logsErrorBanner.classList.remove('hidden');
      return;
    }
    dom.logsFolderInput.value = detected;
    updateConfig({ logsFolder: detected });
  });

  dom.autoSwitchMapToggle.addEventListener('change', () => {
    updateConfig({ autoSwitchMap: dom.autoSwitchMapToggle.checked });
  });

  dom.autoClearTrailToggle.addEventListener('change', () => {
    updateConfig({ autoClearTrail: dom.autoClearTrailToggle.checked });
  });

  // Tabs
  dom.tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      dom.tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
      dom.tabPanes.forEach((p) => p.classList.toggle('active', p.dataset.pane === target));
    });
  });

  // Drawer toggle
  dom.btnToggleDrawer.addEventListener('click', () => {
    state.drawerOpen = !state.drawerOpen;
    dom.hudDrawer.classList.toggle('collapsed', !state.drawerOpen);
    dom.btnToggleDrawer.classList.toggle('active-btn', !state.drawerOpen);
  });

  // Map cursor world coordinates
  map.on('mousemove', (e) => {
    const mapDef = getActiveMap();
    if (!mapDef) return;
    const world = leafletToWorld(e.latlng.lat, e.latlng.lng, mapDef);
    dom.cursorCoords.textContent = `X: ${world.x.toFixed(1)}   Z: ${world.z.toFixed(1)}`;
  });

  dom.mapSelect.addEventListener('change', async () => {
    state.activeMapId = dom.mapSelect.value;
    await renderMapAsset(true);
    try {
      await updateConfig({ activeMap: state.activeMapId });
    } catch (_) {
      // Non-fatal
    }
  });

  dom.btnCenter.addEventListener('click', () => {
    const mapDef = getActiveMap();
    if (!mapDef || !state.lastPosition) return;
    const mapped = worldToLeaflet(state.lastPosition.position.x, state.lastPosition.position.z, mapDef);
    map.setView([mapped.lat, mapped.lng], Math.max(map.getZoom(), 0.5), { animate: true });
  });

  dom.btnFit.addEventListener('click', () => {
    const mapDef = getActiveMap();
    if (!mapDef) return;
    const rightPad = state.drawerOpen ? 390 : 32;
    map.fitBounds([[0, 0], [mapDef.height, mapDef.width]], {
      paddingTopLeft: [48, 86],
      paddingBottomRight: [rightPad, 64]
    });
  });

  dom.btnClearTrail.addEventListener('click', async () => {
    state.trail = [];
    redrawTrail();
    if (state.mode === 'server') {
      await fetch('/api/trail/clear', { method: 'POST' });
    }
  });

  dom.labelsToggle.addEventListener('change', () => {
    state.showLabels = dom.labelsToggle.checked;
    renderMapLabels(getActiveMap());
  });

  function syncExitFilterUI() {
    dom.extractsToggle.checked = state.showExtracts;
    dom.transitsToggle.checked = state.showTransits;
    dom.filterPmc.classList.toggle('active', state.showExtracts && state.extractFactions.pmc);
    dom.filterScav.classList.toggle('active', state.showExtracts && state.extractFactions.scav);
    dom.filterShared.classList.toggle('active', state.showExtracts && state.extractFactions.shared);
    dom.filterTransits.classList.toggle('active', state.showTransits);
    renderExtractsAndTransits(getActiveMap());
  }

  dom.extractsToggle.addEventListener('change', () => {
    state.showExtracts = dom.extractsToggle.checked;
    syncExitFilterUI();
  });

  dom.transitsToggle.addEventListener('change', () => {
    state.showTransits = dom.transitsToggle.checked;
    syncExitFilterUI();
  });

  [
    ['pmc', dom.filterPmc],
    ['scav', dom.filterScav],
    ['shared', dom.filterShared]
  ].forEach(([faction, btn]) => {
    btn.addEventListener('click', () => {
      if (!state.showExtracts) {
        state.showExtracts = true;
        state.extractFactions[faction] = true;
      } else {
        state.extractFactions[faction] = !state.extractFactions[faction];
      }
      syncExitFilterUI();
    });
  });

  dom.filterTransits.addEventListener('click', () => {
    state.showTransits = !state.showTransits;
    syncExitFilterUI();
  });

  dom.followToggle.addEventListener('change', () => {
    state.followPlayer = dom.followToggle.checked;
  });

  async function handleAutoDeleteChange(checked) {
    dom.autoDeleteToggle.checked = checked;
    dom.headerAutoDelete.checked = checked;
    await updateConfig({ autoDelete: checked });
  }

  dom.autoDeleteToggle.addEventListener('change', () =>
    handleAutoDeleteChange(dom.autoDeleteToggle.checked)
  );
  dom.headerAutoDelete.addEventListener('change', () =>
    handleAutoDeleteChange(dom.headerAutoDelete.checked)
  );

  dom.btnApplyFolder.addEventListener('click', () => {
    const folder = dom.watchFolderInput.value.trim();
    if (folder) updateConfig({ watchFolder: folder });
  });

  dom.watchFolderInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') dom.btnApplyFolder.click();
  });

  dom.btnPresetTest.addEventListener('click', () => {
    const target = state.config?.presets?.testFolder || './test-screenshots';
    dom.watchFolderInput.value = target;
    updateConfig({ watchFolder: target, createIfMissing: true });
  });

  dom.btnPresetTarkov.addEventListener('click', () => {
    const target = state.config?.presets?.tarkovDefault || 'Documents\\Escape from Tarkov\\Screenshots';
    dom.watchFolderInput.value = target;
    updateConfig({ watchFolder: target });
  });

  dom.btnCreateFolder.addEventListener('click', () => {
    const folder = dom.watchFolderInput.value.trim();
    if (folder) updateConfig({ watchFolder: folder, createIfMissing: true });
  });

  function previewBoundsLive() {
    const mapDef = getActiveMap();
    if (!mapDef) return;
    const minX = Number(dom.boundMinX.value);
    const maxX = Number(dom.boundMaxX.value);
    const minZ = Number(dom.boundMinZ.value);
    const maxZ = Number(dom.boundMaxZ.value);
    const coordinateRotation = Number(dom.boundCoordRot.value) || 0;
    const yawOffset = Number(dom.boundYawOffset.value) || 0;

    if ([minX, maxX, minZ, maxZ].every(Number.isFinite) && minX !== maxX && minZ !== maxZ) {
      mapDef.bounds = { minX, maxX, minZ, maxZ };
      mapDef.coordinateRotation = coordinateRotation;
      mapDef.yawOffset = yawOffset;
      renderMapLabels(mapDef);
      renderExtractsAndTransits(mapDef);
      redrawTrail();
      redrawPlayer(false);
    }
  }

  [
    dom.boundMinX,
    dom.boundMaxX,
    dom.boundMinZ,
    dom.boundMaxZ,
    dom.boundCoordRot,
    dom.boundYawOffset
  ].forEach((el) => el.addEventListener('input', previewBoundsLive));

  dom.btnSaveBounds.addEventListener('click', () => saveBounds(false));
  dom.btnResetBounds.addEventListener('click', () => saveBounds(true));

  dom.mapBrightness.addEventListener('input', () => {
    state.brightness = Number(dom.mapBrightness.value) || 100;
    dom.brightnessValue.textContent = `${state.brightness}%`;
    applyMapBrightness();
  });

  boot();
})();
