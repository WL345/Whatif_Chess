import { createEngine, type Line } from './engine'
// one background engine, fixed depth, so every move is judged the same way
let job: { fen: string; done: (l: Line[]) => void } | null = null
let eng: ReturnType<typeof createEngine> | null = null
let chain: Promise<unknown> = Promise.resolve()
export function probe(fen: string) {
  const p = chain.then(() => new Promise<Line[]>(done => {
    job = { fen, done }
    eng ??= createEngine((f, l) => { if (job?.fen === f && l.length && l.every(x => x.depth >= 15)) { const j = job; job = null; j.done(l) } }, () => {})
    eng.analyse(fen, 15)
  }))
  chain = p
  return p
}
