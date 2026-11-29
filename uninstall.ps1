<#
  uninstall.ps1 - 拆掉 dsh-approval-human。

  做的事：
    1. 从 profile 的 dependencies 移除对应行
    2. 从 profile 的 dsh.profile.bundles 移除对应行（并修补前导逗号）
    3. 删掉 node_modules 下的联接
    4. 默认保留 %USERPROFILE%\.dsh\plugins\dsh-approval-human；加 -Purge 才删

  改前会备份 profile 的 package.json。
#>
[CmdletBinding()]
param(
  [string]$ProfileDir = (Join-Path $env:USERPROFILE ".dsh\profiles\web"),
  [string]$PluginDir  = (Join-Path $env:USERPROFILE ".dsh\plugins\dsh-approval-human"),
  [switch]$Purge
)

$ErrorActionPreference = "Stop"
$PkgName  = "dsh-approval-human"
$escPkg   = [regex]::Escape($PkgName)

function Write-Step($text) { Write-Host "  $text" -ForegroundColor Cyan }
function Write-Ok($text)   { Write-Host "  [ok] $text" -ForegroundColor Green }

Write-Host ""
Write-Host "卸载 $PkgName" -ForegroundColor White
Write-Host ""

$profilePkgPath = Join-Path $ProfileDir "package.json"
if (-not (Test-Path -LiteralPath $profilePkgPath)) {
  throw "找不到 profile 的 package.json：$profilePkgPath"
}

$stamp  = Get-Date -Format "yyyyMMdd-HHmmss"
$backup = "$profilePkgPath.bak-unapproval-$stamp"
Copy-Item -LiteralPath $profilePkgPath -Destination $backup -Force
Write-Ok "已备份 -> $(Split-Path -Leaf $backup)"

$lines = [System.IO.File]::ReadAllLines($profilePkgPath)
$list  = [System.Collections.Generic.List[string]]::new()
foreach ($line in $lines) { $list.Add($line) }

$depPattern    = [regex]('^\s*"' + $escPkg + '"\s*:')
$bundlePattern = [regex]('^\s*"' + $escPkg + '"\s*,?\s*$')

$removed = 0
for ($i = $list.Count - 1; $i -ge 0; $i--) {
  if ($depPattern.IsMatch($list[$i]) -or $bundlePattern.IsMatch($list[$i])) {
    $list.RemoveAt($i)
    $removed += 1
  }
}

if ($removed -eq 0) {
  Write-Host "  [!] profile 里没找到 $PkgName 的登记，可能已卸载过。" -ForegroundColor Yellow
} else {
  # 修掉「删除末行导致的悬空逗号」：如果某行以逗号结尾，下一非空行是 ] 或 }，就去掉该逗号
  for ($i = 0; $i -lt $list.Count - 1; $i++) {
    if (-not $list[$i].TrimEnd().EndsWith(',')) { continue }
    $j = $i + 1
    while ($j -lt $list.Count -and $list[$j].Trim() -eq '') { $j++ }
    if ($j -ge $list.Count) { continue }
    $next = $list[$j].Trim()
    if ($next.StartsWith(']') -or $next.StartsWith('}')) {
      $list[$i] = $list[$i].TrimEnd().TrimEnd(',')
    }
  }
  [System.IO.File]::WriteAllLines($profilePkgPath, $list, (New-Object System.Text.UTF8Encoding($false)))
  Write-Ok "已从 dependencies / bundles 移除（$removed 行）"
}

# JSON 校验
try {
  Get-Content -LiteralPath $profilePkgPath -Raw -Encoding UTF8 | ConvertFrom-Json | Out-Null
  Write-Ok "package.json 仍是合法 JSON"
} catch {
  Copy-Item -LiteralPath $backup -Destination $profilePkgPath -Force
  throw "改动后 JSON 不合法，已自动回滚。错误：$($_.Exception.Message)"
}

# node_modules 链接
$linkPath = Join-Path (Join-Path $ProfileDir "node_modules") $PkgName
if (Test-Path -LiteralPath $linkPath) {
  # PowerShell 5.1 的 Remove-Item 处理 junction 偶发 NullReferenceException；
  # 先用 cmd 的 rmdir（只摘链接，不动目标目录内容），失败再退回 .NET。
  & cmd.exe /c rmdir "$linkPath" 2>&1 | Out-Null
  if (Test-Path -LiteralPath $linkPath) {
    [System.IO.Directory]::Delete($linkPath, $false)
  }
  Write-Ok "已移除 node_modules\$PkgName"
}

# 插件目录
if ($Purge) {
  if (Test-Path -LiteralPath $PluginDir) {
    Remove-Item -LiteralPath $PluginDir -Recurse -Force
    Write-Ok "已删除 $PluginDir"
  }
} else {
  Write-Host "  插件目录保留：$PluginDir（加 -Purge 一并删除）" -ForegroundColor DarkGray
}

Write-Host ""
Write-Host "卸载完成。刷新 http://127.0.0.1:3080 回到原生审批弹窗。" -ForegroundColor Green
Write-Host ""
