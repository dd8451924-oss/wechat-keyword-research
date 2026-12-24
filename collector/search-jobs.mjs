import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync,renameSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {pages} from './base.mjs'
const {BASE_TOKEN,BASE_TABLE,SEARCH_DIR}=process.env
export const path=n=>join(SEARCH_DIR,n+'.json')
export const read=n=>JSON.parse(readFileSync(path(n),'utf8').replace(/^\uFEFF/,''))
export function save(n,v){writeFileSync(path(n)+'.tmp',JSON.stringify(v));renameSync(path(n)+'.tmp',path(n))}
export function api(cmd,...args){
 const x=JSON.parse(execFileSync('lark-cli',['base','+'+cmd,'--base-token',BASE_TOKEN,'--table-id',BASE_TABLE,'--as','user','--format','json',...args],{encoding:'utf8',maxBuffer:24000000,timeout:40000}))
 assert.ok(x.ok&&x.identity==='user')
 return x.data
}
export const list=(...args)=>pages(offset=>api('record-list','--limit','200','--offset',String(offset),...args))
const queue=()=>list('--view-id','⑦模拟器采集任务')
const status=r=>r.采集任务状态?.[0]
const [cmd,i]=process.argv.slice(2)
export const jobs=read('jobs')
export function get(job){
 const r=pages(()=>api('record-get','--record-id',job.id))[0]
 assert.ok(r.id===job.id&&r.搜索关键词===job.搜索关键词&&r.拓词轮次[0]===job.拓词轮次[0])
 return r
}
export function patch(job,changes){
 api('record-upsert','--record-id',job.id,'--json',JSON.stringify(changes))
 for(let j=0;j<3;j++){
 const r=get(job)
 if(Object.entries(changes).every(([k,v])=>JSON.stringify(r[k])===JSON.stringify(v)))return r
 }
 throw Error('Readback pending')
}
if(cmd==='enqueue'){
 const fresh=list()
 assert.equal(jobs.length,Number(i))
 const update_records={}
 for(const j of jobs){
 const r=fresh.find(x=>x.id===j.id)
 assert.ok(r&&r.搜索关键词===j.搜索关键词&&r.查询状态[0]==='暂无数据'&&!status(r))
 update_records[r.id]={采集任务状态:['待执行']}
 }
 assert.equal(Object.keys(update_records).length,jobs.length)
 api('record-batch-update','--json',JSON.stringify({update_records}))
 const q=queue()
 assert.ok(jobs.every(j=>q.some(r=>r.id===j.id&&r.搜索关键词===j.搜索关键词)))
 console.log('Queued',jobs.length)
}
if(cmd==='claim'){
 assert.ok(!existsSync(path('paused')),'Platform verification pending')
 const j=jobs[i], q=queue(), r=get(j)
 assert.ok(!existsSync(path(i))&&status(r)==='待执行'&&q.some(x=>x.id===j.id))
 save(i,{stage:'claimed',original:r,count:(r.累计搜索次数??0)+1})
 patch(j,{采集任务状态:['执行中']})
 assert.ok(!queue().some(x=>x.id===j.id))
}
if(cmd==='count'){
 const j=jobs[i],c=read(i),r=get(j)
 assert.ok(c.stage==='submitted'&&status(r)==='执行中')
 if(r.累计搜索次数!==c.count){
 assert.equal(r.累计搜索次数,c.original.累计搜索次数)
 patch(j,{累计搜索次数:c.count})
 }
 c.stage='counted';save(i,c)
}
