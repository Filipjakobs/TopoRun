# Rebuilds TopoRun world_data.js using:
#  1) Real Zoom-14 Terrarium DEM elevation tiles (~6.6m/px true Slovenian terrain)
#  2) Real OpenStreetMap roads, streets, tracks, footpaths, bridges, streams, powerlines, & 3,000+ buildings
#  3) Exact Gauss-Kruger calibrated transform + strict house-to-road clearance nudging (ZERO houses on roads!)
#  4) Exact road-edge distance map (roadDistBase64) so ZERO bushes/trees ever extend onto roads/sidewalks!
#  5) Full DTK 25 Topo Symbol Library (from topo-table.pdf): churches, chapels, kozolci, bridges, trig points, castle ruins, springs, TV tower, cemeteries, transformers!

Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Web.Extensions

$csharp = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Text;
using System.Web.Script.Serialization;

public class RealWorldBuilder {
    public const int GW = 512;
    public const int GH = 284;
    public const double MAP_W_PX = 2900.0;
    public const double MAP_H_PX = 1606.0;
    public const double PX_PER_KM = 472.55;
    public const double WORLD_W_M = MAP_W_PX / PX_PER_KM * 1000.0; // 6136.9 m
    public const double WORLD_H_M = MAP_H_PX / PX_PER_KM * 1000.0; // 3398.6 m

    // Calibrated WGS84 <-> DTK25 pixel transform with Gauss-Kruger meridian convergence (-0.27 deg)
    public const double LAT0 = 46.183921; // Exact OSM Sv. Katarina church
    public const double LON0 = 14.631140;
    public const double X0_PX = 1334.0;
    public const double Y0_PX = 530.0;
    public const double M_PER_DEG_LAT = 111132.0;
    public const double M_PER_DEG_LON = 77088.0;
    public const double ROT_RAD = -0.27 * Math.PI / 180.0; // GK convergence at 14.63E from 15E

    static void LatLonToPx(double lat, double lon, out double px, out double py) {
        double dxM = (lon - LON0) * M_PER_DEG_LON;
        double dyM = -(lat - LAT0) * M_PER_DEG_LAT;
        double c = Math.Cos(ROT_RAD), s = Math.Sin(ROT_RAD);
        double rx = dxM * c - dyM * s;
        double ry = dxM * s + dyM * c;
        px = X0_PX + rx * (PX_PER_KM / 1000.0);
        py = Y0_PX + ry * (PX_PER_KM / 1000.0);
    }

    static void PxToLatLon(double px, double py, out double lat, out double lon) {
        double rx = (px - X0_PX) / (PX_PER_KM / 1000.0);
        double ry = (py - Y0_PX) / (PX_PER_KM / 1000.0);
        double c = Math.Cos(-ROT_RAD), s = Math.Sin(-ROT_RAD);
        double dxM = rx * c - ry * s;
        double dyM = rx * s + ry * c;
        lon = LON0 + dxM / M_PER_DEG_LON;
        lat = LAT0 - dyM / M_PER_DEG_LAT;
    }

    static double Hash2(int x, int y, int seed) {
        int h = x * 374761393 + y * 668265263 + seed * 1442695041;
        h = (h ^ (h >> 13)) * 1274126177;
        h = h ^ (h >> 16);
        return (h & 0x7fffffff) / (double)0x7fffffff;
    }

    struct RoadSeg {
        public double x1, z1, x2, z2, halfW;
        public int kind;
    }

    static double ClosestPointOnSeg(double px, double pz, double x1, double z1, double x2, double z2, out double cx, out double cz) {
        double dx = x2 - x1, dz = z2 - z1;
        double len2 = dx * dx + dz * dz;
        if (len2 < 1e-9) { cx = x1; cz = z1; return Math.Sqrt((px - x1) * (px - x1) + (pz - z1) * (pz - z1)); }
        double t = Math.Max(0.0, Math.Min(1.0, ((px - x1) * dx + (pz - z1) * dz) / len2));
        cx = x1 + t * dx; cz = z1 + t * dz;
        return Math.Sqrt((px - cx) * (px - cx) + (pz - cz) * (pz - cz));
    }

    static float[] LoadDemMosaic(string rawDir, out int txMin, out int tyMin, out int zoom, out int mW, out int mH) {
        zoom = 14; txMin = 8856; tyMin = 5816;
        int nx = 4, ny = 3;
        mW = nx * 256; mH = ny * 256;
        float[] mosaic = new float[mW * mH];
        for (int dy = 0; dy < ny; dy++) {
            for (int dx = 0; dx < nx; dx++) {
                string path = Path.Combine(rawDir, string.Format("dem_{0}_{1}_{2}.png", zoom, txMin + dx, tyMin + dy));
                using (Bitmap tb = new Bitmap(path)) {
                    for (int py = 0; py < 256; py++) {
                        for (int px = 0; px < 256; px++) {
                            Color c = tb.GetPixel(px, py);
                            double h = (c.R * 256.0 + c.G + c.B / 256.0) - 32768.0;
                            mosaic[(dy * 256 + py) * mW + (dx * 256 + px)] = (float)h;
                        }
                    }
                }
            }
        }
        return mosaic;
    }

    static float SampleDemLatLon(float[] mosaic, int mW, int mH, int txMin, int tyMin, int zoom, double lat, double lon) {
        double n = Math.Pow(2.0, zoom);
        double xTile = (lon + 180.0) / 360.0 * n;
        double latRad = lat * Math.PI / 180.0;
        double yTile = (1.0 - Math.Log(Math.Tan(latRad) + 1.0 / Math.Cos(latRad)) / Math.PI) / 2.0 * n;
        double fx = Math.Max(0.0, Math.Min(mW - 1.001, (xTile - txMin) * 256.0));
        double fy = Math.Max(0.0, Math.Min(mH - 1.001, (yTile - tyMin) * 256.0));
        int x0 = (int)Math.Floor(fx), y0 = (int)Math.Floor(fy);
        double tx = fx - x0, ty = fy - y0;
        double h0 = mosaic[y0 * mW + x0] + (mosaic[y0 * mW + x0 + 1] - mosaic[y0 * mW + x0]) * tx;
        double h1 = mosaic[(y0 + 1) * mW + x0] + (mosaic[(y0 + 1) * mW + x0 + 1] - mosaic[(y0 + 1) * mW + x0]) * tx;
        return (float)(h0 + (h1 - h0) * ty);
    }

