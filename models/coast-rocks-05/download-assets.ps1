param([switch]$VerifyOnly)

$ErrorActionPreference = 'Stop'
$manifest = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'sources.json') -Raw | ConvertFrom-Json

function Test-SourceFile($Path, $Record) {
  return (Get-Item -LiteralPath $Path).Length -eq $Record.bytes -and
    (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash -eq $Record.sha256
}

foreach ($file in $manifest.files) {
  $destination = Join-Path $PSScriptRoot $file.path
  if (Test-Path -LiteralPath $destination) {
    if (-not (Test-SourceFile $destination $file)) {
      throw "Existing original differs from sources.json. Move it aside before retrying: $($file.path)"
    }
    Write-Output "Verified existing: $($file.path)"
    continue
  }

  if ($VerifyOnly) { throw "Missing original: $($file.path)" }
  $uri = [Uri]$file.url
  if ($uri.Scheme -ne 'https' -or $uri.Host -ne 'dl.polyhaven.org') {
    throw "Unexpected download host: $($file.path)"
  }

  $directory = Split-Path -Parent $destination
  [IO.Directory]::CreateDirectory($directory) | Out-Null
  $temporary = Join-Path $directory ([IO.Path]::GetRandomFileName())
  try {
    # HTTP/1.1 avoids intermittent EOF on the large BIN on Windows.
    $curl = (Get-Command curl -CommandType Application -ErrorAction Stop).Source
    & $curl --http1.1 --fail --location --silent --show-error --connect-timeout 20 --max-time 180 --retry 2 --retry-delay 2 --output $temporary $uri.AbsoluteUri
    if ($LASTEXITCODE -ne 0) { throw "Download failed: $($file.path)" }
    if (-not (Test-SourceFile $temporary $file)) {
      throw "Downloaded file differs from sources.json: $($file.path)"
    }
    # File.Move refuses to replace a destination created by another process.
    [IO.File]::Move($temporary, $destination)
    Write-Output "Downloaded and verified: $($file.path)"
  } finally {
    if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary }
  }
}
