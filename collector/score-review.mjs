import {read,save,api,list} from './search-jobs.mjs'
import assert from 'node:assert/strict'
const base=read('scoreBase'), notes=read('scoreNotes')
const eligible=r=>r.查询状态?.[0]==='已查询'&&['30天平均指数','7天平均指数','搜一搜占比（%）','微信指数'].every(k=>Number.isFinite(r[k]))
const percentile=(a,n)=>(a.filter(v=>v<n).length+(a.filter(v=>v===n).length-1)/2)/(a.length-1)
function evaluate(r){
 const note=notes[r.id]
 assert.ok(note.word===r.搜索关键词&&[1,2,3,4,5].includes(note.intent))
 const values={用户意向:note.intent}
 const why=['按词义初评：'+r.搜索意图+'（'+note.basis+'）']
 const peers=base.filter(x=>eligible(x)&&String(x.分组)===String(r.分组)&&x.查询日期===r.查询日期)
 if(eligible(r)&&peers.length>=5){
 const rank=k=>percentile(peers.map(x=>x[k]),r[k])
 const trend=r['30天趋势']?.[0],delta=({上涨:1,下降:-1,平稳:0,波动:0})[trend]
 if(delta!==undefined){
 const score=.65*rank('30天平均指数')+.15*rank('7天平均指数')+.1*rank('微信指数')+.1*r['搜一搜占比（%）']/100+.05*delta
 values.热度分值=Math.max(1,Math.min(5,Math.round(1+4*score)))
 why.push(r.分组+'组'+peers.length+'词，30天均值'+r['30天平均指数']+'，组内第'+(1+peers.filter(x=>x['30天平均指数']>r['30天平均指数']).length)+'，7天均值'+r['7天平均指数']+'，30天'+trend+'，搜一搜'+r['搜一搜占比（%）']+'%')
 }
 }
 if(note.gap){
 assert.ok(note.evidence&&[1,2,3,4,5].includes(note.gap))
 values.内容差距=note.gap
 values.内容缺口依据=note.evidence
 }
 values.评分依据=why.join('。')
 return values
}
const expected=Object.fromEntries(base.map(r=>[r.id,evaluate(r)]))
function pending(rows){
 const out={}
 for(const r of base){
 const live=rows.find(x=>x.id===r.id)
 for(const k of ['搜索关键词','搜索意图','分组','查询日期','查询状态','微信指数','7天平均指数','30天平均指数','30天趋势','搜一搜占比（%）'])assert.deepEqual(live[k],r[k])
 for(const [k,v] of Object.entries(expected[r.id])){
 if(live[k]===v)continue
 assert.ok(Object.hasOwn(live,k)&&live[k]==null,'Review existing score')
 ;(out[r.id]??={})[k]=v
 }
 }
 return Object.entries(out)
}
save('scorePreview',expected)
let rows=list(), queue=pending(rows)
console.log('Pending',queue.length)
if(process.argv[2]==='apply'){
 while(queue.length){
 const batch=queue.slice(0,45)
 api('record-batch-update','--json',JSON.stringify({update_records:Object.fromEntries(batch)}))
 rows=list()
 const rest=pending(rows)
 assert.ok(rest.length<queue.length&&!rest.some(([id])=>batch.some(([i])=>i===id)))
 queue=rest
 }
 save('scoreVerified',rows)
 for(const k of ['用户意向','热度分值','内容差距','综合权重'])console.log(k,rows.filter(x=>x[k]!=null&&x[k]!=='').length)
}
