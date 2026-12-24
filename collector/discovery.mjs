import {key} from './plan.mjs'
export function classifyNew(rows,x){
 const word=x.搜索关键词
 const matches=rows.filter(r=>String(r.分组)===String(x.分组)&&r.品类词&&word.includes(r.品类词)&&r.一级业务类目?.length&&r.二级业务品类?.length)
 .sort((a,b)=>b.品类词.length-a.品类词.length)
 const r=matches[0]
 if(!r||matches.some(y=>y.品类词.length===r.品类词.length&&[y.品类词,y.一级业务类目,y.二级业务品类].join()!==[r.品类词,r.一级业务类目,r.二级业务品类].join()))return x
 const parts=word.split(r.品类词)
 if(parts.length!==2||!parts.some(Boolean))return x
 return {一级业务类目:r.一级业务类目,二级业务品类:r.二级业务品类,品类词:r.品类词,词级:['长尾词'],限定词:parts.filter(Boolean).join('、'),组合公式:[parts[0]&&'限定词','品类词',parts[1]&&'限定词'].filter(Boolean).join('＋'),...x}
}
export function assess(rows,r){
 const word=r.搜索关键词
 if(rows.filter(x=>key(x.搜索关键词||'')===key(word)).length!==1)return '查重复核'
 if(!r.查询日期)return '待查指数'
 if(r.查询状态?.[0]==='暂无数据')return '保留，待对照同任务热门文章'
 if(r.查询状态?.[0]!=='已查询'||!['微信指数','7天平均指数','30天平均指数','搜一搜占比（%）','公众号占比（%）'].every(k=>Number.isFinite(r[k]))||!r['7天趋势']?.length||!r['30天趋势']?.length)return '指数待复核'
 if(r.拓词轮次?.[0]!=='第一轮')return '仅验证，不再派生'
 const s=r['搜一搜占比（%）'],m=r['30天平均指数']
 if(!Number.isFinite(r.用户意向))return '待评意向'
 return (s>=50&&m>0&&r.用户意向>=4?'优先拓词':'保留观察')+'，30天均值'+m+'，搜一搜'+s+'%，意向'+r.用户意向+'分'
}
