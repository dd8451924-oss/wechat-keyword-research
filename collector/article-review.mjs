import {read,save,api,list} from './search-jobs.mjs'
import assert from 'node:assert/strict'
const base=read('remaining'),notes=read('articlePlan')
const keep=['搜索关键词','查询状态','查询日期','微信指数','7天平均指数','30天平均指数','搜一搜占比（%）','热度分值','用户意向','采集任务状态','是否继续拓词','累计搜索次数','对标文章链接']
const plan={}
for(const r of base){
 const note=notes[r.id],p={}
 if(note){
 assert.equal(note.word,r.搜索关键词)
 for(const k of ['内容差距','内容缺口依据','选择理由'])if(!r[k]&&note.fields[k]!=null)p[k]=note.fields[k]
 if(p.内容差距)assert.ok(Number.isInteger(p.内容差距)&&p.内容差距>=1&&p.内容差距<=5&&p.内容缺口依据?.includes('https://mp.weixin.qq.com/'))
 }
 const gap=p.内容差距??r.内容差距
 const ready=[r.热度分值,r.用户意向,gap].every(v=>v>=1&&v<=5)&&!!(p.内容缺口依据||r.内容缺口依据)
 if(!r.推荐关键词)p.推荐关键词=[ready?'备选':'待验证']
 if(!r.选择理由&&!p.选择理由){
 p.选择理由='针对“'+r.搜索关键词+'”，'+(r.热度分值?'已有指数，':'暂无指数，保留原词，')+'需核对同题正文是否已解决“'+r.搜索意图+'”。'
 }
 if(!r.同组对比词&&r.品类词){
 const peers=base.filter(x=>x.id!==r.id&&x.品类词===r.品类词&&String(x.分组)===String(r.分组)&&x.查询日期===r.查询日期&&x.查询状态?.[0]==='已查询')
 if(peers.length)p.同组对比词=peers.sort((a,b)=>b['30天平均指数']-a['30天平均指数']).slice(0,3).map(x=>x.搜索关键词).join('、')
 }
 if(Object.keys(p).length)plan[r.id]=p
}
function pending(rows){
 const changes={}
 for(const r of base){
 const z=rows.find(x=>x.id===r.id)
 for(const k of keep)assert.deepEqual(z[k],r[k])
 for(const [k,v] of Object.entries(plan[r.id]||{})){
 if(JSON.stringify(z[k])===JSON.stringify(v))continue
 assert.ok(z[k]==null||z[k]==='','Review changed value')
 ;(changes[r.id]??={})[k]=v
 }
 }
 return Object.entries(changes)
}
save('articlePreview',plan)
let rows=list(),q=pending(rows)
console.log('pending',q.length,'backup',Object.values(plan).filter(x=>x.推荐关键词?.[0]==='备选').length)
if(process.argv[2]==='apply'){
 while(q.length){
 const batch=q.slice(0,32)
 api('record-batch-update','--json',JSON.stringify({update_records:Object.fromEntries(batch)}))
 rows=list()
 q=pending(rows)
 assert.ok(!q.some(([id])=>batch.some(([i])=>i===id)))
 }
 save('articleVerified',rows)
 for(const k of ['推荐关键词','内容差距','综合权重','选择理由','同组对比词'])console.log(k,rows.filter(x=>x[k]!=null&&String(x[k])).length)
}
