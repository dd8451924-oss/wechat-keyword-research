import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
export function pages(read) {
  const rows = [], ids = new Set()
  for (let offset=0;;) {
    const p=read(offset)
    if (!Array.isArray(p.data) || p.data.length!==p.record_id_list.length) throw Error('Invalid page')
    p.data.forEach((values,i)=>{
      const id=p.record_id_list[i]
      if (!id || ids.has(id)) throw Error('Unstable page')
      ids.add(id)
      rows.push({id,...Object.fromEntries(p.fields.map((f,j)=>[f,values[j]]))})
    })
    if (!p.has_more) return rows
    if (!(p.next_offset>offset)) throw Error('Pagination stalled')
    offset=p.next_offset
  }
}
export function snapshot(base,table,word){
  const get=(cmd,...args)=>{
    const r=JSON.parse(execFileSync('lark-cli',['base','+'+cmd,'--as','user','--format','json','--base-token',base,'--table-id',table,...args],{encoding:'utf8',maxBuffer:16000000,timeout:30000}))
    if(!r.ok || r.identity!=='user') throw Error('User access required')
    return r.data
  }
  const fields=get('field-list').fields
  for(const [name,type] of Object.entries({'来源关键词':'text','采集失败原因':'text','首次发现时间':'datetime','是否继续拓词':'checkbox','累计搜索次数':'number','拓词轮次':'select','采集任务状态':'select','发现渠道':'select'})){
    if(!fields.some(f=>f.name===name && f.type===type)) throw Error('Schema changed')
  }
  const list=(...args)=>pages(offset=>get('record-list','--limit','200','--offset',String(offset),...args))
  const rows=list()
  const matches=rows.filter(r=>r.搜索关键词===word)
  if(matches.length!==1) throw Error('Non-unique seed')
  const views=get('view-list').views
  function view(prefix,condition){
    const vs=views.filter(v=>v.name.startsWith(prefix))
    if(vs.length!==1) throw Error('Check views')
    const args=['--view-id',vs[0].name]
    const filter=get('view-get-filter',...args).filter
    if(JSON.stringify(filter.conditions)!==JSON.stringify([condition])) throw Error('Check filter')
    return list(...args)
  }
  const queue=view('⑦',['采集任务状态','intersects',['待执行']])
  const found=view('⑧',['拓词轮次','intersects',['第一轮','第二轮']])
  const seed=matches[0]
  return {rows,seed,queue,found,ready:[seed.采集任务状态].flat().includes('待执行') && queue.some(r=>r.id===seed.id && r.搜索关键词===word)}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const s=snapshot(process.env.BASE_TOKEN,process.env.BASE_TABLE,process.env.PILOT_WORD)
  console.log({total:s.rows.length,queued:s.queue.length,found:s.found.length,ready:s.ready})
}
