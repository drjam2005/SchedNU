import assert from 'node:assert/strict'
import test from 'node:test'
import {createServer} from 'vite'

test('local API serves the demo and applies a pin without reading the real CSV', async t=>{
  const server=await createServer({server:{port:0,hmr:false},logLevel:'error'})
  await server.listen()
  t.after(()=>server.close())
  const origin=server.resolvedUrls.local[0].slice(0,-1)
  const post=(body,site=origin)=>fetch(origin+'/api/planner',{
    method:'POST',headers:{'content-type':'application/json',origin:site},
    body:JSON.stringify({demo:true,...body})
  })
  assert.equal((await post({},'https://example.com')).status,403)
  const {catalog}=await (await post({})).json()
  assert.equal(catalog.CS221.length,2)
  const plan={entries:[{code:'CS221',pin:'B'}]}
  const full=await (await post({plan})).json()
  assert.equal(full.count,0)
  const allowed=await (await post({plan:{...plan,full:true}})).json()
  assert.deepEqual(allowed.results[0].picks,{CS221:'B'})
  await t.test('unannounced electives become complete without looking up placeholders',async()=>{
    const request={entries:[{code:'CS221',kind:'required'}],slots:{course:['CSEC002','CSEC003'],general:['CSGE001']}}
    const pending=await (await post({plan:request})).json()
    assert.equal(pending.full.count,0)
    assert.equal(pending.preliminary.results[0].metrics.units,3)
    request.entries.push({code:'GE103',kind:'course'},{code:'PE104',kind:'course'},{code:'GE107',kind:'general'})
    const data=await (await post({plan:request})).json()
    assert.equal(data.full.count,2)
    assert.equal(data.full.distinct,1)
    assert.equal(data.full.results[0].assignments.CSGE001,'GE107')
    assert.notEqual(data.full.results[0].assignments.CSEC002,data.full.results[1].assignments.CSEC002)
  })
})
