import {readFile,readdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const html=await readFile('dist/index.html','utf8')
const sw=await readFile('dist/sw.js','utf8')
for(const [,path] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
  assert.ok(path.startsWith('./'),path)
  await readFile('dist/'+path)
}
const files=await readdir('dist',{recursive:true})
assert.ok(files.some(f=>f.includes('planner.worker-')))
for(const file of files){
  assert.ok(!/\.(csv|sqlite|db|env|py)$/i.test(file),file)
  if(file.endsWith('.js')&&file!=='sw.js'){
    const src=await readFile('dist/'+file,'utf8')
    assert.ok(!src.includes('/api/planner')&&!src.includes('__local-offerings'))
    assert.ok(sw.includes(file.replaceAll('\\','/')))
  }
}
const data=JSON.parse(await readFile('dist/semester.json','utf8'))
assert.ok(Number.isFinite(Date.parse(data.updatedAt)))
assert.ok(Object.keys(data.catalog).length)
const {parseCSV}=await import('../src/catalog.ts')
assert.equal(JSON.stringify(data.catalog),JSON.stringify(parseCSV(await readFile('../offerings.csv','utf8'))))
console.log('Static site checks passed')
