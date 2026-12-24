import {read,save,api,list} from './search-jobs.mjs'
import assert from 'node:assert/strict'
const allowed=new Set('词级 品类词 一级业务类目 二级业务品类 限定词 组合公式 搜索意图'.split(' '))
const plan=read('classPlan')
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function pending(rows){
 const result={}
 for(const {id,搜索关键词,fields} of plan){
 const row=rows.find(x=>x.id===id)
 assert.ok(row&&row.搜索关键词===搜索关键词)
 for(const [k,v] of Object.entries(fields)){
 assert.ok(allowed.has(k)&&Object.hasOwn(row,k)&&String(v).trim())
 if(same(row[k],v))continue
 assert.ok(row[k]==null||row[k]==='','Review changed value')
 ;(result[id]??={})[k]=v
 }
 }
 return result
}
const rows=list(), update_records=pending(rows)
console.log('Rows',Object.keys(update_records).length,'fields',Object.values(update_records).reduce((n,v)=>n+Object.keys(v).length,0))
if(process.argv[2]==='apply'&&Object.keys(update_records).length){
 assert.ok(Object.keys(update_records).length<=200)
 api('record-batch-update','--json',JSON.stringify({update_records}))
}
if(process.argv[2]==='apply'){
 const after=list()
 assert.equal(Object.keys(pending(after)).length,0)
 save('classVerified',after)
 for(const k of [...allowed,'层级'])console.log(k,after.filter(x=>x[k]).length)
}
