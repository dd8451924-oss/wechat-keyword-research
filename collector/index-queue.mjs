import {key} from './plan.mjs'
// Independent of the search queue, checkbox and discovery depth.
export function indexQueue(rows,priority,checkpoint,date){
  const order=new Map([...new Set(priority)].map((word,i)=>[word,i]))
  const buckets=new Map()
  for(const row of rows){
    const word=row.搜索关键词
    if(!word?.trim())continue
    const k=key(word)
    if(!buckets.has(k))buckets.set(k,[])
    buckets.get(k).push(row)
  }
  const pending=[],review=[],done=[]
  for(const group of buckets.values()){
    if(group.length!==1){review.push(...group);continue}
    const row=group[0],last=checkpoint[row.id]
    if(last?.date===date&&last.term===row.搜索关键词&&['已查询','暂无数据'].includes(last.status))done.push(row)
    else pending.push(row)
  }
  const rank=r=>order.get(r.搜索关键词)??Infinity
  pending.sort((a,b)=>rank(a)-rank(b))
  return {pending,done,review}
}
