#!/usr/bin/env python3
"""v0.41.0: sweep t = 0..1 on all 60 spreads and test that the folding backdrop never passes through any other object.
Needs Playwright (python), Chrome, and three@0.160.0 in node_modules (npm install --no-save three@0.160.0).
Run: python3 tests/check-backdrop-collision.py   -> exit 1 and a list on any hit."""
import asyncio, threading, http.server, socketserver, functools, os, sys
from playwright.async_api import async_playwright
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.TCPServer(('127.0.0.1', 8791), functools.partial(Q, directory=REPO)); threading.Thread(target=srv.serve_forever, daemon=True).start()
JS = """() => {
  const P = window.__popup, T = P.THREE, hits = [];
  const root = P.manager.spreadRoot, bd = root.getObjectByName('backdropFold'); if (!bd) return ['no backdrop'];
  const bdMeshes = []; bd.traverse(o => { if (o.isMesh) bdMeshes.push(o); });
  const isBd = o => { for (let p = o; p; p = p.parent) if (p === bd) return true; return false; };
  for (let k = 0; k <= 40; k++) {
    const t = k / 40; P.setSpreadT(t, true); root.updateMatrixWorld(true);
    const boxes = [];
    root.traverse(o => { if (!o.isMesh || isBd(o)) return; let vis = true; for (let p = o; p; p = p.parent) if (!p.visible) vis = false; if (!vis) return;
      const b = new T.Box3().setFromObject(o), s = b.getSize(new T.Vector3()); const gp = o.geometry.parameters || {}; if ((gp.width > 2.3 || gp.depth > 3.2) && gp.height < 0.1) return; // page slabs / cover boards (book structure)
      b.expandByScalar(-0.02); if (b.isEmpty()) return; boxes.push([o, b]); });
    if (!bd.visible) continue;
    for (const m of bdMeshes) {
      const g = m.geometry.parameters, v = new T.Vector3();
      for (let i = 0; i <= 14; i++) for (let j = 0; j <= 8; j++) {
        v.set((i / 14 - 0.5) * g.width, (j / 8 - 0.5) * g.height, 0); m.localToWorld(v);
        for (const [o, b] of boxes) if (b.containsPoint(v)) { hits.push(`t=${t.toFixed(3)} ${root.userData && ''}${o.parent && o.parent.name || o.name || o.type} @ (${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)})`); i = 99; j = 99; break; }
      }
    }
  }
  return hits;
}"""
async def main():
    bad = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width': 390, 'height': 560})
        async def route(r):
            u = r.request.url; pre = 'https://cdn.jsdelivr.net/npm/three@0.160.0/'
            if u.startswith(pre): await r.fulfill(path=REPO + '/node_modules/three/' + u[len(pre):], content_type='application/javascript'); return
            if u.startswith('http://127.0.0.1'): await r.continue_(); return
            await r.abort()
        await pg.route('**/*', route)
        await pg.goto('http://127.0.0.1:8791/index.html'); await pg.wait_for_function('window.__popup!==undefined', timeout=60000)
        await pg.evaluate("document.getElementById('btnStart').click()"); await pg.wait_for_timeout(800)
        for s in range(1, 11):
            for i in range(6):
                await pg.evaluate(f"window.__popup.openSpread('story_{s:02d}',{i})"); await pg.wait_for_timeout(250)
                await pg.evaluate("window.__popup.intro.phase='done'; window.__popup.cancelTransitionForTest && window.__popup.cancelTransitionForTest()")
                await pg.wait_for_function("!window.__popup.transition", timeout=15000)
                await pg.wait_for_timeout(300)
                hits = await pg.evaluate(JS)
                if hits: bad.append((f'story_{s:02d} spread {i+1}', hits[:3], len(hits)))
        await b.close()
    for n, h, c in bad: print('HIT', n, c, h)
    print('backdrop collision check:', 'FAIL' if bad else 'pass (60 spreads x 41 steps)')
    sys.exit(1 if bad else 0)
asyncio.run(main())
