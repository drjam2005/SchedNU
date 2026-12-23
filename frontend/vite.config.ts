import {defineConfig} from 'vite'
import tailwindcss from '@tailwindcss/vite'
import {readFile,stat} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

const local={host:'127.0.0.1',cors:false as const}
export default defineConfig({
  base:'./',server:local,preview:local,
  plugins:[tailwindcss(),{
    name:'development-only-csv',
    configureServer(server){
      server.middlewares.use('/__local-offerings',async(req,res)=>{
        if(req.method!=='GET'||req.headers['x-schednu']!=='local'||
          !/^(127\.0\.0\.1|localhost):\d+$/.test(req.headers.host??'')){
          res.writeHead(403).end();return
        }
        try{
          const path=fileURLToPath(new URL('../offerings.csv',import.meta.url))
          const file=await readFile(path)
          res.writeHead(200,{'Cache-Control':'no-store','Content-Type':'text/csv','Last-Modified':(await stat(path)).mtime.toUTCString()})
          res.end(file)
        }catch{res.writeHead(404).end()}
      })
    }
  }]
})
