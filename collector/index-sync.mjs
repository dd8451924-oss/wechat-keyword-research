import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync,renameSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {pages} from './base.mjs'
const {BASE_TOKEN,BASE_TABLE,PILOT_DIR}=process.env
const file=n=>join(PILOT_DIR,n+'.json')
const read=n=>JSON.parse(readFileSync(file(n),'utf8'))
const ck=read('submit'), batch=read('index-reviewed')
const independent=ck.stage==='index-only'
if(!independent)assert.equal(ck.stage,'done')
assert.match(batch.date,/^\d{4}-\d{2}-\d{2}$/)
assert.match(batch.day,/^\d{4}-\d{2}-\d{2}$/)
const records=existsSync(file('index-checkpoint'))?read('index-checkpoint'):{}
function api(cmd,...args){
  const res=JSON.parse(execFileSync('lark-cli',['base','+'+cmd,'--as','user','--format','json','--base-token',BASE_TOKEN,'--table-id',BASE_TABLE,...args],{encoding:'utf8',timeout:30000,maxBuffer:16000000}))
  assert.ok(res.ok&&res.identity==='user')
  return res.data
}
const rows=pages(offset=>api('record-list','--limit','200','--offset',String(offset)))
const word=independent?null:read('observed').word
const fields=['微信指数','7天平均指数','30天平均指数','7天趋势','30天趋势','搜一搜占比（%）','公众号占比（%）']
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const match=(k,a,b)=>k==='查询日期'?String(a).startsWith(b):same(a,b)
for(const [index,entry] of Object.entries(batch.values)){
  const term=index==='seed'?word:ck.expected[Number(index)].搜索关键词
  assert.equal(term,entry.word)
  const found=rows.filter(r=>r.搜索关键词===term)
  assert.equal(found.length,1)
  const id=found[0].id
  if(independent)assert.equal(id,ck.expected[Number(index)].id)
  else if(index==='seed')assert.equal(id,ck.id)
  else assert.equal(found[0].来源关键词,word)
  const get=()=>pages(()=>api('record-get','--record-id',id))[0]
  const r=get()
  assert.ok(r.id===id && r.搜索关键词===term)
  const data=entry.data
  const want={查询日期:batch.date,查询状态:[data?'已查询':'暂无数据']}
  if(data){
    assert.equal(data.length,7)
    for(const i of [0,1,2,5,6])assert.ok(Number.isFinite(data[i])&&data[i]>=0)
    assert.ok(data[5]+data[6]<=100.01)
    for(const i of [3,4])assert.ok(['上涨','下降','平稳','波动','数据不足'].includes(data[i]))
    fields.forEach((k,i)=>want[k]=[3,4].includes(i)?[data[i]]:data[i])
    const note='指数日期 '+batch.day+'，查询日期 '+batch.date+'。来源为近30天，均值取自指数平均值图的精确提示，趋势按两段曲线判读。'
    if(!r.备注 || (!independent && r.备注===batch.previousNote) || r.备注===note)want.备注=note
  }else{
    assert.equal(entry.confirmedEmpty,true)
    assert.ok(fields.every(k=>r[k]==null))
  }
  const patch={}
  for(const [k,v] of Object.entries(want)){
    if(match(k,r[k],v))continue
    if(r[k]!=null && r[k]!=='' && !(k==='备注'&&r[k]===batch.previousNote) && !(k==='查询状态'&&r[k]?.[0]==='待查询'))throw Error('Review existing '+k)
    patch[k]=v
  }
  if(Object.keys(patch).length){
    if(process.argv[2]!=='--apply'){console.log(index,'preview',Object.keys(patch).length);continue}
    api('record-upsert','--record-id',id,'--json',JSON.stringify(patch))
  }
  let result=get()
  for(const delay of [1200,3000]){
    if(Object.entries(want).every(([k,v])=>match(k,result[k],v)))break
    await new Promise(resolve=>setTimeout(resolve,delay))
    result=get()
  }
  assert.ok(result.id===id&&result.搜索关键词===term)
  for(const [k,v] of Object.entries(want))if(!match(k,result[k],v))throw Error('Readback '+k)
  for(const k of ['采集任务状态','累计搜索次数','是否继续拓词','来源关键词'])assert.deepEqual(result[k],r[k])
  records[id]={term,day:batch.day,date:batch.date,status:want.查询状态[0]}
  writeFileSync(file('index-checkpoint')+'.tmp',JSON.stringify(records))
  renameSync(file('index-checkpoint')+'.tmp',file('index-checkpoint'))
  console.log(index,'verified')
}
