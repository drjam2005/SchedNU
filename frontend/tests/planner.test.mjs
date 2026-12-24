import assert from 'node:assert/strict'
import test from 'node:test'
import {createServer} from 'vite'

test('browser planner',async t=>{
  const server=await createServer({server:{middlewareMode:true,hmr:false},logLevel:'error'})
  t.after(()=>server.close())
  const {parseCSV,age}=await server.ssrLoadModule('/src/catalog.ts')
  const {solve,replacements}=await server.ssrLoadModule('/src/solver.ts')
  const {defaults,entry}=await server.ssrLoadModule('/src/model.ts')
  await t.test('adding a class keeps a compatible block and matches its time on other days',()=>{
    const section=(code,id,days,start)=>({code,section:id,slots:20,units:3,meetings:[...days].map(day=>({day,start,end:start+90}))})
    const classes={THEO:[section('THEO','RR1','MW',1080),section('THEO','N1','TR',1080)],
      SOC:[section('SOC','N2','TR',990),section('SOC','N3','MW',1080),section('SOC','N4','MW',540)]}
    const plan={...defaults,entries:[entry('THEO',0),entry('SOC',1)]}
    const hints={previous:{THEO:'N1'},manual:true}
    const best=(p,h=hints)=>solve(classes,p,3000,false,h).full.results[0].picks
    assert.deepEqual(best(plan),{THEO:'N1',SOC:'N3'})
    assert.equal(best(plan,{manual:true}).THEO,'N1')
    const pin=id=>({...plan,entries:[{...plan.entries[0],pin:id},plan.entries[1]]})
    assert.equal(best(pin('RR1')).THEO,'RR1')
    classes.SOC=[section('SOC','N5','TR',1080)]
    assert.equal(best(plan).THEO,'RR1')
  })
  const {loadSource}=await server.ssrLoadModule('/src/browser.ts')
  const {catalog}=await loadSource('demo')
  const header='SUBJECT CODE,SUBJECT,UNITS,SECTION,DAY - TIME,ROOM,INSTRUCTOR,OPEN SLOTS\r\n'
  const csv=header+'A,"Test, ""I""",3,Z,TTH 10:30AM - 12:00NN,Room,---,5\r\n'+
    'A,"Test, ""I""",3,Z,TUE 01:00PM - 03:00PM,Lab,---,5\r\nB,Other,[1.5],S,SASU -,---,---,0'
  await t.test('handles BOM, quoted cells, noon, repeated rows and unknown times',()=>{
    const data=parseCSV('\uFEFF'+csv)
    assert.equal(data.A[0].title,'Test, "I"')
    assert.equal(data.A[0].meetings[1].end,720)
    assert.equal(data.A[0].meetings[2].room,'Lab')
    assert.equal(data.B[0].meetings[1].start,null)
    assert.equal(data.B[0].units,1.5)
    assert.throws(()=>parseCSV(csv.replace('TTH','XYZ')))
    assert.throws(()=>parseCSV(csv+'\nB,Other,[1.5],S,SASU -,---,---,0'))
  })
  await t.test('age is based on snapshot time',()=>{
    const stamp='2026-01-01T00:00:00Z'
    for(const [minutes,label] of [[0,'just now'],[1,'1 minute ago'],[720,'12 hours ago'],[1440,'1 day ago']])
      assert.equal(age(stamp,Date.parse(stamp)+minutes*60000),label)
  })
  await t.test('pins and full filtering',()=>{
    const plan={...defaults,entries:[{...entry('CS221',0),pin:'B'}]}
    assert.equal(solve(catalog,plan).full.count,0)
    assert.equal(solve(catalog,{...plan,full:true}).full.results[0].picks.CS221,'B')
  })
  await t.test('preliminary and complete results, permutations and swaps',()=>{
    const plan={...defaults,entries:[entry('CS221',0)],slots:{course:['CSEC002','CSEC003'],general:['CSGE001']}}
    assert.equal(solve(catalog,plan).preliminary.results[0].metrics.units,3)
    plan.entries.push(entry('GE103',1,'course'),entry('PE104',2,'course'),entry('GE107',3,'general'))
    const result=solve(catalog,plan)
    assert.equal(result.full.count,2)
    assert.equal(result.full.distinct,1)
    assert.notEqual(result.full.results[0].assignments.CSEC002,result.full.results[1].assignments.CSEC002)
    plan.entries.push(entry('GE109',4,'course'))
    assert.equal(replacements(catalog,plan,'PE104',result.full.results[0].picks).options.GE109,'Fits now')
  })
  await t.test('60 minute boundary, flexible lunch, commitments and warnings',()=>{
    const plan={...defaults,entries:['A','B','C'].map((c,i)=>entry(c,i))}
    const classes=parseCSV(header+'A,One,3,X,MON 08:00AM - 09:00AM,R,---,5\nB,Two,3,X,MON 09:00AM - 10:00AM,R,---,5\nC,Three,3,X,MON 11:00AM - 12:00NN,R,---,5')
    const lunch={type:'Flexible',days:'M',start:600,end:660,name:'Lunch',duration:60}
    assert.equal(solve(classes,{...plan,rules:[lunch]}).full.results[0].metrics.idle,0)
    assert.equal(solve(classes,{...plan,rules:[{...lunch,type:'Commitment'}]}).full.count,1)
    classes.C[0].meetings[0].start=659
    assert.equal(solve(classes,plan).full.count,0)
    assert.equal(solve(classes,{...plan,partial:true}).preliminary.count,3)
    assert.ok(solve(classes,{...plan,experimental:true,gap:59}).full.results[0].warnings.length)
    assert.throws(()=>solve(classes,{...plan,gap:59}))
    assert.equal(solve(classes,plan,0).complete,false)
  })
})
