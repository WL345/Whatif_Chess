import {mkdirSync,copyFileSync} from 'node:fs'
mkdirSync('public/engine',{recursive:true})
const s='node_modules/stockfish/'
for(const x of ['js','wasm']) copyFileSync(`${s}bin/stockfish-19-lite-single.${x}`,`public/engine/stockfish.${x}`)
copyFileSync(s+'Copying.txt','public/engine/Copying.txt')
