// Only approved family devices may retry a version-pinned library read.
export async function retryDownload(request, send = fetch) {
  const origin = 'https://arcade.toshreds.com';
  const h = request.headers;
  const deny = status => new Response(null,{status,headers:{'Cache-Control':'private, no-store'}});
  if (request.method !== 'POST' || h.get('Origin') !== origin ||
      h.get('Content-Type') !== 'application/json') return deny(403);
  const authorization = h.get('Authorization');
  if (!/^Bearer arcdev1_[a-f0-9]{64}$/.test(authorization)) return deny(401);
  if (!request.body || Number(h.get('Content-Length')) > 8192) return deny(413);
  let body;
  try {
    const reader = request.body.getReader();
    const decoder = new TextDecoder('utf-8',{fatal:true});
    let bytes = 0, text = '';
    for (;;) {
      const {value,done} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 8192) { reader.cancel().catch(()=>{}); return deny(413); }
      text += decoder.decode(value,{stream:true});
    }
    body = JSON.parse(text+decoder.decode());
  } catch { return deny(400); }
  const {action,key,version,etag} = body || {};
  if (!['file','mirror-file'].includes(action) || typeof key !== 'string' ||
      !/^(?:roms|sega[ _-]*roms)\//i.test(key) || key.length > 1024 || /[\x00-\x1f\x7f\\]/.test(key) ||
      key.split('/').some(p=>!p||p.startsWith('.')) ||
      typeof version !== 'string' || !version || version.length > 256 ||
      typeof etag !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(etag)) return deny(400);
  const url = new URL('https://r2-webdav.jonathanjablon.workers.dev/__arcade_library/v1/'+action);
  url.search = new URLSearchParams({key,version}).toString();
  const match = '"'+etag+'"';
  try {
    const res = await send(url.href,{method:'GET',redirect:'manual',
      headers:{Authorization:authorization,'If-Match':match,Origin:origin}});
    if (res.status !== 200) return deny([401,403,404,412,429,503].includes(res.status)?res.status:502);
    if (res.headers.get('ETag') !== match || !res.body) return deny(412);
    return new Response(res.body,{headers:{'Cache-Control':'private, no-store',
      'Content-Type':'application/octet-stream','X-Content-Type-Options':'nosniff',
      'Cross-Origin-Resource-Policy':'same-origin','ETag':match}});
  } catch { return deny(502); }
}
