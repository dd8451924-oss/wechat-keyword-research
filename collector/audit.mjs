import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pages} from './base.mjs'
import {key} from './plan.mjs'
import assert from 'node:assert/strict'
const dir=process.env.PILOT_DIR
const read=n=>JSON.parse(readFileSync(join(dir,n+'.json'),'utf8'))
const rows=n=>pages(()=>read(n).data)
const current=rows('checked'), old=rows('current')
const base=read('observed'), group=read('submit')
const ledger={...read('index-checkpoint'),...read('round2/index-checkpoint')}
assert.equal(new Set(current.map(r=>key(r.搜索关键词))).size,current.length)
const before=new Map(old.map(r=>[r.id,r]))
const values=Object.fromEntries(Object.entries(read('index-reviewed').values).map(([i,o])=>[o.word,o.data||null]))
const lines=readFileSync(join(dir,'round2/verified.txt'),'utf8').trim().split(/\r?\n/)
for(const line of lines){
  const [i,word,...nums]=line.split(' ')
  assert.equal(read('round2/submit').expected[i].搜索关键词,word)
  assert.ok(!Object.hasOwn(values,word))
  values[word]=nums.length?nums.map(v=>({u:'上涨',d:'下降',s:'平稳',w:'波动'}[v]??Number(v))):null
}
const metrics=['微信指数','7天平均指数','30天平均指数','7天趋势','30天趋势','搜一搜占比（%）','公众号占比（%）']
const data=[],issues=[]
for(const r of current){
 const word=r.搜索关键词, prev=before.get(r.id)
 const fields=metrics.map(k=>Array.isArray(r[k])?r[k][0]:r[k])
 const status=r.查询状态?.[0], log=ledger[r.id]
 const errs=[]
 if(!prev||!log||log.term!==word||log.status!==status||!r.查询日期?.startsWith(log.date))errs.push('checkpoint')
 if(status==='已查询'){
   if(!fields.every((v,j)=>v!=null&&v===values[word]?.[j]))errs.push('metrics')
   if(fields[5]+fields[6]>100.01)errs.push('percent')
 }else if(status!=='暂无数据'||values[word]!==null||fields.some(x=>x!=null))errs.push('missing')
 for(const k of ['搜索关键词','下拉联想词','微信相关搜索','采集任务状态','累计搜索次数','来源关键词','发现渠道','是否继续拓词','综合权重','层级','对标文章链接']){
   if(JSON.stringify(r[k])!==JSON.stringify(prev?.[k]))errs.push(k)
 }
 if(errs.length)issues.push([word,errs])
 data.push([word,r.分组?.[0]||'',status,...fields,r.来源关键词||'',r.发现渠道?.[0]||''])
}
assert.equal(current.length,old.length)
assert.equal(group.id,current.find(r=>r.搜索关键词===base.word).id)
console.log({total:current.length,complete:data.filter(x=>x[2]==='已查询').length,empty:data.filter(x=>x[2]==='暂无数据').length,issues:issues.length})
if(issues.length){console.log(issues.slice(0,8));process.exit(1)}
const dates=[...new Set(Object.values(ledger).map(x=>x.date))]
const days=[...new Set(Object.values(ledger).map(x=>x.day))]
assert.ok(dates.length===1&&days.length===1)
const html=readFileSync(new URL('./report.html',import.meta.url),'utf8')
writeFileSync(join(dir,'微信指数核验.html'),html.replace('/*DATA*/[]',()=>JSON.stringify(data).replaceAll('<','\\u003c')).replace('QUERYDATE',dates[0]).replace('INDEXDAY',days[0]))
