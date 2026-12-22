export async function onRequest({ request, env, data, next }) {
  const [u, p] = atob((request.headers.get('Authorization') || '').split(' ')[1] || '').split(':');
  if (env.APP_PASS && u === env.APP_USER && p === env.APP_PASS) {
    const o = request.headers.get('Origin');
    if (request.method !== 'GET' && o && o !== new URL(request.url).origin) return new Response('Forbidden', { status: 403 });
    data.user = u; return next();
  }
  return new Response('Login diperlukan', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="HSE"' } });
}
