# Downloads real-world open data for Radomlje - Jasen, Slovenia
# Bounding box: 46.1625..46.1945 N, 14.5935..14.6755 E
# 1) AWS Mapzen Terrarium DEM elevation PNG tiles (zoom 13: ~13m/px true elevation)
# 2) OpenStreetMap Overpass API: ALL roads, trails, buildings, streams, powerlines

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$rawDir = 'C:\Users\FJ\Documents\TopoRun\map-data\raw'
if (!(Test-Path $rawDir)) { New-Item -ItemType Directory -Path $rawDir | Out-Null }

# 1. Fetch Terrarium DEM tiles (z=13, x=4428..4429, y=2901..2902)
$z = 13
foreach ($x in 4428..4429) {
  foreach ($y in 2901..2902) {
    $url = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/$z/$x/$y.png"
    $dst = Join-Path $rawDir "dem_${z}_${x}_${y}.png"
    Write-Output "Downloading DEM tile $z/$x/$y ..."
    Invoke-WebRequest -Uri $url -OutFile $dst -UseBasicParsing -TimeoutSec 30
  }
}

# 2. Fetch OpenStreetMap vectors via Overpass API
$bbox = '46.1625,14.5935,46.1945,14.6755'
$query = @"
[out:json][timeout:60];
(
  way["highway"]($bbox);
  way["building"]($bbox);
  way["waterway"]($bbox);
  way["natural"="water"]($bbox);
  way["power"~"line|minor_line"]($bbox);
  node["power"~"tower|pole"]($bbox);
);
out body;
>;
out skel qt;
"@

$osmOut = Join-Path $rawDir 'osm_radomlje_jasen.json'
$endpoints = @(
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
)
$ok = $false
foreach ($ep in $endpoints) {
  try {
    Write-Output "Querying OpenStreetMap Overpass ($ep) ..."
    $resp = Invoke-WebRequest -Uri $ep -Method Post -Body @{ data = $query } -OutFile $osmOut -UseBasicParsing -TimeoutSec 75
    $sizeKb = [math]::Round((Get-Item $osmOut).Length / 1KB, 1)
    Write-Output "Saved OSM data: $osmOut ($sizeKb KB)"
    $ok = $true
    break
  } catch {
    Write-Output "Endpoint $ep failed: $($_.Exception.Message)"
  }
}
if (-not $ok) { throw "All Overpass endpoints failed." }
Write-Output "DONE fetching real DEM + OSM data!"
