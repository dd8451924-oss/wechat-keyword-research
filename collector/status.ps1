param([ValidateSet('待执行','执行中')][string]$To,[Parameter(Mandatory)][string]$RecordId)
$ErrorActionPreference='Stop'
if(!$To -or !$env:BASE_TOKEN -or !$env:BASE_TABLE -or !$env:PILOT_WORD){throw 'Missing pilot configuration'}
function Invoke-BaseReadWrite([string[]]$Params){
  $r=& lark-cli base @Params --as user --format json --base-token $env:BASE_TOKEN --table-id $env:BASE_TABLE | ConvertFrom-Json
  if(!$r.ok -or $r.identity -ne 'user'){throw 'Read back before retry'}
  $r.data
}
function Read-PilotRow {
  $o=Invoke-BaseReadWrite @('+record-get','--record-id',$RecordId)
  if($o.record_id_list.Count -ne 1 -or $o.record_id_list[0] -cne $RecordId){throw 'Record mismatch'}
  $row=@{}
  for($i=0;$i -lt $o.fields.Count;$i++){$row[$o.fields[$i]]=$o.data[0][$i]}
  if($row.搜索关键词 -cne $env:PILOT_WORD -or $row.拓词轮次 -notcontains '初始词' -or !$row.ContainsKey('采集任务状态')){throw 'Wrong seed'}
  $row
}
$q=Invoke-BaseReadWrite @('+record-list','--view-id','⑦模拟器采集任务','--limit','200')
if($q.has_more){throw 'Review queue'}
$row=Read-PilotRow
if($row.采集任务状态 -notcontains $To){
  if($To -eq '待执行' -and $row.采集任务状态){throw 'Status conflict'}
  if($To -eq '执行中' -and ($row.采集任务状态 -notcontains '待执行' -or $q.record_id_list -notcontains $RecordId)){throw 'Not queued'}
  $payload=@{采集任务状态=@($To)} | ConvertTo-Json -Compress
  Invoke-BaseReadWrite @('+record-upsert','--record-id',$RecordId,'--json',$payload) | Out-Null
}
if((Read-PilotRow).采集任务状态 -notcontains $To){throw 'Status not verified'}
$q=Invoke-BaseReadWrite @('+record-list','--view-id','⑦模拟器采集任务','--limit','200')
if($q.has_more -or (($q.record_id_list -contains $RecordId) -ne ($To -eq '待执行'))){throw 'Review view membership'}
"Verified $To"
