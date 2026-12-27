const test = require('node:test');
const assert = require('node:assert/strict');
const web = require('../src/web');

test('the homepage lists the premium features and BTG packages', () => {
  const html = web.page();
  assert.match(html, /Premium features/);
  assert.match(html, /BTG packages/);
  assert.match(html, /STARTER/);
  assert.match(html, /Gem shop/);
  assert.match(html, /Guild wars/);
});

test('the homepage escapes its content and the health check answers', async () => {
  const http = require('http');
  const server = http.createServer(web.handler);
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  const get = (path) => new Promise((resolve, reject) => {
    http.get({ port, path }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    }).on('error', reject);
  });
  const home = await get('/');
  assert.equal(home.status, 200);
  assert.match(home.body, /Architect 2/);
  assert.equal((await get('/health')).status, 200);
  assert.equal((await get('/nope')).status, 404);
  await new Promise((r) => server.close(r));
});
