// First-Person Orienteering Runner Controller
// Handles WASD movement, mouse look (PointerLock + drag fallback),
// terrain-aware running speeds, slope physics, stamina, head-bob, and control punching.
(function () {
  class RunnerController {
    constructor(camera, domElement, terrain, soundEngine) {
      this.camera = camera;
      this.domElement = domElement;
      this.terrain = terrain;
      this.sound = soundEngine;

      this.pos = new THREE.Vector3(760, 20, 2453);
      this.yaw = -Math.PI / 2; // radians; 0 = North (-Z), -PI/2 = East (+X)
      this.pitch = 0;
      this.eyeHeight = 2.55; // Natural open-world FPS eye height above ground
      this.speedScale = 1.0; // 1.0 (Brisk Run), 2.0 (Fast Test), 4.0 (Scout Turbo)
      this.velY = 0;
      this.onGround = true;

      this.stamina = 100;
      this.isSprinting = false;
      this.currentSpeed = 0;
      this.currentSurfaceId = 0;
      this.currentSurfaceInfo = window.TerrainData.getSurfaceMeta(0);
      this.currentSlope = 0;

      this.bobPhase = 0;
      this.lastStepSign = 1;
      this.stepAccum = 0;
      this.active = false;
      this.paused = false;
      this.difficulty = 'standard';
      this.collisionResolver = null;
      this.onPropertyBump = null;
      this.lastBumpNoticeTime = -10;

      this.keys = {};
      this.pointerLocked = false;
      this.isMouseDragging = false;
      this.lastMouse = { x: 0, y: 0 };

      this._bindInputs();
    }

    spawnAt(wx, wz, lookTargetWx, lookTargetWz, difficulty) {
      this.difficulty = difficulty || 'standard';
      this.pos.x = wx;
      this.pos.z = wz;
      if (this.collisionResolver) {
        const res = this.collisionResolver(this.pos.x, this.pos.z, 0.85);
        this.pos.x = res.x;
        this.pos.z = res.z;
      }
      this.pos.y = this.terrain.getY(this.pos.x, this.pos.z);
      this.velY = 0;
      this.onGround = true;
      this.stamina = 100;
      this.bobPhase = 0;
      this.stepAccum = 0;

      if (lookTargetWx !== undefined && lookTargetWz !== undefined) {
        const dx = lookTargetWx - wx;
        const dz = lookTargetWz - wz;
        // forward = (-sin(yaw), -cos(yaw)) => yaw = atan2(-dx, -dz)
        this.yaw = Math.atan2(-dx, -dz);
      } else {
        this.yaw = -Math.PI / 2;
      }
      this.pitch = -0.04;
      this._syncCamera(0);
    }

    getBearingDeg() {
      // 0 = N, 90 = E, 180 = S, 270 = W
      return (((-this.yaw * 180) / Math.PI) % 360 + 360) % 360;
    }

    requestPointerLock() {
      if (this.domElement && this.domElement.requestPointerLock) {
        try { this.domElement.requestPointerLock(); } catch (_) {}
      }
    }

    exitPointerLock() {
      if (document.pointerLockElement && document.exitPointerLock) {
        try { document.exitPointerLock(); } catch (_) {}
      }
    }

    _bindInputs() {
      window.addEventListener('keydown', e => {
        this.keys[e.code] = true;
        if (this.active && !this.paused && e.code === 'Space' && this.onGround) {
          this.velY = 5.4;
          this.onGround = false;
          e.preventDefault();
        }
      });

      window.addEventListener('keyup', e => {
        this.keys[e.code] = false;
      });

      document.addEventListener('pointerlockchange', () => {
        this.pointerLocked = (document.pointerLockElement === this.domElement);
        if (this.onPointerLockChange) this.onPointerLockChange(this.pointerLocked);
      });

      this.domElement.addEventListener('mousedown', e => {
        if (!this.active || this.paused) return;
        if (e.button === 0) {
          if (!this.pointerLocked) this.requestPointerLock();
          this.isMouseDragging = true;
          this.lastMouse = { x: e.clientX, y: e.clientY };
        }
      });

      window.addEventListener('mouseup', e => {
        if (e.button === 0) this.isMouseDragging = false;
      });

      window.addEventListener('mousemove', e => {
        if (!this.active || this.paused) return;
        const sens = 0.0022;
        if (this.pointerLocked) {
          this.yaw -= e.movementX * sens;
          this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch - e.movementY * sens));
        } else if (this.isMouseDragging) {
          const dx = e.clientX - this.lastMouse.x;
          const dy = e.clientY - this.lastMouse.y;
          this.lastMouse = { x: e.clientX, y: e.clientY };
          this.yaw -= dx * sens * 1.3;
          this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch - dy * sens * 1.3));
        }
      });
    }

    update(dt) {
      if (!this.active || this.paused) return 0;
      const clampedDt = Math.min(dt, 0.05);

      // Horizontal input vector
      let moveF = 0, moveR = 0;
      if (this.keys['KeyW'] || this.keys['ArrowUp']) moveF += 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) moveF -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) moveR += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveR -= 1;

      const moving = (moveF !== 0 || moveR !== 0);
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);

      let dirX = fwdX * moveF + rightX * moveR;
      let dirZ = fwdZ * moveF + rightZ * moveR;
      const len = Math.hypot(dirX, dirZ);
      if (len > 0.001) { dirX /= len; dirZ /= len; }

      // Query terrain surface & gradient
      this.currentSurfaceId = this.terrain.getSurfaceId(this.pos.x, this.pos.z);
      this.currentSurfaceInfo = window.TerrainData.getSurfaceMeta(this.currentSurfaceId);
      const grad = this.terrain.getGradient(this.pos.x, this.pos.z);
      // Directional slope along travel direction (+ = uphill, - = downhill)
      const dirSlope = moving ? (grad.gx * dirX + grad.gz * dirZ) : 0;
      this.currentSlope = dirSlope;

      // Sprinting & Stamina
      const wantSprint = (this.keys['ShiftLeft'] || this.keys['ShiftRight']) && moving && moveF > 0;
      const staminaPenalty = this.difficulty === 'pro' ? 1.2 : (this.difficulty === 'easy' ? 0.72 : 1.0);
      if (wantSprint && this.stamina > 4) {
        this.isSprinting = true;
        const drain = (13.5 + Math.max(0, dirSlope) * 32) * this.currentSurfaceInfo.staminaDrain * staminaPenalty;
        this.stamina = Math.max(0, this.stamina - drain * clampedDt);
      } else {
        this.isSprinting = false;
        // Recover faster while standing still, slower while jogging
        const rec = moving ? (dirSlope > 0.14 ? 2.5 : 8.5) : 20.0;
        this.stamina = Math.min(100, this.stamina + rec * clampedDt);
      }

      // Compute brisk, responsive running speed (m/s) scaled by user's Speed toggle (1x / 2x / 4x)
      const baseSpeed = (this.isSprinting ? 23.0 : 14.5) * this.speedScale;
      let surfMult = this.currentSurfaceInfo.speed;
      if (this.difficulty === 'pro' && surfMult < 0.7) surfMult *= 0.88; // harsher thorns/undergrowth on Pro

      // Slope multiplier: uphill slows significantly, mild downhill boosts slightly
      let slopeMult = 1.0;
      if (dirSlope > 0) {
        slopeMult = Math.max(0.38, 1.0 - dirSlope * 1.85);
      } else if (dirSlope < 0) {
        slopeMult = Math.min(1.16, 1.0 - dirSlope * 0.45);
      }
      // Fatigue slowdown when stamina is nearly empty
      const fatigueMult = this.stamina < 15 ? (0.72 + (this.stamina / 15) * 0.28) : 1.0;

      const targetSpeed = moving ? (baseSpeed * surfMult * slopeMult * fatigueMult) : 0;
      this.currentSpeed += (targetSpeed - this.currentSpeed) * Math.min(1, clampedDt * 9);

      // Apply movement, clamp inside map bounds, and resolve solid private-property fences/hedges & building walls!
      const prevX = this.pos.x, prevZ = this.pos.z;
      let nextX = Math.max(12, Math.min(this.terrain.worldW - 12, this.pos.x + dirX * this.currentSpeed * clampedDt));
      let nextZ = Math.max(12, Math.min(this.terrain.worldH - 12, this.pos.z + dirZ * this.currentSpeed * clampedDt));
      if (this.collisionResolver) {
        const col = this.collisionResolver(nextX, nextZ, 0.72);
        nextX = col.x;
        nextZ = col.z;
        if (col.blockedByYard && this.onPropertyBump) {
          const nowS = performance.now() * 0.001;
          if (nowS - this.lastBumpNoticeTime > 6.5) {
            this.lastBumpNoticeTime = nowS;
            this.onPropertyBump();
          }
        }
      }
      this.pos.x = nextX;
      this.pos.z = nextZ;
      const distStep = Math.hypot(this.pos.x - prevX, this.pos.z - prevZ);

      // Vertical terrain follow + jump gravity
      const groundY = this.terrain.getY(this.pos.x, this.pos.z);
      if (!this.onGround) {
        this.velY -= 16.5 * clampedDt;
        this.pos.y += this.velY * clampedDt;
        if (this.pos.y <= groundY) {
          this.pos.y = groundY;
          this.velY = 0;
          this.onGround = true;
          if (this.sound) this.sound.playFootstep(this.currentSurfaceInfo.footstep, 1.15);
        }
      } else {
        this.pos.y = groundY;
      }

      // Running stride bob + synchronized footsteps
      let bobOffset = 0;
      if (this.onGround && this.currentSpeed > 0.6) {
        const strideFreq = 1.6 + Math.min(20, this.currentSpeed) * 0.08;
        this.bobPhase += clampedDt * strideFreq * Math.PI * 2;
        bobOffset = Math.sin(this.bobPhase) * (this.isSprinting ? 0.10 : 0.065);

        this.stepAccum += distStep;
        const stepLen = (this.isSprinting ? 4.4 : 3.4) * Math.max(1, this.speedScale * 0.8);
        if (this.stepAccum >= stepLen) {
          this.stepAccum -= stepLen;
          if (this.sound) this.sound.playFootstep(this.currentSurfaceInfo.footstep, this.isSprinting ? 1.0 : 0.72);
        }
      } else {
        this.bobPhase = 0;
      }

      this._syncCamera(bobOffset);
      return distStep;
    }

    _syncCamera(bobOffset) {
      this.camera.position.set(this.pos.x, this.pos.y + this.eyeHeight + bobOffset, this.pos.z);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
      this.camera.rotation.z = 0;
    }
  }

  window.RunnerController = RunnerController;
})();
