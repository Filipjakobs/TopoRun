// Detailed Procedural Slovenian Architectural Models & Facade Textures
// Builds 8 authentic Slovenian building styles sized & rotated to real OSM footprints:
//   0 = Modern Slovenian Family Home (warm stucco, wide eaves, shuttered windows, clay/slate roof)
//   1 = Traditional Slovenian Alpine Farmhouse (white walls, dark timber gable, wooden gank balcony)
//   2 = Slovenian Wooden Barn / Kozolec
//   3 = Commercial / Industrial Hall (ONLY for real industrial/commercial buildings)
//   4 = Primary School Wing (fits exact OSM school footprint at Start!)
//   5 = Hilltop Church (Sv. Katarina, Sv. Marjeta)
//   6 = Small Residential Garage / Outbuilding / Shed (1-story pitched tiled roof)
//   7 = Slovenian Multi-Family / Village Manor Home (warm pitched-roof home with balconies, NEVER a warehouse!)
(function () {
  function makeCanvasTex(w, h, drawFn, repeatX, repeatY) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    if (repeatX || repeatY) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX || 1, repeatY || 1);
    }
    tex.anisotropy = 4;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  class BuildingFactory {
    constructor() {
      this._initMaterials();
    }

    _initMaterials() {
      // 1. Classic Slovenian Terracotta Clay Roof Tiles
      const clayRoofTex = makeCanvasTex(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#a34129';
        ctx.fillRect(0, 0, w, h);
        const rows = 16, cols = 10;
        const rh = h / rows, cw = w / cols;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const shade = ((r * 17 + c * 31) % 24) - 12;
            ctx.fillStyle = `rgb(${172 + shade}, ${68 + Math.floor(shade * 0.5)}, ${42 + Math.floor(shade * 0.4)})`;
            const ox = (r % 2) * (cw * 0.5);
            ctx.fillRect((c * cw + ox) % w, r * rh, cw - 2, rh - 2);
          }
          ctx.fillStyle = 'rgba(35, 12, 6, 0.34)';
          ctx.fillRect(0, (r + 1) * rh - 2, w, 2);
        }
      }, 2, 2);

      // 2. Warm Chestnut-Brown / Alpine Slate Roof Tiles
      const brownRoofTex = makeCanvasTex(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#5c3c2e';
        ctx.fillRect(0, 0, w, h);
        const rows = 16, cols = 10;
        const rh = h / rows, cw = w / cols;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const shade = ((r * 13 + c * 29) % 20) - 10;
            ctx.fillStyle = `rgb(${98 + shade}, ${64 + Math.floor(shade * 0.7)}, ${48 + Math.floor(shade * 0.5)})`;
            ctx.fillRect(c * cw, r * rh, cw - 2, rh - 2);
          }
          ctx.fillStyle = 'rgba(18, 10, 8, 0.38)';
          ctx.fillRect(0, (r + 1) * rh - 2, w, 2);
        }
      }, 2, 2);

      // 3. Dark Charcoal Alpine Tiles
      const darkRoofTex = makeCanvasTex(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#3e3b39';
        ctx.fillRect(0, 0, w, h);
        const rows = 16, cols = 10;
        const rh = h / rows, cw = w / cols;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const shade = ((r * 11 + c * 23) % 16) - 8;
            ctx.fillStyle = `rgb(${68 + shade}, ${64 + shade}, ${60 + shade})`;
            ctx.fillRect(c * cw, r * rh, cw - 2, rh - 2);
          }
          ctx.fillStyle = 'rgba(10, 10, 10, 0.36)';
          ctx.fillRect(0, (r + 1) * rh - 2, w, 2);
        }
      }, 2, 2);

      // 4. Authentic Slovenian Home Stucco + Shuttered Windows + Red Geranium Flower Boxes!
      const makeHouseWallMat = (baseHex, shutterHex, floors, flowerBoxes) => {
        const tex = makeCanvasTex(256, 256, (ctx, w, h) => {
          ctx.fillStyle = baseHex;
          ctx.fillRect(0, 0, w, h);
          // Warm plaster texture
          for (let i = 0; i < 800; i++) {
            const x = (i * 73) % w, y = (i * 137) % h;
            ctx.fillStyle = (i % 2 === 0) ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.04)';
            ctx.fillRect(x, y, 3, 3);
          }
          // Stone/concrete foundation plinth
          ctx.fillStyle = '#84817a';
          ctx.fillRect(0, h - 32, w, 32);
          ctx.fillStyle = 'rgba(0,0,0,0.20)';
          ctx.fillRect(0, h - 33, w, 3);

          const rows = floors || 2;
          const cols = 3;
          for (let r = 0; r < rows; r++) {
            const wy = rows === 2 ? (r === 0 ? 34 : 134) : 78;
            const wh = 54, ww = 38;
            for (let c = 0; c < cols; c++) {
              const wx = 26 + c * 82;
              if (shutterHex) {
                ctx.fillStyle = shutterHex;
                ctx.fillRect(wx - 11, wy, 10, wh);
                ctx.fillRect(wx + ww + 1, wy, 10, wh);
              }
              ctx.fillStyle = '#faf8f4';
              ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
              const grad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
              grad.addColorStop(0, '#2a3f54');
              grad.addColorStop(0.5, '#3e5c76');
              grad.addColorStop(1, '#1c2b3a');
              ctx.fillStyle = grad;
              ctx.fillRect(wx, wy, ww, wh);
              // Mullions
              ctx.fillStyle = '#f8fafc';
              ctx.fillRect(wx + ww * 0.5 - 1.5, wy, 3, wh);
              ctx.fillRect(wx, wy + wh * 0.45, ww, 2.5);
              // Sill
              ctx.fillStyle = '#d1d5db';
              ctx.fillRect(wx - 5, wy + wh + 2, ww + 10, 5);

              // Classic Slovenian red geranium window boxes!
              if (flowerBoxes && r === 0) {
                ctx.fillStyle = '#5c3822';
                ctx.fillRect(wx - 2, wy + wh - 5, ww + 4, 8);
                ctx.fillStyle = '#2d6a32';
                ctx.fillRect(wx - 1, wy + wh - 11, ww + 2, 7);
                ctx.fillStyle = '#dc2626';
                for (let f = 0; f < 4; f++) ctx.fillRect(wx + 2 + f * 9, wy + wh - 12, 5, 5);
              }
            }
          }
        });
        return new THREE.MeshLambertMaterial({ map: tex });
      };

      // 5. Small Garage / Shed Wall
      const shedWallTex = makeCanvasTex(128, 128, (ctx, w, h) => {
        ctx.fillStyle = '#ebe4d6';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#7e7c75';
        ctx.fillRect(0, h - 18, w, 18);
        // Neat small window
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(42, 34, 44, 34);
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(46, 38, 36, 26);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(63, 38, 2, 26);
      });

      // 6. Weathered timber planks (Slovenian barns & kozolci)
      const timberTex = makeCanvasTex(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#6b472b';
        ctx.fillRect(0, 0, w, h);
        const planks = 18, pw = w / planks;
        for (let i = 0; i < planks; i++) {
          const d = ((i * 23) % 24) - 12;
          ctx.fillStyle = `rgb(${112 + d}, ${74 + Math.floor(d * 0.7)}, ${45 + Math.floor(d * 0.5)})`;
          ctx.fillRect(i * pw, 0, pw - 2, h);
          ctx.fillStyle = 'rgba(20, 10, 4, 0.55)';
          ctx.fillRect(i * pw + pw - 2, 0, 2, h);
        }
        ctx.fillStyle = '#4e331e';
        ctx.fillRect(0, 36, w, 10);
        ctx.fillRect(0, h - 52, w, 12);
        ctx.fillStyle = '#807e78';
        ctx.fillRect(0, h - 34, w, 34);
      });

      // 7. Primary School Facade (OS Preserje pri Radomljah)
      const schoolWallTex = makeCanvasTex(512, 256, (ctx, w, h) => {
        ctx.fillStyle = '#f2e0a6';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#d9c17c';
        ctx.fillRect(0, 118, w, 14);
        ctx.fillStyle = '#757b80';
        ctx.fillRect(0, h - 26, w, 26);

        for (const rowY of [26, 142]) {
          for (let c = 0; c < 6; c++) {
            const wx = 18 + c * 81;
            const ww = 66, wh = 74;
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(wx - 3, rowY - 3, ww + 6, wh + 6);
            const grad = ctx.createLinearGradient(wx, rowY, wx, rowY + wh);
            grad.addColorStop(0, '#4a7091');
            grad.addColorStop(0.45, '#6a96ba');
            grad.addColorStop(1, '#2c4459');
            ctx.fillStyle = grad;
            ctx.fillRect(wx, rowY, ww, wh);
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(wx + 21, rowY, 3, wh);
            ctx.fillRect(wx + 43, rowY, 3, wh);
            ctx.fillRect(wx, rowY + 22, ww, 2.5);
            ctx.fillStyle = '#526576';
            ctx.fillRect(wx - 4, rowY + wh + 2, ww + 8, 5);
          }
        }
      });

      // 8. Industrial / Commercial Hall Facade (ONLY for genuine industrial/commercial buildings)
      const hallWallTex = makeCanvasTex(256, 128, (ctx, w, h) => {
        ctx.fillStyle = '#dfe4e8';
        ctx.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 8) {
          ctx.fillStyle = 'rgba(0,0,0,0.055)';
          ctx.fillRect(x, 0, 2, h);
        }
        ctx.fillStyle = '#33485c';
        ctx.fillRect(10, 18, w - 20, 22);
        ctx.fillStyle = '#cbd5e1';
        for (let x = 10; x < w - 10; x += 28) ctx.fillRect(x, 18, 3, 22);
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(0, 44, w, 6);
        ctx.fillStyle = '#8f969c';
        ctx.fillRect(0, h - 22, w, 22);
      }, 2, 1);

      // 9. Church whitewashed stone + tall arched windows
      const churchWallTex = makeCanvasTex(256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#f3efe6';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#d4cec2';
        ctx.fillRect(0, h - 26, w, 26);
        for (let c = 0; c < 3; c++) {
          const cx = 42 + c * 85;
          ctx.fillStyle = '#d6cfc2';
          ctx.beginPath();
          ctx.arc(cx, 88, 19, Math.PI, 0);
          ctx.lineTo(cx + 19, 178);
          ctx.lineTo(cx - 19, 178);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#2c3e50';
          ctx.beginPath();
          ctx.arc(cx, 90, 14, Math.PI, 0);
          ctx.lineTo(cx + 14, 172);
          ctx.lineTo(cx - 14, 172);
          ctx.closePath();
          ctx.fill();
        }
      });

      // 10. Dense Trimmed Slovenian Garden Hedge Texture ("živa meja" / thuja / privet)
      const hedgeTex = makeCanvasTex(128, 128, (ctx, w, h) => {
        ctx.fillStyle = '#2a4d24';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 420; i++) {
          const x = (i * 47) % w, y = (i * 83) % h;
          const r = 4 + (i % 6);
          const shade = (i % 4);
          ctx.fillStyle = shade === 0 ? '#38632d' : (shade === 1 ? '#1e3c1b' : (shade === 2 ? '#457335' : '#2c5426'));
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
      }, 4, 1);

      // 11. Slovenian Wooden Fence Plank Texture ("lesena ograja")
      const fenceWoodTex = makeCanvasTex(128, 64, (ctx, w, h) => {
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 10) {
          const d = ((x * 13) % 18) - 9;
          ctx.fillStyle = `rgb(${122 + d}, ${82 + Math.floor(d * 0.7)}, ${48 + Math.floor(d * 0.5)})`;
          ctx.fillRect(x, 0, 8, h);
          ctx.fillStyle = 'rgba(20, 12, 6, 0.55)';
          ctx.fillRect(x + 8, 0, 2, h);
        }
      }, 6, 1);

      this.mats = {
        clayRoof: new THREE.MeshLambertMaterial({ map: clayRoofTex }),
        brownRoof: new THREE.MeshLambertMaterial({ map: brownRoofTex }),
        darkRoof: new THREE.MeshLambertMaterial({ map: darkRoofTex }),
        flatRoof: new THREE.MeshLambertMaterial({ color: 0x626970 }),
        houseWalls: [
          makeHouseWallMat('#f5f0e6', '#3d5a3b', 2, true),  // Warm white + alpine green shutters + red flowers
          makeHouseWallMat('#f2dfba', '#613c26', 2, true),  // Sunlit cream-yellow + dark wood shutters + flowers
          makeHouseWallMat('#ecd2bc', '#563928', 2, false), // Soft Slovenian apricot/terracotta stucco
          makeHouseWallMat('#f4eedc', null,      2, true),  // Classic crisp cream modern Slovenian house
          makeHouseWallMat('#e2e8de', '#3b4e42', 2, false)  // Pale sage-white stucco
        ],
        farmWall: makeHouseWallMat('#f7f4ec', '#2f5432', 2, true),
        manorWall: makeHouseWallMat('#f2e3c2', '#5b3b26', 2, true),
        shedWall: new THREE.MeshLambertMaterial({ map: shedWallTex }),
        timber: new THREE.MeshLambertMaterial({ map: timberTex }),
        darkWood: new THREE.MeshLambertMaterial({ color: 0x4d321f }),
        whiteTrim: new THREE.MeshLambertMaterial({ color: 0xf4f1ea }),
        chimney: new THREE.MeshLambertMaterial({ color: 0x914a37 }),
        door: new THREE.MeshLambertMaterial({ color: 0x56341d }),
        schoolWall: new THREE.MeshLambertMaterial({ map: schoolWallTex }),
        schoolTrim: new THREE.MeshLambertMaterial({ color: 0x3b6e9c }),
        hallWall: new THREE.MeshLambertMaterial({ map: hallWallTex }),
        churchWall: new THREE.MeshLambertMaterial({ map: churchWallTex }),
        churchPlain: new THREE.MeshLambertMaterial({ color: 0xf4f0e6 }),
        copperSpire: new THREE.MeshLambertMaterial({ color: 0x3f6e5c }),
        gold: new THREE.MeshLambertMaterial({ color: 0xf5c542 }),
        clockFace: new THREE.MeshBasicMaterial({ color: 0x1e293b }),
        hedge: new THREE.MeshLambertMaterial({ map: hedgeTex }),
        fenceWood: new THREE.MeshLambertMaterial({ map: fenceWoodTex }),
        fencePost: new THREE.MeshLambertMaterial({ color: 0x4b321f }),
        stoneWall: new THREE.MeshLambertMaterial({ color: 0x9b9890 }),
        yardLawn: new THREE.MeshLambertMaterial({ color: 0x628c3e })
      };
    }

    // Build a realistic Slovenian Property Perimeter Fence or Trimmed Hedge around a residential home!
    // Keeps a subtle front garden feel and visually tells the runner: private property (do not trespass!).
    createPropertyEnclosure(yardW, yardD, seed) {
      const g = new THREE.Group();
      const hw = yardW * 0.5;
      const hd = yardD * 0.5;
      const style = seed % 5; // 0,1 = green hedge ("živa meja"), 2,3 = wooden fence, 4 = stone + timber fence

      // Helper to add one perimeter segment along X or Z
      const addSide = (isX, posFixed, length, hasGate) => {
        const segs = hasGate && length > 7.5
          ? [[-length * 0.5, -1.6], [1.6, length * 0.5]]
          : [[-length * 0.5, length * 0.5]];

        for (const [s0, s1] of segs) {
          const segLen = s1 - s0;
          if (segLen < 0.8) continue;
          const mid = (s0 + s1) * 0.5;

          if (style <= 1) {
            // Dense Trimmed Green Hedge ("živa meja")
            const hH = 1.48 + (seed % 3) * 0.14;
            const thick = 0.68;
            const geo = isX ? new THREE.BoxGeometry(segLen, hH, thick) : new THREE.BoxGeometry(thick, hH, segLen);
            const m = new THREE.Mesh(geo, this.mats.hedge);
            m.position.set(isX ? mid : posFixed, hH * 0.5 - 0.12, isX ? posFixed : mid);
            m.castShadow = true;
            m.receiveShadow = true;
            g.add(m);
          } else if (style <= 3) {
            // Classic Slovenian Wooden Fence (posts + crisp timber planking!)
            const fH = 1.18;
            const plankGeo = isX ? new THREE.BoxGeometry(segLen, 0.72, 0.10) : new THREE.BoxGeometry(0.10, 0.72, segLen);
            const plank = new THREE.Mesh(plankGeo, this.mats.fenceWood);
            plank.position.set(isX ? mid : posFixed, 0.74, isX ? posFixed : mid);
            plank.castShadow = true;
            g.add(plank);

            const nPosts = Math.max(2, Math.round(segLen / 2.6) + 1);
            for (let p = 0; p < nPosts; p++) {
              const t = s0 + (p / (nPosts - 1)) * segLen;
              const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, fH + 0.35, 0.16), this.mats.fencePost);
              post.position.set(isX ? t : posFixed, fH * 0.5 - 0.08, isX ? posFixed : t);
              g.add(post);
            }
          } else {
            // Low Stone Garden Wall + Wooden Top Slat Rail
            const wallGeo = isX ? new THREE.BoxGeometry(segLen, 0.65, 0.28) : new THREE.BoxGeometry(0.28, 0.65, segLen);
            const wall = new THREE.Mesh(wallGeo, this.mats.stoneWall);
            wall.position.set(isX ? mid : posFixed, 0.22, isX ? posFixed : mid);
            wall.castShadow = true;
            g.add(wall);

            const topGeo = isX ? new THREE.BoxGeometry(segLen, 0.56, 0.10) : new THREE.BoxGeometry(0.10, 0.56, segLen);
            const topRail = new THREE.Mesh(topGeo, this.mats.fenceWood);
            topRail.position.set(isX ? mid : posFixed, 0.90, isX ? posFixed : mid);
            g.add(topRail);
          }
        }

        // Gate posts framing the small residential gate (closed iron/wood gate bars so it clearly blocks trespass!)
        if (hasGate && length > 7.5) {
          for (const gx of [-1.6, 1.6]) {
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.55, 0.32), this.mats.stoneWall);
            pillar.position.set(isX ? gx : posFixed, 0.72, isX ? posFixed : gx);
            g.add(pillar);
          }
          const gateGeo = isX ? new THREE.BoxGeometry(3.0, 1.05, 0.08) : new THREE.BoxGeometry(0.08, 1.05, 3.0);
          const gate = new THREE.Mesh(gateGeo, this.mats.fencePost);
          gate.position.set(isX ? 0 : posFixed, 0.65, isX ? posFixed : 0);
          g.add(gate);
        }
      };

      // 4 sides of the property yard (front +Z side gets the gated entrance!)
      addSide(true,   hd, yardW, true);
      addSide(true,  -hd, yardW, false);
      addSide(false,  hw, yardD, false);
      addSide(false, -hw, yardD, false);

      return g;
    }

    _createGableRoof(lengthX, widthZ, ridgeH, roofMat, gableMat) {
      const group = new THREE.Group();
      // Wide overhanging Alpine eaves (characteristic Slovenian roof look!)
      const hw = widthZ * 0.5 + 0.85;
      const hl = lengthX * 0.5 + 0.75;
      const slopeLen = Math.hypot(hw, ridgeH);
      const slopeAng = Math.atan2(ridgeH, hw);

      const slabGeo = new THREE.BoxGeometry(hl * 2, 0.26, slopeLen);
      const leftSlab = new THREE.Mesh(slabGeo, roofMat);
      leftSlab.position.set(0, ridgeH * 0.5, -hw * 0.5);
      leftSlab.rotation.x = -slopeAng;
      group.add(leftSlab);

      const rightSlab = new THREE.Mesh(slabGeo, roofMat);
      rightSlab.position.set(0, ridgeH * 0.5, hw * 0.5);
      rightSlab.rotation.x = slopeAng;
      group.add(rightSlab);

      const shape = new THREE.Shape();
      shape.moveTo(-widthZ * 0.5, 0);
      shape.lineTo(widthZ * 0.5, 0);
      shape.lineTo(0, ridgeH);
      shape.closePath();
      const gableGeo = new THREE.ShapeGeometry(shape);

      const gEast = new THREE.Mesh(gableGeo, gableMat);
      gEast.rotation.y = Math.PI / 2;
      gEast.position.set(lengthX * 0.5 - 0.02, 0, 0);
      group.add(gEast);

      const gWest = new THREE.Mesh(gableGeo, gableMat);
      gWest.rotation.y = -Math.PI / 2;
      gWest.position.set(-lengthX * 0.5 + 0.02, 0, 0);
      group.add(gWest);

      return group;
    }

    _pickRoofMat(seed) {
      const m = seed % 5;
      if (m <= 2) return this.mats.clayRoof;   // 60% classic terracotta clay tiles
      if (m === 3) return this.mats.brownRoof; // 20% chestnut brown tiles
      return this.mats.darkRoof;               // 20% dark charcoal alpine tiles
    }

    createBuilding(wM, dM, typeId, variantSeed) {
      let mesh;
      if (typeId === 4) mesh = this._createPrimarySchool(wM, dM, variantSeed);
      else if (typeId === 5) mesh = this._createChurch();
      else if (typeId === 3) mesh = this._createHall(wM, dM);
      else if (typeId === 2) mesh = this._createBarn(wM, dM);
      else if (typeId === 6) mesh = this._createGarageShed(wM, dM, variantSeed);
      else if (typeId === 7) mesh = this._createSlovenianManor(wM, dM, variantSeed);
      else if (typeId === 1) mesh = this._createFarmhouse(wM, dM, variantSeed);
      else mesh = this._createModernHouse(wM, dM, variantSeed);

      mesh.traverse(obj => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
      return mesh;
    }

    // Type 0: Modern Slovenian Family Home (warm stucco, overhanging roof, porch, chimney)
    _createModernHouse(w, d, seed) {
      const g = new THREE.Group();
      const bh = 5.2 + (seed % 3) * 0.65;
      const wallMat = this.mats.houseWalls[seed % this.mats.houseWalls.length];
      const roofMat = this._pickRoofMat(seed);

      const found = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 2.8, d + 0.3), this.mats.flatRoof);
      found.position.y = -1.3;
      g.add(found);

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, bh, d), wallMat);
      body.position.y = bh * 0.5;
      g.add(body);

      const ridgeH = Math.max(2.4, Math.min(4.2, d * 0.40));
      const roof = this._createGableRoof(w, d, ridgeH, roofMat, this.mats.whiteTrim);
      roof.position.y = bh;
      g.add(roof);

      // Front door & small roofed porch
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.3, 0.25), this.mats.door);
      door.position.set(0, 1.15, d * 0.5 + 0.08);
      g.add(door);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 1.25), roofMat);
      awning.position.set(0, 2.65, d * 0.5 + 0.6);
      g.add(awning);

      // Optional upper wooden balcony on front facade
      if (seed % 2 === 0 && w >= 9.0) {
        const balc = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, 0.2, 1.1), this.mats.darkWood);
        balc.position.set(w * 0.15, bh * 0.55, d * 0.5 + 0.55);
        g.add(balc);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, 0.85, 0.12), this.mats.timber);
        rail.position.set(w * 0.15, bh * 0.55 + 0.5, d * 0.5 + 1.05);
        g.add(rail);
      }

      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.2, 0.75), this.mats.chimney);
      chim.position.set(w * 0.24, bh + ridgeH * 0.75, -d * 0.15);
      g.add(chim);

      return g;
    }

    // Type 1: Traditional Slovenian Alpine Farmhouse (Kmecka hisa with timber gable & wooden gank)
    _createFarmhouse(w, d, seed) {
      const g = new THREE.Group();
      const bh = 5.6 + (seed % 2) * 0.75;
      const roofMat = (seed % 4 === 0) ? this.mats.brownRoof : this.mats.clayRoof;

      const found = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 3.6, d + 0.35), this.mats.flatRoof);
      found.position.y = -1.7;
      g.add(found);

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, bh, d), this.mats.farmWall);
      body.position.y = bh * 0.5;
      g.add(body);

      const ridgeH = Math.max(2.8, Math.min(4.8, d * 0.46));
      const roof = this._createGableRoof(w, d, ridgeH, roofMat, this.mats.timber);
      roof.position.y = bh;
      g.add(roof);

      // Wooden Alpine balcony ("gank") along front facade
      const deck = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.22, 1.25), this.mats.darkWood);
      deck.position.set(0, bh * 0.56, d * 0.5 + 0.62);
      g.add(deck);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.95, 0.14), this.mats.timber);
      rail.position.set(0, bh * 0.56 + 0.55, d * 0.5 + 1.18);
      g.add(rail);

      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.4, 0.85), this.mats.chimney);
      chim.position.set(-w * 0.22, bh + ridgeH * 0.78, 0);
      g.add(chim);

      return g;
    }

    // Type 7: Larger Slovenian Multi-Family / Village Manor Home (warm pitched roof, NEVER looks like a warehouse!)
    _createSlovenianManor(w, d, seed) {
      const g = new THREE.Group();
      const bh = 7.4 + (seed % 2) * 1.1;
      const wallMat = (seed % 2 === 0) ? this.mats.manorWall : this.mats.houseWalls[seed % this.mats.houseWalls.length];
      const roofMat = this._pickRoofMat(seed);

      const found = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 3.0, d + 0.4), this.mats.flatRoof);
      found.position.y = -1.4;
      g.add(found);

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, bh, d), wallMat);
      body.position.y = bh * 0.5;
      g.add(body);

      const ridgeH = Math.max(3.2, Math.min(5.2, d * 0.36));
      const roof = this._createGableRoof(w, d, ridgeH, roofMat, this.mats.whiteTrim);
      roof.position.y = bh;
      g.add(roof);

      // Two residential balconies along the front
      for (const bx of [-w * 0.24, w * 0.24]) {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(w * 0.26, 0.22, 1.3), this.mats.darkWood);
        deck.position.set(bx, bh * 0.54, d * 0.5 + 0.65);
        g.add(deck);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.26, 0.9, 0.14), this.mats.whiteTrim);
        rail.position.set(bx, bh * 0.54 + 0.52, d * 0.5 + 1.24);
        g.add(rail);
      }

      // Twin brick chimneys
      for (const cx of [-w * 0.28, w * 0.28]) {
        const chim = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.4, 0.85), this.mats.chimney);
        chim.position.set(cx, bh + ridgeH * 0.78, 0);
        g.add(chim);
      }

      return g;
    }

    // Type 6: Neat Single-Story Garage / Garden Outbuilding
    _createGarageShed(w, d, seed) {
      const g = new THREE.Group();
      const bh = 3.1;
      const wallMat = (seed % 3 === 0) ? this.mats.timber : this.mats.shedWall;
      const roofMat = this._pickRoofMat(seed);

      const found = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 2.0, d + 0.2), this.mats.flatRoof);
      found.position.y = -0.95;
      g.add(found);

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, bh, d), wallMat);
      body.position.y = bh * 0.5;
      g.add(body);

      const ridgeH = Math.max(1.3, Math.min(2.4, d * 0.38));
      const roof = this._createGableRoof(w, d, ridgeH, roofMat, wallMat);
      roof.position.y = bh;
      g.add(roof);

      return g;
    }

    // Type 2: Slovenian Wooden Barn / Hayrack
    _createBarn(w, d) {
      const g = new THREE.Group();
      const bh = 4.9;

      const found = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 3.0, d + 0.2), this.mats.flatRoof);
      found.position.y = -1.4;
      g.add(found);

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, bh, d), this.mats.timber);
      body.position.y = bh * 0.5;
      g.add(body);

      const ridgeH = Math.max(2.4, Math.min(4.2, d * 0.44));
      const roof = this._createGableRoof(w + 0.8, d + 0.8, ridgeH, this.mats.clayRoof, this.mats.timber);
      roof.position.y = bh;
      g.add(roof);

      const bdoor = new THREE.Mesh(new THREE.BoxGeometry(Math.min(3.6, w * 0.4), 3.3, 0.25), this.mats.darkWood);
      bdoor.position.set(0, 1.65, d * 0.5 + 0.1);
      g.add(bdoor);

      return g;
    }

    // Type 3: Commercial / Industrial Hall (ONLY for true industrial/commercial OSM tags)
    _createHall(w, d) {
      const g = new THREE.Group();
      const bh = 7.2;

      const found = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 2.4, d + 0.3), this.mats.flatRoof);
      found.position.y = -1.1;
      g.add(found);

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, bh, d), this.mats.hallWall);
      body.position.y = bh * 0.5;
      g.add(body);

      const roof = this._createGableRoof(w, d, Math.min(2.6, d * 0.14), this.mats.flatRoof, this.mats.whiteTrim);
      roof.position.y = bh;
      g.add(roof);

      return g;
    }

    // Type 4: Primary School Building (fits exact real OSM school footprint at Start!)
    _createPrimarySchool(wM, dM, seed) {
      const g = new THREE.Group();
      const w = Math.max(16, wM || 42);
      const d = Math.max(11, dM || 16);
      const bh = 8.4;

      const found = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 2.4, d + 0.8), this.mats.flatRoof);
      found.position.y = -1.1;
      g.add(found);

      const body = new THREE.Mesh(new THREE.BoxGeometry(w, bh, d), this.mats.schoolWall);
      body.position.y = bh * 0.5;
      g.add(body);

      const ridgeH = Math.max(2.6, Math.min(4.2, d * 0.26));
      const roof = this._createGableRoof(w, d, ridgeH, this.mats.clayRoof, this.mats.whiteTrim);
      roof.position.y = bh;
      g.add(roof);

      // Main Entrance Canopy & Glass Double Doors
      const porticoW = Math.min(10.0, w * 0.35);
      const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(porticoW, 0.45, 3.8), this.mats.schoolTrim);
      porticoRoof.position.set(0, 3.5, d * 0.5 + 1.8);
      g.add(porticoRoof);

      for (const px of [-porticoW * 0.42, porticoW * 0.42]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.5, 8), this.mats.whiteTrim);
        pillar.position.set(px, 1.75, d * 0.5 + 3.3);
        g.add(pillar);
      }

      const entry = new THREE.Mesh(new THREE.BoxGeometry(Math.min(5.2, porticoW * 0.65), 3.0, 0.3), this.mats.clockFace);
      entry.position.set(0, 1.5, d * 0.5 + 0.12);
      g.add(entry);

      // Flagpole on the main school wing
      if (w >= 24 || (seed % 2 === 0)) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 9.5, 8), this.mats.whiteTrim);
        pole.position.set(w * 0.34, 4.75, d * 0.5 + 5.0);
        g.add(pole);
        const flag = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 0.06), this.mats.schoolTrim);
        flag.position.set(w * 0.34 + 1.1, 8.7, d * 0.5 + 5.0);
        g.add(flag);
      }

      return g;
    }

    // Type 5: Iconic Hilltop Church (Sv. Katarina 385m & Sv. Marjeta)
    _createChurch() {
      const g = new THREE.Group();

      const found = new THREE.Mesh(new THREE.BoxGeometry(13, 4.2, 26), this.mats.flatRoof);
      found.position.y = -2.0;
      g.add(found);

      const nave = new THREE.Mesh(new THREE.BoxGeometry(11.5, 8.5, 18), this.mats.churchWall);
      nave.position.set(0, 4.25, 2);
      g.add(nave);

      const naveRoof = this._createGableRoof(18, 11.5, 4.4, this.mats.clayRoof, this.mats.churchPlain);
      naveRoof.rotation.y = Math.PI / 2;
      naveRoof.position.set(0, 8.5, 2);
      g.add(naveRoof);

      const tower = new THREE.Mesh(new THREE.BoxGeometry(5.2, 21.0, 5.2), this.mats.churchPlain);
      tower.position.set(0, 10.5, -8.5);
      g.add(tower);

      for (let side = 0; side < 4; side++) {
        const ang = side * Math.PI * 0.5;
        const cx = Math.sin(ang) * 2.66;
        const cz = -8.5 + Math.cos(ang) * 2.66;
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.0, 0.14), this.mats.clockFace);
        win.position.set(cx, 18.2, cz);
        win.rotation.y = ang;
        g.add(win);

        const clk = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.14, 16), this.mats.gold);
        clk.rotation.x = Math.PI / 2;
        clk.rotation.z = -ang;
        clk.position.set(cx, 14.3, cz);
        g.add(clk);
      }

      const spire = new THREE.Mesh(new THREE.ConeGeometry(3.6, 11.5, 8), this.mats.copperSpire);
      spire.position.set(0, 26.75, -8.5);
      g.add(spire);

      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.4, 0.18), this.mats.gold);
      crossV.position.set(0, 33.4, -8.5);
      g.add(crossV);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.18, 0.18), this.mats.gold);
      crossH.position.set(0, 33.9, -8.5);
      g.add(crossH);

      return g;
    }
  }

  window.BuildingFactory = BuildingFactory;
})();
