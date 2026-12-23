import test from 'node:test'
import assert from 'node:assert/strict'
import rows from '../src/demo.json' with {type:'json'}
test('demo IDs and meeting data',()=>{
  assert.equal(new Set(rows.map(s=>s.id)).size,rows.length)
  for(const s of rows){
    assert.equal(s.status==='scheduled',s.meetings.length>0)
    for(const m of s.meetings){
      assert.match(m.days,/^[MTWRFSU]+$/)
      assert.ok(m.room && m.start>=0 && m.start<m.end && m.end<=1440)
    }
  }
  for(const status of ['TBA','async'])assert.ok(rows.some(s=>s.status===status))
  assert.ok(rows.some(s=>!s.slots))
  assert.ok(rows.some(s=>new Set(s.meetings.filter(m=>m.days.includes('M')).map(m=>m.room)).size>1))
})
test('sample week has no overlaps or third consecutive class',()=>{
  for(const day of 'MTWRFSU'){
    let end=-60,count=0
    for(const m of rows.filter(s=>s.selected).flatMap(s=>s.meetings).filter(m=>m.days.includes(day)).sort((a,b)=>a.start-b.start)){
      assert.ok(m.start>=end)
      count=m.start-end>=60?1:count+1
      assert.ok(count<=2)
      end=m.end
    }
  }
})
