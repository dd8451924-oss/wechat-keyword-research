import {read,list,api,save} from './search-jobs.mjs'
import assert from 'node:assert/strict'
const rows=list(),last=read(process.argv[2]==='followup'?'nineVerified':'articleVerified')
const candidates=rows.filter(r=>r.推荐关键词?.[0]==='备选'&&r.综合权重&&r.内容缺口依据)
assert.ok(candidates.length>=3)
const changes={}
for(const r of candidates){
 const old=last.find(x=>x.id===r.id)
 assert.ok(old&&old.综合权重===r.综合权重&&old.搜索关键词===r.搜索关键词)
 const score=(40*r.热度分值+35*r.用户意向+25*r.内容差距)/100
 assert.equal(score,Number(r.综合权重))
 const higher=candidates.filter(x=>Number(x.综合权重)>score).length
 if(!r.布局优先级)changes[r.id]={布局优先级:[['A','B','C'][Math.floor(3*higher/candidates.length)]]}
}
if(Object.keys(changes).length)api('record-batch-update','--json',JSON.stringify({update_records:changes}))
const after=list()
for(const [id,v] of Object.entries(changes))assert.deepEqual(after.find(x=>x.id===id).布局优先级,v.布局优先级)
save('priorityVerified',after)
console.log(['A','B','C'].map(k=>after.filter(x=>x.布局优先级?.[0]===k).length))
