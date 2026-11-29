<#
  install.ps1 - 把 dsh-approval-human 装进 DSH 的 web profile。

  做的事：
    1. 复制插件到 %USERPROFILE%\.dsh\plugins\dsh-approval-human
    2. 备份 profile 的 package.json（.bak-approval-<时间戳>）
    3. dependencies 加 "dsh-approval-human": "file:../../plugins/dsh-approval-human"
    4. dsh.profile.bundles 末尾追加 "dsh-approval-human"
    5. 在 profile 的 node_modules 下建目录联接（junction）

  改 package.json 用的是「按行插入」，不动其余任何一行的格式。
  不需要重启：client-hmr 会 poll 到 bundle 变化并让浏览器自动 reload。
  回滚：pwsh -File .\uninstall.ps1
#>
[CmdletBinding()]
param(
  [string]$ProfileDir = (Join-Path $env:USERPROFILE ".dsh\profiles\web"),
  [string]$PluginDir  = (Join-Path $env:USERPROFILE ".dsh\plugins\dsh-approval-human")
)

$ErrorActionPreference = "Stop"
$PkgName   = "dsh-approval-human"
$RepoRoot  = $PSScriptRoot
$Q         = [char]34          # 双引号，避免在正则/字符串里写转义
$escPkg    = [regex]::Escape($PkgName)

function Write-Step($text) { Write-Host "  $text" -ForegroundColor Cyan }
function Write-Ok($text)   { Write-Host "  [ok] $text" -ForegroundColor Green }
function Write-Warn2($text){ Write-Host "  [!] $text" -ForegroundColor Yellow }

Write-Host ""
Write-Host "安装 $PkgName" -ForegroundColor White
Write-Host "  源目录 : $RepoRoot"
Write-Host "  插件位 : $PluginDir"
Write-Host "  Profile: $ProfileDir"
Write-Host ""

# --- 0. 前置检查 ---------------------------------------------------------
$profilePkgPath = Join-Path $ProfileDir "package.json"
if (-not (Test-Path -LiteralPath $profilePkgPath)) {
  throw "找不到 profile 的 package.json：$profilePkgPath"
}
foreach ($f in @("package.json", "cordis.patch.yml", "lib\index.js", "lib\client.js")) {
  if (-not (Test-Path -LiteralPath (Join-Path $RepoRoot $f))) {
    throw "插件源缺文件：$f"
  }
}

# --- 1. 复制到 plugins -----------------------------------------------
Write-Step "复制插件文件…"
if (Test-Path -LiteralPath $PluginDir) {
  Remove-Item -LiteralPath $PluginDir -Recurse -Force
}
New-Item -ItemType Directory -Force -Path (Join-Path $PluginDir "lib") | Out-Null
Copy-Item -LiteralPath (Join-Path $RepoRoot "package.json")     -Destination $PluginDir -Force
Copy-Item -LiteralPath (Join-Path $RepoRoot "cordis.patch.yml") -Destination $PluginDir -Force
Copy-Item -LiteralPath (Join-Path $RepoRoot "README.md")         -Destination $PluginDir -Force -ErrorAction SilentlyContinue
Copy-Item -LiteralPath (Join-Path $RepoRoot "lib\index.js")  -Destination (Join-Path $PluginDir "lib") -Force
Copy-Item -LiteralPath (Join-Path $RepoRoot "lib\client.js") -Destination (Join-Path $PluginDir "lib") -Force
Write-Ok "已复制到 $PluginDir"

# --- 2. 备份 profile package.json ------------------------------------
$stamp  = Get-Date -Format "yyyyMMdd-HHmmss"
$backup = "$profilePkgPath.bak-approval-$stamp"
Copy-Item -LiteralPath $profilePkgPath -Destination $backup -Force
Write-Ok "已备份 -> $(Split-Path -Leaf $backup)"

# --- 3. 改 profile package.json（按行插入）---------------------------
Write-Step "登记到 profile…"
$lines = [System.IO.File]::ReadAllLines($profilePkgPath)
$list  = [System.Collections.Generic.List[string]]::new()
foreach ($line in $lines) { $list.Add($line) }

$depPattern   = [regex]('^\s*"' + $escPkg + '"\s*:')
$bundlePattern= [regex]('^\s*"' + $escPkg + '"\s*,?\s*$')

$hasDep = $false
$hasBundle = $false
foreach ($line in $list) {
  if ($depPattern.IsMatch($line))    { $hasDep = $true }
  if ($bundlePattern.IsMatch($line)) { $hasBundle = $true }
}

