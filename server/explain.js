// Runs on the server only, so the API key never reaches the browser.
const rules = 'You are a chess coach. Use only the engine data and checked facts given. Do not invent moves, evaluations or tactics. If the data cannot answer, say so and suggest a move to try. Answer in under 120 words of plain text.'
export async function explain({ context, question, history = [] }, env) {
  if (!env.OLLAMA_MODEL && !env.ANTHROPIC_API_KEY) return {}
  const messages = [
    ...history.flatMap(t => [{ role: 'user', content: t.q }, { role: 'assistant', content: t.a }]),
    { role: 'user', content: `Position data: ${JSON.stringify(context).slice(0, 4000)}\nQuestion: ${String(question).slice(0, 500)}` },
  ]
  const local = !!env.OLLAMA_MODEL
  const r = await fetch(local ? 'http://localhost:11434/api/chat' : 'https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: local ? {} : { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify(local
      ? { model: env.OLLAMA_MODEL, stream: false, messages: [{ role: 'system', content: rules }, ...messages] }
      : { model: env.AI_MODEL || 'claude-haiku-5-5', max_tokens: 400, system: rules, messages }),
  })
  if (!r.ok) return {}
  const d = await r.json()
  return { text: local ? d.message?.content : d.content?.find(b => b.type === 'text')?.text }
}
