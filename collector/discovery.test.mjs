import test from 'node:test'
import assert from 'node:assert/strict'
import {assess,classifyNew} from './discovery.mjs'
const x={搜索关键词:'示例材料模板',分组:['甲']}
const r={分组:['甲'],品类词:'示例材料',一级业务类目:['乙'],二级业务品类:['丙']}
test('unique category only',()=>{
 assert.equal(classifyNew([r],x).限定词,'模板')
 assert.deepEqual(classifyNew([r,{...r,二级业务品类:['丁']}],x),x)
})
test('duplicates and absent data do not trigger expansion',()=>{
 assert.equal(assess([x,x],x),'查重复核')
 assert.equal(assess([x],x),'待查指数')
 assert.match(assess([x],{...x,查询日期:'2025-01-01',查询状态:['暂无数据']}),/^保留/)
 assert.equal(x.是否继续拓词,undefined)
})