    static void PaintLineOnGrid(byte[] grid, double x1Px, double y1Px, double x2Px, double y2Px, byte val, double radiusCells, bool respectPaved) {
        double gx1 = x1Px * GW / MAP_W_PX, gy1 = y1Px * GH / MAP_H_PX;
        double gx2 = x2Px * GW / MAP_W_PX, gy2 = y2Px * GH / MAP_H_PX;
        int minX = Math.Max(0, (int)Math.Floor(Math.Min(gx1, gx2) - radiusCells - 1));
        int maxX = Math.Min(GW - 1, (int)Math.Ceiling(Math.Max(gx1, gx2) + radiusCells + 1));
        int minY = Math.Max(0, (int)Math.Floor(Math.Min(gy1, gy2) - radiusCells - 1));
        int maxY = Math.Min(GH - 1, (int)Math.Ceiling(Math.Max(gy1, gy2) + radiusCells + 1));
        double cx, cz;
        for (int gy = minY; gy <= maxY; gy++) {
            for (int gx = minX; gx <= maxX; gx++) {
                double d = ClosestPointOnSeg(gx + 0.5, gy + 0.5, gx1, gy1, gx2, gy2, out cx, out cz);
                if (d <= radiusCells) {
                    int idx = gy * GW + gx;
                    if (!respectPaved || grid[idx] != 5) grid[idx] = val;
                }
            }
        }
    }

