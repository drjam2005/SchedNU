import {useEffect,useRef,useState} from 'react'
import {drawSchedule,initialOptions,type Options,type Schedule} from './png'
import {Icon,Tool} from './Icons'

const toggles=[
  ['dark','Dark background'],['titles','Full subject names'],['section','Sections'],
  ['times','Meeting times'],['rooms','Rooms'],['instructors','Instructors'],
  ['breaks','Breaks'],['empty','Include empty days']
] as const

export function ExportDialog({dark,title,close,...schedule}:Schedule&{dark:boolean,title:string,close:()=>void}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const [calendar,set]=useState<Options>({...initialOptions,dark,title})
  const [columns,setColumns]=useState({titles:true,section:true,times:true,rooms:true,instructors:true,breaks:false,colorCodes:true,tableHeading:false})
  const table=calendar.template==='Table'
  const options=table?{...calendar,...columns}:calendar
  const [error,report]=useState('')
  const [size,dimensions]=useState('')
  const [saving,save]=useState(false)
  const update=(patch:Partial<Options>)=>{dimensions('');set({...calendar,...patch})}
  const {plan,result,sections,number,missingTitles,tutorial}=schedule
  useEffect(()=>{
    let canceled=false
    async function paint(){
      try{
        await document.fonts?.ready
        if(canceled||!canvas.current)return
        const image=canvas.current
        drawSchedule(image,{tutorial,plan,result,sections,number,missingTitles},options)
        dimensions(image.width+' × '+image.height+' px')
        report('')
      }catch(e){report(String(e));dimensions('')}
    }
    void paint()
    return ()=>{canceled=true}
  },[calendar,columns,plan,result,sections,number,missingTitles,tutorial])
  function download(){
    if(!canvas.current||!size)return
    save(true)
    canvas.current.toBlob(blob=>{
      save(false)
      if(!blob){report('Could not create the image. Try fewer details.');return}
      const url=URL.createObjectURL(blob)
      const link=document.createElement('a')
      link.href=url
      const base=options.title.trim().replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,65)||'Schedule'
      link.download=base+'-'+number+(result.preliminary?'-preliminary':'')+(result.warnings.length?'-not-enrollable':'')+'.png'
      document.body.append(link)
      link.click();link.remove()
      setTimeout(()=>URL.revokeObjectURL(url),30000)
    },'image/png')
  }
  const body=<>
    <div className="toolbar"><h2>Export schedule #{number}</h2><Tool name="close" label="Close export" onClick={close}/></div>
    <div className="exportGrid">
      <div className="pngPreview"><canvas ref={canvas} aria-label="Schedule image preview"/><p>{size}</p></div>
      <div className="stack">
        {(!table||columns.tableHeading)&&<>
          <label>Title<input maxLength={64} value={options.title} onChange={e=>update({title:e.target.value})}/></label>
          <label>Student name (optional)<input maxLength={60} value={options.student} onChange={e=>update({student:e.target.value})}/></label>
        </>}
        <div className="pair">
          <label>Template<select value={options.template} onChange={e=>update({template:e.target.value as Options['template']})}>
            <option>Classic</option><option>Table</option><option>Minimal</option><option>Wallpaper</option>
          </select></label>
          <label>Orientation<select disabled={options.template==='Wallpaper'} value={options.template==='Wallpaper'||options.portrait?'Portrait':'Landscape'} onChange={e=>update({portrait:e.target.value==='Portrait'})}>
            <option>Landscape</option><option>Portrait</option>
          </select></label>
        </div>
        {table&&<>
          <label><input type="checkbox" checked={columns.colorCodes} onChange={()=>{dimensions('');setColumns({...columns,colorCodes:!columns.colorCodes})}}/> Color subject codes</label>
          <label><input type="checkbox" checked={columns.tableHeading} onChange={()=>{dimensions('');setColumns({...columns,tableHeading:!columns.tableHeading})}}/> Include title and schedule details</label>
        </>}
        <div className="exportFields">{toggles.map(([key,label])=>table&&(key==='empty'||key==='dark')?null:<label key={key}><input type="checkbox" checked={options[key]} onChange={()=>{
          if(table&&key in columns){dimensions('');setColumns({...columns,[key]:!options[key]})}
          else update({[key]:!options[key]})
        }}/> {label}</label>)}</div>
        {(result.preliminary||result.warnings.length>0)&&<p className="alert">The image includes all enrollment and preliminary warnings.</p>}
        {error&&<p className="alert" role="alert">{error}</p>}
        <button className="primary" disabled={!size||saving} onClick={download}><Icon name="download"/> {saving?'Creating image…':'Download PNG'}</button>
      </div>
    </div>
  </>
  return schedule.tutorial?<div className="exportDialog">{body}</div>:<dialog className="exportDialog" aria-label="Export schedule as PNG" ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={close}>{body}</dialog>
}
