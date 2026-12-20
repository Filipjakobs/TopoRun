// Decodes TOPORUN_WORLD_DATA and provides fast spatial queries for elevation,
// slope, surface biome, movement multipliers, and coordinate transforms.
(function () {
  const SURFACE_INFO = {
    0:  { name: 'Open Meadow / Field',     speed: 0.96, staminaDrain: 1.00, footstep: 'grass',  color: [148, 166, 98] },
    1:  { name: 'Mixed Forest',            speed: 0.84, staminaDrain: 1.12, footstep: 'forest', color: [92, 102, 64] },
    2:  { name: 'Dense Forest Thicket',    speed: 0.64, staminaDrain: 1.38, footstep: 'brush',  color: [68, 79, 49] },
    3:  { name: 'Forest-Edge Undergrowth', speed: 0.56, staminaDrain: 1.48, footstep: 'brush',  color: [104, 112, 62] },
    4:  { name: 'Powerline Thorns & Scrub',speed: 0.50, staminaDrain: 1.60, footstep: 'thorns', color: [132, 128, 74] },
    5:  { name: 'Paved Road',              speed: 1.18, staminaDrain: 0.85, footstep: 'paved',  color: [118, 120, 124] },
    6:  { name: 'Forest Gravel Road',      speed: 1.10, staminaDrain: 0.92, footstep: 'gravel', color: [168, 152, 122] },
    7:  { name: 'Forest Footpath',         speed: 1.02, staminaDrain: 0.96, footstep: 'dirt',   color: [138, 118, 86] },
    8:  { name: 'Logging Track (Unmapped)',speed: 0.92, staminaDrain: 1.08, footstep: 'dirt',   color: [122, 98, 72] },
    9:  { name: 'Stream / River',          speed: 0.48, staminaDrain: 1.65, footstep: 'water',  color: [66, 118, 148] },
    10: { name: 'Forest Brook (Unmapped)', speed: 0.62, staminaDrain: 1.35, footstep: 'water',  color: [74, 108, 112] },
    11: { name: 'Sports Field / Clearing', speed: 1.06, staminaDrain: 0.92, footstep: 'grass',  color: [118, 168, 86] }
  };

  function decodeBase64ToBytes(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  class TerrainData {
    constructor(raw) {
      this.raw = raw;
      this.gridW = raw.gridW;
      this.gridH = raw.gridH;
      this.worldW = raw.worldWidthM;
      this.worldH = raw.worldHeightM;
      this.mapW = raw.mapWidthPx;
      this.mapH = raw.mapHeightPx;
      this.pxPerKm = raw.pxPerKm;

      // Decode Uint16 elevation -> Float32 meters
      const elevBytes = decodeBase64ToBytes(raw.elevBase64);
      this.elev = new Float32Array(this.gridW * this.gridH);
      let minE = 9999, maxE = -9999;
      for (let i = 0; i < this.elev.length; i++) {
        const q = elevBytes[i * 2] | (elevBytes[i * 2 + 1] << 8);
        const h = raw.elevOffset + q * raw.elevScale;
        this.elev[i] = h;
        if (h < minE) minE = h;
        if (h > maxE) maxE = h;
      }
      this.minElev = minE;
      this.maxElev = maxE;
      this.baseElev = 310.0; // shift Y in 3D space so valley floor sits near Y ~ 15..25m

      this.surface = decodeBase64ToBytes(raw.surfaceBase64);
      this.canopy = decodeBase64ToBytes(raw.canopyBase64);
      this.roadDist = raw.roadDistBase64 ? decodeBase64ToBytes(raw.roadDistBase64) : null;
    }

    // Coordinate conversions:
    // Map pixel (px, py) <-> World meters (wx, wz) where +X = East, +Z = South, -Z = North
    pxToWorld(px, py) {
      return {
        x: (px / this.mapW) * this.worldW,
        z: (py / this.mapH) * this.worldH
      };
    }

    worldToPx(wx, wz) {
      return {
        px: (wx / this.worldW) * this.mapW,
        py: (wz / this.worldH) * this.mapH
      };
    }

    // Bilinear height in real meters ASL
    getElevationASL(wx, wz) {
      const fx = Math.max(0, Math.min(this.gridW - 1.001, (wx / this.worldW) * (this.gridW - 1)));
      const fz = Math.max(0, Math.min(this.gridH - 1.001, (wz / this.worldH) * (this.gridH - 1)));
      const x0 = Math.floor(fx), z0 = Math.floor(fz);
      const tx = fx - x0, tz = fz - z0;
      const i00 = z0 * this.gridW + x0;
      const h00 = this.elev[i00];
      const h10 = this.elev[i00 + 1];
      const h01 = this.elev[i00 + this.gridW];
      const h11 = this.elev[i00 + this.gridW + 1];
      const h0 = h00 + (h10 - h00) * tx;
      const h1 = h01 + (h11 - h01) * tx;
      return h0 + (h1 - h0) * tz;
    }

    // 3D scene Y height
    getY(wx, wz) {
      return this.getElevationASL(wx, wz) - this.baseElev;
    }

    // Terrain gradient (dh/dx, dh/dz)
    getGradient(wx, wz) {
      const eps = 3.0;
      const hx = (this.getElevationASL(wx + eps, wz) - this.getElevationASL(wx - eps, wz)) / (2 * eps);
      const hz = (this.getElevationASL(wx, wz + eps) - this.getElevationASL(wx, wz - eps)) / (2 * eps);
      return { gx: hx, gz: hz, slope: Math.sqrt(hx * hx + hz * hz) };
    }

    getSurfaceId(wx, wz) {
      const gx = Math.max(0, Math.min(this.gridW - 1, Math.round((wx / this.worldW) * (this.gridW - 1))));
      const gz = Math.max(0, Math.min(this.gridH - 1, Math.round((wz / this.worldH) * (this.gridH - 1))));
      return this.surface[gz * this.gridW + gx];
    }

    getCanopyMix(wx, wz) {
      const gx = Math.max(0, Math.min(this.gridW - 1, Math.round((wx / this.worldW) * (this.gridW - 1))));
      const gz = Math.max(0, Math.min(this.gridH - 1, Math.round((wz / this.worldH) * (this.gridH - 1))));
      return this.canopy[gz * this.gridW + gx] / 255.0;
    }

    // Exact distance in meters outside the nearest road/sidewalk edge (0 = ON road/sidewalk!)
    getRoadDistM(wx, wz) {
      if (!this.roadDist) return 50.0;
      const fx = Math.max(0, Math.min(this.gridW - 1.001, (wx / this.worldW) * (this.gridW - 1)));
      const fz = Math.max(0, Math.min(this.gridH - 1.001, (wz / this.worldH) * (this.gridH - 1)));
      const x0 = Math.floor(fx), z0 = Math.floor(fz);
      const i00 = z0 * this.gridW + x0;
      // Use minimum of the 4 surrounding cells for conservative zero-encroachment clearance!
      const m = Math.min(
        this.roadDist[i00],
        this.roadDist[i00 + 1],
        this.roadDist[i00 + this.gridW],
        this.roadDist[i00 + this.gridW + 1]
      );
      return m * 0.25;
    }

    getSurfaceInfo(wx, wz) {
      return SURFACE_INFO[this.getSurfaceId(wx, wz)] || SURFACE_INFO[0];
    }

    static getSurfaceMeta(id) {
      return SURFACE_INFO[id] || SURFACE_INFO[0];
    }
  }

  window.TerrainData = TerrainData;
})();