# 3a. dependencies
if ($hasDep) {
  Write-Warn2 "dependencies 里已有 $PkgName，跳过"
} else {
  $anchorIdx = -1
  for ($i = 0; $i -lt $list.Count; $i++) {
    if ($list[$i] -match ('^\s*"dsh-notify"\s*:')) { $anchorIdx = $i; break }
  }
  if ($anchorIdx -lt 0) {
    for ($i = 0; $i -lt $list.Count; $i++) {
      if ($list[$i] -match '^\s*"dependencies"\s*:\s*\{') { $anchorIdx = $i + 1; break }
    }
  }
  if ($anchorIdx -lt 0) { throw "在 package.json 里找不到 dependencies 块" }

  $anchorLine = $list[$anchorIdx]
  if (-not $anchorLine.TrimEnd().EndsWith(',')) {
    $list[$anchorIdx] = $anchorLine.TrimEnd() + ','
  }
  $list.Insert($anchorIdx + 1, '    "' + $PkgName + '": "file:../../plugins/' + $PkgName + '",')
  Write-Ok "dependencies += $PkgName"
}

# 3b. bundles（插在最后一个元素之后）
if ($hasBundle) {
  Write-Warn2 "bundles 里已有 $PkgName，跳过"
} else {
  # 找 bundles 数组的范围
  $openIdx = -1
  for ($i = 0; $i -lt $list.Count; $i++) {
    if ($list[$i] -match '^\s*"bundles"\s*:\s*\[') { $openIdx = $i; break }
  }
  if ($openIdx -lt 0) { throw "在 package.json 里找不到 bundles 数组" }

  $closeIdx = -1
  for ($i = $openIdx + 1; $i -lt $list.Count; $i++) {
    if ($list[$i] -match '^\s*\]') { $closeIdx = $i; break }
  }
  if ($closeIdx -lt 0) { throw "bundles 数组没有闭合" }

  $lastIdx = $closeIdx - 1
  while ($lastIdx -gt $openIdx -and $list[$lastIdx].Trim() -eq '') { $lastIdx-- }
  if ($lastIdx -le $openIdx) {
    # 空数组
    $list.Insert($openIdx + 1, '        "' + $PkgName + '"')
  } else {
    if (-not $list[$lastIdx].TrimEnd().EndsWith(',')) {
      $list[$lastIdx] = $list[$lastIdx].TrimEnd() + ','
    }
    $indent = ([regex]::Match($list[$lastIdx], '^\s*')).Value
    $list.Insert($lastIdx + 1, $indent + '"' + $PkgName + '"')
    $closeIdx += 1
  }
  Write-Ok "bundles += $PkgName"
}

[System.IO.File]::WriteAllLines($profilePkgPath, $list, (New-Object System.Text.UTF8Encoding($false)))

# --- 4. 校验 JSON 仍然合法 -------------------------------------------
try {
  Get-Content -LiteralPath $profilePkgPath -Raw -Encoding UTF8 | ConvertFrom-Json | Out-Null
  Write-Ok "package.json 仍是合法 JSON"
} catch {
  Copy-Item -LiteralPath $backup -Destination $profilePkgPath -Force
  throw "改动后 JSON 不合法，已自动回滚。错误：$($_.Exception.Message)"
}

# --- 5. node_modules 软链 ---------------------------------------------
Write-Step "建立 node_modules 链接…"
$nmRoot = Join-Path $ProfileDir "node_modules"
if (-not (Test-Path -LiteralPath $nmRoot)) {
  New-Item -ItemType Directory -Force -Path $nmRoot | Out-Null
}
$linkPath = Join-Path $nmRoot $PkgName
if (Test-Path -LiteralPath $linkPath) {
  # PowerShell 5.1 的 Remove-Item 处理 junction 偶发 NullReferenceException；
  # 先用 cmd 的 rmdir（只摘链接，不动目标目录内容），失败再退回 .NET。
  & cmd.exe /c rmdir "$linkPath" 2>&1 | Out-Null
  if (Test-Path -LiteralPath $linkPath) {
    [System.IO.Directory]::Delete($linkPath, $false)
  }
}
New-Item -ItemType Junction -Path $linkPath -Target $PluginDir | Out-Null
Write-Ok "node_modules\$PkgName -> $PluginDir"

# --- 6. 完成 ------------------------------------------------------------
Write-Host ""
Write-Host "装好了。" -ForegroundColor Green
Write-Host "  profile 备份：$backup"
Write-Host "  刷新 http://127.0.0.1:3080 即可看到新人话面板（无需重启服务）。"
Write-Host "  卸载：pwsh -File .\uninstall.ps1"
Write-Host ""
