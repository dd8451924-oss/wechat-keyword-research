import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {pages} from './base.mjs'
import assert from 'node:assert/strict'
const {PILOT_DIR,BASE_TABLE,BASE_TOKEN}=process.env
const read=n=>JSON.parse(readFileSync(join(PILOT_DIR,n+'.json'),'utf8'))
const verified=read('index-checkpoint'), seed=read('observed')
const allowed=['一级业务类目','二级业务品类','词级','品类词','限定词','组合公式']
for(const [term,values] of Object.entries(read('classification'))){
  const ids=Object.keys(verified).filter(id=>verified[id].term===term&&id!==seed.id)
  assert.equal(ids.length,1)
  const call=(cmd,...args)=>{
    const res=JSON.parse(execFileSync('lark-cli',['base',cmd,'--as','user','--format','json','--base-token',BASE_TOKEN,'--table-id',BASE_TABLE,'--record-id',ids[0],...args],{encoding:'utf8',timeout:30000}))
    assert.ok(res.ok&&res.identity==='user')
    return res.data
  }
  const get=()=>pages(()=>call('+record-get'))[0]
  const row=get()
  assert.ok(row.id===ids[0]&&row.搜索关键词===term&&row.来源关键词===seed.word)
  const patch={}
  for(const [k,v] of Object.entries(values)){
    assert.ok(allowed.includes(k))
    if(row[k]==null||row[k]==='')patch[k]=v
    else assert.deepEqual(row[k],v)
  }
  if(Object.keys(patch).length){
    if(process.argv[2]!=='--apply')continue
    call('+record-upsert','--json',JSON.stringify(patch))
  }
  const after=get()
  for(const [k,v] of Object.entries(values))assert.deepEqual(after[k],v)
  console.log('verified')
}
