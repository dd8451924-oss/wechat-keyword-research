import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,renameSync} from 'node:fs'
import {join} from 'node:path'
import {pages} from './base.mjs'
import {key,preview} from './plan.mjs'
import assert from 'node:assert/strict'
const {BASE_TOKEN,BASE_TABLE,PILOT_WORD,PILOT_DIR}=process.env
const read=file=>JSON.parse(readFileSync(join(PILOT_DIR,file),'utf8'))
const obs=read('observed.json'), ck=read('submit.json')
assert.equal(obs.id,ck.id)
assert.equal(obs.word,PILOT_WORD)
assert.ok(['submitted','done'].includes(ck.stage))
const reconcile=process.argv[2]==='--reconcile' && ck.stage==='done'
const apply=reconcile || (process.argv[2]==='--apply' && ck.stage==='submitted')
const status=r=>r.采集任务状态?.[0]
function api(cmd,...args){
  const result=JSON.parse(execFileSync('lark-cli',['base','+'+cmd,'--base-token',BASE_TOKEN,'--table-id',BASE_TABLE,'--as','user','--format','json',...args],{encoding:'utf8',maxBuffer:16000000,timeout:30000}))
  if(!result.ok||result.identity!=='user')throw Error('Verify user access')
  return result.data
}
const list=(...args)=>pages(offset=>api('record-list','--offset',String(offset),'--limit','200',...args))
const byId=['--record-id',obs.id]
function seed(){
  const r=pages(()=>api('record-get',...byId))[0]
  assert.ok(r.id===obs.id && r.搜索关键词===obs.word)
  return r
}
function verify(row,values){
  for(const [k,v] of Object.entries(values)){
    if(['查询日期','首次发现时间'].includes(k)){
      if(!String(row[k]).replaceAll('/','-').replace('T',' ').startsWith(v))throw Error('Verify date '+k)
    }else if(JSON.stringify(row[k])!==JSON.stringify(v))throw Error('Verify field '+k)
  }
}
function save(){
  const f=join(PILOT_DIR,'submit.json')
  writeFileSync(f+'.tmp',JSON.stringify(ck))
  renameSync(f+'.tmp',f)
}
const rows=list(), original=seed()
assert.equal(rows.filter(r=>r.搜索关键词===obs.word).length,1)
const plan=preview(rows,original,obs)
const before=pages(()=>read('before-pilot.json').data)[0]
assert.equal(before.id,obs.id)
assert.equal(obs.targetCount,(before.累计搜索次数??0)+1)
const wanted={...plan.fill,...obs.metrics}
const allowed=['微信指数','查询日期','7天趋势','30天趋势','公众号占比（%）','搜一搜占比（%）','对标文章链接','下拉联想词','微信相关搜索']
assert.ok(Object.keys(wanted).every(k=>allowed.includes(k)))
assert.ok(/^https:\/\/mp\.weixin\.qq\.com\/s\?__biz=[\w=]+&mid=\d+&idx=\d+&sn=[0-9a-f]+$/.test(wanted.对标文章链接))
for(const k of ['公众号占比（%）','搜一搜占比（%）']) assert.ok(wanted[k]>=0&&wanted[k]<=100)
const patch=Object.fromEntries(Object.entries(wanted).filter(([k])=>original[k]==null || original[k]===''))
if(original.查询状态?.[0]==='待查询' && wanted.微信指数>=0) patch.查询状态=['已查询']
if(original.累计搜索次数!==obs.targetCount){
  assert.equal(original.累计搜索次数,before.累计搜索次数)
  patch.累计搜索次数=obs.targetCount
}
console.log({fields:Object.keys(patch),add:plan.candidates.length,duplicates:plan.duplicates.length})
if(!apply)process.exit(0)
assert.ok(ck.expected || (plan.candidates.length===Number(process.env.EXPECTED_NEW) && Object.keys(patch).length===Number(process.env.EXPECTED_FIELDS)))
const requiredStatus=reconcile?'成功':'执行中'
assert.equal(status(original),requiredStatus)
if(reconcile){
  assert.equal(Object.keys(patch).length,0)
  assert.equal(plan.candidates.length,Number(process.env.EXPECTED_NEW))
  for(const r of plan.candidates){
    if(!ck.expected.some(x=>x.搜索关键词===r.搜索关键词))
      ck.expected.push({...r,首次发现时间:r.发现渠道[0]==='微信下拉联想'?obs.first:obs.second})
  }
  save()
}
if(!ck.expected){
  ck.expected=plan.candidates.map(r=>({...r,首次发现时间:r.发现渠道[0]==='微信下拉联想'?obs.first:obs.second}))
  ck.patch=patch
  save()
}
function update(values){
  api('record-upsert',...byId,'--json',JSON.stringify(values))
  verify(seed(),values)
}
for(const [k,value] of Object.entries(patch))assert.deepEqual(value,ck.patch[k])
if(Object.keys(patch).length){
  const fresh=seed()
  assert.equal(status(fresh),'执行中')
  for(const k of Object.keys(patch)) assert.deepEqual(fresh[k],original[k])
  update(patch)
}
verify(seed(),ck.patch)
for(const candidate of ck.expected){
  const current=list()
  const match=current.filter(r=>key(r.搜索关键词||'')===key(candidate.搜索关键词))
  if(match.length){assert.equal(match.length,1);verify(match[0],candidate);if(ck.pending===candidate.搜索关键词){delete ck.pending;save()}continue}
  const parent=current.find(r=>r.id===obs.id)
  assert.equal(status(parent),requiredStatus)
  assert.ok(preview(current,parent,obs).candidates.some(c=>c.搜索关键词===candidate.搜索关键词))
  if(ck.pending)throw Error('Resolve pending write')
  ck.pending=candidate.搜索关键词
  save()
  api('record-upsert','--json',JSON.stringify(candidate))
  const found=list().filter(r=>key(r.搜索关键词||'')===key(ck.pending))
  assert.equal(found.length,1)
  verify(found[0],candidate)
  delete ck.pending
  save()
}
const discovered=list('--view-id','⑧自动发现新词')
const allRows=list()
const queued=list("--view-id","⑦模拟器采集任务")
assert.ok(!queued.some(r=>r.id===obs.id))
for(const c of ck.expected){
  const r=discovered.find(r=>r.搜索关键词===c.搜索关键词)
  assert.ok(r&&!status(r))
  assert.ok(!queued.some(q=>q.id===r.id))
  const full=allRows.filter(x=>x.id===r.id)
  assert.equal(full.length,1)
  verify(full[0],c)
}
const final=seed()
verify(final,ck.patch)
if(before.微信相关搜索)assert.equal(final.微信相关搜索,before.微信相关搜索)
assert.equal(status(final),requiredStatus)
assert.equal(preview(list(),final,obs).candidates.length,0)
if(!reconcile)update({采集任务状态:['成功']})
ck.stage='done'
save()
console.log('Verified pilot and replay')
