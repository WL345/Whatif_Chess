# Chess what-if lab

## Run (Node 22.12+)
    npm install
    npm run dev
Open the address it prints. Production: `npm run build` (output in `dist/`).

## Deploy
GitHub Pages: push to `main`, then set Settings > Pages > Source to GitHub Actions.
Cloudflare Pages: build command `npm run build`, output directory `dist`.

## How it works
- `src/engine.ts`: Stockfish 19 lite (single thread) in a Web Worker; scores are from White's view. Stale output is dropped.
- `src/explain.ts`: rule-based explanations from engine lines. No API key, no network.
- `src/App.tsx`: board, variation tree, import, saving in the browser.

Stockfish is GPL-3.0 (license copied to `engine/Copying.txt`, source: https://github.com/nmrugg/stockfish.js). Distribute this project under GPL-3.0 too.

## Status
Done: legal play, promotion, FEN/PGN import, what-if branches, 3 engine lines, depth control, move labels (this app's own thresholds).
Partial: explanations cover captures, checks, attacks, material and the gap to the next move; positional ideas are not explained.
Not built: chess.com link fetching, drag-and-drop board editor (use FEN), hints, search-time limit, automated tests.
Not yet checked in a real browser.

## AI answers (optional)
Without setup, the Ask tab uses built-in rules. For AI answers, create `.env.local` with one of these lines and restart:

    OLLAMA_MODEL=llama3.2            # free, needs Ollama installed with that model; local only
    ANTHROPIC_API_KEY=your-key       # paid API account, billed per use

On Cloudflare Pages, set `ANTHROPIC_API_KEY` as a secret; `functions/api/explain.js` handles it. Anyone who can reach a public site can then spend your credit, so add rate limiting first. GitHub Pages cannot run the AI route.
