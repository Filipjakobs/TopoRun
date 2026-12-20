// 3D Procedural Slovenian Forest, Meadow Grass, Roads & Landscape Engine (Three.js)
// Features:
//  - 5 Distinct Slovenian Tree Species: Norway Spruce, Silver Birch, European Beech, Slovenian Oak, Scots Pine
//  - Dense, curved-blade swaying Meadow Grass + Wildflower sprigs dynamically following the runner!
//  - Rich forest floor: spreading ferns, cut forestry stumps, mossy logs, boulders, shrubs, & red mushrooms
//  - 4K ground texture (4096x2268) with wide 2-car roads + concrete sidewalks, ponds, & strict road clearance
//  - 3D Animated Flowing Rivers & 20 Shimmering Ponds (WaterSystem) + 88 DTK 25 Topo Symbols + Alps Skybox
(function () {
  function seededHash(x, y, seed) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function createBirchBarkTexture() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ece9e2';
    ctx.fillRect(0, 0, 64, 256);
    // Dark horizontal birch lenticel bands & darker base
    ctx.fillStyle = '#3b3732';
    ctx.fillRect(0, 215, 64, 41);
    for (let i = 0; i < 42; i++) {
      const y = (i * 19 + 7) % 215;
      const x = (i * 23) % 48;
      const w = 10 + (i % 20);
      ctx.fillStyle = (i % 3 === 0) ? '#2f2d2a' : '#6c6862';
      ctx.fillRect(x, y, w, 2 + (i % 3));
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createGroundTexture(terrain) {
    // 4K ground texture (1.5m/px) with textured meadow grass grain, hillshade, 2-car roads + sidewalks & ponds
    const texW = 4096, texH = 2268;
    const canvas = document.createElement('canvas');
    canvas.width = texW;
    canvas.height = texH;
    const ctx = canvas.getContext('2d');

    const baseW = 2048, baseH = 1134;
    const baseC = document.createElement('canvas');
    baseC.width = baseW; baseC.height = baseH;
    const bctx = baseC.getContext('2d');
    const img = bctx.createImageData(baseW, baseH);
    const data = img.data;

    const lx = 0.56, ly = 0.68, lz = 0.47;

    for (let y = 0; y < baseH; y++) {
      const wz = (y / baseH) * terrain.worldH;
      for (let x = 0; x < baseW; x++) {
        const wx = (x / baseW) * terrain.worldW;
        const sid = terrain.getSurfaceId(wx, wz);
        const meta = window.TerrainData.getSurfaceMeta(sid);
        const c = meta.color;

        const n1 = seededHash(x, y, 17) - 0.5;
        const n2 = seededHash(x >> 2, y >> 2, 53) - 0.5;
        const n3 = seededHash(x >> 4, y >> 4, 97) - 0.5;
        const grad = terrain.getGradient(wx, wz);

        const nx = -grad.gx, ny = 1.0, nz = -grad.gz;
        const nLen = Math.sqrt(nx * nx + ny * ny + nz * nz);
        const ndl = Math.max(0.15, (nx * lx + ny * ly + nz * lz) / nLen);
        const shade = 0.72 + ndl * 0.42;

        let r = c[0] + n1 * 22 + n2 * 16 + n3 * 12;
        let g = c[1] + n1 * 24 + n2 * 18 + n3 * 12;
        let b = c[2] + n1 * 14 + n2 * 11 + n3 * 9;

        // Lush Slovenian Google Earth agricultural patchwork (elongated farm strips with tractor lines!)
        if (sid === 0) {
          // Rotate slightly to match real Radomlje/Zice/Dolenje valley field orientation
          const u = wx * 0.94 + wz * 0.34;
          const v = -wx * 0.34 + wz * 0.94;
          const stripU = Math.floor(u / 42.0);
          const stripV = Math.floor(v / 135.0);
          const parcelHash = seededHash(stripU, stripV, 211);
          // Subtle parallel tractor mowing / furrow lines inside each farm strip!
          const furrow = Math.sin(u * 1.15 + stripV * 2.0) * 5.5;
          // Crisp dark hedgerow/border tint right at parcel boundaries
          const edgeU = Math.abs((u / 42.0) - Math.round(u / 42.0));
          const edgeV = Math.abs((v / 135.0) - Math.round(v / 135.0));
          const borderShade = (edgeU < 0.035 || edgeV < 0.015) ? 0.86 : 1.0;

          if (parcelHash < 0.16) {
            // Golden-tan cut wheat / dry hay field (very visible on jasen-satelit!)
            r = 166 + n1 * 18 + furrow; g = 152 + n1 * 16 + furrow; b = 96 + n1 * 12;
          } else if (parcelHash < 0.28) {
            // Rich ploughed Slovenian brown earth strip
            r = 118 + n1 * 18 + furrow; g = 96 + n1 * 15 + furrow; b = 72 + n1 * 12;
          } else if (parcelHash < 0.54) {
            // Deep green clover / corn crop strip
            r = 86 + n1 * 16 + furrow; g = 122 + n1 * 18 + furrow; b = 58 + n1 * 12;
          } else if (parcelHash < 0.82) {
            // Classic sunlit Slovenian hay pasture
            r = 118 + n1 * 18 + furrow; g = 148 + n1 * 20 + furrow; b = 72 + n1 * 12;
          } else {
            // Fresh emerald meadow with wildflowers
            r = 132 + n1 * 18 + furrow; g = 160 + n1 * 20 + furrow; b = 78 + n1 * 12;
            if (n1 > 0.46) { r += 48; g += 44; b -= 8; }
            else if (n1 < -0.47) { r += 44; g += 44; b += 38; }
          }
          r *= borderShade; g *= borderShade; b *= borderShade;
        } else if (sid === 11) {
          // Mowed sports pitch / schoolyard grass (Sportni park Radomlje & Start Schoolyard!)
          const mowStripe = (Math.floor(wx / 7.0) % 2 === 0) ? 7 : -7;
          r = 98 + mowStripe + n1 * 12; g = 148 + mowStripe + n1 * 14; b = 66 + n1 * 10;
        } else if (sid === 1 || sid === 2) {
          // Rich mottled forest floor (pine needles, mossy green patches, fallen autumn beech leaves)
          const dapple = seededHash(x >> 3, y >> 3, 313);
          const leafPatch = seededHash(x >> 4, y >> 4, 617);
          const fShade = (sid === 2 ? 0.74 : 0.85) + dapple * 0.24;
          if (leafPatch > 0.68) { r += 22; g += 6; b -= 10; } // warm rust-brown beech leaf litter
          else if (leafPatch < 0.28) { r -= 12; g += 18; b -= 8; } // lush mossy forest floor
          r *= fShade; g *= fShade; b *= fShade;
        } else if (sid === 5 || sid === 6 || sid === 7 || sid === 8) {
          r = 122 + n1 * 16 + n2 * 12;
          g = 142 + n1 * 18 + n2 * 12;
          b = 82 + n1 * 10 + n2 * 8;
        } else if (sid === 9 || sid === 10) {
          r = 88 + n2 * 14; g = 116 + n2 * 16; b = 78 + n2 * 14;
        }

        const rockTint = Math.min(1, Math.max(0, (grad.slope - 0.34) * 2.1));
        if (rockTint > 0 && sid !== 5 && sid !== 9) {
          r = r * (1 - rockTint * 0.45) + 132 * rockTint * 0.45;
          g = g * (1 - rockTint * 0.45) + 124 * rockTint * 0.45;
          b = b * (1 - rockTint * 0.45) + 112 * rockTint * 0.45;
        }

        r *= shade; g *= shade; b *= shade;

        const idx = (y * baseW + x) * 4;
        data[idx]     = Math.max(0, Math.min(255, r));
        data[idx + 1] = Math.max(0, Math.min(255, g));
        data[idx + 2] = Math.max(0, Math.min(255, b));
        data[idx + 3] = 255;
      }
    }
    bctx.putImageData(img, 0, 0);
    ctx.drawImage(baseC, 0, 0, texW, texH);

    const sx = texW / terrain.worldW;
    const sz = texH / terrain.worldH;
    const pxPerM = (sx + sz) * 0.5;

    // Draw neat mowed garden lawns beneath fenced residential homes (looks super realistic like Google Earth!)
    const bldsForLawn = terrain.raw.buildings || [];
    for (let i = 0; i < bldsForLawn.length; i++) {
      const b = bldsForLawn[i];
      if (b[5] !== 0 && b[5] !== 1 && b[5] !== 7) continue;
      ctx.save();
      ctx.translate(b[0] * sx, b[1] * sz);
      ctx.rotate((b[4] * Math.PI) / 180);
      const lw = (b[2] + 5.2) * pxPerM;
      const ld = (b[3] + 5.2) * pxPerM;
      ctx.fillStyle = (i % 2 === 0) ? '#5e8840' : '#689146';
      ctx.fillRect(-lw * 0.5, -ld * 0.5, lw, ld);
      ctx.restore();
    }

    // Draw all 20 OSM Ponds (sandy/reedy banks + deep pond bed beneath our 3D shimmering water meshes!)
    const ponds = terrain.raw.ponds || [];
    for (let i = 0; i < ponds.length; i++) {
      const poly = ponds[i];
      if (poly.length < 6) continue;
      ctx.beginPath();
      ctx.moveTo(poly[0] * sx, poly[1] * sz);
      for (let k = 2; k < poly.length; k += 2) ctx.lineTo(poly[k] * sx, poly[k + 1] * sz);
      ctx.closePath();
      ctx.strokeStyle = '#7e8664';
      ctx.lineWidth = Math.max(3, 4.5 * pxPerM);
      ctx.stroke();
      ctx.fillStyle = '#245d78';
      ctx.fill();
    }

    // Draw ALL 1,200+ crisp OSM vector roads (wide 2-car roads + concrete sidewalks!), tracks, footpaths & riverbanks
    const lines = terrain.raw.vectorLines || [];
    if (lines.length) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const drawPass = (targetKind, widthM, strokeStyle, dashPx) => {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = Math.max(1.5, widthM * pxPerM);
        ctx.setLineDash(dashPx || []);
        ctx.beginPath();
        for (let i = 0; i < lines.length; i++) {
          const ln = lines[i];
          if (ln[0] !== targetKind || ln.length < 5) continue;
          ctx.moveTo(ln[1] * sx, ln[2] * sz);
          for (let k = 3; k < ln.length; k += 2) ctx.lineTo(ln[k] * sx, ln[k + 1] * sz);
        }
        ctx.stroke();
      };

      const drawSidewalkPass = (targetKind, offsetM, widthM, strokeStyle) => {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = Math.max(1.4, widthM * pxPerM);
        ctx.setLineDash([]);
        ctx.beginPath();
        for (let i = 0; i < lines.length; i++) {
          const ln = lines[i];
          if (ln[0] !== targetKind || ln.length < 5) continue;
          for (let k = 1; k < ln.length - 2; k += 2) {
            const x1 = ln[k], z1 = ln[k + 1], x2 = ln[k + 2], z2 = ln[k + 3];
            const dx = x2 - x1, dz = z2 - z1;
            const len = Math.hypot(dx, dz);
            if (len < 0.2) continue;
            const nx = -dz / len, nz = dx / len;
            ctx.moveTo((x1 + nx * offsetM) * sx, (z1 + nz * offsetM) * sz);
            ctx.lineTo((x2 + nx * offsetM) * sx, (z2 + nz * offsetM) * sz);
          }
        }
        ctx.stroke();
      };

      // 1. River/Stream pebbled beds (3D flowing ribbons ride on top!)
      drawPass(70, 16.5, '#969386');
      drawPass(70, 10.6, '#2d6c8c');
      drawPass(7,  6.4,  '#7d846c');
      drawPass(7,  4.0,  '#327494');
      drawPass(8,  3.8,  '#3c6b74');

      // 2. Footpaths & Unmapped Logging Tracks
      drawPass(5,  2.8,  '#9d8460');
      drawPass(6,  4.0,  '#7a5e42');

      // 3. Forest Gravel Roads
      drawPass(4,  6.6,  '#8c7e64');
      drawPass(4,  5.0,  '#d2c4a6');

      // 4. Service Roads
      drawPass(3,  6.2,  '#9fa29c');
      drawPass(3,  5.0,  '#666c73');

      // 5. Village & Residential 2-Car Streets + Concrete Sidewalk
      drawPass(2,  8.8,  '#8d918b');
      drawSidewalkPass(2, 4.7, 2.2, '#b8b7b0');
      drawSidewalkPass(2, 4.7, 1.8, '#d4d3cc');
      drawPass(2,  7.4,  '#4c5158');

      // 6. Main 2-Lane Roads + Concrete Sidewalks + White Lane Markings
      drawPass(1,  11.6, '#8f928c');
      drawSidewalkPass(1,  5.6, 2.5, '#9ea09b');
      drawSidewalkPass(1,  5.6, 2.1, '#d8d7d0');
      drawSidewalkPass(1, -5.6, 2.0, '#cfcec7');
      drawPass(1,  9.2,  '#3d4248');
      drawSidewalkPass(1,  4.1, 0.35, 'rgba(244,246,248,0.65)');
      drawSidewalkPass(1, -4.1, 0.35, 'rgba(244,246,248,0.65)');
      drawPass(1,  0.42, 'rgba(248,250,252,0.85)', [8, 10]);
      ctx.setLineDash([]);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 8;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function mergeGeometries(geos) {
    let totalVerts = 0;
    for (const g of geos) {
      const ng = g.index ? g.toNonIndexed() : g;
      totalVerts += ng.attributes.position.count;
    }
    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    let offset = 0;
    for (const g of geos) {
      const ng = g.index ? g.toNonIndexed() : g;
      ng.computeVertexNormals();
      pos.set(ng.attributes.position.array, offset * 3);
      norm.set(ng.attributes.normal.array, offset * 3);
      offset += ng.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    return out;
  }

  // Species 1: Norway Spruce (5-tier deep evergreen)
  function createSpruceCrownGeometry() {
    const tiers = [
      { r: 2.8, h: 4.5, y: 4.5 },
      { r: 2.4, h: 4.2, y: 7.0 },
      { r: 1.9, h: 3.9, y: 9.4 },
      { r: 1.4, h: 3.5, y: 11.6 },
      { r: 0.85, h: 2.9, y: 13.6 }
    ];
    return mergeGeometries(tiers.map((t, idx) => {
      const g = new THREE.ConeGeometry(t.r, t.h, 8);
      g.rotateY(idx * 0.42);
      g.translate(0, t.y, 0);
      return g;
    }));
  }

  // Species 2: Scots Pine (tall bare lower trunk + broad flat umbrella crown up high!)
  function createPineCrownGeometry() {
    const puffs = [
      { r: 3.1, x: 0,    y: 13.4, z: 0,    sy: 0.52 },
      { r: 2.3, x: 2.1,  y: 12.8, z: 1.2,  sy: 0.48 },
      { r: 2.2, x: -2.0, y: 13.0, z: -1.1, sy: 0.50 },
      { r: 2.0, x: -0.9, y: 14.3, z: 1.6,  sy: 0.45 },
      { r: 1.8, x: 1.1,  y: 14.2, z: -1.5, sy: 0.46 }
    ];
    return mergeGeometries(puffs.map(p => {
      const g = new THREE.DodecahedronGeometry(p.r, 1);
      g.scale(1.15, p.sy, 1.15);
      g.translate(p.x, p.y, p.z);
      return g;
    }));
  }

  // Species 3: Silver Birch (slender graceful crown of airy bright-lime foliage)
  function createBirchCrownGeometry() {
    const puffs = [
      { r: 2.0, x: 0,    y: 8.6,  z: 0 },
      { r: 1.6, x: 1.2,  y: 7.6,  z: 0.7 },
      { r: 1.5, x: -1.1, y: 8.0,  z: -0.8 },
      { r: 1.5, x: 0.4,  y: 10.4, z: -0.5 },
      { r: 1.3, x: -0.5, y: 11.4, z: 0.4 }
    ];
    return mergeGeometries(puffs.map(p => {
      const g = new THREE.DodecahedronGeometry(p.r, 0);
      g.scale(0.95, 1.18, 0.95);
      g.translate(p.x, p.y, p.z);
      return g;
    }));
  }

  // Species 4: European Beech (branching trunk + lush layered emerald canopy)
  function createBeechTrunkGeometry() {
    const parts = [];
    const main = new THREE.CylinderGeometry(0.20, 0.40, 8.2, 7);
    main.translate(0, 4.1, 0);
    parts.push(main);
    const b1 = new THREE.CylinderGeometry(0.09, 0.17, 3.8, 5);
    b1.rotateZ(0.55); b1.translate(-1.0, 8.3, 0.3);
    parts.push(b1);
    const b2 = new THREE.CylinderGeometry(0.09, 0.16, 3.6, 5);
    b2.rotateZ(-0.52); b2.rotateY(0.8); b2.translate(0.9, 8.5, -0.5);
    parts.push(b2);
    return mergeGeometries(parts);
  }

  function createBeechCrownGeometry() {
    const lobes = [
      { r: 3.1, x: 0,    y: 10.2, z: 0 },
      { r: 2.4, x: 1.9,  y: 9.2,  z: 1.0 },
      { r: 2.3, x: -1.8, y: 9.5,  z: -1.1 },
      { r: 2.2, x: -0.9, y: 11.2, z: 1.5 },
      { r: 2.1, x: 1.1,  y: 11.4, z: -1.3 },
      { r: 1.8, x: 0.2,  y: 12.6, z: 0.2 }
    ];
    return mergeGeometries(lobes.map(l => {
      const g = new THREE.DodecahedronGeometry(l.r, 1);
      g.scale(1.08, 0.82, 1.08);
      g.translate(l.x, l.y, l.z);
      return g;
    }));
  }

  // Species 5: Slovenian Oak (sturdy wide trunk + broad spreading olive/amber-green crown!)
  function createOakTrunkGeometry() {
    const parts = [];
    const main = new THREE.CylinderGeometry(0.32, 0.56, 6.4, 7);
    main.translate(0, 3.2, 0);
    parts.push(main);
    const b1 = new THREE.CylinderGeometry(0.14, 0.24, 4.4, 5);
    b1.rotateZ(0.75); b1.translate(-1.6, 6.8, 0.4);
    parts.push(b1);
    const b2 = new THREE.CylinderGeometry(0.14, 0.24, 4.2, 5);
    b2.rotateZ(-0.72); b2.rotateY(1.1); b2.translate(1.4, 7.0, -0.8);
    parts.push(b2);
    return mergeGeometries(parts);
  }

  function createOakCrownGeometry() {
    const lobes = [
      { r: 3.6, x: 0,    y: 9.4,  z: 0 },
      { r: 2.9, x: 2.6,  y: 8.6,  z: 1.2 },
      { r: 2.8, x: -2.5, y: 8.8,  z: -1.3 },
      { r: 2.5, x: -1.4, y: 10.6, z: 2.0 },
      { r: 2.5, x: 1.6,  y: 10.4, z: -1.9 },
      { r: 2.1, x: 0.0,  y: 11.8, z: 0.0 }
    ];
    return mergeGeometries(lobes.map(l => {
      const g = new THREE.DodecahedronGeometry(l.r, 1);
      g.scale(1.18, 0.78, 1.18);
      g.translate(l.x, l.y, l.z);
      return g;
    }));
  }

  function createBushGeometry() {
    const parts = [
      { r: 1.05, x: 0,     y: 0.78, z: 0 },
      { r: 0.80, x: 0.72,  y: 0.58, z: 0.4 },
      { r: 0.75, x: -0.68, y: 0.62, z: -0.45 },
      { r: 0.68, x: 0.12,  y: 1.15, z: -0.35 }
    ].map(l => {
      const g = new THREE.DodecahedronGeometry(l.r, 0);
      g.scale(1.15, 0.82, 1.15);
      g.translate(l.x, l.y, l.z);
      return g;
    });
    return mergeGeometries(parts);
  }

  // Spreading multi-frond Forest Fern rosette!
  function createFernGeometry() {
    const parts = [];
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2 + (i % 2) * 0.2;
      const g = new THREE.ConeGeometry(0.16, 1.05, 3);
      g.scale(1.0, 1.0, 0.22); // flat leaf frond!
      g.rotateX(0.95);
      g.rotateY(ang);
      g.translate(Math.sin(ang) * 0.35, 0.32, Math.cos(ang) * 0.35);
      parts.push(g);
    }
    return mergeGeometries(parts);
  }

  // Realistic Curved Multi-Blade Meadow Grass Tuft (7 slender tapered blades fanning naturally!)
  function createMeadowGrassGeometry() {
    const positions = [];
    const normals = [];
    const blades = 7;

    for (let i = 0; i < blades; i++) {
      const ang = (i / blades) * Math.PI * 2 + (i % 2) * 0.37;
      const rad = 0.08 + (i % 3) * 0.14;
      const bx = Math.cos(ang) * rad;
      const bz = Math.sin(ang) * rad;
      const h = 0.42 + (i % 3) * 0.16; // 42..74cm natural meadow grass height
      const lean = 0.18 + (i % 2) * 0.14;
      const bw = 0.042;

      const ca = Math.cos(ang), sa = Math.sin(ang);
      // Side perpendicular vector for blade width
      const px = -sa * bw, pz = ca * bw;
      // Mid and tip bend outward along blade angle
      const mx = bx + ca * (lean * 0.45), mz = bz + sa * (lean * 0.45), my = h * 0.55;
      const tx = bx + ca * lean, tz = bz + sa * lean, ty = h;

      const p0 = [bx - px, 0, bz - pz];
      const p1 = [bx + px, 0, bz + pz];
      const p2 = [mx - px * 0.65, my, mz - pz * 0.65];
      const p3 = [mx + px * 0.65, my, mz + pz * 0.65];
      const p4 = [tx, ty, tz];

      // 3 triangles forming a graceful curved tapered grass blade (double-sided mat)
      positions.push(
        ...p0, ...p1, ...p2,
        ...p1, ...p3, ...p2,
        ...p2, ...p3, ...p4
      );
      for (let v = 0; v < 9; v++) normals.push(0, 1, 0);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    return geo;
  }

  // Wildflower bloom sprig (daisy / buttercup top above thin green stem)
  function createWildflowerGeometry() {
    const g = new THREE.OctahedronGeometry(0.085, 0);
    g.scale(1.2, 0.55, 1.2);
    g.translate(0, 0.54, 0);
    return g;
  }

  function createControlFlagMesh(labelText, isStart, isFinish) {
    const group = new THREE.Group();

    const stake = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.045, 1.75, 6),
      new THREE.MeshLambertMaterial({ color: 0x6b4c32 })
    );
    stake.position.y = 0.87;
    group.add(stake);

    const flagCanvas = document.createElement('canvas');
    flagCanvas.width = 128; flagCanvas.height = 128;
    const fctx = flagCanvas.getContext('2d');
    if (isStart) {
      fctx.fillStyle = '#ffffff'; fctx.fillRect(0, 0, 128, 128);
      fctx.fillStyle = '#c81d98';
      fctx.beginPath(); fctx.moveTo(64, 14); fctx.lineTo(114, 108); fctx.lineTo(14, 108); fctx.closePath(); fctx.fill();
    } else if (isFinish) {
      fctx.fillStyle = '#c81d98'; fctx.fillRect(0, 0, 128, 128);
      fctx.fillStyle = '#ffffff'; fctx.fillRect(14, 14, 100, 100);
      fctx.fillStyle = '#ff5a00'; fctx.fillRect(28, 28, 72, 72);
    } else {
      fctx.fillStyle = '#ffffff'; fctx.fillRect(0, 0, 128, 128);
      fctx.fillStyle = '#ff5500';
      fctx.beginPath(); fctx.moveTo(0, 128); fctx.lineTo(128, 0); fctx.lineTo(128, 128); fctx.closePath(); fctx.fill();
    }
    const prism = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.48, 3, 1, true),
      new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(flagCanvas), side: THREE.DoubleSide })
    );
    prism.position.y = 1.25;
    group.add(prism);

    const si = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.09, 0.16),
      new THREE.MeshLambertMaterial({ color: 0x1e2228 })
    );
    si.position.y = 1.78;
    group.add(si);

    if (isStart || isFinish) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.07, 4.2, 6),
        new THREE.MeshLambertMaterial({ color: 0xe6e6e6 })
      );
      pole.position.y = 2.1;
      group.add(pole);
      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.5, 0.09),
        new THREE.MeshLambertMaterial({ color: isStart ? 0x22a858 : 0xd92662 })
      );
      banner.position.y = 3.9;
      group.add(banner);
    }

    const signCanvas = document.createElement('canvas');
    signCanvas.width = 160; signCanvas.height = 64;
    const sctx = signCanvas.getContext('2d');
    sctx.fillStyle = 'rgba(20, 24, 28, 0.88)';
    sctx.fillRect(0, 0, 160, 64);
    sctx.strokeStyle = isFinish ? '#ff3b7f' : (isStart ? '#38d97c' : '#ff6b1a');
    sctx.lineWidth = 6;
    sctx.strokeRect(3, 3, 154, 58);
    sctx.fillStyle = '#ffffff';
    sctx.font = 'bold 34px sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText(labelText, 80, 34);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(signCanvas),
      depthTest: true
    }));
    sprite.scale.set(1.25, 0.5, 1);
    sprite.position.y = isStart || isFinish ? 4.6 : 2.25;
    group.add(sprite);

    group.userData = { prism, baseRot: Math.random() * 6.28 };
    return group;
  }

  class ForestEngine {
    constructor(container, terrain) {
      this.container = container;
      this.terrain = terrain;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xb8d7ef);
      this.scene.fog = new THREE.FogExp2(0xc7dff0, 0.00145);

      this.camera = new THREE.PerspectiveCamera(72, container.clientWidth / container.clientHeight, 0.2, 4200);
      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      this.renderer.setSize(container.clientWidth, container.clientHeight);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (THREE.ACESFilmicToneMapping) {
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.04;
      }
      container.appendChild(this.renderer.domElement);

      this.chunkSize = 150;
      this.activeChunks = new Map();
      this.activeBldChunks = new Map();
      this.lastChunkKey = '';
      this.lastGrassCellKey = '';
      this.controlMeshes = [];
      this.grassWindUniform = { value: 0 };

      this.buildingFactory = new window.BuildingFactory();
      this.symbolFactory = new window.SymbolFactory();
      this.skyEnv = new window.SkyEnvironment(this.scene);

      this._indexBuildingsIntoChunks();
      this._initLights();
      this._initTerrainMesh();
      this.waterSystem = new window.WaterSystem(this.scene, this.terrain);
      this._initSharedVegetationAssets();
      this._initDynamicMeadowGrass();
      this._initPowerlines();
      this._initAlwaysVisibleLandmarks();
      this._initTopoSymbols();

      this._onResize = () => {
        if (!this.container.clientWidth) return;
        this.camera.aspect = this.container.clientWidth / this.container.clientHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
      };
      window.addEventListener('resize', this._onResize);
    }

    _indexBuildingsIntoChunks() {
      this.buildingsByChunk = new Map();
      this.signatureBuildings = [];
      this.churchCoords = [];
      const list = this.terrain.raw.buildings || [];
      const cs = this.chunkSize;
      const sPt = this.terrain.pxToWorld(this.terrain.raw.defaultStart.px, this.terrain.raw.defaultStart.py);
      const fPt = this.terrain.pxToWorld(this.terrain.raw.defaultFinish.px, this.terrain.raw.defaultFinish.py);

      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const angRad = (b[4] * Math.PI) / 180;
        const cos = Math.cos(angRad), sin = Math.sin(angRad);
        const obj = {
          wx: b[0], wz: b[1], wM: b[2], dM: b[3], angDeg: b[4], typeId: b[5], idx: i,
          cos, sin, hasFence: false, yardW: b[2], yardD: b[3], collHW: b[2] * 0.5 + 0.4, collHD: b[3] * 0.5 + 0.4
        };

        // Add private-property fences/hedges around residential homes (Types 0, 1, 7)
        // ensuring zero road overlap and keeping Start/Finish open!
        const isResidential = (obj.typeId === 0 || obj.typeId === 1 || obj.typeId === 7);
        const nearStartOrFinish = Math.hypot(obj.wx - sPt.x, obj.wz - sPt.z) < 28 || Math.hypot(obj.wx - fPt.x, obj.wz - fPt.z) < 22;
        if (isResidential && !nearStartOrFinish) {
          // Try yard margin 5.2m -> shrink cleanly if close to any road/sidewalk!
          let chosenMargin = 0;
          for (const margin of [5.2, 3.4, 2.0]) {
            const hw = (obj.wM + margin) * 0.5;
            const hd = (obj.dM + margin) * 0.5;
            let clearOfRoad = true;
            const testPts = [[hw, hd], [-hw, hd], [hw, -hd], [-hw, -hd], [hw, 0], [-hw, 0], [0, hd], [0, -hd]];
            for (let t = 0; t < testPts.length; t++) {
              const tx = obj.wx + testPts[t][0] * cos - testPts[t][1] * sin;
              const tz = obj.wz + testPts[t][0] * sin + testPts[t][1] * cos;
              if (this.terrain.getRoadDistM(tx, tz) < 0.75) { clearOfRoad = false; break; }
            }
            if (clearOfRoad) { chosenMargin = margin; break; }
          }
          if (chosenMargin > 0) {
            obj.hasFence = true;
            obj.yardW = obj.wM + chosenMargin;
            obj.yardD = obj.dM + chosenMargin;
            obj.collHW = obj.yardW * 0.5 + 0.25;
            obj.collHD = obj.yardD * 0.5 + 0.25;
          }
        }

        if (obj.typeId === 4 || obj.typeId === 5) this.signatureBuildings.push(obj);
        if (obj.typeId === 5) this.churchCoords.push([obj.wx, obj.wz]);
        const cx = Math.floor(obj.wx / cs);
        const cz = Math.floor(obj.wz / cs);
        const key = `${cx},${cz}`;
        if (!this.buildingsByChunk.has(key)) this.buildingsByChunk.set(key, []);
        this.buildingsByChunk.get(key).push(obj);
      }
    }

    // Oriented-Box Collision Resolver: prevents player from walking through fenced/hedged private yards or building walls!
    resolvePlayerCollision(wx, wz, playerRadius) {
      const cs = this.chunkSize;
      const cx = Math.floor(wx / cs), cz = Math.floor(wz / cs);
      let x = wx, z = wz;
      let blocked = false;
      let blockedByYard = false;

      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const list = this.buildingsByChunk.get(`${cx + dx},${cz + dz}`);
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const b = list[i];
            const maxR = Math.max(b.collHW, b.collHD) + playerRadius + 2.0;
            if (Math.abs(x - b.wx) > maxR || Math.abs(z - b.wz) > maxR) continue;

            // Transform player position into building's local oriented frame
            const relX = x - b.wx, relZ = z - b.wz;
            const lx =  relX * b.cos + relZ * b.sin;
            const lz = -relX * b.sin + relZ * b.cos;

            const limX = b.collHW + playerRadius;
            const limZ = b.collHD + playerRadius;
            if (Math.abs(lx) < limX && Math.abs(lz) < limZ) {
              // Push out along shallowest penetration axis so runner glides smoothly along fence/hedge/wall!
              const penX = limX - Math.abs(lx);
              const penZ = limZ - Math.abs(lz);
              let nlx = lx, nlz = lz;
              if (penX < penZ) nlx = (lx >= 0 ? limX : -limX);
              else nlz = (lz >= 0 ? limZ : -limZ);

              // Transform back to world coordinates
              x = b.wx + nlx * b.cos - nlz * b.sin;
              z = b.wz + nlx * b.sin + nlz * b.cos;
              blocked = true;
              if (b.hasFence) blockedByYard = true;
            }
          }
        }
      }
      return { x, z, blocked, blockedByYard };
    }

    // Check if player is inside a village/residential neighborhood (for dynamic Village audio!)
    getVillageDensityAround(wx, wz) {
      const cs = this.chunkSize;
      const cx = Math.floor(wx / cs), cz = Math.floor(wz / cs);
      let nearCount = 0;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const list = this.buildingsByChunk.get(`${cx + dx},${cz + dz}`);
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const b = list[i];
            if (Math.hypot(b.wx - wx, b.wz - wz) < 105) nearCount++;
          }
        }
      }
      return Math.min(1, nearCount / 7);
    }

    isNearChurch(wx, wz) {
      for (let i = 0; i < this.churchCoords.length; i++) {
        if (Math.hypot(this.churchCoords[i][0] - wx, this.churchCoords[i][1] - wz) < 620) return true;
      }
      return false;
    }

    _initLights() {
      const hemi = new THREE.HemisphereLight(0xd9efff, 0x4b593c, 0.78);
      this.scene.add(hemi);

      // Warm late-morning Slovenian sun casting real-time soft shadows within ±75m around runner!
      const sun = new THREE.DirectionalLight(0xfff3d4, 1.18);
      sun.position.set(120, 175, 95);
      sun.castShadow = true;
      sun.shadow.mapSize.width = 1024;
      sun.shadow.mapSize.height = 1024;
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 420;
      const d = 76;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.0008;
      this.sunLight = sun;
      this.scene.add(sun);
      this.scene.add(sun.target);

      const rim = new THREE.DirectionalLight(0x9ec4e8, 0.28);
      rim.position.set(-220, 150, -240);
      this.scene.add(rim);
    }

    _initTerrainMesh() {
      const t = this.terrain;
      const segX = 440, segZ = 244;
      const geo = new THREE.PlaneGeometry(t.worldW, t.worldH, segX, segZ);
      geo.rotateX(-Math.PI / 2);
      geo.translate(t.worldW * 0.5, 0, t.worldH * 0.5);

      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setY(i, t.getY(pos.getX(i), pos.getZ(i)));
      }
      geo.computeVertexNormals();

      const mapTex = createGroundTexture(t);
      this.terrainMesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: mapTex, color: 0xffffff }));
      this.terrainMesh.receiveShadow = true;
      this.scene.add(this.terrainMesh);
    }

    _initSharedVegetationAssets() {
      this.geoms = {
        spruceTrunk: new THREE.CylinderGeometry(0.18, 0.38, 7.6, 7),
        spruceCrown: createSpruceCrownGeometry(),
        pineTrunk:   new THREE.CylinderGeometry(0.17, 0.34, 13.0, 7),
        pineCrown:   createPineCrownGeometry(),
        birchTrunk:  new THREE.CylinderGeometry(0.11, 0.22, 8.8, 7),
        birchCrown:  createBirchCrownGeometry(),
        beechTrunk:  createBeechTrunkGeometry(),
        beechCrown:  createBeechCrownGeometry(),
        oakTrunk:    createOakTrunkGeometry(),
        oakCrown:    createOakCrownGeometry(),
        bush:        createBushGeometry(),
        fern:        createFernGeometry(),
        grassTuft:   createMeadowGrassGeometry(),
        flower:      createWildflowerGeometry(),
        rock:        new THREE.DodecahedronGeometry(0.95, 0),
        log:         new THREE.CylinderGeometry(0.24, 0.28, 4.8, 6),
        stump:       new THREE.CylinderGeometry(0.28, 0.38, 0.72, 7),
        mushroomCap: new THREE.ConeGeometry(0.16, 0.14, 6)
      };
      this.geoms.spruceTrunk.translate(0, 3.8, 0);
      this.geoms.pineTrunk.translate(0, 6.5, 0);
      this.geoms.birchTrunk.translate(0, 4.4, 0);
      this.geoms.log.rotateZ(Math.PI / 2);
      this.geoms.log.translate(0, 0.22, 0);
      this.geoms.stump.translate(0, 0.34, 0);
      this.geoms.mushroomCap.translate(0, 0.24, 0);

      const birchBarkTex = createBirchBarkTexture();

      this.mats = {
        spruceTrunk: new THREE.MeshLambertMaterial({ color: 0x563926 }),
        spruceCrown: new THREE.MeshLambertMaterial({ color: 0x264c29 }),
        pineTrunk:   new THREE.MeshLambertMaterial({ color: 0x8f5534 }), // classic Scots pine orange-red bark!
        pineCrown:   new THREE.MeshLambertMaterial({ color: 0x355e33 }),
        birchTrunk:  new THREE.MeshLambertMaterial({ map: birchBarkTex }), // white & black birch bark!
        birchCrown:  new THREE.MeshLambertMaterial({ color: 0x7da642 }), // bright sunlit birch foliage!
        beechTrunk:  new THREE.MeshLambertMaterial({ color: 0x7b756b }),
        beechCrown:  new THREE.MeshLambertMaterial({ color: 0x487a33 }),
        oakTrunk:    new THREE.MeshLambertMaterial({ color: 0x4d3a2c }),
        oakCrown:    new THREE.MeshLambertMaterial({ color: 0x5c7c32 }), // warmer olive-green oak!
        edgeBush:    new THREE.MeshLambertMaterial({ color: 0x3b6327 }),
        autumnBush:  new THREE.MeshLambertMaterial({ color: 0x7e642b }), // warm golden-bronze shrub accent!
        thornBush:   new THREE.MeshLambertMaterial({ color: 0x504929 }),
        fern:        new THREE.MeshLambertMaterial({ color: 0x3b7e31 }),
        rock:        new THREE.MeshLambertMaterial({ color: 0x7d807a }),
        log:         new THREE.MeshLambertMaterial({ color: 0x624933 }),
        stump:       new THREE.MeshLambertMaterial({ color: 0x8e6b46 }),
        mushroom:    new THREE.MeshLambertMaterial({ color: 0xc92a2a })
      };
    }

    // Dedicated Dense Animated Grass & Wildflower Ring right around the runner!
    _initDynamicMeadowGrass() {
      const grassMat = new THREE.MeshLambertMaterial({
        color: 0x749e42,
        side: THREE.DoubleSide
      });
      // Inject gentle live vertex wind sway into grass blades!
      const windU = this.grassWindUniform;
      grassMat.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = windU;
        shader.vertexShader = 'uniform float uWindTime;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float hFactor = max(0.0, position.y);
           #ifdef USE_INSTANCING
             float phase = instanceMatrix[3][0] * 0.17 + instanceMatrix[3][2] * 0.13;
           #else
             float phase = 0.0;
           #endif
           transformed.x += sin(uWindTime * 2.2 + phase) * 0.14 * hFactor * hFactor;
           transformed.z += cos(uWindTime * 1.7 + phase * 1.3) * 0.09 * hFactor * hFactor;`
        );
      };

      const flowerMat = new THREE.MeshLambertMaterial({ color: 0xffffff });

      this.maxGrassInstances = 4600;
      this.grassInst = new THREE.InstancedMesh(this.geoms.grassTuft, grassMat, this.maxGrassInstances);
      this.grassInst.count = 0;
      this.grassInst.frustumCulled = false;
      this.scene.add(this.grassInst);

      this.maxFlowerInstances = 650;
      this.flowerInst = new THREE.InstancedMesh(this.geoms.flower, flowerMat, this.maxFlowerInstances);
      this.flowerInst.count = 0;
      this.flowerInst.frustumCulled = false;
      this.scene.add(this.flowerInst);
    }

    _updateDynamicMeadowGrass(wx, wz) {
      // Repopulate dense 72m x 72m swaying grass ring whenever player moves 10m
      const cellX = Math.floor(wx / 10);
      const cellZ = Math.floor(wz / 10);
      const key = `${cellX},${cellZ}`;
      if (key === this.lastGrassCellKey) return;
      this.lastGrassCellKey = key;

      const dummy = new THREE.Object3D();
      const col = new THREE.Color();
      let gCount = 0, fCount = 0;

      const radius = 38; // 76m diameter lush grass field around the runner!
      const step = 1.65;
      const startX = Math.floor((wx - radius) / step);
      const endX = Math.floor((wx + radius) / step);
      const startZ = Math.floor((wz - radius) / step);
      const endZ = Math.floor((wz + radius) / step);
      const cs = this.chunkSize;

      for (let iz = startZ; iz <= endZ; iz++) {
        for (let ix = startX; ix <= endX; ix++) {
          if (gCount >= this.maxGrassInstances) break;
          const jx = seededHash(ix, iz, 911) * step;
          const jz = seededHash(ix, iz, 919) * step;
          const gx = ix * step + jx;
          const gz = iz * step + jz;

          const dist2 = (gx - wx) * (gx - wx) + (gz - wz) * (gz - wz);
          if (dist2 > radius * radius) continue;
          if (gx < 10 || gz < 10 || gx > this.terrain.worldW - 10 || gz > this.terrain.worldH - 10) continue;

          // Keep roads, sidewalks, water, and building interiors 100% clear!
          if (this.terrain.getRoadDistM(gx, gz) < 1.35) continue;
          const sid = this.terrain.getSurfaceId(gx, gz);
          if (sid === 5 || sid === 6 || sid === 7 || sid === 8 || sid === 9) continue;

          // Dense on meadows/powerlines/forest-edges, lighter grassy tufts inside woods
          const r1 = seededHash(ix, iz, 929);
          const density = (sid === 0 || sid === 4) ? 0.72 : (sid === 3 || sid === 11 ? 0.56 : 0.16);
          if (r1 > density) continue;

          const bcx = Math.floor(gx / cs), bcz = Math.floor(gz / cs);
          if (this._isNearBuilding(gx, gz, bcx, bcz)) continue;

          const gy = this.terrain.getY(gx, gz);
          const r2 = seededHash(ix, iz, 937);
          const r3 = seededHash(ix, iz, 941);
          const scaleXZ = 0.85 + r2 * 0.75;
          const scaleY = (sid === 4 ? 1.45 : (sid === 11 ? 0.55 : 0.85)) + r3 * 0.55;

          dummy.position.set(gx, gy - 0.04, gz);
          dummy.rotation.set(0, r2 * 6.28, 0);
          dummy.scale.set(scaleXZ, scaleY, scaleXZ);
          dummy.updateMatrix();
          this.grassInst.setMatrixAt(gCount, dummy.matrix);

          // Natural sunlit meadow vs shady forest grass color tint
          if (sid === 4) col.setRGB(0.98, 0.94, 0.62); // warm dry golden-green powerline grass
          else if (sid === 1 || sid === 2) col.setRGB(0.68, 0.82, 0.58); // cool shaded woodland grass
          else col.setRGB(0.84 + r3 * 0.24, 0.94 + r2 * 0.16, 0.68 + r1 * 0.14); // lush sunlit Slovenian meadow!
          this.grassInst.setColorAt(gCount, col);
          gCount++;

          // Scatter white daisies & yellow buttercups in sunny meadows!
          if ((sid === 0 || sid === 3) && r3 > 0.86 && fCount < this.maxFlowerInstances) {
            dummy.position.set(gx + 0.1, gy - 0.02, gz - 0.1);
            dummy.scale.set(1, scaleY * 0.95, 1);
            dummy.updateMatrix();
            this.flowerInst.setMatrixAt(fCount, dummy.matrix);
            if (r2 > 0.5) col.setHex(0xfde047); // buttercup yellow
            else if (r2 > 0.15) col.setHex(0xffffff); // white daisy
            else col.setHex(0xc084fc); // wild clover violet
            this.flowerInst.setColorAt(fCount, col);
            fCount++;
          }
        }
      }

      this.grassInst.count = gCount;
      this.grassInst.instanceMatrix.needsUpdate = true;
      if (this.grassInst.instanceColor) this.grassInst.instanceColor.needsUpdate = true;

      this.flowerInst.count = fCount;
      this.flowerInst.instanceMatrix.needsUpdate = true;
      if (this.flowerInst.instanceColor) this.flowerInst.instanceColor.needsUpdate = true;
    }

    _initPowerlines() {
      const chains = this.terrain.raw.powerlineChainsM || [];
      const steelMat = new THREE.MeshLambertMaterial({ color: 0x68747c });
      const wireMat = new THREE.LineBasicMaterial({ color: 0x181c20 });

      const pylonGroup = new THREE.Group();
      for (const chain of chains) {
        const pylonTops = [];
        for (let i = 0; i < chain.length; i++) {
          const wx = chain[i][0], wz = chain[i][1];
          const wy = this.terrain.getY(wx, wz);

          const next = chain[Math.min(chain.length - 1, i + 1)];
          const prev = chain[Math.max(0, i - 1)];
          const ang = Math.atan2(next[0] - prev[0], next[1] - prev[1]);

          const tower = new THREE.Group();
          tower.position.set(wx, wy, wz);
          tower.rotation.y = ang;

          const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 1.9, 25, 4), steelMat);
          mast.position.y = 12.5;
          tower.add(mast);
          const arm1 = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.45, 0.45), steelMat);
          arm1.position.y = 22.8;
          tower.add(arm1);
          const arm2 = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.45, 0.45), steelMat);
          arm2.position.y = 18.2;
          tower.add(arm2);

          pylonGroup.add(tower);

          const cos = Math.cos(ang), sin = Math.sin(ang);
          pylonTops.push([
            new THREE.Vector3(wx + cos * 4.4, wy + 22.6, wz - sin * 4.4),
            new THREE.Vector3(wx - cos * 4.4, wy + 22.6, wz + sin * 4.4),
            new THREE.Vector3(wx + cos * 5.4, wy + 18.0, wz - sin * 5.4),
            new THREE.Vector3(wx - cos * 5.4, wy + 18.0, wz + sin * 5.4)
          ]);
        }

        for (let i = 0; i < pylonTops.length - 1; i++) {
          for (let w = 0; w < 4; w++) {
            const p0 = pylonTops[i][w], p1 = pylonTops[i + 1][w];
            const pts = [];
            const steps = 8;
            const sag = Math.min(7.5, p0.distanceTo(p1) * 0.032);
            for (let s = 0; s <= steps; s++) {
              const t = s / steps;
              const p = new THREE.Vector3().lerpVectors(p0, p1, t);
              p.y -= 4 * sag * t * (1 - t);
              pts.push(p);
            }
            pylonGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
          }
        }
      }
      this.scene.add(pylonGroup);
    }

    _initAlwaysVisibleLandmarks() {
      const group = new THREE.Group();
      for (const b of this.signatureBuildings) {
        const mesh = this.buildingFactory.createBuilding(b.wM, b.dM, b.typeId, b.idx);
        mesh.position.set(b.wx, this.terrain.getY(b.wx, b.wz), b.wz);
        mesh.rotation.y = (-b.angDeg * Math.PI) / 180;
        group.add(mesh);
      }
      this.scene.add(group);
    }

    _initTopoSymbols() {
      const syms = this.terrain.raw.symbols || [];
      const group = new THREE.Group();
      for (let i = 0; i < syms.length; i++) {
        const s = syms[i];
        const mesh = this.symbolFactory.createSymbol(s[3], s[4], s[5], s[6]);
        if (!mesh) continue;
        mesh.position.set(s[0], this.terrain.getY(s[0], s[1]), s[1]);
        mesh.rotation.y = (-s[2] * Math.PI) / 180;
        group.add(mesh);
      }
      this.scene.add(group);
    }

    _buildBuildingChunk(cx, cz) {
      const list = this.buildingsByChunk.get(`${cx},${cz}`);
      const group = new THREE.Group();
      if (!list || !list.length) return group;
      for (const b of list) {
        if (b.typeId === 4 || b.typeId === 5) continue;
        const mesh = this.buildingFactory.createBuilding(b.wM, b.dM, b.typeId, b.idx);
        if (b.hasFence) {
          mesh.add(this.buildingFactory.createPropertyEnclosure(b.yardW, b.yardD, b.idx));
        }
        mesh.position.set(b.wx, this.terrain.getY(b.wx, b.wz), b.wz);
        mesh.rotation.y = (-b.angDeg * Math.PI) / 180;
        group.add(mesh);
      }
      return group;
    }

    _isNearBuilding(wx, wz, cx, cz) {
      const list = this.buildingsByChunk.get(`${cx},${cz}`);
      if (!list) return false;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const pad = Math.max(b.wM, b.dM) * 0.65 + 3.5;
        if (Math.abs(wx - b.wx) < pad && Math.abs(wz - b.wz) < pad) return true;
      }
      return false;
    }

    _buildFloraChunk(cx, cz) {
      const cs = this.chunkSize;
      const x0 = cx * cs, z0 = cz * cs;
      const group = new THREE.Group();

      const spruceT = [], pineT = [], birchT = [], beechT = [], oakT = [];
      const edgeBushT = [], autumnBushT = [], thornBushT = [];
      const fernT = [], rockT = [], logT = [], stumpT = [], mushT = [];

      const dummy = new THREE.Object3D();
      const step = 7.4; // Slightly richer forest density!
      const steps = Math.floor(cs / step);

      for (let iz = 0; iz < steps; iz++) {
        for (let ix = 0; ix < steps; ix++) {
          const gx = cx * steps + ix;
          const gz = cz * steps + iz;
          const jx = seededHash(gx, gz, 11) * step;
          const jz = seededHash(gx, gz, 23) * step;
          const wx = x0 + ix * step + jx;
          const wz = z0 + iz * step + jz;
          if (wx < 8 || wz < 8 || wx > this.terrain.worldW - 8 || wz > this.terrain.worldH - 8) continue;
          if (this._isNearBuilding(wx, wz, cx, cz)) continue;

          // STRICT ZERO-ENCROACHMENT ROAD CLEARANCE
          const roadClr = this.terrain.getRoadDistM(wx, wz);
          if (roadClr < 2.5) continue;

          const sid = this.terrain.getSurfaceId(wx, wz);
          if (sid === 9) continue; // never spawn inside ponds/rivers!

          const wy = this.terrain.getY(wx, wz);
          const r1 = seededHash(gx, gz, 37);
          const r2 = seededHash(gx, gz, 41);
          const r3 = seededHash(gx, gz, 59);
          const r4 = seededHash(gx, gz, 73);
          const spruceMix = this.terrain.getCanopyMix(wx, wz);

          if (sid === 1 || sid === 2) {
            const treeChance = (sid === 2) ? 0.95 : 0.76;
            if (r1 < treeChance && roadClr >= 4.2) {
              const scale = (sid === 2 ? 0.76 : 0.88) + r2 * 0.68;
              dummy.position.set(wx, wy - 0.35, wz);
              dummy.rotation.set((r3 - 0.5) * 0.06, r2 * Math.PI * 2, (r1 - 0.5) * 0.06);
              dummy.scale.set(scale * (0.86 + r4 * 0.28), scale, scale * (0.86 + r4 * 0.28));
              dummy.updateMatrix();

              // Diverse 5-species Slovenian woodland distribution!
              if (r3 < spruceMix * 0.74) {
                spruceT.push(dummy.matrix.clone());
              } else if (r3 < spruceMix * 0.96) {
                pineT.push(dummy.matrix.clone());
              } else if (r4 < 0.20) {
                birchT.push(dummy.matrix.clone());
              } else if (r4 < 0.62) {
                beechT.push(dummy.matrix.clone());
              } else {
                oakT.push(dummy.matrix.clone());
              }
            }

            // Lush layered forest floor: shrubs, spreading ferns, boulders, logs, stumps, tiny mushrooms!
            if (sid === 2 && r2 < 0.68) {
              const bx = wx + (r1 - 0.5) * 3, bz = wz + (r3 - 0.5) * 3;
              if (this.terrain.getRoadDistM(bx, bz) >= 2.5) {
                dummy.position.set(bx, this.terrain.getY(bx, bz) - 0.15, bz);
                dummy.rotation.set(0, r1 * 6.28, 0);
                const sc = 0.8 + r3 * 0.9;
                dummy.scale.set(sc, sc * 1.1, sc);
                dummy.updateMatrix();
                if (r4 > 0.78) autumnBushT.push(dummy.matrix.clone());
                else edgeBushT.push(dummy.matrix.clone());
              }
            } else if (r2 < 0.34) {
              const fx = wx + (r4 - 0.5) * 3.5, fz = wz + (r1 - 0.5) * 3.5;
              if (this.terrain.getRoadDistM(fx, fz) >= 2.2) {
                dummy.position.set(fx, this.terrain.getY(fx, fz) - 0.05, fz);
                dummy.rotation.set(0, r3 * 6.28, 0);
                const sc = 0.75 + r1 * 0.75;
                dummy.scale.set(sc, sc * 0.85, sc);
                dummy.updateMatrix();
                fernT.push(dummy.matrix.clone());
              }
            }
            if (r1 > 0.935 && roadClr >= 3.2) {
              dummy.position.set(wx, wy - 0.2, wz);
              dummy.rotation.set(r2, r3 * 6.28, r1);
              dummy.scale.set(0.75 + r2 * 1.1, 0.55 + r3 * 0.7, 0.75 + r1 * 1.0);
              dummy.updateMatrix();
              rockT.push(dummy.matrix.clone());
            } else if (r1 > 0.89 && r2 > 0.55 && roadClr >= 4.0) {
              dummy.position.set(wx, wy - 0.05, wz);
              dummy.rotation.set(0, r3 * Math.PI, 0);
              dummy.scale.set(0.85 + r2 * 0.45, 0.85 + r2 * 0.4, 0.85 + r2 * 0.4);
              dummy.updateMatrix();
              logT.push(dummy.matrix.clone());
            } else if (r1 > 0.85 && r1 <= 0.89 && roadClr >= 3.2) {
              dummy.position.set(wx, wy - 0.05, wz);
              dummy.rotation.set(0, r4 * 6.28, 0);
              dummy.scale.set(0.9 + r2 * 0.5, 0.8 + r3 * 0.6, 0.9 + r2 * 0.5);
              dummy.updateMatrix();
              stumpT.push(dummy.matrix.clone());
            }
            if (r4 > 0.94 && r2 < 0.4) {
              dummy.position.set(wx + 0.8, wy, wz + 0.6);
              dummy.rotation.set(0, r1 * 6.28, 0);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              mushT.push(dummy.matrix.clone());
            }
          } else if (sid === 3) {
            // Forest-field border: birches, young oaks, dense hazel/autumn shrubs & brambles!
            if (r1 < 0.36 && roadClr >= 4.2) {
              const scale = 0.68 + r2 * 0.55;
              dummy.position.set(wx, wy - 0.3, wz);
              dummy.rotation.set(0, r3 * 6.28, 0);
              dummy.scale.set(scale, scale, scale);
              dummy.updateMatrix();
              if (r4 < 0.42) birchT.push(dummy.matrix.clone());
              else if (r3 < spruceMix * 0.5) spruceT.push(dummy.matrix.clone());
              else oakT.push(dummy.matrix.clone());
            }
            for (let b = 0; b < 2; b++) {
              const ox = (seededHash(gx + b * 7, gz, 81) - 0.5) * 5.2;
              const oz = (seededHash(gx, gz + b * 7, 83) - 0.5) * 5.2;
              const bx = wx + ox, bz = wz + oz;
              if (this.terrain.getRoadDistM(bx, bz) < 2.6 || this._isNearBuilding(bx, bz, cx, cz)) continue;
              dummy.position.set(bx, this.terrain.getY(bx, bz) - 0.15, bz);
              dummy.rotation.set(0, (r2 + b) * 4.1, 0);
              const sc = 0.9 + seededHash(gx + b, gz, 89) * 1.0;
              dummy.scale.set(sc * 1.15, sc * 0.95, sc * 1.15);
              dummy.updateMatrix();
              if (b === 0) (r4 > 0.72 ? autumnBushT : edgeBushT).push(dummy.matrix.clone());
              else thornBushT.push(dummy.matrix.clone());
            }
          } else if (sid === 4) {
            // Powerline Corridor: dense thorny blackberry brambles & wild scrub (NO tall trees!)
            for (let k = 0; k < 2; k++) {
              const ox = (seededHash(gx + k * 13, gz, 91) - 0.5) * 5.5;
              const oz = (seededHash(gx, gz + k * 13, 93) - 0.5) * 5.5;
              const tx = wx + ox, tz = wz + oz;
              if (this.terrain.getRoadDistM(tx, tz) < 2.6 || this._isNearBuilding(tx, tz, cx, cz)) continue;
              dummy.position.set(tx, this.terrain.getY(tx, tz) - 0.12, tz);
              dummy.rotation.set(0, seededHash(gx + k, gz, 97) * 6.28, 0);
              const sc = 0.85 + seededHash(gx, gz + k, 101) * 0.85;
              dummy.scale.set(sc * 1.2, sc * 0.9, sc * 1.2);
              dummy.updateMatrix();
              if (k === 0 && r1 < 0.80) thornBushT.push(dummy.matrix.clone());
              else if (r3 > 0.55) autumnBushT.push(dummy.matrix.clone());
            }
          } else if (sid === 10) {
            // Unmapped Forest Valley Brook: lush fern beds & mossy stream boulders
            dummy.position.set(wx, wy - 0.08, wz);
            dummy.rotation.set(0, r1 * 6.28, 0);
            dummy.scale.set(1.25, 1.05, 1.25);
            dummy.updateMatrix();
            fernT.push(dummy.matrix.clone());
            if (r2 < 0.45) {
              dummy.position.set(wx + 0.9, wy - 0.25, wz - 0.6);
              dummy.scale.set(0.65, 0.4, 0.65);
              dummy.updateMatrix();
              rockT.push(dummy.matrix.clone());
            }
          } else if (sid === 0) {
            // Occasional lone meadow oak or birch in fields (clear of roads!)
            if (r1 > 0.985 && roadClr >= 5.0) {
              const sc = 0.95 + r2 * 0.45;
              dummy.position.set(wx, wy - 0.3, wz);
              dummy.rotation.set(0, r3 * 6.28, 0);
              dummy.scale.set(sc, sc, sc);
              dummy.updateMatrix();
              if (r4 > 0.5) oakT.push(dummy.matrix.clone());
              else birchT.push(dummy.matrix.clone());
            }
          }
        }
      }

      const addInst = (geo, mat, list, tintFn, castsShadow) => {
        if (!list.length) return;
        const inst = new THREE.InstancedMesh(geo, mat, list.length);
        const col = new THREE.Color();
        for (let i = 0; i < list.length; i++) {
          inst.setMatrixAt(i, list[i]);
          if (tintFn) { tintFn(col, i); inst.setColorAt(i, col); }
        }
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        if (castsShadow) inst.castShadow = true;
        inst.frustumCulled = false;
        group.add(inst);
      };

      // 5 Distinct Tree Species (tree crowns cast realistic dappled forest shadows!)
      addInst(this.geoms.spruceTrunk, this.mats.spruceTrunk, spruceT, null, false);
      addInst(this.geoms.spruceCrown, this.mats.spruceCrown, spruceT, (c, i) => {
        const v = 0.80 + ((i * 37) % 100) / 260;
        c.setRGB(v * 0.85, v, v * 0.88);
      }, true);
      addInst(this.geoms.pineTrunk, this.mats.pineTrunk, pineT, null, false);
      addInst(this.geoms.pineCrown, this.mats.pineCrown, pineT, (c, i) => {
        const v = 0.85 + ((i * 43) % 100) / 260;
        c.setRGB(v * 0.90, v * 1.02, v * 0.84);
      }, true);
      addInst(this.geoms.birchTrunk, this.mats.birchTrunk, birchT, null, false);
      addInst(this.geoms.birchCrown, this.mats.birchCrown, birchT, (c, i) => {
        const v = 0.88 + ((i * 61) % 100) / 220;
        c.setRGB(v * 1.06, v * 1.08, v * 0.72);
      }, true);
      addInst(this.geoms.beechTrunk, this.mats.beechTrunk, beechT, null, false);
      addInst(this.geoms.beechCrown, this.mats.beechCrown, beechT, (c, i) => {
        const v = 0.84 + ((i * 53) % 100) / 240;
        c.setRGB(v * 0.94, v * 1.05, v * 0.84);
      }, true);
      addInst(this.geoms.oakTrunk, this.mats.oakTrunk, oakT, null, false);
      addInst(this.geoms.oakCrown, this.mats.oakCrown, oakT, (c, i) => {
        const v = 0.84 + ((i * 71) % 100) / 230;
        c.setRGB(v * 1.05, v * 1.00, v * 0.75);
      }, true);

      // Rich Forest Understory & Floor!
      addInst(this.geoms.bush, this.mats.edgeBush, edgeBushT);
      addInst(this.geoms.bush, this.mats.autumnBush, autumnBushT);
      addInst(this.geoms.bush, this.mats.thornBush, thornBushT);
      addInst(this.geoms.fern, this.mats.fern, fernT);
      addInst(this.geoms.rock, this.mats.rock, rockT);
      addInst(this.geoms.log, this.mats.log, logT);
      addInst(this.geoms.stump, this.mats.stump, stumpT);
      addInst(this.geoms.mushroomCap, this.mats.mushroom, mushT);

      return group;
    }

    updateChunksAround(wx, wz) {
      this._updateDynamicMeadowGrass(wx, wz);

      const cx = Math.floor(wx / this.chunkSize);
      const cz = Math.floor(wz / this.chunkSize);
      const key = `${cx},${cz}`;
      if (key === this.lastChunkKey) return;
      this.lastChunkKey = key;

      const neededFlora = new Set();
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (dx * dx + dz * dz > 6) continue;
          const ncx = cx + dx, ncz = cz + dz;
          if (ncx < 0 || ncz < 0 || ncx * this.chunkSize > this.terrain.worldW || ncz * this.chunkSize > this.terrain.worldH) continue;
          const k = `${ncx},${ncz}`;
          neededFlora.add(k);
          if (!this.activeChunks.has(k)) {
            const chunk = this._buildFloraChunk(ncx, ncz);
            this.scene.add(chunk);
            this.activeChunks.set(k, chunk);
          }
        }
      }
      for (const [k, chunk] of this.activeChunks.entries()) {
        if (!neededFlora.has(k)) {
          this.scene.remove(chunk);
          this.activeChunks.delete(k);
        }
      }

      const neededBld = new Set();
      for (let dz = -3; dz <= 3; dz++) {
        for (let dx = -3; dx <= 3; dx++) {
          if (dx * dx + dz * dz > 10) continue;
          const ncx = cx + dx, ncz = cz + dz;
          if (ncx < 0 || ncz < 0 || ncx * this.chunkSize > this.terrain.worldW || ncz * this.chunkSize > this.terrain.worldH) continue;
          const k = `${ncx},${ncz}`;
          neededBld.add(k);
          if (!this.activeBldChunks.has(k)) {
            const chunk = this._buildBuildingChunk(ncx, ncz);
            this.scene.add(chunk);
            this.activeBldChunks.set(k, chunk);
          }
        }
      }
      for (const [k, chunk] of this.activeBldChunks.entries()) {
        if (!neededBld.has(k)) {
          this.scene.remove(chunk);
          this.activeBldChunks.delete(k);
        }
      }
    }

    setCourseFlags(coursePoints) {
      for (const m of this.controlMeshes) this.scene.remove(m);
      this.controlMeshes = [];

      for (let i = 0; i < coursePoints.length; i++) {
        const pt = coursePoints[i];
        const isStart = (i === 0);
        const isFinish = (i === coursePoints.length - 1);
        const label = isStart ? 'START' : (isFinish ? 'FINISH' : `C${i}`);
        const mesh = createControlFlagMesh(label, isStart, isFinish);
        const pos = this.terrain.pxToWorld(pt.px, pt.py);
        mesh.position.set(pos.x, this.terrain.getY(pos.x, pos.z), pos.z);
        this.scene.add(mesh);
        this.controlMeshes.push(mesh);
      }
    }

    animateFlags(dt, timeSec, playerPos) {
      this.grassWindUniform.value = timeSec;
      if (this.waterSystem) this.waterSystem.update(dt, timeSec);
      if (this.skyEnv && playerPos) this.skyEnv.update(playerPos, timeSec);
      // Keep crisp real-time sun shadow frustum centered around the player (snapped to 2m grid to prevent shadow shimmer!)
      if (this.sunLight && playerPos) {
        const sx = Math.round(playerPos.x * 0.5) * 2;
        const sz = Math.round(playerPos.z * 0.5) * 2;
        this.sunLight.target.position.set(sx, playerPos.y, sz);
        this.sunLight.position.set(sx + 105, playerPos.y + 160, sz + 82);
        this.sunLight.target.updateMatrixWorld();
      }
      for (const m of this.controlMeshes) {
        if (m.userData && m.userData.prism) {
          m.userData.prism.rotation.y = m.userData.baseRot + Math.sin(timeSec * 1.7 + m.userData.baseRot) * 0.25;
        }
      }
    }

    render() {
      this.renderer.render(this.scene, this.camera);
    }
  }

  window.ForestEngine = ForestEngine;
})();
