<#
.SYNOPSIS
One-command installer, verifier, and rollback helper for antigravity-ru-localizer on Windows.

.DESCRIPTION
Downloads the latest reviewed GitHub release (or uses the local extracted archive if run from one),
verifies SHA256SUMS.txt, installs pinned dependencies via `npm ci --ignore-scripts`, checks that
Antigravity is closed, and runs localize-antigravity-ru.js.

.EXAMPLE
irm https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.ps1 | iex

.EXAMPLE
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.ps1))) -Action restore
#>
param(
    [string]$Action = "",
    [string]$Resources = "",
    [string]$Tag = "",
    [switch]$Help
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Show-AntigravityRuHelp {
    Write-Host @"
Antigravity RU Localizer - Windows Installer

Usage (one-liner from GitHub):
  Install:
    irm https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.ps1 | iex

  Restore original app.asar:
    & ([scriptblock]::Create((irm https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.ps1))) -Action restore

  Verify installation:
    & ([scriptblock]::Create((irm https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.ps1))) -Action verify

  Inspect detected Antigravity directory:
    & ([scriptblock]::Create((irm https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.ps1))) -Action inspect

Local usage:
  .\install.ps1 [-Action install|inspect|verify|restore] [-Resources <path>] [-Tag vX.Y.Z-rN] [-Help]

Environment variable fallbacks:
  ANTIGRAVITY_RU_ACTION, ANTIGRAVITY_RU_RESOURCES, ANTIGRAVITY_RU_TAG
"@
}

function Assert-AntigravityRuNode {
    $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
    if (-not $nodeCmd) {
        throw "Node.js 22.12+ (22.x) is required, but 'node' was not found in PATH. Install it with: winget install OpenJS.NodeJS.LTS (or from https://nodejs.org/) and reopen PowerShell."
    }
    $verRaw = (& $nodeCmd.Source -p "process.versions.node" 2>&1 | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or $verRaw -notmatch '^(\d+)\.(\d+)\.(\d+)') {
        throw "Could not determine Node.js version (got: '$verRaw')."
    }
    $major = [int]$Matches[1]
    $minor = [int]$Matches[2]
    if ($major -ne 22 -or $minor -lt 12) {
        throw "Node.js 22.12-22.x is required; found v$verRaw. Install Node.js 22 LTS and reopen PowerShell."
    }
    return $nodeCmd.Source
}

function Assert-AntigravityClosed {
    $procs = @(Get-Process -Name "Antigravity" -ErrorAction SilentlyContinue)
    if ($procs.Count -gt 0) {
        throw "Antigravity is currently running ($($procs.Count) process(es)). Close Antigravity completely (including the system tray icon) and re-run this command."
    }
}

function Get-Sha256Hex {
    param([Parameter(Mandatory = $true)][string]$FilePath)
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $stream = [System.IO.File]::OpenRead($FilePath)
    try {
        $bytes = $sha.ComputeHash($stream)
        return ([System.BitConverter]::ToString($bytes) -replace '-', '').ToLowerInvariant()
    } finally {
        $stream.Dispose()
        $sha.Dispose()
    }
}

function Expand-VerifiedZip {
    param(
        [Parameter(Mandatory = $true)][string]$ZipPath,
        [Parameter(Mandatory = $true)][string]$DestDir
    )
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $fullDest = [System.IO.Path]::GetFullPath($DestDir)
    if (-not $fullDest.EndsWith([System.IO.Path]::DirectorySeparatorChar)) {
        $fullDest += [System.IO.Path]::DirectorySeparatorChar
    }
    $archive = [System.IO.Compression.ZipFile]::OpenRead($ZipPath)
    try {
        foreach ($entry in $archive.Entries) {
            $rel = $entry.FullName -replace '/', '\'
            $target = [System.IO.Path]::GetFullPath((Join-Path $DestDir $rel))
            if (-not $target.StartsWith($fullDest, [System.StringComparison]::OrdinalIgnoreCase)) {
                throw "Refusing to extract unsafe archive path: $($entry.FullName)"
            }
            if ($entry.FullName.EndsWith('/')) {
                New-Item -ItemType Directory -Path $target -Force | Out-Null
            } else {
                $parent = Split-Path -Parent $target
                if ($parent -and -not (Test-Path -LiteralPath $parent)) {
                    New-Item -ItemType Directory -Path $parent -Force | Out-Null
                }
                [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $target, $true)
            }
        }
    } finally {
        $archive.Dispose()
    }
}

function Get-ExpectedSha256 {
    param(
        [Parameter(Mandatory = $true)][string]$SumsPath,
        [Parameter(Mandatory = $true)][string]$FileName
    )
    $lines = Get-Content -Path $SumsPath -Encoding ASCII
    foreach ($line in $lines) {
        if ($line -match '^([0-9a-fA-F]{64})\s+\*?(.+)$') {
            $hash = $Matches[1].ToLowerInvariant()
            $name = $Matches[2].Trim()
            if ($name -eq $FileName) {
                return $hash
            }
        }
    }
    throw "Checksum entry for '$FileName' was not found in SHA256SUMS.txt."
}

function Resolve-AntigravityRuWorkDir {
    param(
        [string]$RequestedTag,
        [string]$StateRoot
    )

    if ($PSScriptRoot) {
        $localPatcher = Join-Path $PSScriptRoot "localize-antigravity-ru.js"
        $localPkg = Join-Path $PSScriptRoot "package.json"
        $localLock = Join-Path $PSScriptRoot "package-lock.json"
        if ((Test-Path -LiteralPath $localPatcher) -and (Test-Path -LiteralPath $localPkg) -and (Test-Path -LiteralPath $localLock)) {
            Write-Host "[localizer] Using local package directory: $PSScriptRoot"
            return $PSScriptRoot
        }
    }

    $repo = "ZuyVladislav/antigravity-ru-localizer"
    $headers = @{
        "User-Agent" = "antigravity-ru-localizer-installer"
        "Accept"     = "application/vnd.github+json"
    }

    if ($RequestedTag) {
        if ($RequestedTag -notmatch '^v[0-9]+\.[0-9]+\.[0-9]+-r[1-9][0-9]*$') {
            throw "Invalid release tag format '$RequestedTag'. Expected format like v2.35.2-r1."
        }
        $apiUrl = "https://api.github.com/repos/$repo/releases/tags/$RequestedTag"
    } else {
        $apiUrl = "https://api.github.com/repos/$repo/releases/latest"
    }

    Write-Host "[localizer] Fetching release metadata from GitHub..."
    $release = Invoke-RestMethod -Uri $apiUrl -Headers $headers -Method Get
    $releaseTag = [string]$release.tag_name
    if ($releaseTag -notmatch '^v[0-9]+\.[0-9]+\.[0-9]+-r[1-9][0-9]*$') {
        throw "Unexpected release tag returned by GitHub: '$releaseTag'."
    }

    $zipName = "antigravity-ru-localizer-$releaseTag.zip"
    $zipAsset = $release.assets | Where-Object { $_.name -eq $zipName } | Select-Object -First 1
    $sumsAsset = $release.assets | Where-Object { $_.name -eq "SHA256SUMS.txt" } | Select-Object -First 1
    if (-not $zipAsset -or -not $sumsAsset) {
        throw "Release $releaseTag is missing required assets ($zipName or SHA256SUMS.txt)."
    }

    $allowedPrefix = "https://github.com/$repo/releases/download/"
    $zipUrl = [string]$zipAsset.browser_download_url
    $sumsUrl = [string]$sumsAsset.browser_download_url
    if (-not $zipUrl.StartsWith($allowedPrefix) -or -not $sumsUrl.StartsWith($allowedPrefix)) {
        throw "Refusing to download assets from unexpected URL."
    }

    $tempDir = Join-Path ([System.IO.Path]::GetTempPath()) ("antigravity-ru-dl-" + [System.Guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Path $tempDir -Force | Out-Null
    try {
        $sumsPath = Join-Path $tempDir "SHA256SUMS.txt"
        $zipPath = Join-Path $tempDir $zipName
        Write-Host "[localizer] Downloading $releaseTag and SHA256SUMS.txt..."
        Invoke-WebRequest -Uri $sumsUrl -OutFile $sumsPath -Headers $headers -UseBasicParsing
        $expectedSha = Get-ExpectedSha256 -SumsPath $sumsPath -FileName $zipName

        $releaseDir = Join-Path (Join-Path $StateRoot "releases") $releaseTag
        $markerPath = Join-Path $releaseDir ".verified-sha256"
        $cachedPatcher = Join-Path $releaseDir "localize-antigravity-ru.js"
        if ((Test-Path -LiteralPath $markerPath) -and (Test-Path -LiteralPath $cachedPatcher)) {
            $cachedSha = (Get-Content -LiteralPath $markerPath -Raw).Trim().ToLowerInvariant()
            if ($cachedSha -eq $expectedSha) {
                Write-Host "[localizer] Using verified cached release $releaseTag."
                return $releaseDir
            }
        }

        Invoke-WebRequest -Uri $zipUrl -OutFile $zipPath -Headers $headers -UseBasicParsing
        $actualSha = Get-Sha256Hex -FilePath $zipPath
        if ($actualSha -ne $expectedSha) {
            throw "SHA-256 verification failed for $zipName. Expected $expectedSha, got $actualSha."
        }
        Write-Host "[localizer] SHA-256 verified: $actualSha"

        $extractTmp = Join-Path $tempDir "extracted"
        New-Item -ItemType Directory -Path $extractTmp -Force | Out-Null
        Expand-VerifiedZip -ZipPath $zipPath -DestDir $extractTmp

        $releasesParent = Join-Path $StateRoot "releases"
        New-Item -ItemType Directory -Path $releasesParent -Force | Out-Null
        if (Test-Path -LiteralPath $releaseDir) {
            Remove-Item -LiteralPath $releaseDir -Recurse -Force
        }
        Move-Item -LiteralPath $extractTmp -Destination $releaseDir
        Set-Content -LiteralPath $markerPath -Value $actualSha -Encoding ASCII -NoNewline
        return $releaseDir
    } finally {
        if (Test-Path -LiteralPath $tempDir) {
            Remove-Item -LiteralPath $tempDir -Recurse -Force -ErrorAction SilentlyContinue
        }
    }
}

function Invoke-AntigravityRuInstaller {
    param(
        [string]$Action,
        [string]$Resources,
        [string]$Tag,
        [switch]$Help
    )

    if ($Help) {
        Show-AntigravityRuHelp
        return
    }

    if (-not $Action) {
        if ($env:ANTIGRAVITY_RU_ACTION) {
            $Action = $env:ANTIGRAVITY_RU_ACTION.Trim().ToLowerInvariant()
        } else {
            $Action = "install"
        }
    } else {
        $Action = $Action.Trim().ToLowerInvariant()
    }

    if ($Action -notin @("install", "inspect", "verify", "restore")) {
        throw "Unsupported action '$Action'. Allowed values: install, inspect, verify, restore."
    }

    if (-not $Resources -and $env:ANTIGRAVITY_RU_RESOURCES) {
        $Resources = $env:ANTIGRAVITY_RU_RESOURCES.Trim()
    }
    if (-not $Tag -and $env:ANTIGRAVITY_RU_TAG) {
        $Tag = $env:ANTIGRAVITY_RU_TAG.Trim()
    }

    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    } catch {
        # PowerShell 7+ handles TLS negotiation automatically.
    }

    $nodeExe = Assert-AntigravityRuNode

    if ($Action -in @("install", "restore")) {
        Assert-AntigravityClosed
    }

    $localAppData = $env:LOCALAPPDATA
    if (-not $localAppData) {
        $localAppData = Join-Path $HOME "AppData\Local"
    }
    $stateRoot = Join-Path $localAppData "antigravity-ru-localizer"
    New-Item -ItemType Directory -Path $stateRoot -Force | Out-Null

    $workDir = Resolve-AntigravityRuWorkDir -RequestedTag $Tag -StateRoot $stateRoot
    $patcher = Join-Path $workDir "localize-antigravity-ru.js"
    if (-not (Test-Path -LiteralPath $patcher)) {
        throw "Patcher script not found at '$patcher'."
    }

    $asarPkg = Join-Path $workDir "node_modules\@electron\asar\package.json"
    if (-not (Test-Path -LiteralPath $asarPkg)) {
        $npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
        if (-not $npmCmd) {
            $npmCmd = Get-Command npm -ErrorAction SilentlyContinue
        }
        if (-not $npmCmd) {
            throw "'npm' was not found in PATH; it is required to install pinned @electron/asar."
        }
        Write-Host "[localizer] Installing pinned dependencies (npm ci --ignore-scripts)..."
        Push-Location -LiteralPath $workDir
        try {
            & $npmCmd.Source ci --ignore-scripts
            if ($LASTEXITCODE -ne 0) {
                throw "npm ci --ignore-scripts failed with exit code $LASTEXITCODE."
            }
        } finally {
            Pop-Location
        }
    }

    $baseArgs = @($patcher)
    if ($Resources) {
        $baseArgs += "--resources=$Resources"
    }

    $prevManifest = $env:ANTIGRAVITY_RU_MANIFEST_PATH
    $hadManifest = Test-Path Env:ANTIGRAVITY_RU_MANIFEST_PATH
    if (-not $prevManifest) {
        $env:ANTIGRAVITY_RU_MANIFEST_PATH = Join-Path $stateRoot "install-manifest.json"
    }

    try {
        switch ($Action) {
            "inspect" {
                & $nodeExe @baseArgs --inspect
                if ($LASTEXITCODE -ne 0) { throw "Inspect failed with exit code $LASTEXITCODE." }
            }
            "verify" {
                & $nodeExe @baseArgs --verify
                if ($LASTEXITCODE -ne 0) { throw "Verify failed with exit code $LASTEXITCODE." }
            }
            "restore" {
                & $nodeExe @baseArgs --restore
                if ($LASTEXITCODE -ne 0) { throw "Restore failed with exit code $LASTEXITCODE." }
                Write-Host "[localizer] Original app.asar restored successfully." -ForegroundColor Green
            }
            "install" {
                Write-Host "[localizer] Inspecting Antigravity installation..."
                & $nodeExe @baseArgs --inspect
                if ($LASTEXITCODE -ne 0) { throw "Inspect failed with exit code $LASTEXITCODE." }

                Write-Host "[localizer] Installing Russian UI localization..."
                & $nodeExe @baseArgs
                if ($LASTEXITCODE -ne 0) { throw "Install failed with exit code $LASTEXITCODE." }

                Write-Host "[localizer] Verifying installation..."
                & $nodeExe @baseArgs --verify
                if ($LASTEXITCODE -ne 0) { throw "Verify failed with exit code $LASTEXITCODE." }

                Write-Host "[localizer] Done! Russian localization is installed and verified. You can start Antigravity now." -ForegroundColor Green
            }
        }
    } finally {
        if ($hadManifest) {
            $env:ANTIGRAVITY_RU_MANIFEST_PATH = $prevManifest
        } else {
            Remove-Item Env:ANTIGRAVITY_RU_MANIFEST_PATH -ErrorAction SilentlyContinue
        }
    }
}

Invoke-AntigravityRuInstaller -Action $Action -Resources $Resources -Tag $Tag -Help:$Help
