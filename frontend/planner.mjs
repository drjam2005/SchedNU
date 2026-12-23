import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))

function attach(server) {
  server.middlewares.use('/api/planner', (req, res) => {
    const host = req.headers.host
    if (req.method !== 'POST' || !/^(127\.0\.0\.1|localhost):\d+$/.test(host)
        || req.headers.origin !== 'http://' + host || req.headers['content-type'] !== 'application/json') {
      res.writeHead(403).end()
      return
    }
    let input = ''
    req.setEncoding('utf8')
    req.on('data', chunk => {
      input += chunk
      if (input.length > 128000) req.destroy()
    })
    req.on('end', () => {
      const worker = spawn(process.env.SCHEDNU_PYTHON || 'python', ['-m', 'backend.planner'],
        {cwd:root, windowsHide:true, timeout:20000})
      res.setHeader('Content-Type','application/json')
      res.setHeader('Cache-Control','no-store')
      let output = ''
      worker.stdout.on('data', chunk => { output += chunk })
      worker.stdin.on('error', () => {})
      worker.stderr.resume()
      worker.on('error', () => res.end(JSON.stringify({error:'Cannot start Python. Check SCHEDNU_PYTHON.'})))
      worker.on('close', code => {
        if (!res.writableEnded) res.end(code === 0 ? output : JSON.stringify({error:'Local planner stopped. Try fewer subjects.'}))
      })
      res.on('close', () => { if (worker.exitCode === null) worker.kill() })
      worker.stdin.end(input)
    })
  })
}
export default { name:'local-planner', configureServer:attach, configurePreviewServer:attach }
