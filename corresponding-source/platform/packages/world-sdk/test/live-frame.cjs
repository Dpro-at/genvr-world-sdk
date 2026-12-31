// Browser check for the packaged sandbox. Run with an existing Playwright installation.
const { chromium } = require('playwright-core');
const fs = require('node:fs'),
  assert = require('node:assert/strict');
const headers = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; media-src 'self' blob:; connect-src 'self' blob:; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
  'X-Frame-Options': 'SAMEORIGIN',
};
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await browser.newPage(),
      errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route('**/*', (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/') return route.fulfill({ headers, contentType: 'text/html', body: '<body></body>' });
      if (!['/live/frame.html', '/live/frame.js'].includes(path)) return route.abort();
      return route.fulfill({ headers, path: 'studio/live/kits/' + path.split('/').pop() });
    });
    await p.goto('http://localhost/');
    const read = (path) => fs.readFileSync('studio/live/kits/' + path);
    for (const { id } of JSON.parse(read('catalog.json'))) {
      for (const mode of ['wide', 'tall']) {
        await p.evaluate(
          ({ id, mode, manifest, images }) =>
            new Promise((resolve, reject) => {
              const frame = document.createElement('iframe');
              frame.sandbox = 'allow-scripts';
              const timer = setTimeout(() => reject(Error(id + ' failed to start')), 4000);
              window.onmessage = (e) => {
                if (e.source !== frame.contentWindow) return;
                if (e.data.type === 'boot')
                  frame.contentWindow.postMessage(
                    {
                      channel: 'live.v4',
                      type: 'init',
                      manifest,
                      images,
                      lang: mode === 'wide' ? 'en' : 'ar',
                      mode,
                      scene: 'Live',
                      outputOnly: true,
                    },
                    '*',
                  );
                if (e.data.type === 'ready' && e.data.id === id) {
                  frame.contentWindow.postMessage({channel:'live.v4',type:'design',value:{texts:{en:{title:'W'.repeat(40)},ar:{title:'W'.repeat(40)}},platforms:{youtube:'W'.repeat(40)},scene:'Live',hidden:[],shape:'Auto'}},'*');
                  frame.contentWindow.postMessage({channel:'live.v4',type:'inspect',request:'check'},'*');
                }
                if(e.data.type==='report'){
                  clearTimeout(timer);
                  const r=e.data.result;
                  if(!(r.stripSize>=28)||r.issues.some(v=>v.startsWith('Strip overlap')||/^Overflow (title|live|ticker)$/.test(v)))reject(Error(id+mode+JSON.stringify(r)));
                  else resolve();
                }
              };
              frame.src = '/live/frame.html';
              document.body.replaceChildren(frame);
            }),
          {
            id,
            mode,
            manifest: JSON.parse(read(id + '/manifest.json')),
            images: { [mode]: 'data:image/webp;base64,' + read(id + '/' + mode + '.webp').toString('base64') },
          },
        );
      }
    }
    // On air: chosen pictures show, a real source goes first and examples never show.
    const dot = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const shown = [];
    for (const [id, scene, design, feeds] of [
      ['pixel', 'Live', { camera: dot, program: dot }, []],
      ['pixel', 'Live', { camera: dot, program: dot }, ['camera', 'screen']],
      ['pixel', 'Live', {}, []],
      ['podcast', 'Guest', { guest: dot }, ['camera']],
    ]) {
      await p.evaluate(
        (init) =>
          new Promise((resolve, reject) => {
            const frame = document.createElement('iframe'),
              timer = setTimeout(() => reject(Error('on air failed')), 6000);
            frame.sandbox = 'allow-scripts';
            const post = (m) => frame.contentWindow.postMessage({ channel: 'live.v4', ...m }, '*');
            window.onmessage = (e) => {
              if (e.source !== frame.contentWindow) return;
              if (e.data.type === 'boot') post({ type: 'init', ...init });
              if (e.data.type === 'ready') post({ type: 'design', paint: 1, value: init.design });
              if (e.data.type === 'painted') resolve(clearTimeout(timer));
            };
            frame.src = '/live/frame.html';
            document.body.replaceChildren(frame);
          }),
        {
          outputOnly: true, broadcast: true, mode: 'wide', lang: 'en', scene, feeds,
          manifest: JSON.parse(read(id + '/manifest.json')),
          images: { wide: 'data:image/webp;base64,' + read(id + '/wide.webp').toString('base64') },
          design: { texts: { en: {}, ar: {} }, scene, hidden: ['chat', 'goal'], shape: 'Auto', ...design },
        },
      );
      shown.push(await p.frames().at(-1).evaluate(() => [...document.querySelectorAll('.source49')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.dataset.part + (e.querySelector('img')?.naturalWidth ? '' : ' empty')).sort().join()));
    }
    assert.deepEqual(shown, ['camera,screen', '', '', 'guest']);
    assert.deepEqual(errors, []);
    console.log('Isolated wide and tall frames passed under desktop CSP');
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
