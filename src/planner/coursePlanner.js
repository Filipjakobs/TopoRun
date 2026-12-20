// Interactive DTK 25 Course Planner:
// Pan/zoom the Radomlje-Jasen DTK 25 map, click to place controls, drag points,
// choose difficulty & presets, and launch the 3D run.
(function () {
  class CoursePlanner {
    constructor(canvas, terrain, mapImg, uiRefs, onStartRun) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.terrain = terrain;
      this.mapImg = mapImg;
      this.ui = uiRefs;
      this.onStartRun = onStartRun;

      this.zoom = 1.0;
      this.minZoom = 0.25;
      this.maxZoom = 3.2;
      this.panX = 0; // map pixel centered on canvas
      this.panY = 0;

      this.difficulty = 'standard';
      this.showEcologyOverlay = false;
      this.ecologyCanvas = null;

      // Points: index 0 = Start, index N-1 = Finish, 1..N-2 = Controls
      this.points = [];
      this.draggingIdx = -1;
      this.isPanning = false;
      this.panStart = { x: 0, y: 0, panX: 0, panY: 0 };
      this.movedDuringDrag = false;
      this.hoverPx = null;

      this._loadPreset('radomlje-jasen-blank');
      this._buildEcologyPreviewCanvas();
      this._bindEvents();
      this.fitToScreen();
      this.render();
    }

    _buildEcologyPreviewCanvas() {
      // Optional toggleable layer showing extracted forest edges, powerlines, and unmapped features
      const c = document.createElement('canvas');
      c.width = this.terrain.gridW;
      c.height = this.terrain.gridH;
      const ctx = c.getContext('2d');
      const img = ctx.createImageData(c.width, c.height);
      const d = img.data;
      const colors = {
        3: [255, 160, 0, 115],    // Forest-edge undergrowth
        4: [220, 40, 220, 155],   // Powerline thorns
        8: [255, 50, 50, 175],    // Unmapped logging track
        10: [0, 225, 255, 175]    // Unmapped brook
      };
      for (let i = 0; i < this.terrain.surface.length; i++) {
        const col = colors[this.terrain.surface[i]];
        if (col) {
          d[i * 4] = col[0];
          d[i * 4 + 1] = col[1];
          d[i * 4 + 2] = col[2];
          d[i * 4 + 3] = col[3];
        }
      }
      ctx.putImageData(img, 0, 0);
      this.ecologyCanvas = c;
    }

    _loadPreset(presetId) {
      const raw = this.terrain.raw;
      const start = { px: raw.defaultStart.px, py: raw.defaultStart.py, name: 'Start (Radomlje)' };
      const finish = { px: raw.defaultFinish.px, py: raw.defaultFinish.py, name: 'Finish (Jasen)' };

      if (presetId === 'radomlje-jasen-blank') {
        this.points = [start, finish];
      } else if (presetId === 'radomlje-jasen-classic') {
        this.points = [
          start,
          { px: 960, py: 1055, name: 'Control 1' },
          { px: 1365, py: 550, name: 'Control 2' },
          { px: 1801, py: 517, name: 'Control 3' },
          { px: 2205, py: 610, name: 'Control 4' },
          finish
        ];
      } else if (presetId === 'powerline-challenge') {
        this.points = [
          start,
          { px: 1185, py: 1210, name: 'Control 1' },
          { px: 1525, py: 955, name: 'Control 2' },
          { px: 1945, py: 1030, name: 'Control 3' },
          { px: 2335, py: 1015, name: 'Control 4' },
          { px: 2645, py: 520, name: 'Control 5' },
          finish
        ];
      } else if (presetId === 'rova-forest-sprint') {
        this.points = [
          { px: 1365, py: 695, name: 'Start (Rova)' },
          { px: 1580, py: 560, name: 'Control 1' },
          { px: 1801, py: 517, name: 'Control 2' },
          { px: 2120, py: 425, name: 'Control 3' },
          finish
        ];
      }
      this._refreshSidebar();
      this.render();
    }

    fitToScreen() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.canvas.width = Math.max(300, Math.floor(rect.width));
      this.canvas.height = Math.max(300, Math.floor(rect.height));
      const zx = (this.canvas.width - 24) / this.terrain.mapW;
      const zy = (this.canvas.height - 24) / this.terrain.mapH;
      this.zoom = Math.max(this.minZoom, Math.min(zx, zy));
      this.panX = this.terrain.mapW * 0.5;
      this.panY = this.terrain.mapH * 0.5;
      this.render();
    }

    screenToMap(sx, sy) {
      return {
        px: this.panX + (sx - this.canvas.width * 0.5) / this.zoom,
        py: this.panY + (sy - this.canvas.height * 0.5) / this.zoom
      };
    }

    mapToScreen(px, py) {
      return {
        x: this.canvas.width * 0.5 + (px - this.panX) * this.zoom,
        y: this.canvas.height * 0.5 + (py - this.panY) * this.zoom
      };
    }

    _findHitPoint(sx, sy) {
      let best = -1, bestD = 18;
      for (let i = 0; i < this.points.length; i++) {
        const sc = this.mapToScreen(this.points[i].px, this.points[i].py);
        const d = Math.hypot(sc.x - sx, sc.y - sy);
        if (d < bestD) { bestD = d; best = i; }
      }
      return best;
    }

    _bindEvents() {
      window.addEventListener('resize', () => {
        if (!this.canvas.closest('.hidden')) this.fitToScreen();
      });

      this.canvas.addEventListener('contextmenu', e => e.preventDefault());

      this.canvas.addEventListener('wheel', e => {
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const before = this.screenToMap(sx, sy);
        const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
        this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.zoom * factor));
        const after = this.screenToMap(sx, sy);
        this.panX += before.px - after.px;
        this.panY += before.py - after.py;
        this.render();
      }, { passive: false });

      this.canvas.addEventListener('mousedown', e => {
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        this.movedDuringDrag = false;

        // Right click -> delete control point OR pan
        if (e.button === 2) {
          const hit = this._findHitPoint(sx, sy);
          if (hit > 0 && hit < this.points.length - 1) {
            this.points.splice(hit, 1);
            this._refreshSidebar();
            this.render();
            return;
          }
          this.isPanning = true;
          this.panStart = { x: sx, y: sy, panX: this.panX, panY: this.panY };
          return;
        }

        // Middle click or Shift+left click -> pan
        if (e.button === 1 || e.shiftKey) {
          this.isPanning = true;
          this.panStart = { x: sx, y: sy, panX: this.panX, panY: this.panY };
          return;
        }

        if (e.button === 0) {
          const hit = this._findHitPoint(sx, sy);
          if (hit !== -1) {
            this.draggingIdx = hit;
          } else {
            this.isPanning = true;
            this.panStart = { x: sx, y: sy, panX: this.panX, panY: this.panY };
          }
        }
      });

      window.addEventListener('mousemove', e => {
        if (this.canvas.closest('.hidden')) return;
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const mp = this.screenToMap(sx, sy);
        this.hoverPx = mp;

        // Update terrain readout under cursor
        if (mp.px >= 0 && mp.px <= this.terrain.mapW && mp.py >= 0 && mp.py <= this.terrain.mapH) {
          const w = this.terrain.pxToWorld(mp.px, mp.py);
          const elev = this.terrain.getElevationASL(w.x, w.z);
          const info = this.terrain.getSurfaceInfo(w.x, w.z);
          if (this.ui.cursorReadout) {
            this.ui.cursorReadout.textContent = `${Math.round(elev)} m ASL  •  ${info.name}`;
          }
        }

        if (this.draggingIdx !== -1) {
          this.movedDuringDrag = true;
          this.points[this.draggingIdx].px = Math.max(15, Math.min(this.terrain.mapW - 15, mp.px));
          this.points[this.draggingIdx].py = Math.max(15, Math.min(this.terrain.mapH - 15, mp.py));
          this._refreshSidebar();
          this.render();
        } else if (this.isPanning) {
          const dx = sx - this.panStart.x;
          const dy = sy - this.panStart.y;
          if (Math.hypot(dx, dy) > 4) this.movedDuringDrag = true;
          this.panX = this.panStart.panX - dx / this.zoom;
          this.panY = this.panStart.panY - dy / this.zoom;
          this.render();
        }
      });

      window.addEventListener('mouseup', e => {
        if (this.canvas.closest('.hidden')) return;
        const wasPanning = this.isPanning;
        const wasDragging = this.draggingIdx !== -1;
        this.isPanning = false;
        this.draggingIdx = -1;

        // Clean left-click without dragging -> add new control point before Finish!
        if (e.button === 0 && wasPanning && !wasDragging && !this.movedDuringDrag && !e.shiftKey) {
          const rect = this.canvas.getBoundingClientRect();
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          if (sx < 0 || sy < 0 || sx > this.canvas.width || sy > this.canvas.height) return;
          const mp = this.screenToMap(sx, sy);
          if (mp.px >= 10 && mp.px <= this.terrain.mapW - 10 && mp.py >= 10 && mp.py <= this.terrain.mapH - 10) {
            const insertAt = this.points.length - 1;
            this.points.splice(insertAt, 0, {
              px: Math.round(mp.px),
              py: Math.round(mp.py),
              name: `Control ${insertAt}`
            });
            this._refreshSidebar();
            this.render();
          }
        }
      });

      // Sidebar controls
      if (this.ui.presetSelect) {
        this.ui.presetSelect.addEventListener('change', e => {
          this._loadPreset(e.target.value);
        });
      }
      if (this.ui.clearControlsBtn) {
        this.ui.clearControlsBtn.addEventListener('click', () => {
          if (this.points.length > 2) {
            this.points = [this.points[0], this.points[this.points.length - 1]];
            this._refreshSidebar();
            this.render();
          }
        });
      }
      if (this.ui.resetViewBtn) {
        this.ui.resetViewBtn.addEventListener('click', () => this.fitToScreen());
      }
      if (this.ui.ecologyToggle) {
        this.ui.ecologyToggle.addEventListener('change', e => {
          this.showEcologyOverlay = e.target.checked;
          this.render();
        });
      }
      if (this.ui.diffButtons) {
        this.ui.diffButtons.forEach(btn => {
          btn.addEventListener('click', () => {
            this.difficulty = btn.dataset.diff;
            this.ui.diffButtons.forEach(b => b.classList.toggle('active', b === btn));
            this._updateDifficultyDescription();
          });
        });
      }
      if (this.ui.startRunBtn) {
        this.ui.startRunBtn.addEventListener('click', () => {
          this.onStartRun({
            points: this.points.map(p => ({ ...p })),
            difficulty: this.difficulty
          });
        });
      }

      this._updateDifficultyDescription();
    }

    _updateDifficultyDescription() {
      const desc = {
        easy: 'Live GPS dot on your held DTK 25 map + subtle bearing assist. Great for learning the terrain.',
        standard: 'Authentic DTK 25 map & compass. Press G for a 5-second GPS peek (+30s penalty) if you lose track.',
        pro: 'Pure DTK 25 map & magnetic compass only. No GPS hints, realistic stamina & undergrowth penalties.'
      };
      if (this.ui.diffDesc) this.ui.diffDesc.textContent = desc[this.difficulty] || '';
    }

    _computeStats() {
      let distM = 0;
      let climbM = 0;
      for (let i = 0; i < this.points.length - 1; i++) {
        const a = this.terrain.pxToWorld(this.points[i].px, this.points[i].py);
        const b = this.terrain.pxToWorld(this.points[i + 1].px, this.points[i + 1].py);
        const segD = Math.hypot(b.x - a.x, b.z - a.z);
        distM += segD;
        // Sample elevation along leg to estimate climb
        const steps = Math.max(4, Math.ceil(segD / 40));
        let prevH = this.terrain.getElevationASL(a.x, a.z);
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const h = this.terrain.getElevationASL(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
          if (h > prevH) climbM += (h - prevH);
          prevH = h;
        }
      }
      return { distKm: distM / 1000, climbM: Math.round(climbM) };
    }

    _refreshSidebar() {
      const stats = this._computeStats();
      if (this.ui.statDist) this.ui.statDist.textContent = `${stats.distKm.toFixed(2)} km`;
      if (this.ui.statClimb) this.ui.statClimb.textContent = `+${stats.climbM} m`;
      if (this.ui.statControls) this.ui.statControls.textContent = `${Math.max(0, this.points.length - 2)}`;

      if (!this.ui.pointList) return;
      this.ui.pointList.innerHTML = '';
      this.points.forEach((pt, idx) => {
        const isStart = idx === 0;
        const isFinish = idx === this.points.length - 1;
        const w = this.terrain.pxToWorld(pt.px, pt.py);
        const elev = Math.round(this.terrain.getElevationASL(w.x, w.z));
        const surf = this.terrain.getSurfaceInfo(w.x, w.z).name;

        const row = document.createElement('div');
        row.className = 'point-row';
        const badge = isStart ? '△' : (isFinish ? '◎' : `${idx}`);
        const badgeClass = isStart ? 'badge-start' : (isFinish ? 'badge-finish' : 'badge-ctrl');
        const label = isStart ? 'Start' : (isFinish ? 'Finish' : `Control ${idx}`);
        row.innerHTML = `
          <span class="pt-badge ${badgeClass}">${badge}</span>
          <div class="pt-info">
            <div class="pt-name">${label} <span class="pt-elev">${elev}m</span></div>
            <div class="pt-surf">${surf}</div>
          </div>
          ${(!isStart && !isFinish) ? `<button class="pt-del" title="Remove control">×</button>` : ''}
        `;
        const del = row.querySelector('.pt-del');
        if (del) {
          del.addEventListener('click', () => {
            this.points.splice(idx, 1);
            this._refreshSidebar();
            this.render();
          });
        }
        row.addEventListener('mouseenter', () => {
          this._highlightIdx = idx;
          this.render();
        });
        row.addEventListener('mouseleave', () => {
          this._highlightIdx = -1;
          this.render();
        });
        this.ui.pointList.appendChild(row);
      });
    }

    render() {
      const ctx = this.ctx;
      const cw = this.canvas.width, ch = this.canvas.height;
      ctx.fillStyle = '#18201b';
      ctx.fillRect(0, 0, cw, ch);

      ctx.save();
      ctx.translate(cw * 0.5, ch * 0.5);
      ctx.scale(this.zoom, this.zoom);
      ctx.translate(-this.panX, -this.panY);

      // Draw crisp stitched DTK 25 map
      if (this.mapImg && this.mapImg.complete) {
        ctx.drawImage(this.mapImg, 0, 0, this.terrain.mapW, this.terrain.mapH);
      }

      // Optional ecology overlay preview
      if (this.showEcologyOverlay && this.ecologyCanvas) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.ecologyCanvas, 0, 0, this.terrain.mapW, this.terrain.mapH);
        ctx.restore();
      }

      // Draw IOF Magenta Course Overlay (Legs, Start Triangle, Control Circles, Finish Double Circle)
      const invZ = 1 / this.zoom;
      const lineW = Math.max(2.5, 3.2 * invZ);
      const radius = Math.max(18, 22 * invZ);

      ctx.strokeStyle = 'rgba(195, 18, 138, 0.88)';
      ctx.lineWidth = lineW;

      // Connecting lines trimmed cleanly to circle borders
      for (let i = 0; i < this.points.length - 1; i++) {
        const a = this.points[i], b = this.points[i + 1];
        const dx = b.px - a.px, dy = b.py - a.py;
        const len = Math.hypot(dx, dy);
        if (len > radius * 2.2) {
          const ux = dx / len, uy = dy / len;
          ctx.beginPath();
          ctx.moveTo(a.px + ux * radius, a.py + uy * radius);
          ctx.lineTo(b.px - ux * radius, b.py - uy * radius);
          ctx.stroke();
        }
      }

      // Draw symbols
      for (let i = 0; i < this.points.length; i++) {
        const p = this.points[i];
        const isStart = i === 0;
        const isFinish = i === this.points.length - 1;
        const hi = (i === this._highlightIdx);

        ctx.save();
        ctx.translate(p.px, p.py);
        ctx.strokeStyle = hi ? '#ffea00' : 'rgba(195, 18, 138, 0.95)';
        ctx.lineWidth = hi ? lineW * 1.45 : lineW;

        if (isStart) {
          // Point triangle toward first control / finish
          let ang = -Math.PI / 2;
          if (this.points.length > 1) {
            ang = Math.atan2(this.points[1].py - p.py, this.points[1].px - p.px);
          }
          ctx.rotate(ang);
          ctx.beginPath();
          for (let k = 0; k < 3; k++) {
            const a = (k * 2 * Math.PI) / 3;
            const rx = Math.cos(a) * radius * 1.15;
            const ry = Math.sin(a) * radius * 1.15;
            if (k === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
          }
          ctx.closePath();
          ctx.stroke();
        } else if (isFinish) {
          ctx.beginPath();
          ctx.arc(0, 0, radius * 1.1, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.stroke();
          // Control number next to circle
          const fs = Math.max(18, Math.round(22 * invZ));
          ctx.font = `bold ${fs}px sans-serif`;
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = fs * 0.22;
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.strokeText(`${i}`, radius * 1.15, -radius * 0.65);
          ctx.fillStyle = '#b50e7d';
          ctx.fillText(`${i}`, radius * 1.15, -radius * 0.65);
        }

        // Center dot
        ctx.fillStyle = isStart ? '#10b981' : (isFinish ? '#ef4444' : '#c3128a');
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(3, 4 * invZ), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }
  }

  window.CoursePlanner = CoursePlanner;
})();
