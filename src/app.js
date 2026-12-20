// TopoRun Main Application Coordinator
// Manages screens (Course Planner -> First-Person Run -> Post-Run Split & Route Summary),
// control punching, modular v2 control-point arrival hooks, and animation loop.
(function () {
  // Extensibility hook for Version 2 control-point minigames!
  window.TopoRunHooks = {
    // Return a Promise that resolves when any control-point interaction/minigame completes
    onControlReached: async function (_controlIndex, _controlMeta) {
      return true;
    }
  };

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  class TopoRunApp {
    constructor() {
      this.terrain = new window.TerrainData(window.TOPORUN_WORLD_DATA);
      this.sound = new window.SoundEngine();

      this.mapImg = new Image();
      this.mapImg.src = this.terrain.raw.mapImage;

      this.screen = 'planner'; // 'planner' | 'running' | 'summary'
      this.forest = null;
      this.runner = null;
      this.mapCompass = null;

      // Active run state
      this.coursePoints = [];
      this.difficulty = 'standard';
      this.nextControlIdx = 1;
      this.runTimeSec = 0;
      this.penaltySec = 0;
      this.totalDistM = 0;
      this.totalClimbM = 0;
      this.lastElev = 0;
      this.legStartTime = 0;
      this.legDistM = 0;
      this.splits = [];
      this.trackPts = []; // { px, py, speed }
      this.trackSampleAccum = 0;
      this.lastFrameTime = 0;
      this.toastTimeout = null;
      this.punchBusy = false;

      this._initUI();
      this.mapImg.onload = () => {
        if (this.planner) this.planner.render();
      };
    }

    _initUI() {
      this.el = {
        plannerScreen: document.getElementById('planner-screen'),
        gameScreen: document.getElementById('game-screen'),
        summaryScreen: document.getElementById('summary-screen'),
        viewport3d: document.getElementById('viewport-3d'),
        plannerCanvas: document.getElementById('planner-canvas'),
        heldOverlay: document.getElementById('held-map-overlay'),
        heldMapCanvas: document.getElementById('held-map-canvas'),
        heldCompassCanvas: document.getElementById('held-compass-canvas'),
        // HUD
        hudTimer: document.getElementById('hud-timer'),
        hudNext: document.getElementById('hud-next'),
        hudSurface: document.getElementById('hud-surface'),
        hudElev: document.getElementById('hud-elev'),
        hudStaminaFill: document.getElementById('hud-stamina-fill'),
        hudDiffBadge: document.getElementById('hud-diff-badge'),
        hudLockHint: document.getElementById('hud-lock-hint'),
        hudToast: document.getElementById('hud-toast'),
        brushVignette: document.getElementById('brush-vignette'),
        btnMute: document.getElementById('btn-mute'),
        btnPiano: document.getElementById('btn-piano'),
        btnQuitRun: document.getElementById('btn-quit-run'),
        btnGpsPeek: document.getElementById('btn-gps-peek'),
        btnTestGps: document.getElementById('btn-test-gps'),
        btnSpeedMode: document.getElementById('btn-speed-mode'),
        btnAutoOrient: document.getElementById('btn-auto-orient'),
        // Summary
        summaryCanvas: document.getElementById('summary-canvas'),
        summaryStats: document.getElementById('summary-stats'),
        summarySplits: document.getElementById('summary-splits'),
        btnBackPlanner: document.getElementById('btn-back-planner'),
        btnRetryCourse: document.getElementById('btn-retry-course')
      };

      // Course planner
      this.planner = new window.CoursePlanner(
        this.el.plannerCanvas,
        this.terrain,
        this.mapImg,
        {
          presetSelect: document.getElementById('preset-select'),
          clearControlsBtn: document.getElementById('btn-clear-controls'),
          resetViewBtn: document.getElementById('btn-reset-view'),
          ecologyToggle: document.getElementById('toggle-ecology'),
          diffButtons: document.querySelectorAll('.diff-btn'),
          diffDesc: document.getElementById('diff-desc'),
          startRunBtn: document.getElementById('btn-start-run'),
          pointList: document.getElementById('point-list'),
          statDist: document.getElementById('stat-dist'),
          statClimb: document.getElementById('stat-climb'),
          statControls: document.getElementById('stat-controls'),
          cursorReadout: document.getElementById('cursor-readout')
        },
        (courseConfig) => this.startRun(courseConfig)
      );

      // Held Map + Compass UI
      this.mapCompass = new window.MapCompassUI(
        this.el.heldMapCanvas,
        this.el.heldCompassCanvas,
        this.el.heldOverlay,
        this.terrain,
        this.mapImg
      );

      // Global gameplay shortcuts
      window.addEventListener('keydown', e => {
        if (this.screen !== 'running') return;
        if (e.code === 'KeyM') {
          this.mapCompass.setRaised(!this.mapCompass.raised);
          if (this.mapCompass.raised && this.runner) this.runner.exitPointerLock();
        } else if (e.code === 'KeyT') {
          const on = this.mapCompass.toggleAutoOrient();
          this.showToast(on ? 'Map Auto-Orient: ON (Faces Heading)' : 'Map Auto-Orient: OFF (North Up)');
          this._syncAutoOrientBtn();
        } else if (e.code === 'KeyG') {
          this._tryGpsPeek();
        } else if (e.code === 'KeyP') {
          this._toggleTestGps();
        } else if (e.code === 'KeyV') {
          this._cycleSpeedMode();
        } else if (e.code === 'KeyL') {
          this._togglePiano();
        }
      });

      // Right-click hold to raise map quickly while running!
      this.el.viewport3d.addEventListener('contextmenu', e => e.preventDefault());
      this.el.viewport3d.addEventListener('mousedown', e => {
        if (this.screen === 'running' && e.button === 2) {
          this.mapCompass.setRaised(true);
        }
      });
      window.addEventListener('mouseup', e => {
        if (this.screen === 'running' && e.button === 2) {
          this.mapCompass.setRaised(false);
        }
      });

      this.el.btnMute.addEventListener('click', () => {
        this.sound.setMuted(!this.sound.muted);
        this.el.btnMute.textContent = this.sound.muted ? 'Audio: OFF' : 'Audio: ON';
      });
      this.el.btnPiano.addEventListener('click', () => this._togglePiano());
      this.el.btnGpsPeek.addEventListener('click', () => this._tryGpsPeek());
      this.el.btnTestGps.addEventListener('click', () => this._toggleTestGps());
      this.el.btnSpeedMode.addEventListener('click', () => this._cycleSpeedMode());
      this.el.btnAutoOrient.addEventListener('click', () => {
        const on = this.mapCompass.toggleAutoOrient();
        this.showToast(on ? 'Map Auto-Orient: ON' : 'Map Auto-Orient: OFF (North Up)');
        this._syncAutoOrientBtn();
      });
      this.el.btnQuitRun.addEventListener('click', () => this.returnToPlanner());
      this.el.btnBackPlanner.addEventListener('click', () => this.returnToPlanner());
      this.el.btnRetryCourse.addEventListener('click', () => {
        this.startRun({ points: this.coursePoints, difficulty: this.difficulty });
      });
    }

    _syncAutoOrientBtn() {
      if (this.el.btnAutoOrient) {
        this.el.btnAutoOrient.textContent = this.mapCompass.autoOrientNorth ? 'Map: Heading Up (T)' : 'Map: North Up (T)';
      }
      if (this.el.btnTestGps) {
        this.el.btnTestGps.textContent = this.mapCompass.alwaysShowTestGps ? 'GPS Dot: ON (P)' : 'GPS Dot: OFF (P)';
      }
      if (this.el.btnSpeedMode && this.runner) {
        const lbl = this.runner.speedScale === 1 ? '1×' : (this.runner.speedScale === 2 ? '2× Fast' : '4× Turbo');
        this.el.btnSpeedMode.textContent = `Speed: ${lbl} (V)`;
      }
    }

    _toggleTestGps() {
      this.mapCompass.alwaysShowTestGps = !this.mapCompass.alwaysShowTestGps;
      this.showToast(this.mapCompass.alwaysShowTestGps ? 'Map GPS Position Dot: ON (Testing)' : 'Map GPS Position Dot: OFF (Pure Orienteering)');
      this._syncAutoOrientBtn();
    }

    _togglePiano() {
      const next = !this.sound.pianoEnabled;
      this.sound.setPianoEnabled(next);
      if (this.el.btnPiano) this.el.btnPiano.textContent = next ? 'Piano: ON (L)' : 'Piano: OFF (L)';
      this.showToast(next ? 'Ambient Lo-Fi Piano: ON' : 'Ambient Lo-Fi Piano: OFF');
    }

    _cycleSpeedMode() {
      if (!this.runner) return;
      this.runner.speedScale = this.runner.speedScale === 1 ? 2 : (this.runner.speedScale === 2 ? 4 : 1);
      const lbl = this.runner.speedScale === 1 ? '1× Brisk Run' : (this.runner.speedScale === 2 ? '2× Fast Test' : '4× Scout Turbo');
      this.showToast(`Running Speed: ${lbl}`);
      this._syncAutoOrientBtn();
    }

    _tryGpsPeek() {
      const res = this.mapCompass.triggerGpsPeek(this.runTimeSec);
      if (res.penaltySec) this.penaltySec += res.penaltySec;
      this.showToast(res.msg);
    }

    showToast(text) {
      this.el.hudToast.textContent = text;
      this.el.hudToast.classList.add('visible');
      clearTimeout(this.toastTimeout);
      this.toastTimeout = setTimeout(() => {
        this.el.hudToast.classList.remove('visible');
      }, 3200);
    }

    startRun(courseConfig) {
      if (typeof window.THREE === 'undefined') {
        alert('Three.js 3D library is still loading or blocked (an internet connection is needed once to load Three.js from CDN). Please refresh or check your connection.');
        return;
      }
      this.sound.init();
      this.coursePoints = courseConfig.points;
      this.difficulty = courseConfig.difficulty;
      this.nextControlIdx = 1;
      this.runTimeSec = 0;
      this.penaltySec = 0;
      this.totalDistM = 0;
      this.totalClimbM = 0;
      this.legStartTime = 0;
      this.legDistM = 0;
      this.splits = [];
      this.trackPts = [];
      this.trackSampleAccum = 0;
      this.punchBusy = false;

      // Switch screens
      this.screen = 'running';
      this.el.plannerScreen.classList.add('hidden');
      this.el.summaryScreen.classList.add('hidden');
      this.el.gameScreen.classList.remove('hidden');

      // Lazy-create 3D engine once
      if (!this.forest) {
        this.forest = new window.ForestEngine(this.el.viewport3d, this.terrain);
        this.runner = new window.RunnerController(this.forest.camera, this.el.viewport3d, this.terrain, this.sound);
        this.runner.collisionResolver = (wx, wz, r) => this.forest.resolvePlayerCollision(wx, wz, r);
        this.runner.onPropertyBump = () => this.showToast('Private yard fence/hedge — follow the street or footpath around!');
        this.runner.onPointerLockChange = (locked) => {
          this.el.hudLockHint.classList.toggle('hidden', locked);
        };
      }

      // Spawn control flags & runner at Start facing toward Control 1 / Finish
      this.forest.setCourseFlags(this.coursePoints);
      const s0 = this.terrain.pxToWorld(this.coursePoints[0].px, this.coursePoints[0].py);
      const s1 = this.terrain.pxToWorld(this.coursePoints[1].px, this.coursePoints[1].py);
      this.runner.spawnAt(s0.x, s0.z, s1.x, s1.z, this.difficulty);
      this.runner.active = true;
      this.runner.paused = false;
      this.lastElev = this.terrain.getElevationASL(s0.x, s0.z);

      this.forest.lastChunkKey = '';
      this.forest.updateChunksAround(s0.x, s0.z);

      // Configure held DTK 25 map & compass
      this.mapCompass.configure(this.coursePoints, this.difficulty);
      this.el.hudDiffBadge.textContent = this.difficulty.toUpperCase();
      this.el.btnGpsPeek.style.display = (this.difficulty === 'standard') ? 'inline-block' : 'none';
      this._syncAutoOrientBtn();

      // Record initial track point
      this.trackPts.push({ px: this.coursePoints[0].px, py: this.coursePoints[0].py, speed: 8 });

      this.showToast('Click forest to look • Hold Right-Click or M to read DTK 25 Map');
      this.lastFrameTime = performance.now();
      this._loop(this.lastFrameTime);
    }

    returnToPlanner() {
      this.screen = 'planner';
      if (this.runner) {
        this.runner.active = false;
        this.runner.exitPointerLock();
      }
      this.el.gameScreen.classList.add('hidden');
      this.el.summaryScreen.classList.add('hidden');
      this.el.plannerScreen.classList.remove('hidden');
      this.planner.fitToScreen();
    }

    async _handleControlPunch(idx) {
      this.punchBusy = true;
      const isFinish = (idx === this.coursePoints.length - 1);
      const legTime = (this.runTimeSec + this.penaltySec) - this.legStartTime;
      const prevPt = this.terrain.pxToWorld(this.coursePoints[idx - 1].px, this.coursePoints[idx - 1].py);
      const currPt = this.terrain.pxToWorld(this.coursePoints[idx].px, this.coursePoints[idx].py);
      const straightM = Math.hypot(currPt.x - prevPt.x, currPt.z - prevPt.z);

      this.splits.push({
        label: isFinish ? 'Finish' : `Control ${idx}`,
        legTimeSec: legTime,
        cumTimeSec: this.runTimeSec + this.penaltySec,
        runDistM: this.legDistM,
        straightDistM: straightM
      });
      this.legStartTime = this.runTimeSec + this.penaltySec;
      this.legDistM = 0;

      this.sound.playControlPunch(isFinish);

      // Run modular arrival hook (ready for future v2 control-point minigames!)
      if (!isFinish && window.TopoRunHooks && window.TopoRunHooks.onControlReached) {
        this.runner.paused = true;
        await window.TopoRunHooks.onControlReached(idx, this.coursePoints[idx]);
        this.runner.paused = false;
      }

      if (isFinish) {
        this.finishRun();
      } else {
        this.nextControlIdx = idx + 1;
        this.mapCompass.nextControlIdx = this.nextControlIdx;
        const nextLabel = (this.nextControlIdx === this.coursePoints.length - 1) ? 'FINISH' : `Control ${this.nextControlIdx}`;
        this.showToast(`✓ Punched Control ${idx}! (${formatTime(legTime)}) → Head to ${nextLabel}`);
      }
      this.punchBusy = false;
    }

    finishRun() {
      this.screen = 'summary';
      this.runner.active = false;
      this.runner.exitPointerLock();
      this.el.gameScreen.classList.add('hidden');
      this.el.summaryScreen.classList.remove('hidden');
      this._renderSummary();
    }

    _renderSummary() {
      const totalSec = this.runTimeSec + this.penaltySec;
      let straightTotal = 0;
      for (const sp of this.splits) straightTotal += sp.straightDistM;
      const effPct = this.totalDistM > 10 ? Math.min(100, Math.round((straightTotal / this.totalDistM) * 100)) : 100;

      this.el.summaryStats.innerHTML = `
        <div class="sum-card"><div class="sum-val">${formatTime(totalSec)}</div><div class="sum-lbl">Total Time${this.penaltySec ? ` (+${this.penaltySec}s pen)` : ''}</div></div>
        <div class="sum-card"><div class="sum-val">${(this.totalDistM / 1000).toFixed(2)} km</div><div class="sum-lbl">Distance Run (Straight: ${(straightTotal / 1000).toFixed(2)} km)</div></div>
        <div class="sum-card"><div class="sum-val">+${Math.round(this.totalClimbM)} m</div><div class="sum-lbl">Elevation Climbed</div></div>
        <div class="sum-card"><div class="sum-val">${effPct}%</div><div class="sum-lbl">Route Efficiency (${this.difficulty.toUpperCase()})</div></div>
      `;

      this.el.summarySplits.innerHTML = this.splits.map(sp => `
        <tr>
          <td>${sp.label}</td>
          <td>${formatTime(sp.legTimeSec)}</td>
          <td>${formatTime(sp.cumTimeSec)}</td>
          <td>${Math.round(sp.runDistM)} m <span class="muted">(${Math.round(sp.straightDistM)} m)</span></td>
        </tr>
      `).join('');

      // Draw actual GPS track over the stitched DTK 25 map
      const c = this.el.summaryCanvas;
      const ctx = c.getContext('2d');
      c.width = 920;
      c.height = 510;
      ctx.drawImage(this.mapImg, 0, 0, c.width, c.height);

      const sx = c.width / this.terrain.mapW;
      const sy = c.height / this.terrain.mapH;

      // Straight course legs
      ctx.strokeStyle = 'rgba(195, 18, 138, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      this.coursePoints.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.px * sx, p.py * sy);
        else ctx.lineTo(p.px * sx, p.py * sy);
      });
      ctx.stroke();

      // Actual GPS trail color-coded by running speed (green=fast road/field, amber=forest, red=slow thorns/climb)
      for (let i = 1; i < this.trackPts.length; i++) {
        const a = this.trackPts[i - 1], b = this.trackPts[i];
        const spd = b.speed || 7;
        ctx.strokeStyle = spd > 9.5 ? '#16a34a' : (spd > 6.5 ? '#f59e0b' : '#ef4444');
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(a.px * sx, a.py * sy);
        ctx.lineTo(b.px * sx, b.py * sy);
        ctx.stroke();
      }

      // Control circles
      this.coursePoints.forEach((p, i) => {
        ctx.strokeStyle = '#c3128a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.px * sx, p.py * sy, i === 0 || i === this.coursePoints.length - 1 ? 10 : 8, 0, Math.PI * 2);
        ctx.stroke();
      });
    }

    _loop(nowMs) {
      if (this.screen !== 'running') return;
      requestAnimationFrame(t => this._loop(t));

      const dt = Math.min(0.05, (nowMs - this.lastFrameTime) / 1000);
      this.lastFrameTime = nowMs;

      if (!this.runner.paused) {
        this.runTimeSec += dt;
        const stepM = this.runner.update(dt);
        this.totalDistM += stepM;
        this.legDistM += stepM;

        // Track elevation climbed
        const elev = this.terrain.getElevationASL(this.runner.pos.x, this.runner.pos.z);
        if (elev > this.lastElev) this.totalClimbM += (elev - this.lastElev);
        this.lastElev = elev;

        // Record GPS track point every ~18m
        this.trackSampleAccum += stepM;
        if (this.trackSampleAccum >= 18) {
          this.trackSampleAccum = 0;
          const p = this.terrain.worldToPx(this.runner.pos.x, this.runner.pos.z);
          this.trackPts.push({ px: p.px, py: p.py, speed: this.runner.currentSpeed });
        }

        // Stream 3D forest, grass & building chunks around player
        this.forest.updateChunksAround(this.runner.pos.x, this.runner.pos.z);

        // Update dynamic Forest / Field / Village / Flowing Water soundscape!
        const sid = this.runner.currentSurfaceId;
        const villageDensity = this.forest.getVillageDensityAround(this.runner.pos.x, this.runner.pos.z);
        const waterProx = this.forest.waterSystem ? this.forest.waterSystem.getWaterProximity(this.runner.pos.x, this.runner.pos.z) : 0;
        const isForestSurf = (sid === 1 || sid === 2 || sid === 3 || sid === 10);
        const biome = isForestSurf ? 'forest' : (villageDensity > 0.35 ? 'village' : 'field');
        this.sound.updateAmbience(dt, {
          biome,
          waterProx,
          nearChurch: this.forest.isNearChurch(this.runner.pos.x, this.runner.pos.z),
          onPavedRoad: (sid === 5)
        });

        // Brush/thorns visual feedback vignette
        const inThorns = (sid === 3 || sid === 4 || sid === 2);
        this.el.brushVignette.classList.toggle('active', inThorns && this.runner.currentSpeed > 0.5);

        // Check proximity to next control flag (11m punch radius!)
        if (!this.punchBusy && this.nextControlIdx < this.coursePoints.length) {
          const tgt = this.coursePoints[this.nextControlIdx];
          const tw = this.terrain.pxToWorld(tgt.px, tgt.py);
          const distToCtrl = Math.hypot(this.runner.pos.x - tw.x, this.runner.pos.z - tw.z);
          if (distToCtrl < 11.5) {
            this._handleControlPunch(this.nextControlIdx);
          }
        }
      }

      // Map/compass key rotation & render
      this.mapCompass.handleKeyHold(this.runner.keys, dt);
      const bearing = this.runner.getBearingDeg();
      this.mapCompass.updateAndRender(dt, this.runTimeSec, this.runner.pos.x, this.runner.pos.z, bearing);

      // Update HUD
      this.el.hudTimer.textContent = formatTime(this.runTimeSec + this.penaltySec);
      const isLast = this.nextControlIdx === this.coursePoints.length - 1;
      this.el.hudNext.textContent = isLast ? 'Next: FINISH ◎' : `Next: Control ${this.nextControlIdx} / ${this.coursePoints.length - 2}`;
      this.el.hudSurface.textContent = this.runner.currentSurfaceInfo.name;
      this.el.hudElev.textContent = `${Math.round(this.lastElev)} m ASL`;
      this.el.hudStaminaFill.style.width = `${Math.round(this.runner.stamina)}%`;
      this.el.hudStaminaFill.style.background = this.runner.stamina < 25 ? '#ef4444' : (this.runner.stamina < 55 ? '#f59e0b' : '#22c55e');

      // Render 3D scene (animated flowing rivers, swaying meadow grass, clouds, & flags)
      this.forest.animateFlags(dt, this.runTimeSec, this.runner.pos);
      this.forest.render();
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.topoRunApp = new TopoRunApp();
  });
})();
