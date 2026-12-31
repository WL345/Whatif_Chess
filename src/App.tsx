import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Chess, DEFAULT_POSITION, } from 'chess.js'
import { createEngine, show, type Line } from './engine'
import { explain, san, classify, marks, type Grade } from './explain'
import { probe } from './grade'
import { Preview, Palette, place, finish, EMPTY } from './Extras'
import { Board } from './Board'
import { answer, type Turn } from './ask'
import './style.css'

type Node = { fen: string; san: string; from: string; to: string; parent: number; kids: number[]; main: boolean; g?: Grade }
const root = (fen: string): Node => ({ fen, san: '', from: '', to: '', parent: -1, kids: [], main: false })
const load = (): { tree: Node[]; cur: number } => {
  try { const s = JSON.parse(localStorage.getItem('lab')!); if (s?.tree?.[s.cur]) return s } catch { /* start fresh */ }
  return { tree: [root(DEFAULT_POSITION)], cur: 0 }
}
function add(tree: Node[], at: number, from: string, to: string, promotion: string, main = false): [Node[], number] {
  const c = new Chess(tree[at].fen), m = c.move({ from, to, promotion })
  const old = tree[at].kids.find(k => tree[k].san === m.san)
  if (old !== undefined) return [tree, old]
  const id = tree.length, t = [...tree, { ...root(c.fen()), san: m.san, from, to, parent: at, main }]
  t[at] = { ...t[at], kids: [...t[at].kids, id] }
  if (c.isGameOver()) t[id].g = { score: c.isCheckmate() ? (c.turn() === 'w' ? -10000 : 10000) : 0 }
  return [t, id]
}

