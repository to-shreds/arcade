import {retryDownload} from './library-download.mjs';
import {handleCoach} from './coach.mjs';
// Offline clients verify the exact bytes of /arcade/index.html and every game
// entry. Disable HTML canonicalization and resolve only directory requests here.
export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === '/api/arcade/library-download') return retryDownload(request, (url, init) => env.ARCADE_STORAGE.fetch(url, init));
    if (new URL(request.url).pathname === '/api/arcade/coach') return handleCoach(request, env);
    if (!["GET", "HEAD"].includes(request.method)) return new Response(null, {status:405, headers:{Allow:"GET, HEAD"}});
    const url = new URL(request.url);
    const path = url.pathname;
    const redirect = pathname => {
      url.pathname = pathname;
      return Response.redirect(url.href, 302);
    };
    if (path === "/" || path === "/arcade") return redirect("/arcade/");
    if (path === "/retro" || path === "/retro/" || path === "/arcade/retro") return redirect("/arcade/retro/");
    if (path.startsWith("/arcade/") && path.endsWith("/")) {
      url.pathname += "index.html";
      return env.ASSETS.fetch(new Request(url, request));
    }
    const room = /^\/([a-z0-9]{6})\/?$/i.exec(path);
    if (room && room[1].toLowerCase() !== 'arcade') {
      return new Response(null,{status:302,headers:{
        Location:'https://arcade.toshreds.com/arcade/?join='+room[1].toUpperCase(),
        'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
        'X-Robots-Tag':'noindex, nofollow'
      }});
    }
    return new Response("Not found", {status:404});
  }
};
