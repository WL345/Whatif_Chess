import { Chess } from 'chess.js'
import type { Line } from './engine'
const names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
const who = (c: string) => c === 'w' ? 'White' : 'Black'
const move = (c: Chess, u: string) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
export const san = (fen: string, pv: string[]) => { const c = new Chess(fen); return pv.map(u => move(c, u).san) }
export function words(fen: string, pv: string[]) {
  const c = new Chess(fen)
  return pv.map(u => {
    const m = move(c, u)
    let text = m.san.startsWith('O-O') ? `${who(m.color)} castles` : `${who(m.color)}’s ${names[m.piece]} ${m.captured ? `takes the ${names[m.captured]} on` : 'moves to'} ${m.to}`
    if (m.promotion) text += ` and becomes a ${names[m.promotion]}`
    if (c.isCheckmate()) text += ', checkmate'; else if (c.inCheck()) text += ', giving check'
    return { text, fen: c.fen(), from: m.from as string, to: m.to as string, color: m.color, captured: m.captured }
  })
}
export const win = (score: number) => 100 / (1 + Math.exp(-0.00368208 * score))
export function explain(fen: string, lines: Line[]) {
  const side = new Chess(fen).turn(), sign = side === 'w' ? 1 : -1
  const line = words(fen, lines[0].pv.slice(0, 8)), out = [`${line[0].text}.`]
  for (const c of ['w', 'b']) {
    const got = line.filter(m => m.color === c && m.captured).map(m => names[m.captured!])
    if (got.length) out.push(`In the expected continuation, ${who(c)} captures: ${got.join(', ')}.`)
  }
  const chance = (l: Line) => Math.round(win(l.score * sign))
  out.push(`${who(side)}’s winning chances are about ${chance(lines[0])}%.`)
  if (lines[1]) out.push(`The next best choice (${words(fen, lines[1].pv.slice(0, 1))[0].text}) gives about ${chance(lines[1])}%${chance(lines[0]) - chance(lines[1]) < 5 ? ', so it is nearly as good' : ''}.`)
  return out
}
export type Grade = { score: number; best?: string; second?: number }
export const marks = { Great: ['!', '#2878c8'], Best: ['★', '#3f9b45'], Excellent: ['✓', '#5cae4a'], Good: ['✓', '#7d9a70'], Inaccuracy: ['?!', '#d9a300'], Mistake: ['?', '#e67e22'], Miss: ['✕', '#d6456b'], Blunder: ['??', '#c62f2f'] }
export function classify(before: Grade, after: Grade, sign: number, isBest: boolean, lastLoss: number) {
  const loss = Math.max(0, win(sign * before.score) - win(sign * after.score))
  const only = before.second !== undefined && win(sign * before.score) - win(sign * before.second) > 10
  const label: keyof typeof marks = isBest ? (only ? 'Great' : 'Best') : loss >= 10 && lastLoss >= 10 ? 'Miss'
    : loss < 2 ? 'Excellent' : loss < 5 ? 'Good' : loss < 10 ? 'Inaccuracy' : loss < 20 ? 'Mistake' : 'Blunder'
  return { label, loss }
}
