import { useEffect, useState } from 'react'
import { Chess, type Square, type PieceSymbol, type Color } from 'chess.js'
import { Board } from './Board'
import { words } from './explain'

export function Preview({ fen, pv, flip }: { fen: string; pv: string[]; flip: boolean }) {
  const line = words(fen, pv.slice(0, 8))
  const [step, setStep] = useState(0), [hover, setHover] = useState(0), [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (!playing) return
    const t = setTimeout(() => step < line.length ? setStep(step + 1) : setPlaying(false), 800)
    return () => clearTimeout(t)
  }, [playing, step])
  const shown = hover || step, m = line[shown - 1]
  return <div className="preview">
    <div className="mini"><Board fen={m?.fen ?? fen} last={m ? [m.from, m.to] : []} flip={flip} off={false} onMove={() => {}} />
      <button onClick={() => { setStep(0); setPlaying(true) }}>Play line</button> <button onClick={() => { setPlaying(false); setStep(0) }}>Reset</button></div>
    <ol>{line.map((l, i) => <li key={i}><button className={shown === i + 1 ? 'now' : ''} onMouseEnter={() => setHover(i + 1)} onMouseLeave={() => setHover(0)} onClick={() => { setPlaying(false); setStep(i + 1) }}>{l.text}</button></li>)}</ol>
  </div>
}

export const EMPTY = '8/8/8/8/8/8/8/8 w - - 0 1'
const load = (fen: string) => new Chess(fen, { skipValidation: true })
export function place(fen: string, sq: string, brush: string) {
  const c = load(fen), turn = fen.split(' ')[1]
  if (brush !== 'x' && brush[1] === 'k') c.board().flat().forEach(p => { if (p?.type === 'k' && p.color === brush[0]) c.remove(p.square) })
  c.remove(sq as Square)
  if (brush !== 'x') c.put({ color: brush[0] as Color, type: brush[1] as PieceSymbol }, sq as Square)
  const p = c.fen().split(' '); p[1] = turn
  return p.join(' ')
}
// returns a playable FEN, or throws if the position is impossible
export function finish(fen: string) {
  const c = load(fen), p = fen.split(' ')
  const has = (s: Square, code: string) => { const x = c.get(s); return !!x && x.color + x.type === code }
  const rights = ([['K', 'w', 'e1', 'h1'], ['Q', 'w', 'e1', 'a1'], ['k', 'b', 'e8', 'h8'], ['q', 'b', 'e8', 'a8']] as const)
    .filter(([, col, k, r]) => has(k, col + 'k') && has(r, col + 'r')).map(x => x[0]).join('')
  const out = `${p[0]} ${p[1]} ${rights || '-'} - 0 1`
  const game = new Chess(out), other = game.turn() === 'w' ? 'b' : 'w'
  const king = game.board().flat().find(x => x?.type === 'k' && x.color === other)!
  if (game.attackers(king.square, game.turn()).length) throw new Error('check')
  return out
}
const kinds = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' }
export function Palette({ brush, pick }: { brush: string; pick: (b: string) => void }) {
  return <div className="pal cg-wrap">{['w', 'b'].flatMap(c => Object.entries(kinds).map(([k, n]) =>
    <button key={c + k} aria-label={`${c} ${n}`} className={brush === c + k ? 'now' : ''} onClick={() => pick(c + k)}><piece className={`${n} ${c === 'w' ? 'white' : 'black'}`} /></button>))}
    <button className={brush === 'x' ? 'now' : ''} onClick={() => pick('x')}>Erase</button></div>
}
