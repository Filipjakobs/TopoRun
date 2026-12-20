$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$rawDir = 'C:\Users\FJ\Documents\TopoRun\map-data\raw'

# Exact Web Mercator tiles at Zoom 14 (~6.6m/px) for 46.162..46.195 N, 14.593..14.676 E:
# Compute exact tile range dynamically so zero mental-math mistakes!
function LonToTileX($lon, $z) { return [math]::Floor(($lon + 180.0) / 360.0 * [math]::Pow(2, $z)) }
function LatToTileY($lat, $z) {
  $rad = $lat * [math]::PI / 180.0
  return [math]::Floor((1.0 - [math]::Log([math]::Tan($rad) + 1.0 / [math]::Cos($rad)) / [math]::PI) / 2.0 * [math]::Pow(2, $z))
}

$z = 14
$xMin = [int](LonToTileX 14.593 $z); $xMax = [int](LonToTileX 14.676 $z)
$yMin = [int](LatToTileY 46.195 $z); $yMax = [int](LatToTileY 46.162 $z)
Write-Output "Downloading exact Terrarium DEM z=$z x=$xMin..$xMax y=$yMin..$yMax ..."

for ($x = $xMin; $x -le $xMax; $x++) {
  for ($y = $yMin; $y -le $yMax; $y++) {
    $url = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/$z/$x/$y.png"
    $dst = Join-Path $rawDir "dem_${z}_${x}_${y}.png"
    Invoke-WebRequest -Uri $url -OutFile $dst -UseBasicParsing -TimeoutSec 30
  }
}
Write-Output "DONE! Downloaded $(($xMax-$xMin+1)*($yMax-$yMin+1)) high-res DEM tiles."