function App() {
  const [{ tree, cur }, set] = useState(load)
  const [tab, setTab] = useState('Analysis'), [hover, setHover] = useState(0), [q, setQ] = useState(''), [busy, setBusy] = useState(false), [chats, setChats] = useState<Record<string, Turn[]>>({})
  const [flip, setFlip] = useState(false), [promo, setPromo] = useState('q')
  const [depth, setDepth] = useState(18), [on, setOn] = useState(true), [text, setText] = useState(''), [msg, setMsg] = useState('')
  const [res, setRes] = useState<{ fen: string; lines: Line[] }>({ fen: '', lines: [] })
  const eng = useRef<ReturnType<typeof createEngine>>(null)
  const node = tree[cur], chess = new Chess(node.fen), raw = res.fen === node.fen ? res.lines : []
  const ready = raw.length > 0 && raw.every(l => l.depth >= depth), lines = ready ? raw : []
  const [pick, setPick] = useState(0), [draft, setDraft] = useState(EMPTY), [brush, setBrush] = useState('wp'), [tick, setTick] = useState(0)
  const grading = useRef(false), editing = tab === 'Set up'
  useEffect(() => setPick(0), [node.fen])
  const go = (id: number) => set(s => ({ ...s, cur: id }))
  const chat = chats[node.fen] ?? []
  const ask = async (text: string) => {
    if (!text.trim() || busy || !lines[0]) return
    const fen = node.fen
    setBusy(true); setQ('')
    try { const t = await answer(fen, lines, text, chat); setChats(c => ({ ...c, [fen]: [...(c[fen] ?? []), t] })) }
    catch { setMsg('The question could not be answered. Try again.') }
    setBusy(false)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches('input,textarea,select')) return
      if (e.key === 'ArrowLeft' && node.parent >= 0) go(node.parent)
      if (e.key === 'ArrowRight' && node.kids.length) go(node.kids[0])
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [node])

  useEffect(() => {
    eng.current = createEngine((fen, l) => setRes({ fen, lines: l }), () => setMsg('Stockfish failed to load. Run npm run dev again, then reload.'))
    return () => eng.current!.quit()
  }, [])
  useEffect(() => { if (on && !chess.isGameOver()) eng.current!.analyse(node.fen, depth); else eng.current!.stop() }, [node.fen, depth, on])
  useEffect(() => {
    const i = [cur, node.parent, ...tree.keys()].find(i => i >= 0 && !tree[i].g)
    if (i === undefined || grading.current) return
    grading.current = true
    const fen = tree[i].fen, done = (g: Grade) => { grading.current = false; set(s => s.tree[i]?.fen === fen ? { ...s, tree: s.tree.map((n, k) => k === i ? { ...n, g } : n) } : s); setTick(t => t + 1) }
    if (new Chess(fen).isGameOver()) done({ score: new Chess(fen).isCheckmate() ? (new Chess(fen).turn() === 'w' ? -10000 : 10000) : 0 })
    else probe(fen).then(l => done({ score: l[0].score, best: l[0].pv[0], second: l[1]?.score }))
  }, [tree, tick, cur])
  useEffect(() => { try { localStorage.setItem('lab', JSON.stringify({ tree, cur })) } catch { /* storage full */ } }, [tree, cur])

  const move = (from: string, to: string) => {
    try { const [t, id] = add(tree, cur, from, to, promo); set({ tree: t, cur: id }) }
    catch { /* illegal move: ignore */ }
  }
  const importText = () => {
    const input = text.trim()
    if (/chess\.com\//.test(input) && !input.includes('1.')) return setMsg('Links cannot be fetched. On chess.com choose Share, then PGN, and paste that text here.')
    try {
      let t = [root(new Chess(input).fen())]
      set({ tree: t, cur: 0 }); setMsg('Position loaded.')
    } catch {
      try {
        const g = new Chess(); g.loadPgn(input)
        const h = g.history({ verbose: true })
        if (!h.length) throw 0
        let t = [root(h[0].before)], at = 0
        for (const m of h) [t, at] = add(t, at, m.from, m.to, m.promotion ?? 'q', true)
        const p = g.getHeaders()
        set({ tree: t, cur: 0 }); setMsg(`Loaded ${p.White ?? 'White'} vs ${p.Black ?? 'Black'} ${p.Result ?? ''}`)
      } catch { setMsg('That is not a valid FEN or PGN. Check for missing or illegal moves.') }
    }
  }

  const offGame = !node.main && cur !== 0 && tree.some(n => n.main)
  const grade = (id: number): ReturnType<typeof classify> | undefined => {
    const n = tree[id], p = tree[n.parent]
    if (!p?.g || !n.g) return
    const [, turn] = p.fen.split(' ')
    return classify(p.g, n.g, turn === 'w' ? 1 : -1, !!p.g.best && san(p.fen, [p.g.best])[0] === n.san, grade(n.parent)?.loss ?? 0)
  }
  const badge = (id: number) => { const v = grade(id); return v && <i title={v.label} style={{ background: marks[v.label][1] }}>{marks[v.label][0]}</i> }
  const verdict = grade(cur)
  const btn = (id: number) => {
    const n = tree[id], [, turn, , , , num] = tree[n.parent].fen.split(' ')
    return <button key={id} className={`mv ${id === cur ? 'now' : ''} ${n.main ? '' : 'alt'}`} onClick={() => go(id)}>{num}{turn === 'w' ? '.' : '…'} {n.san}{badge(id)}</button>
  }
  const moves = (id: number): ReactNode => {
    const [first, ...rest] = tree[id].kids
    return first === undefined ? null : <>{btn(first)}{rest.map(r => <span className="var" key={r}>({btn(r)}{moves(r)})</span>)}{moves(first)}</>
  }
  const status = chess.isCheckmate() ? 'Checkmate' : chess.isStalemate() ? 'Stalemate' : chess.isDraw() ? 'Draw' : `${chess.turn() === 'w' ? 'White' : 'Black'} to move${chess.inCheck() ? ', in check' : ''}`

  const share = lines[0] ? 50 + 50 * Math.tanh(lines[0].score / 400) : 50 + 50 * Math.tanh((node.g?.score ?? 0) / 400)
  return <main>
    <header><h1>Chess what-if lab</h1></header>
    <section>
      <div className="stage">
        <div className={`bar ${flip ? 'flip' : ''}`} title={lines[0] ? show(lines[0]) : ''}><div style={{ height: `${share}%` }} /></div>
        <Board fen={editing ? draft : node.fen} last={editing ? [] : [node.from, node.to]} flip={flip} off={offGame && !editing} onMove={move} onSquare={editing ? s => setDraft(place(draft, s, brush)) : undefined} badge={!editing && verdict ? [node.to, ...marks[verdict.label]] : undefined} arrow={on && !editing && tab !== 'Import' ? lines[hover]?.pv[0] : undefined} />
      </div>
      <p><b>{status}</b> {offGame && <span className="alt">What-if line</span>}</p>
      <div className="row">
        <button disabled={node.parent < 0} onClick={() => go(node.parent)}>Undo</button>
        <button disabled={!node.kids.length} onClick={() => go(node.kids[0])}>Redo</button>
        {offGame && <button onClick={() => { let i = cur; while (i > 0 && !tree[i].main) i = tree[i].parent; go(i) }}>Back to game</button>}
        <button onClick={() => setFlip(!flip)}>Flip board</button>
        <button onClick={() => { set({ tree: [root(DEFAULT_POSITION)], cur: 0 }); setMsg('') }}>New game</button>
        <label>Promote to <select value={promo} onChange={e => setPromo(e.target.value)}><option value="q">Queen</option><option value="r">Rook</option><option value="b">Bishop</option><option value="n">Knight</option></select></label>
      </div>
      <div className="moves">{moves(0)}</div>
    </section>
    <section className="panel">
      <nav>{['Analysis', 'Ask', 'Import', 'Set up'].map(t => <button key={t} className={t === tab ? 'now' : ''} onClick={() => { setTab(t); setMsg(''); if (t === 'Set up') setDraft(node.fen) }}>{t}</button>)}</nav>
      {tab === 'Analysis' && <>
      <div className="row">
        <button onClick={() => setOn(!on)}>{on ? 'Stop engine' : 'Start engine'}</button>
        <label>Depth <input type="number" min={8} max={24} value={depth} onChange={e => setDepth(Math.min(24, Math.max(8, +e.target.value)))} /></label>
        {on && !ready && !chess.isGameOver() && <span>Thinking… <progress value={raw[0]?.depth ?? 0} max={depth} /></span>}
      </div>
      <ol className="lines">{lines.map((l, i) => <li key={i} className={i === hover ? 'now' : ''} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(0)} onClick={() => setPick(i)}><b>{show(l)}</b> {san(node.fen, l.pv.slice(0, 8)).join(' ')}</li>)}</ol>
      {verdict && <p className="verdict" style={{ borderColor: marks[verdict.label][1] }}>{badge(cur)} <b>{node.san}</b> is {verdict.label === 'Inaccuracy' ? 'an' : 'a'} {verdict.label.toLowerCase()}{verdict.label === 'Best' || verdict.label === 'Great' ? ' move' : ''}{verdict.label !== 'Best' && verdict.label !== 'Great' && tree[node.parent].g?.best && `. Stockfish preferred ${san(tree[node.parent].fen, [tree[node.parent].g!.best!])[0]}`}</p>}
      {lines.length > 0 && <><h2>See it played out</h2><p><small>Click an engine line above, then hover or click a move.</small></p><Preview key={node.fen + pick} fen={node.fen} pv={(lines[pick] ?? lines[0]).pv} flip={flip} /></>}
      {lines[0] && <><h2>Why {san(node.fen, [lines[0].pv[0]])[0]}?</h2><ul>{explain(node.fen, lines).map(t => <li key={t}>{t}</li>)}</ul></>}
      </>}
      {tab === 'Ask' && <>
        <p>Asking about: <b>{status}</b>{node.san && ` after ${node.san}`}</p>
        <div className="chat">{chat.map((t, i) => <div key={i}><p className="q">{t.q}</p><p>{t.a}</p><small>{t.ai ? 'AI, based on engine data' : 'Built-in rules'}</small></div>)}{busy && <p>Checking with Stockfish…</p>}</div>
        <div className="row">{['Why is this the best move?', 'What is the threat?'].map(t => <button key={t} disabled={busy || !lines[0]} onClick={() => ask(t)}>{t}</button>)}
          {chat.length > 0 && <button onClick={() => setChats(c => ({ ...c, [node.fen]: [] }))}>Clear</button>}</div>
        <div className="composer"><input value={q} placeholder="Ask, or name a move: what about Nf3?" onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && ask(q)} /><button disabled={busy || !lines[0]} onClick={() => ask(q)}>Ask</button></div>
      </>}
      {tab === 'Import' && <>
      <textarea rows={5} value={text} onChange={e => setText(e.target.value)} placeholder="Paste PGN or FEN" />
      <div className="row">
        <button onClick={importText}>Load</button>
        <label>PGN file <input type="file" accept=".pgn,.txt" onChange={e => e.target.files?.[0]?.text().then(setText)} /></label>
        <button onClick={() => navigator.clipboard.writeText(node.fen).then(() => setMsg('FEN copied.'))}>Copy FEN</button>
      </div>
      </>}
      {editing && <>
        <p>Pick a piece, then click squares on the board.</p>
        <Palette brush={brush} pick={setBrush} />
        <div className="row"><button onClick={() => setDraft(EMPTY)}>Remove all pieces</button><button onClick={() => setDraft(DEFAULT_POSITION)}>Starting position</button>
          <label>To move <select value={draft.split(' ')[1]} onChange={e => { const p = draft.split(' '); p[1] = e.target.value; setDraft(p.join(' ')) }}><option value="w">White</option><option value="b">Black</option></select></label></div>
        <p><button className="go" onClick={() => { try { set({ tree: [root(finish(draft))], cur: 0 }); setTab('Analysis'); setMsg('') } catch { setMsg('That position is impossible. Each side needs one king, pawns cannot be on the end rows, and the side that just moved cannot be in check.') } }}>Analyze this position</button></p>
      </>}
      <p role="status">{msg}</p>
    </section>
  </main>
}
createRoot(document.getElementById('root')!).render(<App />)
