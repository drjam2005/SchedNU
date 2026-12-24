import test from 'node:test'
import assert from 'node:assert/strict'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'

test('optional visit count only sends the static path and handles private counters',async t=>{
  const server=await createServer({server:{middlewareMode:true,hmr:false},logLevel:'error'})
  t.after(()=>server.close())
  const {recordVisit}=await server.ssrLoadModule('/src/visits.ts')
  const calls=[]
  const send=async(url,options)=>{
    calls.push([url,options])
    return {ok:true,json:async()=>({count:'1,234'})}
  }
  await recordVisit('',send)
  await recordVisit('bad/path',send)
  assert.equal(calls.length,0)
  assert.equal(await recordVisit('example',send),'1,234')
  assert.deepEqual(calls.map(c=>c[0]),['https://example.goatcounter.com/count?p=%2F','https://example.goatcounter.com/counter/%2F.json'])
  assert.ok(calls.every(([,o])=>o.credentials==='omit'&&o.referrerPolicy==='no-referrer'))
  assert.equal(await recordVisit('example',async()=>({ok:false})),undefined)
  assert.equal(await recordVisit('example',async()=>{throw Error('Offline')}),undefined)
})

test('results mount just one timetable and leave alternative rows compact',async t=>{
  const server=await createServer({server:{middlewareMode:true,hmr:false},logLevel:'error'})
  t.after(()=>server.close())
  const {Results}=await server.ssrLoadModule('/src/Results.tsx')
  const {entry,defaults}=await server.ssrLoadModule('/src/model.ts')
  const plan={...defaults,entries:[entry('X',0)]}
  const catalog={X:['A','B','C'].map((section,i)=>({section,meetings:[{day:'M',start:480+120*i,end:540+120*i}]}))}
  catalog.X[0].meetings.push({day:'R',start:990,end:1080},{day:null,start:null,end:null})
  const results=catalog.X.map(s=>({picks:{X:s.section},metrics:{days:1,units:3,idle:0},warnings:[]}))
  const data={full:{results,count:3,distinct:3},preliminary:{results:[],count:0,distinct:0},complete:true}
  for(const idx of [0,1]){
    const html=renderToStaticMarkup(createElement(Results,{catalog,plan,data,idx,prelim:false}))
    assert.equal(html.match(/class="mini"/g)?.length,1)
    assert.equal(html.match(/class="miniDay"/g)?.length,5)
    assert.ok(html.includes('<strong>#'+(idx+1)+'</strong>'))
    assert.ok(html.includes('Best match'))
    assert.ok(html.includes(idx===0?'8:00 am':'10:00 am'))
    assert.ok(html.includes(idx===0?'6:00 pm':'11:00 am'))
    assert.equal(html.includes('Provisional'),idx===0)
    assert.ok(!html.split('class="ranklist"')[1].includes('miniDay'))
  }
})

test('PNG keeps status warnings, all meeting days and TBA information across templates',async t=>{
  const server=await createServer({server:{middlewareMode:true,hmr:false},logLevel:'error'})
  t.after(()=>server.close())
  const {drawSchedule,initialOptions,scheduleContent,tableRows}=await server.ssrLoadModule('/src/png.ts')
  const {entry,defaults}=await server.ssrLoadModule('/src/model.ts')
  const plan={...defaults,entries:[entry('X',0)],slots:{course:['CSEC001'],general:[]},
    rules:[{days:'M',type:'Fixed',start:720,end:780,name:'Lunch'}]}
  const result={preliminary:true,omitted:[],assignments:{},metrics:{units:3},warnings:['Mon · A, B, C · 30 minutes'],breaks:[]}
  const sections=[{code:'X',title:'Example',section:'B',slots:8,meetings:[
    {day:'T',start:810,end:900,room:'Room A',instructor:'Teacher'},
    {day:'R',start:990,end:1080,room:'Room B',instructor:'Teacher'},
    {day:null,start:null,end:null}
  ]}]
  const schedule={plan,result,sections,number:3}
  const opts={...initialOptions,breaks:false,rooms:false,section:false,times:false}
  const {blocks,visible}=scheduleContent(schedule,opts)
  assert.deepEqual([...visible],['T','R'])
  assert.equal(blocks.length,2)
  assert.equal(scheduleContent(schedule,initialOptions).blocks.length,3)
  const meeting=sections[0].meetings[0]
  const grid=tableRows({...schedule,sections:[{...sections[0],meetings:[meeting,{...meeting,day:'R'},
    {...meeting,day:'W',room:'Room B'}]}]},initialOptions)
  assert.deepEqual(grid[0].cells,['X','Example','TTH 01:30PM – 03:00PM','B','Room A','Teacher'])
  assert.equal(grid[1].cells[4],'Room B')
  assert.equal(grid[2].cells[0],'CSEC001')
  for(const template of ['Classic','Minimal','Wallpaper','Table']){
    const lines=[]
    const canvas={getContext:()=>({
      measureText:s=>({width:s.length*10}),fillText:(s,x,y)=>lines.push({s,x,y}),
      scale(){},fillRect(){},beginPath(){},roundRect(){},fill(){}
    })}
    drawSchedule(canvas,schedule,{...opts,template,tableHeading:false,colorCodes:false})
    const output=lines.map(row=>row.s).join(' ')
    for(const s of ['PRELIMINARY','CSEC001','NOT ENROLLABLE','30 minutes','Unverified time','Tue','Thu'])assert.ok(output.includes(s),s)
    assert.doesNotMatch(output,/Teacher|Room A|Room B|Lunch/)
    assert.equal(canvas.height>canvas.width,template==='Wallpaper')
    assert.ok(lines.every(({x,y})=>x>=0&&x<canvas.width/2&&y>=0&&y<canvas.height/2))
  }
})
