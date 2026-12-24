import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'

test('guided practice: real selection, offline fallback and marked PNGs',async t=>{
  const server=await createServer({server:{middlewareMode:true,hmr:false},logLevel:'error'})
  t.after(()=>server.close())
  const {prepare,practicePlan,matches,slots}=await server.ssrLoadModule('/src/practice.ts')
  const {entry,electiveSlots,defaults,pinError}=await server.ssrLoadModule('/src/model.ts')
  const {initialOptions,scheduleContent}=await server.ssrLoadModule('/src/png.ts')
  const {lessons,tracks,script}=await server.ssrLoadModule('/src/lessons.ts')
  const {programCatalog,planCatalog,programs}=await server.ssrLoadModule('/src/Programs.tsx')
  assert.equal(Object.keys(programs).length,32)
  const source={A:[{section:'PYN12'},{section:'N2Am'},{section:' zc12'}],B:[{section:'ZT11'}]}
  const filtered=programCatalog(source,'ZC')
  assert.deepEqual(filtered.A.map(s=>s.section),['N2Am',' zc12'])
  assert.ok(!filtered.B)
  assert.equal(programCatalog(source,''),source)
  for(const kind of ['course','general']){
    const eligible=planCatalog(source,filtered,[entry('B',0,kind)])
    assert.equal(eligible.B,source.B)
    assert.equal(eligible.A,filtered.A)
  }
  assert.equal(Object.keys(lessons).length,11)
  for(const key of Object.keys(lessons))for(const step of tracks[key])assert.ok(script[step])
  const old={...defaults,slots:{course:['CSEC002'],general:['CSGE001']}}
  const expanded=electiveSlots(old,'course',3)
  assert.deepEqual(expanded.course,['CSEC002','Course elective 1','Course elective 2'])
  assert.deepEqual(expanded.general,old.slots.general)
  const reduced=electiveSlots({...old,slots:expanded},'course',1)
  assert.deepEqual(reduced,old.slots)
  const pinned={...old,entries:['A','B'].map((code,i)=>({...entry(code,i,'course'),must:true}))}
  assert.equal(pinError({...pinned,slots:reduced}),'course')
  assert.equal(pinError({...pinned,slots:electiveSlots(pinned,'course',0)}),undefined)
  for(const bad of [-1,1.5,40])assert.throws(()=>electiveSlots(old,'course',bad))
  const fallback=prepare({})
  assert.ok(fallback.fictional)
  const before=JSON.stringify(fallback)
  const sample=prepare(fallback.catalog)
  assert.equal(sample.fictional,false)
  for(const item of [sample,fallback]){
    const plan=practicePlan(item,true)
    assert.equal(matches(item,plan).full.count,2)
    assert.equal(matches(item,{...plan,rules:[]}).full.count,3)
    plan.slots=slots
    assert.ok(matches(item,plan).preliminary.count)
    item.keys.slice(5).forEach((c,i)=>plan.entries.push(entry(c,i+5,i<5?'course':'general')))
    for(const preset of ['Early Bird','Night Owl','Compact','Fewer Campus Days','Balanced']){
      const page=matches(item,{...plan,preset}).full
      assert.ok(page.results.length>=2)
      const result=page.results[0]
      assert.equal(new Set(Object.values(result.assignments)).size,3)
      assert.equal(result.warnings.length,0)
      const schedule={plan,result,sections:[],number:1}
      const image=scheduleContent({...schedule,tutorial:true},initialOptions)
      assert.match(image.warnings.join(' '),/Sample Schedule/)
      assert.deepEqual(scheduleContent(schedule,initialOptions).warnings,[])
    }
  }
  assert.equal(JSON.stringify(fallback),before)
})
