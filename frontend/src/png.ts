import {codes,days,time,pools,type Plan,type Result,type Section} from './model'
import {lightColors,darkColors} from './palette'

export type Schedule={tutorial?:boolean,plan:Plan,result:Result,sections:Section[],number:number,missingTitles?:Record<string,string>}
export type Options={
  colorCodes?:boolean,tableHeading?:boolean,
  title:string,student:string,template:'Classic'|'Minimal'|'Wallpaper'|'Table',portrait:boolean,dark:boolean,
  titles:boolean,section:boolean,times:boolean,rooms:boolean,instructors:boolean,breaks:boolean,empty:boolean
}
export const initialOptions:Options={title:'Weekly schedule',student:'',template:'Classic',portrait:false,dark:false,
  titles:false,section:true,times:true,rooms:true,instructors:false,breaks:true,empty:false}

type Block={day:string,start:number,end:number,label:string,details:string[],color?:number}

const tableDays=['M','T','W','TH','F','SA','SU']
function tableTime(value:number){
  if(value===720)return '12:00NN'
  return time(value).replace(' ','').toUpperCase().padStart(7,'0')
}

export function tableRows({plan,sections,result,missingTitles}:Schedule,o:Options){
  const rows:{cells:string[],color?:number}[]=[]
  const periodLabel=(pattern:string,start:number,end:number)=>o.times?
    [...pattern].map(d=>tableDays[codes.indexOf(d)]).join('')+' '+tableTime(start)+' – '+tableTime(end):
    [...pattern].map(d=>days[codes.indexOf(d)]).join(', ')
  const add=(code:string,title:string,schedule:string,section='',room='',teacher='',color?:number)=>{
    rows.push({cells:[code,title,schedule,section,room,teacher],color})
  }
  for(const e of plan.entries){
    const s=sections.find(s=>s.code===e.code)
    if(!s){
      if(result.omitted.includes(e.code))add(e.code,missingTitles?.[e.code]??'','','','','',e.color)
      continue
    }
    const groups=new Map<string,{days:Set<string>,period:string,room:string,teacher:string}>()
    for(const m of s.meetings){
      const period=m.start===null||m.end===null?'TBA':tableTime(m.start)+' – '+tableTime(m.end)
      const room=m.room||'TBA',teacher=m.instructor||'TBA'
      const key=JSON.stringify([m.start,m.end,room,teacher,!!m.day])
      if(!groups.has(key))groups.set(key,{days:new Set(),period,room,teacher})
      if(m.day)groups.get(key)!.days.add(m.day)
    }
    if(!groups.size)add(s.code,s.title,'Asynchronous',s.section,'','',e.color)
    for(const group of groups.values()){
      const day=[...codes].map((d,i)=>group.days.has(d)?(o.times?tableDays[i]:days[i]):'').filter(Boolean).join(o.times?'':', ')
      const period=o.times||group.period==='TBA'?group.period:''
      add(s.code,s.title,(day+' '+period).trim(),s.section,group.room,group.teacher,e.color)
    }
  }
  for(const k of pools)for(const slot of plan.slots[k]){
    if(!result.assignments[slot])add(slot,'Pending','','')
  }
  for(const r of plan.rules){
    if(['Available','Flexible'].includes(r.type)||(!o.breaks&&r.type==='Fixed'))continue
    add(r.type,r.name,periodLabel(r.days,r.start,r.end))
  }
  if(o.breaks)for(const r of result.breaks)add('Break',r.name,periodLabel(r.day,r.start,r.end))
  return rows
}
export function scheduleContent({plan,result,sections,tutorial}:Schedule,o:Options){
  const blocks:Block[]=[]
  const notes:string[]=[]
  const warnings:string[]=tutorial?['Sample Schedule — Tutorial']:[]
  const missing=[...result.omitted,...pools.flatMap(k=>plan.slots[k].filter(code=>!result.assignments[code]))]
  if(result.preliminary||missing.length)warnings.push('PRELIMINARY SCHEDULE · Missing '+missing.join(', '))
  for(const s of sections){
    const label=(o.titles?s.title:s.code)+(o.section?' · '+s.section:'')
    const color=plan.entries.find(e=>e.code===s.code)?.color??0
    if(!s.meetings.length)notes.push('Asynchronous · '+label)
    if(!s.slots)warnings.push('Full section · '+label)
    for(const m of s.meetings){
      const location=[o.rooms&&(m.room||'Room TBA'),o.instructors&&(m.instructor||'Instructor TBA')].filter(Boolean) as string[]
      if(!m.day||m.start===null||m.end===null){
        warnings.push(['Unverified time',label,m.day&&days[codes.indexOf(m.day)],...location].filter(Boolean).join(' · '))
        continue
      }
      const details=o.times?[time(m.start)+' – '+time(m.end),...location]:location
      blocks.push({day:m.day,start:m.start,end:m.end,label,details,color})
    }
  }
  for(const rule of plan.rules){
    if(rule.type==='Available'||rule.type==='Flexible'||(!o.breaks&&rule.type==='Fixed'))continue
    for(const day of rule.days)blocks.push({day,start:rule.start,end:rule.end,label:rule.name,details:[]})
  }
  if(o.breaks)for(const b of result.breaks)blocks.push({...b,label:b.name,details:[]})
  const visible=[...codes].filter(day=>o.empty||blocks.some(b=>b.day===day))
  return {blocks,visible,notes,warnings,danger:result.warnings.length?['NOT ENROLLABLE · 60-minute class rule',...result.warnings]:[]}
}

