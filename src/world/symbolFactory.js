// Dedicated 3D Models for Official Slovenian DTK 25 Map Symbols (from topo-table.pdf)
// Whenever a symbol appears on the DTK 25 map (or OSM), this factory spawns the matching 3D landmark:
//   - bridge        ("most" / "brv")         : Concrete/wood bridge deck with dual guardrails over streams
//   - kozolec       ("I" symbol)             : Traditional Slovenian hayrack with timber posts, hay rails & roof
//   - chapel        ("kapela / znamenje")    : Whitewashed wayside shrine with arched niche, clay roof & cross
//   - trig_point    ("△ trigonometrična t.") : Geodetic survey pillar with red/white target & elevation plaque
//   - antenna_tower ("tv. antenski stolp")   : Red-and-white lattice radio/TV mast
//   - castle_ruin   ("grad / razvalina")     : Medieval weathered stone fortress walls & ruined tower
//   - spring        ("izvir")                : Mossy stone forest spring basin with clear water & wooden trough
//   - cemetery      ("pokopališče")          : Low stone wall, marble headstones & tall dark cypress trees
//   - transformer   ("transformator")        : Concrete Slovenian utility transformer tower with insulators
//   - monument      ("spomenik")             : Carved granite memorial obelisk on stone steps
(function () {
  class SymbolFactory {
    constructor() {
      this.mats = {
        concrete:   new THREE.MeshLambertMaterial({ color: 0xaab0b5 }),
        darkSteel:  new THREE.MeshLambertMaterial({ color: 0x3b444c }),
        asphalt:    new THREE.MeshLambertMaterial({ color: 0x454a50 }),
        timber:     new THREE.MeshLambertMaterial({ color: 0x6b472b }),
        darkWood:   new THREE.MeshLambertMaterial({ color: 0x4a2f1c }),
        hay:        new THREE.MeshLambertMaterial({ color: 0xc9a84c }),
        clayRoof:   new THREE.MeshLambertMaterial({ color: 0x9e3f28 }),
        whiteWall:  new THREE.MeshLambertMaterial({ color: 0xf4f0e6 }),
        darkNiche:  new THREE.MeshLambertMaterial({ color: 0x2a313a }),
        redPaint:   new THREE.MeshLambertMaterial({ color: 0xd62828 }),
        whitePaint: new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
        stone:      new THREE.MeshLambertMaterial({ color: 0x86837a }),
        stoneDark:  new THREE.MeshLambertMaterial({ color: 0x626059 }),
        water:      new THREE.MeshLambertMaterial({ color: 0x3a8fb5 }),
        cypress:    new THREE.MeshLambertMaterial({ color: 0x1f4528 }),
        marble:     new THREE.MeshLambertMaterial({ color: 0xdbe2e8 })
      };
    }

    createSymbol(symType, label, lenM, widthM) {
      switch (symType) {
        case 'bridge':        return this._createBridge(lenM || 14, widthM || 8.0);
        case 'kozolec':       return this._createKozolec();
        case 'chapel':        return this._createChapel();
        case 'trig_point':    return this._createTrigPoint(label);
        case 'antenna_tower': return this._createAntennaTower();
        case 'castle_ruin':   return this._createCastleRuin();
        case 'spring':        return this._createSpring();
        case 'cemetery':      return this._createCemetery();
        case 'transformer':   return this._createTransformer();
        case 'monument':      return this._createMonument();
        default:              return null;
      }
    }

    // "most / brv" — Road or Foot Bridge spanning river/stream
    _createBridge(len, wid) {
      const g = new THREE.Group();
      const isFoot = wid < 4.0;
      const deckMat = isFoot ? this.mats.timber : this.mats.asphalt;
      const railMat = isFoot ? this.mats.darkWood : this.mats.darkSteel;

      // Bridge deck sitting slightly above river cut
      const deck = new THREE.Mesh(new THREE.BoxGeometry(len, 0.45, wid), deckMat);
      deck.position.y = 0.25;
      g.add(deck);

      // Raised concrete sidewalk strip on one side for road bridges
      if (!isFoot) {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(len, 0.18, 1.5), this.mats.concrete);
        sw.position.set(0, 0.52, wid * 0.5 - 0.85);
        g.add(sw);
      }

      // Guardrails along both sides
      for (const side of [-1, 1]) {
        const z = side * (wid * 0.5 - 0.14);
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.12), railMat);
        topRail.position.set(0, 1.35, z);
        g.add(topRail);
        const midRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), railMat);
        midRail.position.set(0, 0.88, z);
        g.add(midRail);

        const postCount = Math.max(3, Math.floor(len / 3.2) + 1);
        for (let i = 0; i < postCount; i++) {
          const px = -len * 0.5 + (i / (postCount - 1)) * len;
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.3, 0.14), railMat);
          post.position.set(px, 0.75, z);
          g.add(post);
        }
      }

      // Stone abutments underneath ends
      for (const ex of [-len * 0.42, len * 0.42]) {
        const abut = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.2, wid + 0.4), this.mats.concrete);
        abut.position.set(ex, -1.5, 0);
        g.add(abut);
      }
      return g;
    }

    // "kozolec" (I symbol on DTK 25) — Iconic Traditional Slovenian Hayrack!
    _createKozolec() {
      const g = new THREE.Group();
      const len = 10.5, wid = 2.6, h = 4.6;

      // Vertical timber posts
      for (let i = 0; i < 4; i++) {
        const px = -len * 0.5 + (i / 3) * len;
        for (const pz of [-wid * 0.45, wid * 0.45]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, h + 1.2, 0.24), this.mats.darkWood);
          post.position.set(px, h * 0.5 - 0.4, pz);
          g.add(post);
        }
      }
      // Horizontal drying bars ("late") & golden hay sheaves
      for (let r = 0; r < 5; r++) {
        const ry = 1.2 + r * 0.62;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.10, 0.10), this.mats.timber);
        bar.position.set(0, ry, wid * 0.45);
        g.add(bar);
        const bar2 = bar.clone();
        bar2.position.z = -wid * 0.45;
        g.add(bar2);
      }
      const hay = new THREE.Mesh(new THREE.BoxGeometry(len * 0.88, 2.2, wid * 0.65), this.mats.hay);
      hay.position.y = 2.6;
      g.add(hay);

      // Pitched overhanging shingle roof
      const slopeLen = Math.hypot(wid * 0.85, 1.5);
      const ang = Math.atan2(1.5, wid * 0.85);
      const sGeo = new THREE.BoxGeometry(len + 1.4, 0.16, slopeLen);
      const rL = new THREE.Mesh(sGeo, this.mats.clayRoof);
      rL.position.set(0, h + 0.72, -wid * 0.42);
      rL.rotation.x = -ang;
      g.add(rL);
      const rR = new THREE.Mesh(sGeo, this.mats.clayRoof);
      rR.position.set(0, h + 0.72, wid * 0.42);
      rR.rotation.x = ang;
      g.add(rR);

      return g;
    }

    // "kapela / versko znamenje" — Traditional Slovenian Wayside Chapel / Shrine
    _createChapel() {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 2.6), this.mats.stone);
      base.position.y = -0.4;
      g.add(base);
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.0, 2.2), this.mats.whiteWall);
      body.position.y = 1.6;
      g.add(body);
      const niche = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.6, 0.2), this.mats.darkNiche);
      niche.position.set(0, 1.7, 1.08);
      g.add(niche);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.5, 4), this.mats.clayRoof);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 3.85;
      g.add(roof);
      const cv = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), this.mats.darkSteel);
      cv.position.y = 4.9;
      g.add(cv);
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.08), this.mats.darkSteel);
      ch.position.y = 5.05;
      g.add(ch);
      return g;
    }

    // "△ trigonometrična točka" — Geodetic Survey Pillar + Summit Elevation Plaque
    _createTrigPoint(label) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 1.2, 6), this.mats.stone);
      base.position.y = -0.2;
      g.add(base);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.6, 0.42), this.mats.whitePaint);
      pillar.position.y = 1.0;
      g.add(pillar);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.55, 4), this.mats.redPaint);
      cap.rotation.y = Math.PI / 4;
      cap.position.y = 2.05;
      g.add(cap);

      if (label) {
        const c = document.createElement('canvas');
        c.width = 160; c.height = 56;
        const ctx = c.getContext('2d');
        ctx.fillStyle = 'rgba(20, 26, 22, 0.85)';
        ctx.fillRect(0, 0, 160, 56);
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 156, 52);
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(`△ ${label}`, 80, 29);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
        sp.scale.set(1.8, 0.65, 1);
        sp.position.y = 2.85;
        g.add(sp);
      }
      return g;
    }

    // "tv. antenski stolp" — Tall Red & White Radio/TV Transmission Tower
    _createAntennaTower() {
      const g = new THREE.Group();
      const segs = 6;
      const segH = 6.0;
      for (let i = 0; i < segs; i++) {
        const rBot = 1.8 - i * 0.24;
        const rTop = 1.8 - (i + 1) * 0.24;
        const m = new THREE.Mesh(
          new THREE.CylinderGeometry(Math.max(0.18, rTop), rBot, segH, 4),
          (i % 2 === 0) ? this.mats.redPaint : this.mats.whitePaint
        );
        m.position.y = i * segH + segH * 0.5;
        g.add(m);
      }
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 7.0, 6), this.mats.redPaint);
      spire.position.y = segs * segH + 3.5;
      g.add(spire);
      return g;
    }

    // "grad / razvalina" — Medieval Stone Castle Ruin & Tower
    _createCastleRuin() {
      const g = new THREE.Group();
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 12.0, 10), this.mats.stone);
      tower.position.set(0, 5.2, 0);
      g.add(tower);
      const wall1 = new THREE.Mesh(new THREE.BoxGeometry(14.0, 5.2, 1.5), this.mats.stoneDark);
      wall1.position.set(6.5, 2.0, 2.5);
      g.add(wall1);
      const wall2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.4, 11.0), this.mats.stone);
      wall2.position.set(-4.5, 1.6, 5.0);
      g.add(wall2);
      return g;
    }

    // "izvir" — Natural Mossy Forest Spring Basin
    _createSpring() {
      const g = new THREE.Group();
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 0.7, 10), this.mats.stone);
      basin.position.y = 0.2;
      g.add(basin);
      const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.12, 10), this.mats.water);
      pool.position.y = 0.52;
      g.add(pool);
      const trough = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 0.55), this.mats.timber);
      trough.position.set(2.4, 0.35, 0);
      g.add(trough);
      return g;
    }

    // "pokopališče" — Village Cemetery with Low Stone Wall, Headstones & Cypresses
    _createCemetery() {
      const g = new THREE.Group();
      const w = 22, d = 18;
      // Low perimeter stone wall
      const wN = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, 0.5), this.mats.stone); wN.position.set(0, 0.5, -d * 0.5); g.add(wN);
      const wS = wN.clone(); wS.position.z = d * 0.5; g.add(wS);
      const wE = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, d), this.mats.stone); wE.position.set(w * 0.5, 0.5, 0); g.add(wE);
      const wW = wE.clone(); wW.position.x = -w * 0.5; g.add(wW);

      // Neat rows of headstones
      for (let r = -2; r <= 2; r++) {
        for (let c = -3; c <= 3; c++) {
          if (c === 0) continue; // central aisle
          const hs = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.25, 0.22), (r + c) % 2 === 0 ? this.mats.marble : this.mats.stoneDark);
          hs.position.set(c * 2.6, 0.6, r * 2.8);
          g.add(hs);
        }
      }
      // Tall dark Mediterranean/Slovenian cypress trees at corners
      for (const cx of [-w * 0.44, w * 0.44]) {
        for (const cz of [-d * 0.44, d * 0.44]) {
          const cy = new THREE.Mesh(new THREE.ConeGeometry(0.95, 8.5, 7), this.mats.cypress);
          cy.position.set(cx, 4.2, cz);
          g.add(cy);
        }
      }
      return g;
    }

    // "b) transformator" — Concrete Slovenian Powerline Transformer Tower
    _createTransformer() {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6.8, 3.2), this.mats.concrete);
      body.position.y = 3.2;
      g.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.2, 4), this.mats.clayRoof);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 7.2;
      g.add(roof);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.15), this.mats.darkSteel);
      door.position.set(0, 1.1, 1.62);
      g.add(door);
      return g;
    }

    // "spomenik" — Stone Monument Obelisk
    _createMonument() {
      const g = new THREE.Group();
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.7, 3.0), this.mats.stone);
      step.position.y = 0.2;
      g.add(step);
      const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.75, 4.2, 4), this.mats.stoneDark);
      ob.rotation.y = Math.PI / 4;
      ob.position.y = 2.6;
      g.add(ob);
      return g;
    }
  }

  window.SymbolFactory = SymbolFactory;
})();
