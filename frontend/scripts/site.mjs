import {readFile,readdir,writeFile,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'

import {parseCSV} from '../src/catalog.ts'

const source='../offerings.csv'
const catalog=parseCSV(await readFile(source,'utf8'))
if(!Object.keys(catalog).length)throw Error('Empty offerings CSV')
const updatedAt=new Date(process.env.OFFERINGS_UPDATED_AT || (await stat(source)).mtime).toISOString()
const snapshot={catalog,label:'Semester offerings',updatedAt}
await writeFile('dist/semester.json',JSON.stringify(snapshot))
const files=(await readdir('dist',{recursive:true,withFileTypes:true})).filter(e=>e.isFile()&&e.name!=='sw.js')
const assets=files.map(f=>join(f.parentPath,f.name).slice(5).replaceAll('\\','/')).sort()
const digest=createHash('sha256')
for(const asset of assets)digest.update(asset).update(await readFile(join('dist',asset)))
const template=await readFile('scripts/offline.js','utf8')
const version=digest.update(template).digest('hex').slice(0,16)
await writeFile('dist/sw.js',template.replace('/*FILES*/',JSON.stringify(assets)).replace('/*VERSION*/',version))
console.log('Preloaded',Object.keys(catalog).length,'subjects ·',updatedAt)
