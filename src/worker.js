import { onRequest as auth } from '../functions/_middleware.js';
import { onRequestGet, onRequestPost } from '../functions/api/apd.js';
      
export default {
  fetch(request, env) {
    const data = {};
    const next = async () => {
      if (new URL(request.url).pathname !== '/api/apd') return env.ASSETS.fetch(request);
      if (request.method === 'GET') return onRequestGet({ env }).catch(e => Response.json({ ok: false, error: e.message }, { status: 500 }));
      if (request.method === 'POST') return onRequestPost({ request, env, data });
      
      return new Response('Method not allowed', { status: 405 });
    };
    return auth({ request, env, data, next });
  }
};
