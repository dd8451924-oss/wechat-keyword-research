import {classifyNew,assess} from './discovery.mjs'
import {get,patch,api,list,read,save,jobs} from './search-jobs.mjs'
import {key,preview} from './plan.mjs'
import {readFileSync,statSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const [i,mode]=process.argv.slice(2), j=jobs[i], c=read(i), d=read(i+'d')
const file=s=>join(process.env.SEARCH_DIR,i+s)
const date=s=>statSync(file(s)).mtime.toLocaleString('sv-SE').slice(0,16)
const check=()=>{
 const r=get(j)
 assert.ok(c.stage==='counted'&&r.采集任务状态?.[0]==='执行中'&&r.累计搜索次数===c.count&&!r.采集失败原因)
 return r
}
const r=check(), obs={...d,related:c.related}
assert.ok(d.word===r.搜索关键词&&Array.isArray(d.dropdown)&&Array.isArray(c.related))
const catalog=list(),p=preview(catalog,r,obs)
const link=readFileSync(file('.link'),'utf8').trim()
assert.ok(/^https:\/\/mp\.weixin\.qq\.com\/s\?__biz=[\w=]+&mid=\d+&idx=\d+&sn=[0-9a-f]+$/.test(link))
if(!r.对标文章链接)p.fill.对标文章链接=link
if(!c.plan){
 c.plan={...p,newRows:p.candidates.filter(x=>!c.hold?.includes(x.搜索关键词)).map(x=>({...classifyNew(catalog,x),首次发现时间:date(x.发现渠道[0]==='微信下拉联想'?'d.png':'r.png')}))}
 save(i,c)
}
const {newRows,fill}=c.plan
console.log(Object.keys(fill),p.preserve,newRows.length)
if(mode!=='apply')process.exit()
const now=check()
for(const k of Object.keys(fill))assert.ok(!now[k]||now[k]===fill[k])
assert.deepEqual(p.fill,Object.fromEntries(Object.entries(fill).filter(([k])=>!now[k])))
if(Object.keys(p.fill).length)patch(j,p.fill)
const match=(rows,x)=>rows.filter(y=>key(y.搜索关键词||'')===key(x.搜索关键词))
const verify=(rows,x)=>{
 const a=match(rows,x)
 assert.ok(a.length===1&&!a[0].采集任务状态)
 for(const [k,v] of Object.entries(x)){
 if(k==='首次发现时间')assert.ok(String(a[0][k]).replaceAll('/','-').replace('T',' ').startsWith(v))
 else assert.deepEqual(a[0][k],v)
 }
 return a[0].id
}
for(const x of newRows){
 const rows=list()
 if(!match(rows,x).length){
 assert.ok(!c.pending&&preview(rows,check(),obs).candidates.some(y=>y.搜索关键词===x.搜索关键词))
 c.pending=x.搜索关键词;save(i,c)
 api('record-upsert','--json',JSON.stringify(x))
 }
 const id=verify(c.pending===x.搜索关键词?list():rows,x)
 ;(c.indexQueue??={})[id]=x.搜索关键词
 if(c.pending===x.搜索关键词)delete c.pending
 save(i,c)
}
const found=list('--view-id','⑧自动发现新词'), final=check()
const all=list();for(const x of newRows){const id=verify(all,x);assert.ok(found.some(y=>y.id===id&&y.搜索关键词===x.搜索关键词))}
save(i+'-index-review',all.filter(x=>c.indexQueue?.[x.id]).map(x=>({id:x.id,word:x.搜索关键词,status:assess(all,x),classificationReview:!x.词级?.length})))
for(const [k,v] of Object.entries(fill))assert.deepEqual(final[k],v)
patch(j,{采集任务状态:['成功']})
c.stage='done';save(i,c)
