import { Chess } from 'chess.js'
import { show, type Line } from './engine'
import { probe } from './grade'
import { explain, san } from './explain'

export type Turn = { q: string; a: string; ai?: boolean }

export async function answer(fen: string, lines: Line[], q: string, history: Turn[]): Promise<Turn> {
  const c = new Chess(fen), facts: string[] = []
  const words = q.replace(/[?.,!]/g, ' ').split(/\s+/)
  const legal = c.moves({ verbose: true })
  const asked = legal.find(m => words.some(w => w.replace(/[+#]/, '') === m.san.replace(/[+#]/, '') || w === m.from + m.to))
  if (asked) {
    const after = new Chess(asked.after)
    if (after.isGameOver()) facts.push(`${asked.san} ends the game: ${after.isCheckmate() ? 'checkmate' : 'a draw'}.`)
    else {
      const l = (await probe(asked.after))[0], loss = (lines[0].score - l.score) * (c.turn() === 'w' ? 1 : -1) / 100
      facts.push(`After ${asked.san} the evaluation is ${show(l)}, against ${show(lines[0])} for ${san(fen, [lines[0].pv[0]])[0]}.`,
        loss < 0.3 ? 'The two are close.' : `That is about ${loss.toFixed(2)} pawns worse.`,
        `The engine expects: ${san(asked.after, l.pv.slice(0, 6)).join(' ')}.`)
    }
  } else if (/threat/i.test(q)) {
    if (c.inCheck()) facts.push('The threat is the check on the board right now.')
    else {
      const p = fen.split(' '); p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-'
      const l = (await probe(p.join(' ')))[0]
      facts.push(`If the other side could move again, it would play ${san(p.join(' '), l.pv.slice(0, 3)).join(' ')}.`)
    }
  }
  const context = {
    fen, sideToMove: c.turn(), scoresFrom: 'White', checkedFacts: facts,
    engineLines: lines.map(l => ({ score: show(l), moves: san(fen, l.pv.slice(0, 8)) })),
  }
  try {
    const r = await fetch('./api/explain', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ context, question: q, history: history.slice(-4) }) })
    const data = await r.json()
    if (data.text) return { q, a: data.text, ai: true }
  } catch { /* no AI set up: use the rules below */ }
  return { q, a: (facts.length ? facts : explain(fen, lines)).join(' ') }
}
