import { execSync } from 'node:child_process'

const ports = process.argv.slice(2).map(Number).filter(Boolean)
if (!ports.length) {
  console.error('Usage: node free-port.mjs <port> [port...]')
  process.exit(1)
}

function pidsOnPort(port) {
  try {
    const out = execSync('netstat -ano', { encoding: 'utf8' })
    const ids = new Set()
    const re = new RegExp(`:${port}\\s`)
    for (const line of out.split(/\r?\n/)) {
      if (!line.includes('LISTENING') || !re.test(line)) continue
      const parts = line.trim().split(/\s+/)
      const pid = parts[parts.length - 1]
      if (/^\d+$/.test(pid) && pid !== '0') ids.add(pid)
    }
    return [...ids]
  } catch {
    return []
  }
}

for (const port of ports) {
  const pids = pidsOnPort(port)
  if (!pids.length) continue
  for (const pid of pids) {
    try {
      execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' })
    } catch {
      console.warn(`Could not free port ${port} (PID ${pid}). Close that terminal and retry.`)
    }
  }
}
