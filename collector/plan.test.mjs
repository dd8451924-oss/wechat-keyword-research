import test from 'node:test'
import assert from 'node:assert/strict'
import {preview,next} from './plan.mjs'
import {pages} from './base.mjs'
const seed={id:'demo',搜索关键词:'示例',拓词轮次:['初始词'],微信相关搜索:'旧词'}
const obs={word:'示例',dropdown:['示例','旧词','Ａ b','ab'],related:['AB','新词']}
test('preserve original, deduplicate cycles, history and replay',()=>{
  const p=preview([seed],seed,obs)
  assert.deepEqual(p.candidates.map(r=>r.搜索关键词),['旧词','Ａ b','新词'])
  assert.equal(p.fill.微信相关搜索,undefined)
  assert.equal(preview([seed,...p.candidates],seed,obs).candidates.length,0)
  assert.deepEqual(preview([seed],seed,{word:'示例'}).fill,{})
})
test('stop at two rounds and require checkbox',()=>{
  const r={...seed,拓词轮次:'第一轮'}
  assert.equal(preview([r],r,obs).candidates.length,0)
  r.是否继续拓词=true
  assert.equal(preview([r],r,obs).candidates[0].拓词轮次[0],'第二轮')
  r.拓词轮次='第二轮'
  assert.equal(preview([r],r,obs).candidates.length,0)
})
test('empty, uncertain and partial runs never resubmit',()=>{
  assert.equal(next(null),'idle')
  assert.equal(next(seed,{id:seed.id,stage:'submitting'}),'manual-review')
  assert.equal(next(seed,{id:seed.id,stage:'submitted'}),'resume-reading')
  assert.throws(()=>next(seed,{id:'other'}))
})
test('read multiple pages and reject repeated records',()=>{
  const read=i=>({fields:['word'],data:[[i]],record_id_list:['demo'+i],has_more:i===0,next_offset:1})
  assert.equal(pages(read).length,2)
  assert.throws(()=>pages(()=>read(0)))
})
