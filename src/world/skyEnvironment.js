// Scenic 360° Atmospheric Skybox, Drifting Cumulus Clouds, and
// Northern Kamnik-Savinja Alps Panoramic Horizon Ring!
// Follows the player's XZ position seamlessly so distant snow-capped Slovenian Alps
// ALWAYS rise majestically on the Northern horizon (-Z).
(function () {
  class SkyEnvironment {
    constructor(scene) {
      this.group = new THREE.Group();
      scene.add(this.group);

      this._buildSkyDome();
      this._buildMountainPanorama();
      this._buildDriftingClouds();
    }

    _buildSkyDome() {
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 512;
      const ctx = c.getContext('2d');

      // Rich alpine daytime sky gradient (deep cobalt zenith -> azure -> luminous sunlit horizon)
      const grad = ctx.createLinearGradient(0, 0, 0, c.height);
      grad.addColorStop(0.00, '#1e4f8a');
      grad.addColorStop(0.24, '#3d7ec2');
      grad.addColorStop(0.46, '#7cb7e8');
      grad.addColorStop(0.56, '#c7e2f4');
      grad.addColorStop(0.64, '#e6eef2');
      grad.addColorStop(1.00, '#b5c8ba');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, c.width, c.height);

      // Soft solar halo in SE sky
      const sx = c.width * 0.62, sy = c.height * 0.34;
      const sGrad = ctx.createRadialGradient(sx, sy, 8, sx, sy, 190);
      sGrad.addColorStop(0, 'rgba(255, 252, 232, 0.95)');
      sGrad.addColorStop(0.18, 'rgba(255, 244, 200, 0.45)');
      sGrad.addColorStop(0.55, 'rgba(255, 236, 195, 0.12)');
      sGrad.addColorStop(1, 'rgba(255, 236, 195, 0)');
      ctx.fillStyle = sGrad;
      ctx.fillRect(0, 0, c.width, c.height);

      // Soft high-altitude wispy cirrus streaks
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      for (let i = 0; i < 42; i++) {
        const cx = (i * 157 + 40) % c.width;
        const cy = 75 + ((i * 53) % 165);
        const rx = 35 + ((i * 29) % 85);
        const ry = 5 + ((i * 11) % 12);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, (i % 5 - 2) * 0.04, 0, Math.PI * 2);
        ctx.fill();
      }

      const tex = new THREE.CanvasTexture(c);
      if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;

      const domeGeo = new THREE.SphereGeometry(2400, 32, 20);
      const domeMat = new THREE.MeshBasicMaterial({
        map: tex,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false
      });
      const dome = new THREE.Mesh(domeGeo, domeMat);
      dome.renderOrder = -10;
      this.group.add(dome);
    }

    // Painted 360° panoramic mountain range cylinder:
    // Bearing 0° (NORTH, -Z) = Towering snow-dusted Kamnik-Savinja Alps (Grintovec, Kocna, Skuta, Brana, Planjava, Velika Planina)!
    // East/West = Forested pre-alpine ridges; South = Soft hazy hills of Ljubljana basin.
    _buildMountainPanorama() {
      // Layer 1: Far Snow-Capped Kamnik-Savinja Alps Ring (radius = 1850m)
      const w = 2048, h = 512;
      const c1 = document.createElement('canvas');
      c1.width = w; c1.height = h;
      const ctx = c1.getContext('2d');
      ctx.clearRect(0, 0, w, h);

      // Helper: map bearingDeg (0=N, 90=E, 180=S, 270=W) around cylinder UV
      // On Three.js CylinderGeometry(side: BackSide), angle theta starts at +Z (South, u=0).
      // Let's orient the cylinder with rotation.y = Math.PI so u=0.5 is DUE NORTH (-Z)!
      const ridgeH = new Float32Array(w);
      for (let x = 0; x < w; x++) {
        // u in [0..1], where u=0.5 is North (0°), u=0.75 is East (90°), u=0.25 is West (270°), u=0/1 is South (180°)
        const u = x / w;
        const bearDeg = (((u - 0.5) * 360) + 360) % 360;
        const distFromNorth = Math.min(bearDeg, 360 - bearDeg); // 0 at N, 180 at S

        // Dramatic towering Kamnik-Savinja Alps envelope centered in the NORTH (distFromNorth < 68°)
        const alpEnv = Math.exp(-Math.pow(distFromNorth / 44.0, 2.0));
        // Secondary rolling Posavje/Polhograjski hills everywhere else
        const hillEnv = 0.24 + 0.14 * Math.sin(u * Math.PI * 6 + 0.8) + 0.10 * Math.cos(u * Math.PI * 10 - 0.4);

        // Multi-octave jagged limestone peak silhouette
        const p1 = Math.abs(Math.sin(u * Math.PI * 16 + 0.4));
        const p2 = Math.abs(Math.sin(u * Math.PI * 34 + 1.9)) * 0.52;
        const p3 = Math.abs(Math.sin(u * Math.PI * 72 + 0.7)) * 0.24;
        const p4 = Math.sin(u * Math.PI * 140) * 0.08;
        const crag = (1.0 - p1 * 0.55) * 0.6 + p2 + p3 + p4;

        // Distinct iconic peaks in the North: Grintovec, Kocna, Skuta, Brana, Planjava, Ojstrica
        let iconic = 0;
        const peaks = [
          { d: -22, h: 0.42, s: 5.5 }, // Krvavec / Kalški greben
          { d: -11, h: 0.62, s: 4.0 }, // Kočna
          { d:  -3, h: 0.76, s: 4.5 }, // Grintovec (2558m!)
          { d:   6, h: 0.66, s: 3.8 }, // Skuta / Dolgi hrbet
          { d:  15, h: 0.58, s: 4.2 }, // Brana / Turska gora
          { d:  24, h: 0.62, s: 4.6 }, // Planjava
          { d:  33, h: 0.50, s: 4.0 }, // Ojstrica
          { d:  44, h: 0.36, s: 6.5 }  // Velika Planina plateau
        ];
        for (const pk of peaks) {
          let diff = bearDeg > 180 ? bearDeg - 360 : bearDeg;
          iconic += pk.h * Math.exp(-Math.pow((diff - pk.d) / pk.s, 2.0));
        }

        const heightFrac = Math.min(0.86, 0.14 + hillEnv * 0.25 + alpEnv * (0.28 + crag * 0.26) + iconic * 0.44);
        ridgeH[x] = heightFrac;
      }

      // Draw far alpine limestone body with sunlit SE slopes & blue-violet shadows
      for (let x = 0; x < w; x++) {
        const topY = Math.floor(h * (1.0 - ridgeH[x]));
        const slope = x < w - 2 ? (ridgeH[x + 2] - ridgeH[x]) : 0;
        const isSunlit = slope < 0; // slopes facing SE catch sun!

        const colGrad = ctx.createLinearGradient(0, topY, 0, h);
        if (ridgeH[x] > 0.44) {
          // High alpine limestone peaks
          colGrad.addColorStop(0.00, isSunlit ? '#c2cbd8' : '#7b8fa8');
          colGrad.addColorStop(0.28, isSunlit ? '#93a6bc' : '#657c99');
          colGrad.addColorStop(0.68, '#7e99b3');
          colGrad.addColorStop(1.00, '#c6dced');
        } else {
          // Distant misty pre-alpine ridges
          colGrad.addColorStop(0.00, '#6e8ba0');
          colGrad.addColorStop(0.55, '#8da8bc');
          colGrad.addColorStop(1.00, '#c6dced');
        }
        ctx.fillStyle = colGrad;
        ctx.fillRect(x, topY, 2, h - topY);

        // Snow patches & gullies on the tallest northern peaks!
        if (ridgeH[x] > 0.56) {
          const snowDepth = (ridgeH[x] - 0.54) * h * (isSunlit ? 0.52 : 0.32);
          ctx.fillStyle = isSunlit ? 'rgba(248, 252, 255, 0.88)' : 'rgba(215, 228, 244, 0.70)';
          ctx.fillRect(x, topY, 2, Math.max(3, snowDepth));
        }
      }

      const farTex = new THREE.CanvasTexture(c1);
      if (THREE.sRGBEncoding) farTex.encoding = THREE.sRGBEncoding;

      const farGeo = new THREE.CylinderGeometry(1850, 1850, 740, 72, 1, true);
      const farMat = new THREE.MeshBasicMaterial({
        map: farTex,
        transparent: true,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false
      });
      const farRing = new THREE.Mesh(farGeo, farMat);
      farRing.position.y = 225;
      // On CylinderGeometry, u=0.5 naturally faces -Z (DUE NORTH!)
      farRing.renderOrder = -8;
      this.group.add(farRing);

      // Layer 2: Closer Forested Foothills Ring (radius = 1350m, rich misty pine-blue foothills)
      const c2 = document.createElement('canvas');
      c2.width = 1024; c2.height = 256;
      const ctx2 = c2.getContext('2d');
      ctx2.clearRect(0, 0, 1024, 256);

      ctx2.beginPath();
      ctx2.moveTo(0, 256);
      for (let x = 0; x <= 1024; x += 2) {
        const u = x / 1024;
        const bearDeg = (((u - 0.5) * 360) + 360) % 360;
        const distN = Math.min(bearDeg, 360 - bearDeg);
        const northBoost = Math.exp(-Math.pow(distN / 70, 2)) * 0.25;
        const fh = 0.22 + northBoost
          + Math.sin(u * Math.PI * 10 + 1.2) * 0.09
          + Math.cos(u * Math.PI * 24 + 0.5) * 0.05
          + Math.sin(u * Math.PI * 52) * 0.025;
        ctx2.lineTo(x, 256 * (1.0 - fh));
      }
      ctx2.lineTo(1024, 256);
      ctx2.closePath();

      const fg = ctx2.createLinearGradient(0, 90, 0, 256);
      fg.addColorStop(0.0, '#5a7c73');
      fg.addColorStop(0.45, '#72948f');
      fg.addColorStop(1.0, '#bdd4e3');
      ctx2.fillStyle = fg;
      ctx2.fill();

      const midTex = new THREE.CanvasTexture(c2);
      if (THREE.sRGBEncoding) midTex.encoding = THREE.sRGBEncoding;

      const midGeo = new THREE.CylinderGeometry(1320, 1320, 380, 64, 1, true);
      const midMat = new THREE.MeshBasicMaterial({
        map: midTex,
        transparent: true,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false
      });
      const midRing = new THREE.Mesh(midGeo, midMat);
      midRing.position.y = 75;
      midRing.renderOrder = -6;
      this.group.add(midRing);
    }

    _buildDriftingClouds() {
      this.clouds = new THREE.Group();
      const cloudMat = new THREE.MeshBasicMaterial({
        color: 0xf8fbff,
        transparent: true,
        opacity: 0.78,
        fog: false
      });
      const puffGeo = new THREE.SphereGeometry(1, 8, 6);

      for (let i = 0; i < 26; i++) {
        const ang = (i / 26) * Math.PI * 2 + (i % 3) * 0.14;
        const rad = 520 + (i * 197) % 1050;
        const alt = 380 + (i * 83) % 210;
        const cg = new THREE.Group();
        cg.position.set(Math.cos(ang) * rad, alt, Math.sin(ang) * rad);

        const puffs = 3 + (i % 4);
        for (let p = 0; p < puffs; p++) {
          const m = new THREE.Mesh(puffGeo, cloudMat);
          const rx = 38 + ((i + p) * 19) % 42;
          const ry = 14 + ((i + p) * 11) % 16;
          const rz = 26 + ((i + p) * 17) % 30;
          m.scale.set(rx, ry, rz);
          m.position.set((p - puffs * 0.5) * 34, (p % 2) * 8, ((p * 17) % 24) - 12);
          cg.add(m);
        }
        this.clouds.add(cg);
      }
      this.group.add(this.clouds);
    }

    update(playerPos, timeSec) {
      // Keep sky dome & distant Alps centered around player XZ (and gentle Y follow)
      this.group.position.set(playerPos.x, Math.max(0, playerPos.y * 0.25), playerPos.z);
      if (this.clouds) {
        this.clouds.rotation.y = timeSec * 0.0022;
      }
    }
  }

  window.SkyEnvironment = SkyEnvironment;
})();
