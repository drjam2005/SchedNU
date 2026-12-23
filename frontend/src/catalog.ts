import type {Catalog,Meeting} from './model'

const headers=['SUBJECT CODE','SUBJECT','UNITS','SECTION','DAY - TIME','ROOM','INSTRUCTOR','OPEN SLOTS']
const days:Record<string,string>={MON:'M',TUE:'T',WED:'W',THU:'R',FRI:'F',SAT:'S',SUN:'U',
  MW:'MW',TTH:'TR',FSA:'FS',SASU:'SU',THF:'RF',MT:'MT','M-TH':'MTWR','M-F':'MTWRF'}

function rows(text:string){
  const result:string[][]=[]
  let row:string[]=[],field='',quoted=false,closed=false
  const input=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  for(let i=0;i<=input.length;i++){
    const ch=input[i]??'\n'
    if(quoted){
      if(ch!=='"')field+=ch
      else if(input[i+1]==='"'){field+='"';i++}
      else{quoted=false;closed=true}
    }else if(ch===','||ch==='\n'){
      row.push(field.trim());field='';closed=false
      if(ch==='\n'){
        if(row.length>1||row[0])result.push(row)
        row=[]
      }
    }else if(closed)throw Error('Unexpected character after quoted field.')
    else if(ch==='"'&&!field)quoted=true
    else field+=ch
  }
  if(quoted)throw Error('Unclosed CSV field. Download the file again.')
  return result
}
function minutes(text:string){
  if(text==='12:00NN')return 720
  const m=/^(0?[1-9]|1[012]):([0-5]\d)(AM|PM)$/.exec(text)
  if(!m)throw Error('Invalid meeting time.')
  return (+m[1]%12+(m[3]==='PM'?12:0))*60+Number(m[2])
}
const nullable=(value:string)=>!value||value==='---'?null:value
function meetings(schedule:string,room:string,instructor:string):Meeting[]{
  const place={room:nullable(room),instructor:nullable(instructor)}
  if(schedule==='---')return [{day:null,start:null,end:null,...place}]
  const [token,...rest]=schedule.split(' ')
  if(!Object.hasOwn(days,token))throw Error('Unknown day code.')
  let start=null,end=null
  if(rest.join(' ')!=='-'){
    const times=rest.join(' ').split(' - ')
    if(times.length!==2)throw Error('Invalid time range.')
    start=minutes(times[0]);end=minutes(times[1])
    if(end<=start)throw Error('Invalid interval.')
  }
  return [...days[token]].map(day=>({day,start,end,...place}))
}

export function parseCSV(text:string){
  const [head,...body]=rows(text)
  if(!head||head.length!==headers.length||headers.some((s,i)=>s!==head[i]))throw Error('Choose a myAdNU offerings CSV with all eight columns.')
  if(!body.length)throw Error('No offerings found in this file.')
  const catalog:Catalog=Object.create(null)
  const seen=new Set<string>()
  for(const [i,row] of body.entries()){
    try{
      const [code,title,raw,section,schedule,room,teacher,count]=row
      if(row.length!==8||!code||!title||!section||!(/^\d+$/).test(count))throw Error('Invalid offering.')
      if(!/^(?:\d+(?:\.\d+)?|\[\d+(?:\.\d+)?\])$/.test(raw))throw Error('Invalid units.')
      const key=JSON.stringify(row)
      if(seen.has(key))throw Error('Duplicate row. Check the export.')
      seen.add(key)
      const units=Number(raw.replace(/[[\]]/g,'')),bracketed=raw.startsWith('['),slots=Number(count)
      if(!Number.isFinite(units)||!Number.isSafeInteger(slots))throw Error('Invalid units or slots.')
      const options=catalog[code]??=[]
      const item=options.find(s=>s.section===section)
      const group=meetings(schedule,room,teacher)
      if(!item)options.push({code,title,units,bracketed,slots,section,meetings:group})
      else{
        if(item.title!==title||item.units!==units||item.bracketed!==bracketed||item.slots!==slots)throw Error('Inconsistent section details.')
        item.meetings.push(...group)
      }
    }catch(e){throw Error('CSV row '+(i+2)+' · '+(e as Error).message)}
  }
  return catalog
}

export function age(iso:string,now=Date.now()){
  const minutes=Math.floor((now-Date.parse(iso))/60000)
  if(!Number.isFinite(minutes))return 'unknown'
  if(minutes<0)return 'on '+new Date(iso).toLocaleString()
  if(minutes===0)return 'just now'
  const [n,unit]=minutes>=1440?[Math.floor(minutes/1440),'day']:minutes>=60?[Math.floor(minutes/60),'hour']:[minutes,'minute']
  return n+' '+unit+(n===1?'':'s')+' ago'
}
