// 3D Animated Flowing Rivers, Forest Brooks, and Shimmering Ponds (Ribnik Crnelo, Rodex Pond, Arboretum, etc.)
// All river/stream ribbons are oriented downhill by DEM and animate continuously downstream!
(function () {
  function createWaterTexture(isFlowing) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');

    ctx.fillStyle = isFlowing ? '#2e7ea3' : '#266d8e';
    ctx.fillRect(0, 0, 256, 256);

    // Soft organic ripple bands
    for (let i = 0; i < 90; i++) {
      const x = (i * 59) % 256;
      const y = (i * 97) % 256;
      const w = isFlowing ? (10 + (i % 18)) : (26 + (i % 34));
      const h = isFlowing ? (38 + (i % 46)) : (8 + (i % 12));
      ctx.fillStyle = (i % 3 === 0) ? 'rgba(175, 228, 248, 0.22)' : 'rgba(20, 68, 95, 0.20)';
      ctx.beginPath();
      ctx.ellipse(x, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp sunlit foam & glint streaks along flow axis (Y)
    if (isFlowing) {
      ctx.strokeStyle = 'rgba(235, 248, 255, 0.36)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 36; i++) {
        const x = (i * 37 + 12) % 256;
        const y = (i * 71) % 256;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + 4, y + 18, x - 4, y + 36, x + 2, y + 54);
        ctx.stroke();
      }
    } else {
      // Gentle horizontal sky reflections on calm pond surface
      ctx.fillStyle = 'rgba(210, 238, 252, 0.16)';
      for (let i = 0; i < 55; i++) {
        const x = (i * 67) % 256;
        const y = (i * 43) % 256;
        ctx.fillRect(x, y, 24 + (i % 32), 2.5);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  class WaterSystem {
    constructor(scene, terrain) {
      this.scene = scene;
      this.terrain = terrain;
      this.group = new THREE.Group();
      scene.add(this.group);

      this.riverTex = createWaterTexture(true);
      this.pondTex = createWaterTexture(false);
      this.pondTex.repeat.set(0.06, 0.06);

      this.waterSegments = []; // cached simplified water points for fast water-sound proximity!
      this._buildFlowingRivers();
      this._buildPonds();
    }

    _buildFlowingRivers() {
      const lines = this.terrain.raw.vectorLines || [];
      const positions = [];
      const normals = [];
      const uvs = [];
      const indices = [];
      let vIdx = 0;

      for (let i = 0; i < lines.length; i++) {
        const ln = lines[i];
        const kind = ln[0];
        if (kind !== 70 && kind !== 7 && kind !== 8) continue;
        if (ln.length < 5) continue;

        const halfW = kind === 70 ? 5.2 : (kind === 7 ? 2.2 : 1.6);
        const yLift = kind === 70 ? 0.30 : 0.22;

        // Subdivide polyline every ~14m so the flowing water ribbon hugs the DEM slopes cleanly
        const sub = [];
        for (let k = 1; k < ln.length - 2; k += 2) {
          const x1 = ln[k], z1 = ln[k + 1], x2 = ln[k + 2], z2 = ln[k + 3];
          const segLen = Math.hypot(x2 - x1, z2 - z1);
          const steps = Math.max(1, Math.ceil(segLen / 14.0));
          for (let s = 0; s < steps; s++) {
            const t = s / steps;
            sub.push([x1 + (x2 - x1) * t, z1 + (z2 - z1) * t]);
          }
        }
        sub.push([ln[ln.length - 2], ln[ln.length - 1]]);

        // Record sparse samples for river-sound proximity queries
        for (let s = 0; s < sub.length; s += 3) {
          this.waterSegments.push(sub[s]);
        }

        let cumDist = 0;
        for (let s = 0; s < sub.length; s++) {
          const p = sub[s];
          const prev = sub[Math.max(0, s - 1)];
          const next = sub[Math.min(sub.length - 1, s + 1)];
          if (s > 0) cumDist += Math.hypot(p[0] - prev[0], p[1] - prev[1]);

          const dx = next[0] - prev[0], dz = next[1] - prev[1];
          const len = Math.hypot(dx, dz) || 1;
          const nx = -dz / len, nz = dx / len;

          const lx = p[0] + nx * halfW, lz = p[1] + nz * halfW;
          const rx = p[0] - nx * halfW, rz = p[1] - nz * halfW;
          const yc = this.terrain.getY(p[0], p[1]) + yLift;
          const yl = Math.max(yc, this.terrain.getY(lx, lz) + 0.14);
          const yr = Math.max(yc, this.terrain.getY(rx, rz) + 0.14);

          positions.push(lx, yl, lz, rx, yr, rz);
          normals.push(0, 1, 0, 0, 1, 0);
          const vCoord = cumDist / 16.0;
          uvs.push(0, vCoord, 1, vCoord);

          if (s > 0) {
            const a = vIdx - 2, b = vIdx - 1, c = vIdx, d = vIdx + 1;
            indices.push(a, c, b, b, c, d);
          }
          vIdx += 2;
        }
      }

      if (positions.length === 0) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);

      const mat = new THREE.MeshPhongMaterial({
        map: this.riverTex,
        color: 0xd8f3ff,
        specular: 0x9ed8f0,
        shininess: 75,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide
      });

      const riverMesh = new THREE.Mesh(geo, mat);
      this.group.add(riverMesh);
    }

    _buildPonds() {
      const ponds = this.terrain.raw.ponds || [];
      if (!ponds.length) return;

      const pondMat = new THREE.MeshPhongMaterial({
        map: this.pondTex,
        color: 0xcbeeff,
        specular: 0xbce6ff,
        shininess: 95,
        transparent: true,
        opacity: 0.90,
        side: THREE.DoubleSide
      });

      const reedMat = new THREE.MeshLambertMaterial({ color: 0x4c7032 });
      const cattailMat = new THREE.MeshLambertMaterial({ color: 0x5c3a21 });
      const reedTransforms = [];
      const cattailTransforms = [];
      const dummy = new THREE.Object3D();

      for (let i = 0; i < ponds.length; i++) {
        const poly = ponds[i];
        if (poly.length < 6) continue;

        // Build 2D Shape in (x, -z) plane -> rotateX(-PI/2) puts it cleanly at (x, 0, z)!
        const shape = new THREE.Shape();
        let sumY = 0, maxY = -9999, cnt = 0;
        for (let k = 0; k < poly.length; k += 2) {
          const wx = poly[k], wz = poly[k + 1];
          const wy = this.terrain.getY(wx, wz);
          sumY += wy;
          if (wy > maxY) maxY = wy;
          cnt++;
          if (k === 0) shape.moveTo(wx, -wz);
          else shape.lineTo(wx, -wz);
        }
        shape.closePath();

        // Place pond plane cleanly above terrain depressions so water gleams everywhere
        const waterY = (sumY / cnt) * 0.65 + maxY * 0.35 + 0.28;
        const geo = new THREE.ShapeGeometry(shape);
        geo.rotateX(-Math.PI / 2);

        const mesh = new THREE.Mesh(geo, pondMat);
        mesh.position.y = waterY;
        this.group.add(mesh);

        // Add pond center to sound proximity samples + reeds along pond perimeter!
        let cx = 0, cz = 0;
        for (let k = 0; k < poly.length; k += 2) {
          cx += poly[k]; cz += poly[k + 1];
          if (k % 4 === 0) {
            const wx = poly[k], wz = poly[k + 1];
            const ry = this.terrain.getY(wx, wz);
            for (let r = 0; r < 3; r++) {
              const ox = Math.cos(r * 2.1 + k) * 1.1;
              const oz = Math.sin(r * 2.1 + k) * 1.1;
              dummy.position.set(wx + ox, Math.max(ry, waterY - 0.1) + 0.55, wz + oz);
              dummy.rotation.set((r - 1) * 0.08, r * 1.9, (r % 2 - 0.5) * 0.1);
              dummy.scale.set(1, 0.85 + (r % 3) * 0.22, 1);
              dummy.updateMatrix();
              reedTransforms.push(dummy.matrix.clone());
              if (r === 0) {
                dummy.position.y += 0.42;
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                cattailTransforms.push(dummy.matrix.clone());
              }
            }
          }
        }
        this.waterSegments.push([cx / cnt, cz / cnt]);
      }

      if (reedTransforms.length) {
        const reedGeo = new THREE.CylinderGeometry(0.03, 0.05, 1.45, 4);
        const reedInst = new THREE.InstancedMesh(reedGeo, reedMat, reedTransforms.length);
        for (let i = 0; i < reedTransforms.length; i++) reedInst.setMatrixAt(i, reedTransforms[i]);
        reedInst.instanceMatrix.needsUpdate = true;
        this.group.add(reedInst);
      }
      if (cattailTransforms.length) {
        const catGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.28, 5);
        const catInst = new THREE.InstancedMesh(catGeo, cattailMat, cattailTransforms.length);
        for (let i = 0; i < cattailTransforms.length; i++) catInst.setMatrixAt(i, cattailTransforms[i]);
        catInst.instanceMatrix.needsUpdate = true;
        this.group.add(catInst);
      }
    }

    // Returns 0..1 water sound intensity based on distance to nearest river/stream/pond
    getWaterProximity(wx, wz) {
      let bestD2 = 1e9;
      for (let i = 0; i < this.waterSegments.length; i++) {
        const p = this.waterSegments[i];
        const dx = p[0] - wx, dz = p[1] - wz;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) bestD2 = d2;
      }
      const d = Math.sqrt(bestD2);
      if (d >= 52) return 0;
      return Math.pow(1 - d / 52, 1.6);
    }

    update(dt, timeSec) {
      // Animate rivers flowing smoothly downstream!
      this.riverTex.offset.y -= dt * 0.55;
      this.riverTex.offset.x = Math.sin(timeSec * 0.7) * 0.03;

      // Subtle wind shimmer on calm ponds
      this.pondTex.offset.x = (this.pondTex.offset.x + dt * 0.018) % 1;
      this.pondTex.offset.y = (this.pondTex.offset.y + Math.sin(timeSec * 0.4) * dt * 0.012 + 1) % 1;
    }
  }

  window.WaterSystem = WaterSystem;
})();
