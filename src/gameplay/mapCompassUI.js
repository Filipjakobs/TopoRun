// Held DTK 25 Orienteering Map & Transparent Magnetic Baseplate Compass
// - Chest-level compact view while running; smoothly raises to full reading view on M / Right-Click
// - Supports map rotation ("thumbing" the map to North), pan/zoom when raised,
//   live damped magnetic North needle, rotatable degree bezel, and difficulty-based GPS rules.
(function () {
  class MapCompassUI {
    constructor(mapCanvas, compassCanvas, overlayEl, terrain, mapImg) {
      this.mapCanvas = mapCanvas;
      this.mctx = mapCanvas.getContext('2d');
      this.compassCanvas = compassCanvas;
      this.cctx = compassCanvas.getContext('2d');
      this.overlayEl = overlayEl;
      this.terrain = terrain;
      this.mapImg = mapImg;

      this.raised = false;
      this.difficulty = 'standard';
      this.coursePoints = [];
      this.nextControlIdx = 1;

      // Map view state (px on DTK25)
      this.centerPx = 1450;
      this.centerPy = 800;
      this.zoom = 0.72;
      this.mapRotationDeg = 0; // 0 = North Up; user can rotate with Q/E or auto-align with T
      this.autoOrientNorth = false;

      // Compass physics state
      this.needleAngleDeg = 0;
      this.needleVel = 0;
      this.bezelDeg = 0; // user-set bearing dial on compass housing

      // Testing GPS dot toggle (ON by default so player can verify map/world alignment!)
      this.alwaysShowTestGps = true;
      // GPS peek timer (Standard mode when test GPS dot is turned off)
      this.gpsPeekUntil = 0;
      this.gpsPeekCount = 0;

      // Pan drag while raised
      this.draggingMap = false;
      this.dragStart = { x: 0, y: 0, cx: 0, cy: 0 };

      this._bindControls();
    }

    configure(coursePoints, difficulty) {
      this.coursePoints = coursePoints;
      this.difficulty = difficulty;
      this.nextControlIdx = 1;
      this.mapRotationDeg = 0;
      this.bezelDeg = 0;
      this.gpsPeekUntil = 0;
      this.gpsPeekCount = 0;
      this.autoOrientNorth = (difficulty === 'easy');

      // Center map initially near Start!
      if (coursePoints.length > 0) {
        this.centerPx = coursePoints[0].px;
        this.centerPy = coursePoints[0].py;
      }
      this.zoom = 0.65;
      this.setRaised(false);
    }

    setRaised(isRaised) {
      this.raised = isRaised;
      this.overlayEl.classList.toggle('raised', isRaised);
      // Resize map canvas crisp for compact vs raised state
      const w = isRaised ? 540 : 270;
      const h = isRaised ? 400 : 205;
      if (this.mapCanvas.width !== w || this.mapCanvas.height !== h) {
        this.mapCanvas.width = w;
        this.mapCanvas.height = h;
      }
    }

    triggerGpsPeek(nowSec) {
      if (this.difficulty === 'pro') return { allowed: false, msg: 'Pro Mode: GPS disabled!' };
      if (this.difficulty === 'easy') return { allowed: true, msg: 'Easy Mode: GPS is always visible.' };
      if (nowSec < this.gpsPeekUntil) return { allowed: false, msg: 'GPS Peek already active.' };
      this.gpsPeekUntil = nowSec + 5.0;
      this.gpsPeekCount++;
      return { allowed: true, penaltySec: 30, msg: 'GPS Peek active (5s)  +30s penalty' };
    }

    _bindControls() {
      // Zoom map with wheel when hovering map
      this.mapCanvas.addEventListener('wheel', e => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        this.zoom = Math.max(0.24, Math.min(2.4, this.zoom * factor));
      }, { passive: false });

      // Pan map by dragging when raised
      this.mapCanvas.addEventListener('mousedown', e => {
        if (!this.raised || e.button !== 0) return;
        e.stopPropagation();
        this.draggingMap = true;
        this.dragStart = { x: e.clientX, y: e.clientY, cx: this.centerPx, cy: this.centerPy };
      });
      window.addEventListener('mousemove', e => {
        if (!this.draggingMap) return;
        const dx = (e.clientX - this.dragStart.x) / this.zoom;
        const dy = (e.clientY - this.dragStart.y) / this.zoom;
        const rad = (-this.mapRotationDeg * Math.PI) / 180;
        const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
        const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
        this.centerPx = Math.max(0, Math.min(this.terrain.mapW, this.dragStart.cx - rx));
        this.centerPy = Math.max(0, Math.min(this.terrain.mapH, this.dragStart.cy - ry));
      });
      window.addEventListener('mouseup', () => { this.draggingMap = false; });

      // Compass bezel drag/wheel
      this.compassCanvas.addEventListener('wheel', e => {
        e.preventDefault();
        this.bezelDeg = (this.bezelDeg + (e.deltaY > 0 ? 5 : -5) + 360) % 360;
      }, { passive: false });
    }

    handleKeyHold(keys, dt) {
      if (keys['KeyQ']) {
        this.autoOrientNorth = false;
        this.mapRotationDeg = (this.mapRotationDeg - 75 * dt + 360) % 360;
      }
      if (keys['KeyE']) {
        this.autoOrientNorth = false;
        this.mapRotationDeg = (this.mapRotationDeg + 75 * dt + 360) % 360;
      }
      if (keys['KeyR']) {
        const dir = keys['ShiftLeft'] || keys['ShiftRight'] ? -1 : 1;
        this.bezelDeg = (this.bezelDeg + dir * 75 * dt + 360) % 360;
      }
    }

    toggleAutoOrient() {
      this.autoOrientNorth = !this.autoOrientNorth;
      if (!this.autoOrientNorth) this.mapRotationDeg = 0;
      return this.autoOrientNorth;
    }

    recenterOn(px, py) {
      this.centerPx = px;
      this.centerPy = py;
    }

    updateAndRender(dt, nowSec, playerWx, playerWz, bearingDeg) {
      const playerPx = this.terrain.worldToPx(playerWx, playerWz);

      // Show GPS dot if Testing GPS Dot is enabled, Easy mode, or Standard GPS Peek is active!
      const showGps = this.alwaysShowTestGps || (this.difficulty === 'easy') || (nowSec < this.gpsPeekUntil);
      if (showGps && !this.raised && !this.draggingMap) {
        this.centerPx += (playerPx.px - this.centerPx) * Math.min(1, dt * 5);
        this.centerPy += (playerPx.py - this.centerPy) * Math.min(1, dt * 5);
      }

      if (this.autoOrientNorth) {
        // Orient map so the direction you're facing is UP on the map!
        this.mapRotationDeg = -bearingDeg;
      }

      // Damped liquid-compass needle physics pointing toward magnetic North (-bearingDeg on compass rose)
      const targetNeedle = -bearingDeg;
      let diff = ((targetNeedle - this.needleAngleDeg + 540) % 360) - 180;
      const spring = 48.0;
      const damping = 9.5;
      this.needleVel += (diff * spring - this.needleVel * damping) * Math.min(dt, 0.05);
      this.needleAngleDeg += this.needleVel * Math.min(dt, 0.05);

      this._drawMap(playerPx, bearingDeg, showGps);
      this._drawCompass(playerWx, playerWz, bearingDeg);
    }

    _drawMap(playerPx, bearingDeg, showGps) {
      const ctx = this.mctx;
      const cw = this.mapCanvas.width, ch = this.mapCanvas.height;

      // Parchment / map paper background
      ctx.fillStyle = '#e7e4d8';
      ctx.fillRect(0, 0, cw, ch);

      ctx.save();
      ctx.translate(cw * 0.5, ch * 0.5);
      ctx.rotate((this.mapRotationDeg * Math.PI) / 180);
      ctx.scale(this.zoom, this.zoom);
      ctx.translate(-this.centerPx, -this.centerPy);

      if (this.mapImg && this.mapImg.complete) {
        ctx.drawImage(this.mapImg, 0, 0, this.terrain.mapW, this.terrain.mapH);
      }

      // Draw course legs & IOF symbols
      const invZ = 1 / this.zoom;
      const lw = Math.max(2.6, 3.0 * invZ);
      const rad = Math.max(20, 22 * invZ);

      for (let i = 0; i < this.coursePoints.length - 1; i++) {
        const a = this.coursePoints[i], b = this.coursePoints[i + 1];
        const dx = b.px - a.px, dy = b.py - a.py;
        const len = Math.hypot(dx, dy);
        if (len > rad * 2.1) {
          const ux = dx / len, uy = dy / len;
          const isCurrentLeg = (i + 1 === this.nextControlIdx);
          ctx.strokeStyle = isCurrentLeg ? 'rgba(215, 16, 152, 0.95)' : 'rgba(180, 30, 130, 0.48)';
          ctx.lineWidth = isCurrentLeg ? lw * 1.25 : lw * 0.85;
          ctx.beginPath();
          ctx.moveTo(a.px + ux * rad, a.py + uy * rad);
          ctx.lineTo(b.px - ux * rad, b.py - uy * rad);
          ctx.stroke();
        }
      }

      for (let i = 0; i < this.coursePoints.length; i++) {
        const p = this.coursePoints[i];
        const isStart = i === 0;
        const isFinish = i === this.coursePoints.length - 1;
        const punched = i < this.nextControlIdx && i > 0;
        const isNext = i === this.nextControlIdx;

        ctx.save();
        ctx.translate(p.px, p.py);
        ctx.strokeStyle = punched ? 'rgba(22, 163, 74, 0.85)' : (isNext ? '#d60e98' : 'rgba(180, 30, 130, 0.65)');
        ctx.lineWidth = isNext ? lw * 1.3 : lw;

        if (isStart) {
          let ang = -Math.PI / 2;
          if (this.coursePoints.length > 1) ang = Math.atan2(this.coursePoints[1].py - p.py, this.coursePoints[1].px - p.px);
          ctx.rotate(ang);
          ctx.beginPath();
          for (let k = 0; k < 3; k++) {
            const a = (k * 2 * Math.PI) / 3;
            const rx = Math.cos(a) * rad * 1.15;
            const ry = Math.sin(a) * rad * 1.15;
            if (k === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
          }
          ctx.closePath();
          ctx.stroke();
        } else if (isFinish) {
          ctx.beginPath(); ctx.arc(0, 0, rad * 1.1, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, rad * 0.72, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
          // Unrotate text so numbers stay upright
          ctx.rotate((-this.mapRotationDeg * Math.PI) / 180);
          const fs = Math.max(18, Math.round(21 * invZ));
          ctx.font = `bold ${fs}px sans-serif`;
          ctx.strokeStyle = 'rgba(255,255,255,0.92)';
          ctx.lineWidth = fs * 0.24;
          ctx.strokeText(`${i}`, rad * 1.08, -rad * 0.65);
          ctx.fillStyle = punched ? '#15803d' : '#b80e82';
          ctx.fillText(`${i}`, rad * 1.08, -rad * 0.65);
        }
        ctx.restore();
      }

      // Draw GPS player position dot + view cone if allowed (Easy or active GPS Peek)
      if (showGps) {
        ctx.save();
        ctx.translate(playerPx.px, playerPx.py);
        const headingRad = ((bearingDeg - 90) * Math.PI) / 180;
        // View cone
        ctx.fillStyle = 'rgba(37, 99, 235, 0.26)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 58 * invZ, headingRad - 0.45, headingRad + 0.45);
        ctx.closePath();
        ctx.fill();

        // Bright GPS dot with crisp high-contrast pulsing halo
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.55)';
        ctx.lineWidth = 2.5 * invZ;
        ctx.beginPath();
        ctx.arc(0, 0, (14 + Math.sin(performance.now() * 0.006) * 3) * invZ, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#2563eb';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.2 * invZ;
        ctx.beginPath();
        ctx.arc(0, 0, 9.0 * invZ, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();

      // Subtle paper fold crease + scale bar + North indicator on map corner
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cw * 0.5, 0); ctx.lineTo(cw * 0.5, ch); ctx.stroke();

      // Scale bar (500 m)
      const barPx = 0.5 * this.terrain.pxPerKm * this.zoom;
      if (barPx > 25 && barPx < cw * 0.45) {
        ctx.fillStyle = 'rgba(20,24,22,0.72)';
        ctx.fillRect(10, ch - 26, barPx + 14, 18);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(17, ch - 13); ctx.lineTo(17 + barPx, ch - 13);
        ctx.moveTo(17, ch - 17); ctx.lineTo(17, ch - 11);
        ctx.moveTo(17 + barPx, ch - 17); ctx.lineTo(17 + barPx, ch - 11);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('500 m', 20, ch - 15);
      }

      // Small N-arrow showing map orientation
      ctx.save();
      ctx.translate(cw - 24, 24);
      ctx.fillStyle = 'rgba(20,24,22,0.72)';
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
      ctx.rotate((this.mapRotationDeg * Math.PI) / 180);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(5, 2); ctx.lineTo(-5, 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('N', 0, 11);
      ctx.restore();
    }

    _drawCompass(playerWx, playerWz, bearingDeg) {
      const ctx = this.cctx;
      const cw = this.compassCanvas.width, ch = this.compassCanvas.height;
      const cx = cw * 0.5, cy = ch * 0.54;
      const R = Math.min(cw, ch) * 0.39;

      ctx.clearRect(0, 0, cw, ch);

      // Transparent acrylic baseplate
      ctx.fillStyle = 'rgba(235, 244, 240, 0.16)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(6, 6, cw - 12, ch - 12, 14);
      ctx.fill();
      ctx.stroke();

      // Fixed Direction-of-Travel red arrow at top of baseplate
      ctx.fillStyle = '#ff4b2b';
      ctx.beginPath();
      ctx.moveTo(cx, 11);
      ctx.lineTo(cx - 7, 23);
      ctx.lineTo(cx + 7, 23);
      ctx.closePath();
      ctx.fill();

      // Compass housing circle
      ctx.fillStyle = 'rgba(18, 26, 23, 0.86)';
      ctx.strokeStyle = 'rgba(220, 232, 226, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotatable Bezel (degree ring + orienting lines + red "shed")
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((-this.bezelDeg * Math.PI) / 180);

      // Parallel orienting lines inside capsule
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.lineWidth = 1.2;
      for (const ox of [-18, -9, 9, 18]) {
        ctx.beginPath();
        ctx.moveTo(ox, -R * 0.72);
        ctx.lineTo(ox, R * 0.72);
        ctx.stroke();
      }
      // Red orienting arrow ("the shed")
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -R * 0.76);
      ctx.lineTo(-6, -R * 0.52);
      ctx.moveTo(0, -R * 0.76);
      ctx.lineTo(6, -R * 0.52);
      ctx.stroke();

      // Degree ticks & N/E/S/W
      for (let d = 0; d < 360; d += 10) {
        const a = ((d - 90) * Math.PI) / 180;
        const isMajor = (d % 90 === 0);
        const isMed = (d % 30 === 0);
        const r0 = R * (isMajor ? 0.77 : isMed ? 0.83 : 0.89);
        ctx.strokeStyle = d === 0 ? '#ef4444' : 'rgba(255,255,255,0.72)';
        ctx.lineWidth = isMajor ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * (R - 2), Math.sin(a) * (R - 2));
        ctx.stroke();
      }

      const dirs = [['N', 0, '#ef4444'], ['E', 90, '#e2e8f0'], ['S', 180, '#e2e8f0'], ['W', 270, '#e2e8f0']];
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const [lbl, deg, col] of dirs) {
        const a = ((deg - 90) * Math.PI) / 180;
        ctx.fillStyle = col;
        ctx.fillText(lbl, Math.cos(a) * (R * 0.65), Math.sin(a) * (R * 0.65));
      }
      ctx.restore();

      // Easy mode: subtle gold target bearing pip on outer rim toward next control
      if (this.difficulty === 'easy' && this.nextControlIdx < this.coursePoints.length) {
        const tgt = this.coursePoints[this.nextControlIdx];
        const tw = this.terrain.pxToWorld(tgt.px, tgt.py);
        const tgtBearing = (((Math.atan2(tw.x - playerWx, -(tw.z - playerWz)) * 180) / Math.PI) + 360) % 360;
        const relDeg = tgtBearing - bearingDeg;
        const a = ((relDeg - 90) * Math.PI) / 180;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * (R + 4), cy + Math.sin(a) * (R + 4), 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live Magnetic Needle (Red = North, White = South)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((this.needleAngleDeg * Math.PI) / 180);

      // North (Red) half
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(0, -R * 0.78);
      ctx.lineTo(5.5, 0);
      ctx.lineTo(-5.5, 0);
      ctx.closePath();
      ctx.fill();

      // South (White) half
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.moveTo(0, R * 0.74);
      ctx.lineTo(5.5, 0);
      ctx.lineTo(-5.5, 0);
      ctx.closePath();
      ctx.fill();

      // Pivot cap
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Digital heading readout at bottom
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(bearingDeg).toString().padStart(3, '0')}°`, cx, ch - 11);
    }
  }

  window.MapCompassUI = MapCompassUI;
})();
