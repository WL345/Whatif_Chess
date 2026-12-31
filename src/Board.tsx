declare module "react" { namespace JSX { interface IntrinsicElements { piece: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> } } }
import { useMemo, useRef, useState, type PointerEvent } from 'react'
import { Chess, type Square } from 'chess.js'
import 'chessground/assets/chessground.cburnett.css'

const kinds = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
export const xy = (s: string, flip: boolean) => {
  const x = s.charCodeAt(0) - 97, y = 8 - +s[1]
  return flip ? [7 - x, 7 - y] : [x, y]
}
type Piece = { id: number; code: string; sq: string }
let nextId = 0
// keep each piece's identity between positions so CSS can slide it
function track(old: Piece[], c: Chess) {
  const now = c.board().flat().flatMap(p => p ? [{ code: `${kinds[p.type]} ${p.color === 'w' ? 'white' : 'black'}`, sq: p.square as string }] : [])
  const free = new Set(old)
  const stay = now.map(n => { const o = [...free].find(o => o.sq === n.sq && o.code === n.code); if (o) free.delete(o); return o })
  const dist = (a: string, b: string) => Math.hypot(a.charCodeAt(0) - b.charCodeAt(0), +a[1] - +b[1])
  return now.map((n, i) => {
    if (stay[i]) return stay[i]!
    const o = [...free].filter(o => o.code === n.code).sort((a, b) => dist(a.sq, n.sq) - dist(b.sq, n.sq))[0]
    if (o) free.delete(o)
    return { ...n, id: o ? o.id : nextId++ }
  })
}

type Props = { fen: string; last: string[]; flip: boolean; arrow?: string; off: boolean; onMove: (from: string, to: string) => void; badge?: string[]; onSquare?: (s: string) => void }
export function Board({ fen, last, flip, arrow, off, onMove, badge, onSquare }: Props) {
  const chess = useMemo(() => new Chess(fen, { skipValidation: true }), [fen])
  const prev = useRef<Piece[]>([])
  const pieces = useMemo(() => (prev.current = track(prev.current, chess)), [chess])
  const [sel, setSel] = useState({ sq: '', fen: '' })
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null)
  const from = sel.fen === fen ? sel.sq : ''
  const targets: string[] = from ? chess.moves({ square: from as Square, verbose: true }).map(m => m.to) : []
  const at = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width * 8, y = (e.clientY - r.top) / r.height * 8
    const f = Math.floor(flip ? 8 - x : x), k = Math.floor(flip ? 8 - y : y)
    return { x, y, sq: x >= 0 && x < 8 && y >= 0 && y < 8 ? 'abcdefgh'[f] + (8 - k) : '' }
  }
  const press = (sq: string) => {
    if (onSquare) { if (sq) onSquare(sq); return false }
    if (targets.includes(sq)) { onMove(from, sq); return false }
    const own = chess.get(sq as Square)?.color === chess.turn()
    setSel({ sq: own ? sq : '', fen })
    return own
  }
  const squares = [...'87654321'].flatMap(r => [...'abcdefgh'].map(f => f + r))
  if (flip) squares.reverse()
  const pos = (s: string) => { const [x, y] = xy(s, flip); return `translate(${x * 100}%, ${y * 100}%)` }
  const mid = (s: string) => xy(s, flip).map(v => v + 0.5)

  return <div className={`board cg-wrap ${off ? 'off' : ''}`}
    onPointerDown={e => { const p = at(e); if (e.button === 0 && press(p.sq)) { e.currentTarget.setPointerCapture(e.pointerId); setDrag(p) } }}
    onPointerMove={e => drag && setDrag(at(e))}
    onPointerUp={e => { if (!drag) return; const { sq } = at(e); setDrag(null); if (targets.includes(sq)) onMove(from, sq) }}
    onPointerCancel={() => setDrag(null)}>
    {squares.map(s => <button key={s} aria-label={s} onClick={e => e.detail === 0 && press(s)}
      className={['sq', (s.charCodeAt(0) + +s[1]) % 2 === 0 && 'dk', last.includes(s) && 'last', s === from && 'sel',
        targets.includes(s) && (chess.get(s as Square) ? 'take' : 'to'),
        !onSquare && chess.inCheck() && chess.get(s as Square)?.type === 'k' && chess.get(s as Square)?.color === chess.turn() && 'chk'].filter(Boolean).join(' ')} />)}
    {pieces.map(p => {
      const held = drag && p.sq === from
      return <piece key={p.id} className={`${p.code} ${held ? 'held' : ''}`}
        style={{ transform: held ? `translate(${(drag.x - .5) * 100}%, ${(drag.y - .5) * 100}%)` : pos(p.sq) }} />
    })}
    {badge && <b className="badge" style={{ left: `${(xy(badge[0], flip)[0] + 1) * 12.5}%`, top: `${xy(badge[0], flip)[1] * 12.5}%`, background: badge[2] }}>{badge[1]}</b>}
    {arrow && <svg viewBox="0 0 8 8">
      <marker id="tip" viewBox="0 0 4 4" refX="2" refY="2" markerWidth="3" markerHeight="3" orient="auto"><path d="M0 0L4 2L0 4z" /></marker>
      <line x1={mid(arrow.slice(0, 2))[0]} y1={mid(arrow.slice(0, 2))[1]} x2={mid(arrow.slice(2, 4))[0]} y2={mid(arrow.slice(2, 4))[1]} markerEnd="url(#tip)" />
    </svg>}
  </div>
}
