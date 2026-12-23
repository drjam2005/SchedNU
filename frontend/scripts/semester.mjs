import {readFile,stat,writeFile,mkdir} from 'node:fs/promises'
import {parseCSV} from '../src/catalog.ts'

const input=new URL('../../offerings.csv',import.meta.url)
const folder=new URL('../../private/',import.meta.url)
const label=process.argv[2]?.trim()||'Semester offerings'
const stamp=process.argv[3]
const updatedAt=(stamp?new Date(stamp):(await stat(input)).mtime).toISOString()
const catalog=parseCSV(await readFile(input,'utf8'))
for(const sections of Object.values(catalog)){
  for(const section of sections){
    for(const meeting of section.meetings)meeting.instructor=null
  }
}
await mkdir(folder,{recursive:true})
await writeFile(new URL('semester.json',folder),JSON.stringify({label,updatedAt,catalog}))
console.log('Staged private/semester.json for review ·',label,updatedAt,Object.keys(catalog).length,'subjects')
