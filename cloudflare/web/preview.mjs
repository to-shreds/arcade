// Trial copy of the Arcade: static files only, never indexed, no storage access.
export default {
  async fetch(request, env) {
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, {status: 405, headers: {Allow: 'GET, HEAD'}});
    const url = new URL(request.url);
    if (url.pathname === '/' || url.pathname === '/arcade') return Response.redirect(new URL('/arcade/' + url.search, url).href, 302);
    if (url.pathname.endsWith('/')) url.pathname += 'index.html';
    const found = await env.ASSETS.fetch(new Request(url, request));
    const response = new Response(found.body, found);
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return response;
  }
};
