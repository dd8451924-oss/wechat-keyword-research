# MuMu 900x1600, open WeChat Index comparison panel. Skip previously captured terms.
param([int[]]$Indices,[string]$Dir,[int]$Index=0)
$ErrorActionPreference='Stop'
if(Test-Path "$Dir/paused"){throw "Paused for verification"}
Add-Type -AssemblyName System.Drawing
$d=(& $env:MUMU_MANAGER info -v all|ConvertFrom-Json)."$Index"
if(!$d.is_android_started -or $d.adb_host_ip -ne '127.0.0.1'){throw 'Check MuMu'}
$target="127.0.0.1:$($d.adb_port)"
function Invoke-Guest { & $env:ADB -s $target shell @args | Out-Null; if($LASTEXITCODE){throw 'ADB failed'} }
function Get-Frame {
  if(!(& $env:ADB -s $target shell dumpsys window | Select-String 'mCurrentFocus=.*com.tencent.mm/.*AppBrandUI')){throw 'Check app'}
  & $env:ADB -s $target exec-out screencap -p > "$Dir/frame.png"
  $img=[Drawing.Bitmap]::new("$Dir/frame.png")
  if($img.Width -ne 900 -or $img.Height -ne 1600){throw 'Check size'}
  $img
}
function Test-Patch($img,$left,$top,$right,$bottom){
  for($y=$top;$y -lt $bottom;$y+=2){for($x=$left;$x -lt $right;$x+=2){
    if($img.GetPixel($x,$y).ToArgb() -ne $ref.GetPixel($x,$y).ToArgb()){return $false}
  }}
  return $true
}
$ref=[Drawing.Bitmap]::new("$Dir/reference.png")
$words=(Get-Content "$Dir/submit.json" -Raw|ConvertFrom-Json).expected.搜索关键词
$orig=& $env:ADB -s $target shell settings get secure default_input_method
$ime='io.appium.settings/.UnicodeIME'
if(!$orig -or $orig -eq $ime){throw 'Check IME'}
foreach($i in $Indices){
  if($i -lt 0 -or $i -ge $words.Count){throw 'Index out of range'}
  if(Test-Path "$Dir/idx$i.png"){continue}
  $frame=Get-Frame
  $ok=Test-Patch $frame 365 414 535 474
  $clear=Test-Patch $frame 800 505 870 563
  $frame.Dispose()
  if(!$ok){throw 'Review panel'}
  if($clear){Invoke-Guest input tap 840 537}else{Invoke-Guest input tap 210 538}
  Start-Sleep -Milliseconds 550
  $frame=Get-Frame
  $blank=!(Test-Patch $frame 805 510 860 560)
  $frame.Dispose()
  if(!$blank){throw 'Check clear'}
  try{
    Invoke-Guest ime enable $ime
    Invoke-Guest ime set $ime
    Start-Sleep -Milliseconds 850
    foreach($part in [regex]::Matches($words[$i],'[a-zA-Z0-9]+|[^a-zA-Z0-9]+')){
    if($part.Value -match '^[a-zA-Z0-9]+$'){Invoke-Guest ime set $orig; Start-Sleep 1; Invoke-Guest input text $part.Value; Start-Sleep 1; Invoke-Guest ime set $ime; Start-Sleep 1; continue}
    $code='&'+[Convert]::ToBase64String([Text.Encoding]::BigEndianUnicode.GetBytes($part.Value)).TrimEnd('=').Replace('/',',')+'-'
    Invoke-Guest input text "'$code'"
    Start-Sleep -Milliseconds 350
    }
  }finally{
    Invoke-Guest ime set $orig
    Invoke-Guest ime disable $ime
  }
  $frame=Get-Frame
  $ok=(Test-Patch $frame 365 414 535 474) -and (Test-Patch $frame 800 505 870 563)
  $frame.Dispose()
  if(!$ok){throw 'Review input'}
  Invoke-Guest input keyevent 66
  Start-Sleep 3
  $frame=Get-Frame
  $empty=Test-Patch $frame 370 830 530 980
  $frame.Dispose()
  Copy-Item "$Dir/frame.png" "$Dir/idx$i.png"
  "Captured $i"
  if(!$empty){break}
}
$ref.Dispose()
