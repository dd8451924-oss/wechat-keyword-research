# Run in PowerShell 7 with the MuMu search edit box open. Never submits.
param([Parameter(Mandatory)][string]$Word,[Parameter(Mandatory)][string]$OutputFile,[int]$Index=0)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$root=(Resolve-Path "$PSScriptRoot\..").Path
$out=$ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputFile)
if($out.StartsWith("$root\",[StringComparison]::OrdinalIgnoreCase)){throw 'Use private output outside the repo'}
$d=(& $env:MUMU_MANAGER info -v all | ConvertFrom-Json)."$Index"
if(!$d.is_android_started -or $d.adb_host_ip -ne '127.0.0.1' -or [int]$d.adb_port -lt 1024 -or [int]$d.adb_port -gt 65535){throw 'MuMu unavailable'}
$target="127.0.0.1:$($d.adb_port)"
& $env:ADB connect $target | Out-Null
function Invoke-Guest { & $env:ADB -s $target shell @args }
function Read-Search {
  if((Invoke-Guest dumpsys window | Select-String mCurrentFocus) -notmatch 'com.tencent.mm/.*MMFTSSOSHomeWebViewUI'){throw 'Open WeChat search'}
  $path="/data/local/tmp/search-$PID.xml"
  try {
    $PSNativeCommandUseErrorActionPreference=$false
    $msg=Invoke-Guest uiautomator dump $path
    if($LASTEXITCODE -notin 0,139 -or "$msg" -notlike "*dumped to: $path*"){throw "Dump failed"}
    $PSNativeCommandUseErrorActionPreference=$true
    $doc=[xml]((Invoke-Guest cat $path) -join '')
  } finally { Invoke-Guest rm -f $path }
  if($doc.OuterXml -match '安全验证|滑块验证|操作频繁|访问受限'){throw 'Manual check required'}
  $edit=$doc.SelectNodes('//node[@class="android.widget.EditText" and @focused="true"]')
  if($edit.Count -ne 1){throw 'Check search focus'}
  return $doc
}
$doc=Read-Search
$value=$doc.SelectSingleNode('//node[@class="android.widget.EditText" and @focused="true"]').text
if(!$value){
  $orig=Invoke-Guest settings get secure default_input_method
  $ime='io.appium.settings/.UnicodeIME'
  if(!$orig -or $orig -eq $ime){throw 'Check input method'}
  try {
    Invoke-Guest ime enable $ime | Out-Null
    Invoke-Guest ime set $ime | Out-Null
    Start-Sleep 1
    $encoded='&'+[Convert]::ToBase64String([Text.Encoding]::BigEndianUnicode.GetBytes($Word)).TrimEnd('=').Replace('/',',')+'-'
    Invoke-Guest input text "'$encoded'"
    Start-Sleep 1
  } finally {
    Invoke-Guest ime set $orig | Out-Null
    Invoke-Guest ime disable $ime | Out-Null
  }
  $doc=Read-Search
}
if($doc.SelectSingleNode('//node[@class="android.widget.EditText" and @focused="true"]').text -cne $Word){throw 'Keyword mismatch'}
$items=foreach($arrow in $doc.SelectNodes('//node[@text="添加到搜索栏"]')){
  $y=($arrow.bounds -split '[,\]]')[1]
  $line=@($doc.SelectNodes('//node[@text!=""]') | Where-Object {($_.bounds -split '[,\]]')[1] -eq $y -and $_.text -ne '添加到搜索栏'})
  if($line.Count -ne 1){throw 'Review suggestion row'}
  $line[0].text -replace ' ,$',''
}
if(!$items){throw 'Review suggestions'}
@{word=$Word;dropdown=@($items);stage='before-submit'} | ConvertTo-Json | Set-Content -LiteralPath $out -Encoding utf8
