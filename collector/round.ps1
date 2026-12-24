param([string]$Dir,[int]$Start=0,[int]$End=9,[int]$Index=0)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$d=(& $env:MUMU_MANAGER info -v all|ConvertFrom-Json)."$Index"
if(!$d.is_android_started -or $d.adb_host_ip -ne '127.0.0.1'){throw 'Check MuMu'}
$target="127.0.0.1:$($d.adb_port)"
$base=Split-Path $Dir
function Send-Guest([string]$cmd){& $env:ADB -s $target shell $cmd | Out-Null;if($LASTEXITCODE){throw 'adb'}}
function Read-Frame($path){
 if(!(& $env:ADB -s $target shell dumpsys window | Select-String 'mCurrentFocus=.*com.tencent.mm/.*AppBrandUI')){throw 'Review app'}
 & $env:ADB -s $target exec-out screencap -p > $path
 if($LASTEXITCODE){throw 'frame'}
}
function Check-Region($file,$template,$x,$y,$width,$height){
 $a=[Drawing.Bitmap]::new($file);$b=[Drawing.Bitmap]::new($template)
 try{
 if($a.Width -ne 900 -or $a.Height -ne 1600){return $false}
 $diff=0;$ink=0
 for($u=$x;$u -lt $x+$width;$u+=2){for($v=$y;$v -lt $y+$height;$v+=2){
 $p=$a.GetPixel($u,$v).R;$q=$b.GetPixel($u,$v).R
 if($q -lt 180){$ink++}
 if([math]::Abs([int]$p-$q) -gt 55){$diff++}
 }}
 return ($ink -gt 6 -and $diff -lt $ink*0.25)
 }finally{$a.Dispose();$b.Dispose()}
}
function Require-View($path,$ref,$x,$y,$w,$h){
 if(!(Check-Region $path "$base/$ref.png" $x $y $w $h)){throw "Review $path vs $ref at $y"}
}
for($i=$Start;$i -le $End;$i++){
 if(Test-Path "$Dir/paused"){break}
 if(Test-Path "$Dir/$i.ready"){continue}
 if(!(Test-Path "$Dir/idx$i.png")){& "$PSScriptRoot/index-panel.ps1" -Dir $Dir -Indices @($i) -Index $Index}
 $pair="$Dir/idx$i.png"
 if(Check-Region $pair "$Dir/reference.png" 359 830 180 150){
   Copy-Item $pair "$Dir/$i.empty.png"; Set-Content "$Dir/$i.ready" empty;continue
 }
 $live="$Dir/live.png"
 Read-Frame $live
 Require-View $live idx8 30 435 184 36
 Copy-Item $live "$Dir/$i.pair.png" -Force
 Send-Guest 'input swipe 610 1390 610 350 530'
 Start-Sleep -Milliseconds 1250
 Read-Frame $live
 Require-View $live mean30 28 590 192 72
 foreach($period in 30,7){
 if($period -eq 7){Send-Guest 'input tap 88 698'}else{Send-Guest 'input tap 204 698'}
 Start-Sleep -Milliseconds 1500
 foreach($x in 270,640){
 Send-Guest "input tap $x 1185"
 Start-Sleep -Milliseconds 350
 Read-Frame "$Dir/$i.$period.$x.png"
 }
 }
 Send-Guest 'input swipe 406 500 406 1380 330'
 Start-Sleep -Milliseconds 950
 Read-Frame $live
 Require-View $live idx8 30 435 184 36
 $prev="$base/idx11.png";$prevY=274
 for($k=$i-1;$k -ge 0;$k--){if(Test-Path "$Dir/$k.single.png"){$prev="$Dir/$k.pair.png";$prevY=[int](Get-Content "$Dir/$k.ready");break}}
 if($i -gt 4){$prev="$Dir/4.pair.png";$prevY=274}
 $a=[Drawing.Bitmap]::new($live);$b=[Drawing.Bitmap]::new($prev)
 $scores=foreach($y in 274,365){
 $best=1
 foreach($off in -3..3){
 $miss=0;$ink=0
 for($u=36;$u -lt 435;$u+=3){for($v=-15;$v -lt 16;$v+=3){
 $p=$a.GetPixel($u,($y+$v)).R -lt 155;$q=$b.GetPixel($u,($prevY+$v+$off)).R -lt 155
 if($p -or $q){$ink++};if($p -ne $q){$miss++}
 }}
 if($ink){$best=[math]::Min([double]$best,[double]($miss/$ink))}
 }
 $best
 }
 $a.Dispose();$b.Dispose()
 "row distances $scores"
 if([math]::Abs($scores[0]-$scores[1]) -lt 0.09){throw 'Ambiguous order'}
 $row=if($scores[0] -gt $scores[1]){274}else{365}
 Send-Guest "input tap 71 $row"
 Start-Sleep 3
 Read-Frame "$Dir/$i.single.png"
 for($attempt=0;$attempt -lt 5;$attempt++){
   if(Check-Region "$Dir/$i.single.png" "$base/s330.png" 30 482 167 55){break}
   if($attempt -eq 2 -and (Check-Region "$Dir/$i.single.png" "$base/idx8.png" 30 435 184 36)){Send-Guest "input tap 61 $row"}
   Start-Sleep 1
   Read-Frame "$Dir/$i.single.png"
 }
 Require-View "$Dir/$i.single.png" s330 30 482 167 55
 Send-Guest 'input tap 206 582'
 Start-Sleep -Milliseconds 1400
 Read-Frame "$Dir/$i.single.png"
 Send-Guest 'input tap 84 582'
 Start-Sleep -Milliseconds 1500
 Read-Frame "$Dir/$i.week.png"
 Send-Guest 'input swipe 630 1380 630 350 490'
 Start-Sleep -Milliseconds 1500
 Read-Frame "$Dir/$i.source.png"
 Require-View "$Dir/$i.source.png" s3src 30 400 165 63
 Set-Content "$Dir/$i.ready" $row
 "Captured details $i"
 Send-Guest 'input swipe 406 500 406 1380 330'
 Start-Sleep -Milliseconds 900
 if($i -gt 4){
  Send-Guest 'input tap 32 72'
  Start-Sleep -Milliseconds 850
  Read-Frame $live
  Require-View $live idx8 30 435 184 36
  Send-Guest 'input tap 32 72'
  Start-Sleep -Milliseconds 1100
  Read-Frame $live
  if(Check-Region $live "$Dir/4.pair.png" 36 255 350 42){
    Send-Guest 'input tap 74 274'
    Start-Sleep 2
    Read-Frame $live
  }
  Require-View $live s330 30 355 184 44
 }
 Send-Guest 'input tap 125 376'
 Start-Sleep -Milliseconds 700
}

