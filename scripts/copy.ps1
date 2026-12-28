<#
  Replaces the page in the gateway repo with src. Build the gateway after it.
#>
param([string]$Gateway = (Join-Path $PSScriptRoot "..\..\lumadeck-gateway"))

$ErrorActionPreference = "Stop"
$ui = Join-Path $Gateway "internal\ui"
if (-not (Test-Path (Join-Path $ui "ui.go"))) {
    throw "No gateway repo at $Gateway"
}
$page = Join-Path $ui "page"
if (Test-Path $page) {
    Remove-Item -Recurse -Force $page
}
Copy-Item -Recurse (Join-Path $PSScriptRoot "..\src") $page
Write-Output "Copied the page to $page"
