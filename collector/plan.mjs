export const key=s=>s.normalize('NFKC').replace(/\s+/gu,'').toLowerCase()
export function preview(rows,seed,obs){
  if(!seed.id || obs.word!==seed.搜索关键词) throw Error('Wrong seed')
  const seen=new Set(rows.map(r=>key(r.搜索关键词||'')))
  const history=(seed.微信相关搜索||'').split('、').filter(Boolean)
  const indexWords=new Set([obs.word])
  const round=[seed.拓词轮次].flat()[0]==='初始词'?'第一轮':
    [seed.拓词轮次].flat()[0]==='第一轮' && seed.是否继续拓词===true?'第二轮':null
  const fill={},preserve=[],candidates=[],duplicates=[]
  for(const [field,terms,source] of [['下拉联想词',obs.dropdown,'微信下拉联想'],['微信相关搜索',obs.related,'微信相关搜索']]){
    if(!terms?.length) continue
    if(seed[field]) preserve.push(field)
    else fill[field]=terms.join('、')

    for(const raw of terms){
      if(raw.trim())indexWords.add(raw)
      if(!round)continue
      const k=key(raw)
      if(!k || seen.has(k)){duplicates.push(raw);continue}
      seen.add(k)
      candidates.push({搜索关键词:raw,来源关键词:obs.word,所属主词:seed.所属主词,分组:seed.分组,发现渠道:[source],拓词轮次:[round],是否继续拓词:false,累计搜索次数:0})
    }
  }
  return {fill,preserve,candidates,duplicates,indexWords:[...indexWords],historyOnly:history.filter(x=>!indexWords.has(x))}
}
// Require a fresh read before every write. Never guess whether a search ran.
export function next(seed,checkpoint){
  if(!seed) return 'idle'
  if(checkpoint && checkpoint.id!==seed.id) throw Error('Wrong checkpoint')
  if(checkpoint?.stage==='submitting') return 'manual-review'
  if(checkpoint?.stage==='submitted') return 'resume-reading'
  if(checkpoint?.stage==='done') return 'done'
  return [seed.采集任务状态].flat().includes('待执行')?'prepare':'idle'
}