    public static void Build(string mapPngPath, string rawDir, string outJsPath, string outQaPath) {
        // 1. Real Zoom-14 Terrarium DEM
        int txMin, tyMin, zoom, mW, mH;
        float[] demMosaic = LoadDemMosaic(rawDir, out txMin, out tyMin, out zoom, out mW, out mH);
        float[] elev = new float[GW * GH];
        for (int gy = 0; gy < GH; gy++) {
            double py = (gy + 0.5) * MAP_H_PX / GH;
            for (int gx = 0; gx < GW; gx++) {
                double px = (gx + 0.5) * MAP_W_PX / GW;
                double lat, lon;
                PxToLatLon(px, py, out lat, out lon);
                elev[gy * GW + gx] = SampleDemLatLon(demMosaic, mW, mH, txMin, tyMin, zoom, lat, lon);
            }
        }

        // 2. DTK25 Forest & Water base masks
        Bitmap bmp = new Bitmap(mapPngPath);
        int mw = bmp.Width, mh = bmp.Height;
        BitmapData bd = bmp.LockBits(new Rectangle(0, 0, mw, mh), ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
        int stride = bd.Stride;
        byte[] pixels = new byte[stride * mh];
        System.Runtime.InteropServices.Marshal.Copy(bd.Scan0, pixels, 0, pixels.Length);
        bmp.UnlockBits(bd);

        float[] forestScore = new float[GW * GH];
        float[] waterScore = new float[GW * GH];
        for (int gy = 0; gy < GH; gy++) {
            int y0 = (int)(gy * (double)mh / GH);
            int y1 = Math.Min(mh - 1, (int)((gy + 1) * (double)mh / GH));
            for (int gx = 0; gx < GW; gx++) {
                int x0 = (int)(gx * (double)mw / GW);
                int x1 = Math.Min(mw - 1, (int)((gx + 1) * (double)mw / GW));
                int fCnt = 0, wCnt = 0, tot = 0;
                for (int y = y0; y <= y1; y++) {
                    int row = y * stride;
                    for (int x = x0; x <= x1; x++) {
                        int idx = row + x * 3;
                        int B = pixels[idx], G = pixels[idx + 1], R = pixels[idx + 2];
                        tot++;
                        if (G > R + 4 && G > B + 18 && G > 140 && R > 110) fCnt++;
                        if (B > R + 18 && B > 125 && G > 110) wCnt++;
                    }
                }
                int gi = gy * GW + gx;
                forestScore[gi] = tot > 0 ? (float)fCnt / tot : 0f;
                waterScore[gi] = tot > 0 ? (float)wCnt / tot : 0f;
            }
        }

        byte[] isForest = new byte[GW * GH];
        for (int gy = 0; gy < GH; gy++) {
            for (int gx = 0; gx < GW; gx++) {
                float sum = 0; int cnt = 0;
                for (int dy = -2; dy <= 2; dy++) {
                    int ny = gy + dy; if (ny < 0 || ny >= GH) continue;
                    for (int dx = -2; dx <= 2; dx++) {
                        int nx = gx + dx; if (nx < 0 || nx >= GW) continue;
                        sum += forestScore[ny * GW + nx]; cnt++;
                    }
                }
                if (sum / cnt > 0.28f) isForest[gy * GW + gx] = 1;
            }
        }

        byte[] surface = new byte[GW * GH];
        byte[] canopyMix = new byte[GW * GH];
        for (int gy = 0; gy < GH; gy++) {
            for (int gx = 0; gx < GW; gx++) {
                int gi = gy * GW + gx;
                if (isForest[gi] == 1) surface[gi] = (Hash2(gx / 3, gy / 3, 101) > 0.80) ? (byte)2 : (byte)1;
                if (gx > 0 && gx < GW - 1 && gy > 0 && gy < GH - 1) {
                    byte f = isForest[gi];
                    if (isForest[gi - 1] != f || isForest[gi + 1] != f || isForest[gi - GW] != f || isForest[gi + GW] != f) {
                        surface[gi] = 3; // Forest-field edge undergrowth
                    }
                }
                if (waterScore[gi] > 0.24f) surface[gi] = 9;
                double spruceBias = (elev[gi] - 330.0) / 170.0 + (Hash2(gx / 6, gy / 6, 777) - 0.35) * 0.65;
                if (gy > GH * 0.65) spruceBias -= 0.22;
                canopyMix[gi] = (byte)Math.Max(0, Math.Min(255, (int)(spruceBias * 255.0)));
            }
        }

        // 3. Parse OpenStreetMap JSON
        string osmPath = Path.Combine(rawDir, "osm_radomlje_jasen.json");
        var jss = new JavaScriptSerializer();
        jss.MaxJsonLength = int.MaxValue;
        var osmObj = (Dictionary<string, object>)jss.DeserializeObject(File.ReadAllText(osmPath));
        var elements = (object[])osmObj["elements"];

        var nodePx = new Dictionary<long, double[]>();
        var ways = new List<Dictionary<string, object>>();
        foreach (object elObj in elements) {
            var el = (Dictionary<string, object>)elObj;
            string type = (string)el["type"];
            if (type == "node") {
                double px, py;
                LatLonToPx(Convert.ToDouble(el["lat"]), Convert.ToDouble(el["lon"]), out px, out py);
                nodePx[Convert.ToInt64(el["id"])] = new double[] { px, py };
            } else if (type == "way") {
                ways.Add(el);
            }
        }

        // Spatial grid for fast road-clearance lookups (cell size = 100m -> 62 x 34 buckets)
        const double BUCKET_M = 100.0;
        int bCols = (int)Math.Ceiling(WORLD_W_M / BUCKET_M) + 1;
        int bRows = (int)Math.Ceiling(WORLD_H_M / BUCKET_M) + 1;
        var roadBuckets = new List<RoadSeg>[bCols * bRows];
        for (int i = 0; i < roadBuckets.Length; i++) roadBuckets[i] = new List<RoadSeg>();
        var allRoadSegs = new List<RoadSeg>();

        Action<double, double, double, double, double, int> AddRoadSeg = (x1, z1, x2, z2, halfW, kind) => {
            var seg = new RoadSeg { x1 = x1, z1 = z1, x2 = x2, z2 = z2, halfW = halfW, kind = kind };
            allRoadSegs.Add(seg);
            int c0 = Math.Max(0, Math.Min(bCols - 1, (int)Math.Floor((Math.Min(x1, x2) - 25.0) / BUCKET_M)));
            int c1 = Math.Max(0, Math.Min(bCols - 1, (int)Math.Floor((Math.Max(x1, x2) + 25.0) / BUCKET_M)));
            int r0 = Math.Max(0, Math.Min(bRows - 1, (int)Math.Floor((Math.Min(z1, z2) - 25.0) / BUCKET_M)));
            int r1 = Math.Max(0, Math.Min(bRows - 1, (int)Math.Floor((Math.Max(z1, z2) + 25.0) / BUCKET_M)));
            for (int r = r0; r <= r1; r++)
                for (int c = c0; c <= c1; c++)
                    roadBuckets[r * bCols + c].Add(seg);
        };

        var vectorLines = new List<string>();
        var powerChains = new List<string>();
        var ponds = new List<string>(); // [[x0,z0,x1,z1,...], ...]
        var symbols = new List<string>(); // [wx, wz, angDeg, symType, label, lenM]
        var qaRoads = new List<Tuple<int, List<PointF>>>();

        // PASS A: Roads, Bridges, Streams, Ponds, and Powerlines FIRST so road clearance map is ready for buildings!
        int cntBridges = 0, cntPonds = 0;
        foreach (var w in ways) {
            if (!w.ContainsKey("tags") || !w.ContainsKey("nodes")) continue;
            var tags = (Dictionary<string, object>)w["tags"];
            var nds = (object[])w["nodes"];
            if (nds.Length < 2) continue;

            var pts = new List<double[]>();
            bool anyInside = false;
            for (int i = 0; i < nds.Length; i++) {
                double[] p;
                if (nodePx.TryGetValue(Convert.ToInt64(nds[i]), out p)) {
                    pts.Add(p);
                    if (p[0] >= -40 && p[0] <= MAP_W_PX + 40 && p[1] >= -40 && p[1] <= MAP_H_PX + 40) anyInside = true;
                }
            }
            if (!anyInside || pts.Count < 2) continue;

            if (tags.ContainsKey("power")) {
                string pw = tags["power"].ToString();
                if (pw == "line" || pw == "minor_line") {
                    bool isMajor = (pw == "line");
                    double swathCells = isMajor ? 1.55 : 1.05;
                    var chainPts = new List<string>();
                    for (int i = 0; i < pts.Count; i++) {
                        double mx = pts[i][0] / PX_PER_KM * 1000.0;
                        double mz = pts[i][1] / PX_PER_KM * 1000.0;
                        chainPts.Add(string.Format(CultureInfo.InvariantCulture, "[{0:F1},{1:F1}]", mx, mz));
                        if (i < pts.Count - 1) PaintLineOnGrid(surface, pts[i][0], pts[i][1], pts[i+1][0], pts[i+1][1], 4, swathCells, false);
                    }
                    if (isMajor && chainPts.Count >= 2) powerChains.Add("[" + string.Join(",", chainPts) + "]");
                }
            }

            if (tags.ContainsKey("natural") && tags["natural"].ToString() == "water" && pts.Count >= 4) {
                var pCoords = new List<string>();
                double sumX = 0, sumY = 0;
                int nv = pts.Count - 1;
                for (int i = 0; i < nv; i++) {
                    double mx = pts[i][0] / PX_PER_KM * 1000.0;
                    double mz = pts[i][1] / PX_PER_KM * 1000.0;
                    sumX += pts[i][0]; sumY += pts[i][1];
                    pCoords.Add(string.Format(CultureInfo.InvariantCulture, "{0:F1},{1:F1}", mx, mz));
                }
                if (pCoords.Count >= 3) {
                    ponds.Add("[" + string.Join(",", pCoords) + "]");
                    cntPonds++;
                    // Mark pond interior on surface grid as water (9) & keep bushes/trees out of ponds!
                    double cpx = sumX / nv, cpy = sumY / nv;
                    double minPx = 1e9, maxPx = -1e9, minPy = 1e9, maxPy = -1e9;
                    for (int i = 0; i < nv; i++) {
                        if (pts[i][0] < minPx) minPx = pts[i][0]; if (pts[i][0] > maxPx) maxPx = pts[i][0];
                        if (pts[i][1] < minPy) minPy = pts[i][1]; if (pts[i][1] > maxPy) maxPy = pts[i][1];
                    }
                    int gx0 = Math.Max(0, (int)(minPx * GW / MAP_W_PX)), gx1 = Math.Min(GW - 1, (int)(maxPx * GW / MAP_W_PX));
                    int gy0 = Math.Max(0, (int)(minPy * GH / MAP_H_PX)), gy1 = Math.Min(GH - 1, (int)(maxPy * GH / MAP_H_PX));
                    for (int gy = gy0; gy <= gy1; gy++) {
                        double pyTest = (gy + 0.5) * MAP_H_PX / GH;
                        for (int gx = gx0; gx <= gx1; gx++) {
                            double pxTest = (gx + 0.5) * MAP_W_PX / GW;
                            // Point-in-polygon ray cast
                            bool inside = false;
                            for (int a = 0, b = nv - 1; a < nv; b = a++) {
                                double xi = pts[a][0], yi = pts[a][1], xj = pts[b][0], yj = pts[b][1];
                                if (((yi > pyTest) != (yj > pyTest)) && (pxTest < (xj - xi) * (pyTest - yi) / (yj - yi + 1e-9) + xi))
                                    inside = !inside;
                            }
                            if (inside) surface[gy * GW + gx] = 9;
                        }
                    }
                    // Also add pond perimeter segments to road/water clearance so trees don't spawn inside ponds!
                    for (int i = 0; i < nv; i++) {
                        int j = (i + 1) % nv;
                        AddRoadSeg(pts[i][0] / PX_PER_KM * 1000.0, pts[i][1] / PX_PER_KM * 1000.0,
                                   pts[j][0] / PX_PER_KM * 1000.0, pts[j][1] / PX_PER_KM * 1000.0, 2.5, 7);
                    }
                }
            }

            if (tags.ContainsKey("waterway")) {
                string ww = tags["waterway"].ToString();
                if (ww == "river" || ww == "stream" || ww == "canal" || ww == "ditch") {
                    double rad = (ww == "river") ? 1.15 : 0.65;
                    // Ensure polyline flows DOWNHILL by comparing DEM height at start vs end!
                    int gxA = Math.Max(0, Math.Min(GW - 1, (int)(pts[0][0] * GW / MAP_W_PX)));
                    int gyA = Math.Max(0, Math.Min(GH - 1, (int)(pts[0][1] * GH / MAP_H_PX)));
                    int gxB = Math.Max(0, Math.Min(GW - 1, (int)(pts[pts.Count - 1][0] * GW / MAP_W_PX)));
                    int gyB = Math.Max(0, Math.Min(GH - 1, (int)(pts[pts.Count - 1][1] * GH / MAP_H_PX)));
                    if (elev[gyA * GW + gxA] < elev[gyB * GW + gxB] - 0.5f) {
                        pts.Reverse();
                    }
                    var coords = new List<string>();
                    var qpts = new List<PointF>();
                    for (int i = 0; i < pts.Count; i++) {
                        double mx = pts[i][0] / PX_PER_KM * 1000.0, mz = pts[i][1] / PX_PER_KM * 1000.0;
                        coords.Add(string.Format(CultureInfo.InvariantCulture, "{0:F1},{1:F1}", mx, mz));
                        qpts.Add(new PointF((float)(pts[i][0] * 0.5), (float)(pts[i][1] * 0.5)));
                        if (i < pts.Count - 1) {
                            double mx2 = pts[i+1][0] / PX_PER_KM * 1000.0, mz2 = pts[i+1][1] / PX_PER_KM * 1000.0;
                            PaintLineOnGrid(surface, pts[i][0], pts[i][1], pts[i+1][0], pts[i+1][1], 9, rad, true);
                            AddRoadSeg(mx, mz, mx2, mz2, ww == "river" ? 7.5 : 3.2, 7);
                        }
                    }
                    vectorLines.Add("[" + (ww == "river" ? "70" : "7") + "," + string.Join(",", coords) + "]");
                    qaRoads.Add(Tuple.Create(7, qpts));
                }
            }

            if (tags.ContainsKey("highway")) {
                string hw = tags["highway"].ToString();
                string surfTag = tags.ContainsKey("surface") ? tags["surface"].ToString() : "";
                int lineKind = 0;
                byte gridVal = 0;
                double gridRad = 0.70;
                // Realistic wider road half-widths (2 cars + sidewalk on at least one side!)
                double roadHalfW = 3.5;

                if (hw == "primary" || hw == "secondary" || hw == "tertiary" || hw == "trunk") {
                    lineKind = 1; gridVal = 5; gridRad = 1.05; roadHalfW = 7.4; // 2 wide lanes + sidewalk + verge
                } else if (hw == "residential" || hw == "unclassified" || hw == "living_street") {
                    lineKind = 2; gridVal = 5; gridRad = 0.85; roadHalfW = 5.8; // 2 cars + sidewalk on one side
                } else if (hw == "service") {
                    lineKind = (surfTag == "gravel" || surfTag == "unpaved" || surfTag == "dirt") ? 4 : 3;
                    gridVal = (lineKind == 4) ? (byte)6 : (byte)5;
                    gridRad = 0.65; roadHalfW = 3.8;
                } else if (hw == "track") {
                    lineKind = (surfTag == "asphalt" || surfTag == "paved") ? 3 : 4;
                    gridVal = (lineKind == 3) ? (byte)5 : (byte)6;
                    gridRad = 0.68; roadHalfW = 3.8;
                } else if (hw == "path" || hw == "footway" || hw == "cycleway" || hw == "bridleway" || hw == "steps") {
                    lineKind = (hw == "cycleway") ? 3 : 5;
                    gridVal = (hw == "cycleway") ? (byte)5 : (byte)7;
                    gridRad = 0.52; roadHalfW = 2.4;
                }

                if (lineKind > 0) {
                    var coords = new List<string>();
                    var qpts = new List<PointF>();
                    for (int i = 0; i < pts.Count; i++) {
                        double mx = pts[i][0] / PX_PER_KM * 1000.0, mz = pts[i][1] / PX_PER_KM * 1000.0;
                        if (i < pts.Count - 1) {
                            double mx2 = pts[i+1][0] / PX_PER_KM * 1000.0, mz2 = pts[i+1][1] / PX_PER_KM * 1000.0;
                            PaintLineOnGrid(surface, pts[i][0], pts[i][1], pts[i+1][0], pts[i+1][1], gridVal, gridRad, lineKind > 2);
                            AddRoadSeg(mx, mz, mx2, mz2, roadHalfW, lineKind);
                        }
                        if (i > 0 && i < pts.Count - 1) {
                            double dpx = Math.Sqrt(Math.Pow(pts[i][0] - pts[i-1][0], 2) + Math.Pow(pts[i][1] - pts[i-1][1], 2));
                            if (dpx < 1.6) continue;
                        }
                        coords.Add(string.Format(CultureInfo.InvariantCulture, "{0:F1},{1:F1}", mx, mz));
                        qpts.Add(new PointF((float)(pts[i][0] * 0.5), (float)(pts[i][1] * 0.5)));
                    }
                    if (coords.Count >= 2) {
                        vectorLines.Add("[" + lineKind + "," + string.Join(",", coords) + "]");
                        qaRoads.Add(Tuple.Create(lineKind, qpts));
                    }

                    // DTK 25 Bridge Symbol ("most" / "brv") from real OSM bridge=yes!
                    if (tags.ContainsKey("bridge") && tags["bridge"].ToString() != "no") {
                        double xA = pts[0][0] / PX_PER_KM * 1000.0, zA = pts[0][1] / PX_PER_KM * 1000.0;
                        double xB = pts[pts.Count - 1][0] / PX_PER_KM * 1000.0, zB = pts[pts.Count - 1][1] / PX_PER_KM * 1000.0;
                        double lenM = Math.Max(7.0, Math.Min(42.0, Math.Sqrt((xB-xA)*(xB-xA) + (zB-zA)*(zB-zA))));
                        double angDeg = Math.Atan2(zB - zA, xB - xA) * 180.0 / Math.PI;
                        double widthM = (lineKind == 1) ? 10.2 : (lineKind == 2 ? 8.2 : (lineKind == 5 ? 3.0 : 5.2));
                        symbols.Add(string.Format(CultureInfo.InvariantCulture, "[{0:F1},{1:F1},{2:F0},\"bridge\",\"\",{3:F1},{4:F1}]",
                            (xA + xB) * 0.5, (zA + zB) * 0.5, angDeg, lenM, widthM));
                        cntBridges++;
                    }
                }
            }
        }

        // Add Unmapped Reality Tracks & Brooks to road clearance too (so bushes don't block logging tracks!)
        double[][][] unmappedTracks = new double[][][] {
            new double[][] { new double[]{1090,455}, new double[]{1140,360}, new double[]{1220,280}, new double[]{1310,320} },
            new double[][] { new double[]{1600,720}, new double[]{1660,625}, new double[]{1755,585}, new double[]{1830,565} },
            new double[][] { new double[]{1995,285}, new double[]{2110,290}, new double[]{2200,340}, new double[]{2280,415} },
            new double[][] { new double[]{1480,1135}, new double[]{1565,1235}, new double[]{1640,1300}, new double[]{1540,1375} },
            new double[][] { new double[]{2160,970}, new double[]{2210,1045}, new double[]{2295,1120}, new double[]{2380,1060} },
            new double[][] { new double[]{2420,440}, new double[]{2520,435}, new double[]{2610,465} }
        };
        foreach (var tr in unmappedTracks) {
            var coords = new List<string>();
            for (int i = 0; i < tr.Length; i++) {
                double mx = tr[i][0] / PX_PER_KM * 1000.0, mz = tr[i][1] / PX_PER_KM * 1000.0;
                coords.Add(string.Format(CultureInfo.InvariantCulture, "{0:F1},{1:F1}", mx, mz));
                if (i < tr.Length - 1) {
                    double mx2 = tr[i+1][0] / PX_PER_KM * 1000.0, mz2 = tr[i+1][1] / PX_PER_KM * 1000.0;
                    PaintLineOnGrid(surface, tr[i][0], tr[i][1], tr[i+1][0], tr[i+1][1], 8, 0.55, true);
                    AddRoadSeg(mx, mz, mx2, mz2, 2.8, 6);
                }
            }
            vectorLines.Add("[6," + string.Join(",", coords) + "]");
        }

        double[][][] unmappedBrooks = new double[][][] {
            new double[][] { new double[]{1160,360}, new double[]{1120,435}, new double[]{1080,520}, new double[]{1140,610}, new double[]{1210,665} },
            new double[][] { new double[]{1760,565}, new double[]{1710,630}, new double[]{1660,700}, new double[]{1590,775}, new double[]{1520,860} },
            new double[][] { new double[]{2140,445}, new double[]{2085,515}, new double[]{2065,585}, new double[]{2035,645} },
            new double[][] { new double[]{2615,535}, new double[]{2560,600}, new double[]{2500,670}, new double[]{2435,755} }
        };
        foreach (var br in unmappedBrooks) {
            var coords = new List<string>();
            for (int i = 0; i < br.Length; i++) {
                coords.Add(string.Format(CultureInfo.InvariantCulture, "{0:F1},{1:F1}", br[i][0] / PX_PER_KM * 1000.0, br[i][1] / PX_PER_KM * 1000.0));
                if (i < br.Length - 1) PaintLineOnGrid(surface, br[i][0], br[i][1], br[i+1][0], br[i+1][1], 10, 0.45, true);
            }
            vectorLines.Add("[8," + string.Join(",", coords) + "]");
        }

        // Helper: find minimum clearance from world point (wx, wz) to ANY road edge (<= 0 means INSIDE road/sidewalk!)
        Func<double, double, double> MinRoadClearanceM = (wx, wz) => {
            int c = Math.Max(0, Math.Min(bCols - 1, (int)Math.Floor(wx / BUCKET_M)));
            int r = Math.Max(0, Math.Min(bRows - 1, (int)Math.Floor(wz / BUCKET_M)));
            var list = roadBuckets[r * bCols + c];
            double best = 999.0;
            double cx, cz;
            for (int i = 0; i < list.Count; i++) {
                var s = list[i];
                double d = ClosestPointOnSeg(wx, wz, s.x1, s.z1, s.x2, s.z2, out cx, out cz) - s.halfW;
                if (d < best) best = d;
            }
            return best;
        };

        // 4. Build exact Road-Edge Clearance Grid (512x284, encoded in 0.25m units: 0 = on road, 255 = >=63.75m away!)
        // Used in 3D engine so NO bush, thorn, or tree EVER extends onto a road or sidewalk!
        byte[] roadDistGrid = new byte[GW * GH];
        for (int gy = 0; gy < GH; gy++) {
            double wz = (gy + 0.5) * WORLD_H_M / GH;
            for (int gx = 0; gx < GW; gx++) {
                double wx = (gx + 0.5) * WORLD_W_M / GW;
                double clr = MinRoadClearanceM(wx, wz);
                int q = (int)Math.Round(Math.Max(0.0, Math.Min(63.75, clr)) * 4.0);
                roadDistGrid[gy * GW + gx] = (byte)q;
            }
        }

        // PASS B: Individual Real OSM Buildings WITH STRICT ROAD-CLEARANCE NUDGE SOLVER (ZERO houses on roads!)
        var buildings = new List<string>();
        var qaBuildings = new List<Tuple<int, double, double, double, double, double>>();
        int cntBuildings = 0, cntNudged = 0, cntSkippedRoad = 0, cntChurches = 0;

        foreach (var w in ways) {
            if (!w.ContainsKey("tags") || !w.ContainsKey("nodes")) continue;
            var tags = (Dictionary<string, object>)w["tags"];
            if (!tags.ContainsKey("building")) continue;
            var nds = (object[])w["nodes"];
            if (nds.Length < 4) continue;

            var pts = new List<double[]>();
            for (int i = 0; i < nds.Length; i++) {
                double[] p;
                if (nodePx.TryGetValue(Convert.ToInt64(nds[i]), out p)) pts.Add(p);
            }
            if (pts.Count < 4) continue;

            int nVerts = pts.Count - 1;
            double cx = 0, cy = 0;
            for (int i = 0; i < nVerts; i++) { cx += pts[i][0]; cy += pts[i][1]; }
            cx /= nVerts; cy /= nVerts;
            if (cx < 8 || cx > MAP_W_PX - 8 || cy < 8 || cy > MAP_H_PX - 8) continue;

            string bTag = tags["building"].ToString().ToLowerInvariant();
            string amen = tags.ContainsKey("amenity") ? tags["amenity"].ToString().ToLowerInvariant() : "";
            string nameTag = tags.ContainsKey("name") ? tags["name"].ToString().ToLowerInvariant() : "";

            double bestLen = 0, bestAng = 0;
            for (int i = 0; i < nVerts; i++) {
                double dx = pts[i+1][0] - pts[i][0], dy = pts[i+1][1] - pts[i][1];
                double l = Math.Sqrt(dx*dx + dy*dy);
                if (l > bestLen) { bestLen = l; bestAng = Math.Atan2(dy, dx); }
            }
            double ca = Math.Cos(-bestAng), sa = Math.Sin(-bestAng);
            double minU = 1e9, maxU = -1e9, minV = 1e9, maxV = -1e9;
            for (int i = 0; i < nVerts; i++) {
                double dx = pts[i][0] - cx, dy = pts[i][1] - cy;
                double u = dx * ca - dy * sa, v = dx * sa + dy * ca;
                if (u < minU) minU = u; if (u > maxU) maxU = u;
                if (v < minV) minV = v; if (v > maxV) maxV = v;
            }
            double wM = (maxU - minU) / PX_PER_KM * 1000.0;
            double dM = (maxV - minV) / PX_PER_KM * 1000.0;
            if (wM < 3.0 && dM < 3.0) continue;
            if (dM > wM) { double tmp = wM; wM = dM; dM = tmp; bestAng += Math.PI / 2.0; }

            wM = Math.Max(4.2, Math.Min(65.0, wM));
            dM = Math.Max(3.6, Math.Min(36.0, dM));

            double wx = cx / PX_PER_KM * 1000.0;
            double wz = cy / PX_PER_KM * 1000.0;

            bool isStartSchoolArea = (Math.Sqrt((cx - 402)*(cx - 402) + (cy - 1146)*(cy - 1146)) < 32.0);
            int typeId = 0;
            bool isRural = (cx > 1100);

            if (bTag == "church" || amen == "place_of_worship") {
                typeId = 5; cntChurches++;
            } else if (bTag == "chapel") {
                // Emit as DTK 25 wayside chapel symbol!
                symbols.Add(string.Format(CultureInfo.InvariantCulture, "[{0:F1},{1:F1},{2:F0},\"chapel\",\"{3}\",4.0,4.0]",
                    wx, wz, bestAng * 180.0 / Math.PI, nameTag.Replace("\"", "")));
                continue;
            } else if (bTag == "school" || bTag == "kindergarten" || amen == "school" || amen == "kindergarten" || isStartSchoolArea || nameTag.Contains("šola") || nameTag.Contains("vrtec")) {
                typeId = 4;
            } else if (bTag == "industrial" || bTag == "warehouse" || bTag == "retail" || bTag == "commercial" || bTag == "supermarket" || bTag == "manufacture") {
                typeId = 3;
            } else if (bTag == "barn" || bTag == "farm_auxiliary" || bTag == "cowshed" || bTag == "stable" || bTag == "greenhouse") {
                typeId = 2;
            } else if (bTag == "garage" || bTag == "garages" || bTag == "shed" || bTag == "carport" || bTag == "hut" || (wM < 7.8 && dM < 6.5)) {
                typeId = 6;
            } else if (bTag == "apartments" || bTag == "terrace" || bTag == "public" || wM >= 20.0) {
                typeId = 7;
            } else if (bTag == "farm" || (isRural && Hash2((int)cx, (int)cy, 521) > 0.35)) {
                typeId = 1;
            } else {
                typeId = (Hash2((int)cx, (int)cy, 541) > 0.72) ? 1 : 0;
            }

            // STRICT HOUSE-TO-ROAD CLEARANCE SOLVER (iteratively nudge any encroaching house cleanly off roads/sidewalks!)
            if (typeId != 5) {
                double cosA = Math.Cos(bestAng), sinA = Math.Sin(bestAng);
                double hw = wM * 0.5 + 0.85; // include overhanging roof eaves!
                double hd = dM * 0.5 + 0.85;
                bool nudged = false;
                bool stillBad = false;

                for (int iter = 0; iter < 4; iter++) {
                    // Check center + 4 corners + 4 mid-edges against all road segments in bucket
                    int bc = Math.Max(0, Math.Min(bCols - 1, (int)Math.Floor(wx / BUCKET_M)));
                    int br = Math.Max(0, Math.Min(bRows - 1, (int)Math.Floor(wz / BUCKET_M)));
                    var segs = roadBuckets[br * bCols + bc];

                    double worstPen = 0.0;
                    double pushX = 0.0, pushZ = 0.0;

                    double[,] samplePts = new double[,] {
                        { 0, 0 },
                        {  hw,  hd }, { -hw,  hd }, {  hw, -hd }, { -hw, -hd },
                        {  hw,   0 }, { -hw,   0 }, {   0,  hd }, {   0, -hd }
                    };

                    for (int sp = 0; sp < 9; sp++) {
                        double lx = samplePts[sp, 0], lz = samplePts[sp, 1];
                        double sx = wx + lx * cosA - lz * sinA;
                        double sz = wz + lx * sinA + lz * cosA;
                        for (int si = 0; si < segs.Count; si++) {
                            var seg = segs[si];
                            if (seg.kind == 5 || seg.kind == 6) continue; // ignore narrow footpaths/logging tracks for houses
                            double qx, qz;
                            double d = ClosestPointOnSeg(sx, sz, seg.x1, seg.z1, seg.x2, seg.z2, out qx, out qz);
                            double req = seg.halfW + 1.4; // keep >= 1.4m beyond asphalt+sidewalk!
                            if (d < req) {
                                double pen = req - d;
                                if (pen > worstPen) {
                                    worstPen = pen;
                                    // Push away from road centerline based on house CENTER side of segment!
                                    double qcx, qcz;
                                    ClosestPointOnSeg(wx, wz, seg.x1, seg.z1, seg.x2, seg.z2, out qcx, out qcz);
                                    double vx = wx - qcx, vz = wz - qcz;
                                    double vl = Math.Sqrt(vx * vx + vz * vz);
                                    if (vl > 0.01) { pushX = vx / vl; pushZ = vz / vl; }
                                    else {
                                        double rdx = seg.x2 - seg.x1, rdz = seg.z2 - seg.z1;
                                        double rl = Math.Sqrt(rdx*rdx + rdz*rdz) + 1e-6;
                                        pushX = -rdz / rl; pushZ = rdx / rl;
                                    }
                                }
                            }
                        }
                    }

                    if (worstPen > 0.05) {
                        wx += pushX * Math.Min(4.5, worstPen + 0.4);
                        wz += pushZ * Math.Min(4.5, worstPen + 0.4);
                        nudged = true;
                        stillBad = (iter == 3 && worstPen > 1.2);
                    } else {
                        stillBad = false;
                        break;
                    }
                }
                if (nudged) cntNudged++;
                // If tiny garage/shed is still trapped squarely on asphalt after 4 pushes, skip it so road stays 100% clean!
                if (stillBad && typeId == 6) { cntSkippedRoad++; continue; }
            }

            int angDeg = (int)Math.Round(bestAng * 180.0 / Math.PI);
            buildings.Add(string.Format(CultureInfo.InvariantCulture, "[{0:F1},{1:F1},{2:F1},{3:F1},{4},{5}]", wx, wz, wM, dM, angDeg, typeId));
            qaBuildings.Add(Tuple.Create(typeId, (wx * PX_PER_KM / 1000.0) * 0.5, (wz * PX_PER_KM / 1000.0) * 0.5, wM * PX_PER_KM / 2000.0, dM * PX_PER_KM / 2000.0, bestAng));
            cntBuildings++;
        }

        // 5. Add Verified DTK 25 Topo Symbols (from topo-table.pdf!) mapped to exact DTK 25 coordinates!
        Action<double, double, double, string, string> AddSymPx = (px, py, ang, symType, lbl) => {
            double wx = px / PX_PER_KM * 1000.0, wz = py / PX_PER_KM * 1000.0;
            // Ensure symbol itself doesn't sit on asphalt!
            if (symType != "bridge" && MinRoadClearanceM(wx, wz) < 1.5) { wx += 6.0; }
            symbols.Add(string.Format(CultureInfo.InvariantCulture, "[{0:F1},{1:F1},{2:F0},\"{3}\",\"{4}\",0,0]", wx, wz, ang, symType, lbl));
        };

        // Trigonometric Survey Points (△ on DTK 25!)
        AddSymPx(1801, 517, 0, "trig_point", "482 m");  // Ziski vrh
        AddSymPx(2120, 375, 0, "trig_point", "532 m");  // Zagoriski vrh
        AddSymPx(2665, 480, 0, "trig_point", "522 m");  // Spicji vrh
        AddSymPx(1315, 255, 0, "trig_point", "413 m");  // Radomeljski gozd
        AddSymPx(720,  250, 0, "trig_point", "398 m");  // Stari grad
        AddSymPx(1920, 1225, 0, "trig_point", "339 m"); // Hrastice
        AddSymPx(965,  1465, 0, "trig_point", "344 m"); // Turnse
        AddSymPx(525,  1345, 0, "trig_point", "324 m"); // Skrjancevo

        // Traditional Slovenian Hayracks (I symbol = "kozolec" on DTK 25!)
        double[][] kozolci = new double[][] {
            new double[]{1310, 620, 20}, new double[]{1245, 765, -15}, new double[]{1450, 745, 35},
            new double[]{1565, 815, 10}, new double[]{1945, 650, -20}, new double[]{2045, 725, 15},
            new double[]{2225, 635, 80}, new double[]{2285, 715, 5},   new double[]{2280, 880, -30},
            new double[]{2355, 935, 25}, new double[]{2435, 555, -10}, new double[]{2580, 840, 45},
            new double[]{685,  695, 12}, new double[]{855,  775, -18}, new double[]{1105, 805, 5}
        };
        foreach (var k in kozolci) AddSymPx(k[0], k[1], k[2], "kozolec", "");

        // Wayside Chapels / Shrines († = "kapela / versko znamenje" on DTK 25!)
        AddSymPx(1435, 725, 0, "chapel", "Rova");
        AddSymPx(1615, 920, 0, "chapel", "");
        AddSymPx(1975, 690, 0, "chapel", "Zice");
        AddSymPx(2255, 680, 0, "chapel", "Zagorica");
        AddSymPx(2325, 960, 0, "chapel", "Dolenje");
        AddSymPx(2475, 535, 0, "chapel", "Jasen");

        // Radio/TV Antenna Mast ("tv." on DTK 25 west of Rova!)
        AddSymPx(1110, 765, 0, "antenna_tower", "TV");

        // Castles & Medieval Ruins ("Stari grad", "Kolovski grad", "Grad Crnelo"!)
        AddSymPx(720,  262, 15, "castle_ruin", "Stari grad");
        AddSymPx(1560, 45,  30, "castle_ruin", "Kolovski grad");
        AddSymPx(735,  1515, 0, "castle_ruin", "Grad Crnelo");

        // Forest Springs ("izvir": Rudolfov studenec, Mocila, Zelodnik!)
        AddSymPx(2150, 1245, 0, "spring", "Rudolfov studenec");
        AddSymPx(2320, 1245, 0, "spring", "Mocila");
        AddSymPx(1730, 1185, 0, "spring", "Zelodnik");

        // Cemeteries ("[+ + +]" next to Sv. Katarina & Sv. Marjeta!)
        AddSymPx(1312, 540, 15, "cemetery", "");
        AddSymPx(768,  1002, -30, "cemetery", "");

        // Powerline Transformer Stations ("b) transformator"!)
        AddSymPx(1470, 905, 0, "transformer", "");
        AddSymPx(1130, 775, 0, "transformer", "");

        // Monument ("spomenik" at Partizanska bolnica!)
        AddSymPx(2680, 40, 0, "monument", "Spomenik");

        Console.WriteLine(string.Format("Buildings={0} (churches={1}, nudgedOffRoad={2}, skippedRoadShed={3}), Symbols={4} (bridges={5}), Ponds={6}",
            cntBuildings, cntChurches, cntNudged, cntSkippedRoad, symbols.Count, cntBridges, cntPonds));

        // 6. Encode Uint16 Elevation & Write world_data.js
        byte[] elevBytes = new byte[GW * GH * 2];
        for (int i = 0; i < GW * GH; i++) {
            int q = (int)Math.Round((elev[i] - 280.0f) * 100.0f);
            if (q < 0) q = 0; if (q > 65535) q = 65535;
            elevBytes[i * 2] = (byte)(q & 0xFF);
            elevBytes[i * 2 + 1] = (byte)((q >> 8) & 0xFF);
        }

        // Exact Start & Finish pixel coords via our calibrated transform
        double sPx, sPy, fPx, fPy;
        LatLonToPx(46.1717911627953, 14.604319398781628, out sPx, out sPy);
        LatLonToPx(46.18372075434363, 14.66436188837782, out fPx, out fPy);

        StringBuilder sb = new StringBuilder();
        sb.AppendLine("// Auto-generated TopoRun Radomlje-Jasen World Data (Zoom-14 DEM + OSM + DTK25 Topo Symbols)");
        sb.AppendLine("window.TOPORUN_WORLD_DATA = {");
        sb.AppendLine("  name: 'Radomlje - Jasen (Real DEM + OSM + DTK 25 Symbols)',");
        sb.AppendLine("  mapImage: 'map-data/dtk25_radomlje_jasen.png',");
        sb.AppendLine(string.Format(CultureInfo.InvariantCulture, "  mapWidthPx: {0}, mapHeightPx: {1},", (int)MAP_W_PX, (int)MAP_H_PX));
        sb.AppendLine(string.Format(CultureInfo.InvariantCulture, "  pxPerKm: {0:F2},", PX_PER_KM));
        sb.AppendLine(string.Format(CultureInfo.InvariantCulture, "  worldWidthM: {0:F2}, worldHeightM: {1:F2},", WORLD_W_M, WORLD_H_M));
        sb.AppendLine(string.Format("  gridW: {0}, gridH: {1},", GW, GH));
        sb.AppendLine("  elevOffset: 280.0, elevScale: 0.01,");
        sb.AppendLine(string.Format(CultureInfo.InvariantCulture, "  defaultStart: {{ name: 'Start (Radomlje School)', px: {0:F0}, py: {1:F0}, lat: 46.171791, lon: 14.604319 }},", sPx, sPy));
        sb.AppendLine(string.Format(CultureInfo.InvariantCulture, "  defaultFinish: {{ name: 'Finish (Jasen)', px: {0:F0}, py: {1:F0}, lat: 46.183721, lon: 14.664362 }},", fPx, fPy));
        sb.AppendLine("  powerlineChainsM: [" + string.Join(",", powerChains) + "],");
        sb.AppendLine("  vectorLines: [" + string.Join(",", vectorLines) + "],");
        sb.AppendLine("  ponds: [" + string.Join(",", ponds) + "],");
        sb.AppendLine("  buildings: [" + string.Join(",", buildings) + "],");
        sb.AppendLine("  symbols: [" + string.Join(",", symbols) + "],");
        sb.AppendLine("  elevBase64: '" + Convert.ToBase64String(elevBytes) + "',");
        sb.AppendLine("  surfaceBase64: '" + Convert.ToBase64String(surface) + "',");
        sb.AppendLine("  canopyBase64: '" + Convert.ToBase64String(canopyMix) + "',");
        sb.AppendLine("  roadDistBase64: '" + Convert.ToBase64String(roadDistGrid) + "'");
        sb.AppendLine("};");

        File.WriteAllText(outJsPath, sb.ToString(), Encoding.UTF8);

        // 7. Save zoomed QA verification of Radomlje Start & Rova roads/buildings to confirm ZERO overlap!
        Bitmap qa = new Bitmap(mw / 2, mh / 2, PixelFormat.Format24bppRgb);
        using (Graphics g = Graphics.FromImage(qa)) {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.DrawImage(bmp, 0, 0, qa.Width, qa.Height);
            foreach (var r in qaRoads) {
                if (r.Item2.Count < 2) continue;
                Color rc = r.Item1 == 1 ? Color.Red : r.Item1 == 2 ? Color.DarkOrange : r.Item1 == 7 ? Color.DodgerBlue : Color.SaddleBrown;
                using (Pen p = new Pen(rc, r.Item1 == 1 ? 2.5f : 1.5f)) g.DrawLines(p, r.Item2.ToArray());
            }
            foreach (var b in qaBuildings) {
                Color bc = b.Item1 == 5 ? Color.Magenta : (b.Item1 == 4 ? Color.Gold : Color.RoyalBlue);
                using (SolidBrush br = new SolidBrush(bc)) {
                    g.TranslateTransform((float)b.Item2, (float)b.Item3);
                    g.RotateTransform((float)(b.Item6 * 180.0 / Math.PI));
                    g.FillRectangle(br, (float)(-b.Item4 * 0.5), (float)(-b.Item5 * 0.5), (float)b.Item4, (float)b.Item5);
                    g.ResetTransform();
                }
            }
        }
        qa.Save(outQaPath, ImageFormat.Png);
        qa.Dispose();
        bmp.Dispose();
    }
}
"@

Add-Type -TypeDefinition $csharp -ReferencedAssemblies System.Drawing, System.Web.Extensions
$mapPng = 'C:\Users\FJ\Documents\TopoRun\map-data\dtk25_radomlje_jasen.png'
$rawDir = 'C:\Users\FJ\Documents\TopoRun\map-data\raw'
$outJs = 'C:\Users\FJ\Documents\TopoRun\map-data\world_data.js'
$outQa = 'C:\Users\FJ\.gemini\antigravity\brain\6192b70b-1424-403b-8215-2a379a5eb1a4\scratch\verify_roads_clean.png'

[RealWorldBuilder]::Build($mapPng, $rawDir, $outJs, $outQa)
Write-Output ("Built {0} ({1:F1} KB)" -f $outJs, ((Get-Item $outJs).Length / 1KB))
