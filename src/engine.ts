export type Line = { score: number; mate?: number; depth: number; pv: string[] }
export function createEngine(onLines: (fen: string, l: Line[]) => void, onError: () => void) {
  const w = new Worker(`${import.meta.env.BASE_URL}engine/stockfish.js`)
  type Job = { fen: string; depth: number }
  let cur: Job | null = null, next: Job | null = null, busy = false, lines: Line[] = []
  const start = () => {
    if (!next) return
    cur = next; next = null; busy = true; lines = []
    w.postMessage(`position fen ${cur.fen}`); w.postMessage(`go depth ${cur.depth}`)
  }
  w.onerror = onError
  w.onmessage = e => {
    const s = String(e.data)
    if (s.startsWith('bestmove')) { busy = false; start(); return }
    const m = s.match(/ depth (\d+).* multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/)
    if (!m || !cur || next || /bound/.test(s)) return
    const v = +m[4] * (cur.fen.split(' ')[1] === 'w' ? 1 : -1) // White's view
    const mate = m[3] === 'mate' ? v : undefined
    lines[+m[2] - 1] = { depth: +m[1], mate, score: mate === undefined ? v : Math.sign(v) * (10000 - Math.abs(v)), pv: m[5].split(' ') }
    onLines(cur.fen, [...lines])
  }
  w.postMessage('uci'); w.postMessage('setoption name MultiPV value 3')
  return {
    analyse(fen: string, depth: number) { next = { fen, depth }; if (busy) w.postMessage('stop'); else start() },
    stop() { next = null; w.postMessage('stop') },
    quit() { w.terminate() },
  }
}
export const show = (l: Line) => l.mate !== undefined ? `#${l.mate}` : (l.score >= 0 ? '+' : '') + (l.score / 100).toFixed(2)
