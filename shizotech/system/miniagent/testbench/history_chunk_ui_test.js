const fs = require('fs');
const { JSDOM } = require('jsdom');

const html = fs.readFileSync('../web/index.html', 'utf8');
const dom = new JSDOM(html, {
  runScripts: 'dangerously',
  url: 'http://127.0.0.1:13337/',
  pretendToBeVisual: true,
});
const { window } = dom;

const calls = [];
function resp(data, status = 200) {
  return Promise.resolve({
    status,
    ok: status >= 200 && status < 300,
    json: () => Promise.resolve(data),
  });
}

const sessionChunk = {
  id: 's1', workspace_id: 'w1', title: 'Demo', status: 'done', mode: 'normal',
  chat_history_size_at_prompt: 2,
  chat_history_total: 5,
  chat_history_offset: 2,
  chat_history_count: 3,
  chat_history_more: true,
  chat_history: [
    { role: 'user', content: 'newest prompt' },
    { role: 'assistant', content: 'newest answer' },
  ],
  turn: [], report: 'finished', seq: 3, prompt: 'newest prompt',
};
const earlierChunk = {
  id: 's1', workspace_id: 'w1', title: 'Demo', status: 'done', mode: 'normal',
  chat_history_size_at_prompt: 2,
  chat_history_total: 5,
  chat_history_offset: 0,
  chat_history_count: 2,
  chat_history_more: false,
  chat_history: [
    { role: 'user', content: 'old question' },
    { role: 'assistant', content: 'old answer' },
  ],
  turn: [], report: 'finished', seq: 3, prompt: 'newest prompt',
};

window.fetch = async (url, init) => {
  calls.push({ url, method: (init && init.method) || 'GET' });
  const u = new URL(url, 'http://127.0.0.1:13337/');
  const p = u.pathname;

  if (p === '/api/nodes') {
    return resp({ ok: true, data: { nodes: [{ id: 'local', name: 'DemoNode', kind: 'node', local: true, online: true, api: true }], rev: 0 } });
  }
  if (p === '/api/workspaces') {
    return resp({ ok: true, data: {
      workspaces: [{ id: 'w1', name: 'Demo workspace', parent: '', path: '/demo' }],
      general: { id: 'node', name: 'General', path: '/demo' },
      settings: { max_sessions: 2 },
      stats: {},
      projects_dir: '/demo',
    } });
  }
  if (p === '/api/live') {
    return resp({ ok: true, data: {
      rev: 1, tree_rev: 1, goals_rev: 0, notifications: 0, peers_rev: 0,
      sessions: [{ id: 's1', workspace_id: 'w1', title: 'Demo', status: 'done', mode: 'normal', token_usage: 0, created: 1 }],
      stats: {}, settings: { max_sessions: 2 },
    } });
  }
  if (p === '/api/sessions/s1') {
    if (u.searchParams.has('history_before')) return resp({ ok: true, data: earlierChunk });
    return resp({ ok: true, data: sessionChunk });
  }
  if (p === '/api/notifications') return resp({ ok: true, data: [] });
  if (p === '/api/tasks/overview') return resp({ ok: true, data: { workspaces: [] } });
  if (p === '/api/gateway') return resp({ ok: true, data: { settings: { token_set: false }, status: '' } });
  return resp({ ok: true, data: {} });
};

window.EventSource = class {
  constructor() { this.listeners = {}; }
  addEventListener(name, fn) { this.listeners[name] = fn; }
  close() {}
};

function runScript(code) {
  const s = window.document.createElement('script');
  s.textContent = code;
  window.document.body.appendChild(s);
}

runScript(fs.readFileSync('../web/components/nodeapi.js', 'utf8'));
runScript(fs.readFileSync('../web/components/minimd.js', 'utf8'));
runScript(fs.readFileSync('../web/dashboard.js', 'utf8'));

async function main() {
  await window.init();
  await window.selectSession('local', 'w1', 's1');

  const box = window.document.getElementById('chatMessages');
  const text = box.textContent;
  console.log('has newest prompt:', text.includes('newest prompt'));
  console.log('has newest answer:', text.includes('newest answer'));
  console.log('has earlier button:', !!box.querySelector('.earlier'));

  const chunkCall = calls.find((c) => c.url.includes('/api/sessions/s1') && !c.url.includes('history_before'));
  console.log('session query:', chunkCall && chunkCall.url);

  await window.showEarlier();
  const text2 = box.textContent;
  console.log('has old question:', text2.includes('old question'));
  console.log('has old answer:', text2.includes('old answer'));
  console.log('has earlier button after load:', !!box.querySelector('.earlier'));

  const earlierCall = calls.find((c) => c.url.includes('history_before'));
  console.log('earlier query:', earlierCall && earlierCall.url);

  const ok = text.includes('newest prompt') && text.includes('newest answer') &&
    text2.includes('old question') && text2.includes('old answer') &&
    chunkCall && chunkCall.url.includes('history_max_bytes=4194304') &&
    chunkCall.url.includes('history_view=web') &&
    earlierCall && earlierCall.url.includes('history_before=2');
  console.log(ok ? 'PASSED' : 'FAILED');
  window.close();
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
