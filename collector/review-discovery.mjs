import {assess} from './discovery.mjs'
import {api,list,save} from './search-jobs.mjs'
import assert from 'node:assert/strict'
const rows=list(), discovered=rows.filter(r=>['第一轮','第二轮'].includes(r.拓词轮次?.[0]))
const plan=discovered.map(r=>({id:r.id,word:r.搜索关键词,reason:assess(rows,r)}))
save('discoveryReview',plan)
console.log(plan.length,plan.filter(x=>x.reason.startsWith('优先')).map(x=>x.word))
if(process.argv[2]==='apply'){
 const updates={}
 for(const r of discovered){
 const reason=assess(rows,r)
 if(!r.选择理由&&!r.推荐关键词&&r.拓词轮次[0]==='第一轮'&&/^(优先拓词|保留观察|保留，)/.test(reason))updates[r.id]={选择理由:'拓词初筛：'+reason+'。文章覆盖情况待核。'}
 }
 if(Object.keys(updates).length){
 assert.ok(Object.keys(updates).length<=200)
 api('record-batch-update','--json',JSON.stringify({update_records:updates}))
 }
 const after=list()
 for(const r of discovered){
 const z=after.find(x=>x.id===r.id)
 for(const k of ['搜索关键词','采集任务状态','是否继续拓词','累计搜索次数','查询状态'])assert.deepEqual(z[k],r[k])
 assert.equal(z.选择理由,updates[r.id]?.选择理由??r.选择理由)
 }
 console.log('Verified',Object.keys(updates).length)
}
