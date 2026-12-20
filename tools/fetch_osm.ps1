$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$rawDir = 'C:\Users\FJ\Documents\TopoRun\map-data\raw'
$osmOut = Join-Path $rawDir 'osm_radomlje_jasen.json'

$bbox = '46.1625,14.5935,46.1945,14.6755'
$q = "[out:json][timeout:60];(way[`"highway`"]($bbox);way[`"building`"]($bbox);way[`"waterway`"]($bbox);way[`"natural`"=`"water`"]($bbox);way[`"power`"~`"line|minor_line`"]($bbox);node[`"power`"~`"tower|pole`"]($bbox););out body;>;out skel qt;"
$body = 'data=' + [Uri]::EscapeDataString($q)

$headers = @{
  'User-Agent' = 'TopoRunGame/1.0 (local orienteering map builder)'
  'Accept' = 'application/json, */*'
}

$endpoints = @(
  'https://overpass-api.de/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://z.overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
)

$ok = $false
foreach ($ep in $endpoints) {
  try {
    Write-Output "Querying $ep ..."
    Invoke-WebRequest -Uri $ep -Method Post -Headers $headers -ContentType 'application/x-www-form-urlencoded; charset=utf-8' -Body $body -OutFile $osmOut -UseBasicParsing -TimeoutSec 75
    $len = (Get-Item $osmOut).Length
    $head = Get-Content $osmOut -TotalCount 3 -Raw
    if ($len -gt 50000 -and $head.TrimStart().StartsWith('{')) {
      Write-Output ("SUCCESS! Saved {0} ({1:F1} KB)" -f $osmOut, ($len / 1KB))
      $ok = $true
      break
    } else {
      Write-Output "Unexpected response ($len bytes): $($head.Substring(0, [math]::Min(120, $head.Length)))"
    }
  } catch {
    Write-Output "Endpoint $ep failed: $($_.Exception.Message)"
  }
}
if (-not $ok) { throw "Failed to download OSM JSON from all endpoints." }