export function drawSchedule(canvas:HTMLCanvasElement,schedule:Schedule,o:Options){
  const ctx=canvas.getContext('2d')
  if(!ctx)throw Error('This browser cannot draw PNG images.')
  const {blocks,visible,notes,warnings,danger}=scheduleContent(schedule,o)
  const wallpaper=o.template==='Wallpaper'
  const portrait=wallpaper||o.portrait
  const width=portrait?1080:1600
  const margin=portrait?36:52
  const inner=width-2*margin
  const table=o.template==='Table'
  const mono=table&&o.colorCodes===false
  const bg=table?'#ffffff':o.dark?'#10141d':'#e4e9f0',panel=o.dark?'#191f2c':'#f1f4f8'
  const ink=table?'#101010':o.dark?'#f1f5ff':'#142342',muted=table?'#333333':o.dark?'#b6c4d9':'#53647d'
  const line=o.dark?'#38445a':'#cfd8e3',palette=o.dark?darkColors:lightColors
  const first=Math.floor(Math.min(480,...blocks.map(b=>b.start))/60)
  const last=Math.ceil(Math.max(1020,...blocks.map(b=>b.end))/60)
  const font=(size:number,weight=500)=>weight+' '+size+'px "Inter Variable",Arial,sans-serif'
  function wrap(value:string,max:number,size:number,weight=500){
    ctx!.font=font(size,weight)
    const rows:string[]=[]
    let text=''
    for(const word of value.trim().split(/\s+/)){
      if(text&&ctx!.measureText(text+' '+word).width>max){rows.push(text);text=''}
      if(text)text+=' '
      for(const char of word){
        if(text&&ctx!.measureText(text+char).width>max){rows.push(text);text=''}
        text+=char
      }
    }
    if(text)rows.push(text)
    return rows
  }
  const banners=[{messages:danger,fill:mono?'#000000':'#a70e28',text:'#ffffff'},{messages:warnings,fill:mono?'#eaeaea':'#ffedbc',text:mono?'#101010':'#533200'}]
    .filter(b=>b.messages.length).map(b=>({...b,rows:b.messages.flatMap(s=>wrap(s,inner-36,21,700))}))
  const title=wrap(o.title.trim()||'Weekly schedule',inner,44,780)
  const subtitle=wrap([o.student.trim(),'Schedule #'+schedule.number,schedule.sections.length+' subjects',schedule.result.metrics.units+' units'].filter(Boolean).join('   ·   '),inner,21)
  const heading=!table||o.tableHeading!==false
  const top=(wallpaper?330:margin)+(heading?title.length*54+subtitle.length*30+28:0)
  const gridY=top+banners.reduce((n,b)=>n+b.rows.length*30+36,0)+58
  const col=(inner-90)/Math.max(visible.length,1)
  const base=wallpaper?2220:portrait?1440:1060
  const hour=Math.max(87,(base-gridY-margin-(wallpaper?140:0))/(last-first))
  const bottom=visible.length?gridY+hour*(last-first):gridY-42
  const detailSize=col<175?16:18
  const items=(table?[]:blocks).map(b=>{
    const h=(b.end-b.start)/60*hour-8
    const label=wrap(b.label,col-32,detailSize+2,750)
    const details=b.details.flatMap(d=>wrap(d,col-32,detailSize))
    const capacity=Math.max(0,Math.floor((h-10)/(detailSize+5)))
    const rows=[...label,...details]
    if(rows.length>capacity){
      notes.push([days[codes.indexOf(b.day)],b.label,...b.details].join(' · '))
      rows.splice(capacity)
      if(rows.length)rows[rows.length-1]=rows[rows.length-1].slice(0,-1)+'…'
    }
    return {b,h,rows,bold:label.length}
  })
  const footer=notes.flatMap(s=>wrap(s,inner,19))
  const headings=['Subject Code','Subject',o.times?'Schedule':'Days','Section','Room','Instructor']
  const enabled=[true,o.titles,true,o.section,o.rooms,o.instructors]
  const weights=[13,31,21,10,13,12].map((v,i)=>enabled[i]?v:0)
  const total=weights.reduce((a,b)=>a+b,0)
  const widths=weights.map(v=>inner*v/total)
  const size=portrait?15:18
  const lineHeight=size+6
  const tableBody=table?[{cells:headings,color:undefined},...tableRows(schedule,o)].map(({cells,color},i)=>{
    const lines=cells.map((s,j)=>enabled[j]?wrap(s,widths[j]-20,size,!i||!j?720:500):[])
    return {lines,color,height:Math.max(1,...lines.map(a=>a.length))*lineHeight+14}
  }):[]
  const height=Math.ceil(table?gridY-58+tableBody.reduce((n,r)=>n+r.height,0)+margin:
    Math.max(base,bottom+margin+footer.length*27+(footer.length?24:0)))
  if(height>8000)throw Error('This schedule is too tall. Try hiding extra details.')
  const scale=Math.min(2,Math.sqrt(15_000_000/(width*height)))
  canvas.width=Math.ceil(width*scale)
  canvas.height=Math.ceil(height*scale)
  ctx.scale(scale,scale)
  ctx.textBaseline='top'
  function box(x:number,y:number,w:number,h:number,fill:string,radius=0){
    ctx!.fillStyle=fill
    if(!radius){ctx!.fillRect(x,y,w,h);return}
    ctx!.beginPath();ctx!.roundRect(x,y,w,h,radius);ctx!.fill()
  }
  function text(s:string,x:number,y:number,size:number,color=ink,weight=500){
    ctx!.fillStyle=color;ctx!.font=font(size,weight);ctx!.fillText(s,x,y)
  }
  box(0,0,width+1,height+1,bg)
  let y=wallpaper?330:margin
  if(heading){
    for(const s of title){text(s,margin,y,44,ink,780);y+=54}
    for(const s of subtitle){text(s,margin,y+4,21,muted);y+=30}
  }
  y=top
  for(const b of banners){
    box(margin,y,inner,b.rows.length*30+24,b.fill,14)
    b.rows.forEach((s,i)=>text(s,margin+18,y+13+i*30,21,b.text,700))
    y+=b.rows.length*30+36
  }
  if(table){
    const border='#161616'
    for(const [i,row] of tableBody.entries()){
      let x=margin
      row.lines.forEach((lines,j)=>{
        if(!enabled[j])return
        const accent=!mono&&j===0&&row.color!==undefined?lightColors[row.color]:undefined
        box(x,y,widths[j],row.height,border)
        box(x+1,y+1,widths[j]-2,row.height-2,accent?.[0]??'#ffffff')
        lines.forEach((str,k)=>{
          ctx.font=font(size,720)
          const left=i?10:(widths[j]-ctx.measureText(str).width)/2
          text(str,x+left,y+(row.height-lines.length*lineHeight)/2+3+k*lineHeight,size,accent?.[1]??ink,!i||!j?720:500)
        })
        x+=widths[j]
      })
      y+=row.height
    }
    return
  }
  if(visible.length){
    box(margin,gridY-58,inner,bottom-gridY+58,panel,18)
    visible.forEach((day,j)=>{
      const x=margin+90+j*col
      text(days[codes.indexOf(day)],x+14,gridY-39,22,ink,720)
      if(o.template==='Classic')box(x,gridY,1,bottom-gridY,line)
    })
    for(let h=first;h<last;h++){
      y=gridY+(h-first)*hour
      text(time(h*60).replace(':00',''),margin+12,y+9,17,muted)
      if(o.template!=='Minimal')box(margin+90,y,inner-90,1,line)
    }
    for(const {b,h,rows,bold} of items){
      const x=margin+94+visible.indexOf(b.day)*col
      y=gridY+(b.start/60-first)*hour+4
      const [fill,fg]=b.color===undefined?[bg,ink]:palette[b.color]
      box(x,y,col-8,Math.max(4,h),fill,11)
      rows.forEach((s,i)=>text(s,x+11,y+7+i*(detailSize+5),i<bold?detailSize+2:detailSize,fg,i<bold?750:500))
    }
  }
  footer.forEach((s,i)=>text(s,margin,bottom+20+27*i,19,ink))
}
