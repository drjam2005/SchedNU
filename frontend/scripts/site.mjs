import {readFile,readdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'

const source=process.argv.includes('--private-preview')?'../private/semester.json':'dataset/semester.json'
let snapshot=null
try{snapshot=JSON.parse(await readFile(source,'utf8'))}
catch(error){if(error.code!=='ENOENT'||source.startsWith('..'))throw error}
if(snapshot){
  const {catalog,label,updatedAt}=snapshot
  if(!label||!Number.isFinite(Date.parse(updatedAt))||!Object.keys(catalog).length)throw Error('Invalid semester metadata')
  // Only publish explicit schedule fields. Never copy the input CSV or personal fields.
  const publicCatalog=Object.create(null)
  for(const [code,sections] of Object.entries(catalog)){
    publicCatalog[code]=sections.map(({title,units,bracketed,slots,section,meetings})=>({
      code,title,units,bracketed,slots,section,meetings:meetings.map(({day,start,end,room,instructor})=>{
        if(instructor!=null)throw Error('Remove instructor information with prepare:semester')
        return {day,start,end,room,instructor:null}
      })
    }))
  }
  snapshot={catalog:publicCatalog,label,updatedAt}
}
await writeFile('dist/semester.json',JSON.stringify(snapshot))
const files=(await readdir('dist',{recursive:true,withFileTypes:true})).filter(e=>e.isFile()&&e.name!=='sw.js')
const assets=files.map(f=>join(f.parentPath,f.name).slice(5).replaceAll('\\','/')).sort()
const digest=createHash('sha256')
for(const asset of assets)digest.update(asset).update(await readFile(join('dist',asset)))
const template=await readFile('scripts/offline.js','utf8')
const version=digest.update(template).digest('hex').slice(0,16)
await writeFile('dist/sw.js',template.replace('/*FILES*/',JSON.stringify(assets)).replace('/*VERSION*/',version))
console.log(snapshot?'Preloaded '+snapshot.label+' · '+snapshot.updatedAt:'Demo and personal CSV import · no shared snapshot')
