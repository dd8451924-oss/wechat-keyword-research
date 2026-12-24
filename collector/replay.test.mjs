import test from 'node:test'
import assert from 'node:assert/strict'
import {pages} from './base.mjs'
import {next,preview} from './plan.mjs'
test('selected views omit hidden columns, validate using full row by ID',()=>{
  const get=(fields,values)=>pages(()=>({fields,data:[values],record_id_list:['demo']}))
  const visible=get(['搜索关键词'],['演示'])
  const full=get(['搜索关键词','分组','累计搜索次数'],['演示',['测试'],0])
  assert.equal(visible[0].分组,undefined)
  assert.deepEqual(full.find(x=>x.id===visible[0].id).分组,['测试'])
})
test('Feishu single-select arrays, partial create followed by replay',()=>{
  const seed={id:'demo',搜索关键词:'示例',拓词轮次:['初始词'],采集任务状态:['待执行']}
  assert.equal(next(seed),'prepare')
  const obs={word:'示例',dropdown:['示例甲','示例乙'],related:['示例乙']}
  const rows=[seed]
  const a=preview(rows,seed,obs).candidates
  rows.push(a[0])
  const b=preview(rows,seed,obs).candidates
  assert.deepEqual(b,[a[1]])
  rows.push(...b)
  assert.equal(preview(rows,seed,obs).candidates.length,0)
})
test('v3 keeps historical mentions eligible and plans index checks for old hits',()=>{
  const seed={id:'demo',搜索关键词:'示例',拓词轮次:['初始词'],微信相关搜索:'历史提及、未再出现'}
  const rows=[seed,{id:'prior',搜索关键词:'已建档'}]
  const obs={word:'示例',dropdown:['已建档','历史提及'],related:['历史提及','新发现']}
  const p=preview(rows,seed,obs)
  assert.deepEqual(p.indexWords,['示例','已建档','历史提及','新发现'])
  assert.deepEqual(p.historyOnly,['未再出现'])
  assert.equal(p.candidates.length,2)
  assert.equal(preview([...rows,...p.candidates],seed,obs).candidates.length,0)
})
import {indexQueue} from './index-queue.mjs'
test('index jobs ignore search queue and round, resume by exact ID, date and word',()=>{
  const rows=['甲','乙','丙','丁','Ａ','a'].map((word,i)=>({id:String(i),搜索关键词:word,拓词轮次:['第二轮'],是否继续拓词:false}))
  const ck={0:{date:'D',term:'甲',status:'暂无数据'},1:{date:'D',term:'乙',status:'失败'},2:{date:'C',term:'丙',status:'已查询'}}
  const q=indexQueue(rows,['丁'],ck,'D')
  assert.deepEqual(q.pending.map(r=>r.搜索关键词),['丁','乙','丙'])
  assert.equal(q.review.length,2)
  assert.equal(q.done.length,1)
})
