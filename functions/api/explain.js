import { explain } from '../../server/explain.js'
export const onRequestPost = async ({ request, env }) => Response.json(await explain(await request.json(), env))
