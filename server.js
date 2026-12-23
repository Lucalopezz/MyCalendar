'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT || 8095);
const HOST = process.env.HOST || '0.0.0.0';
const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DATA_FILE = path.join(DATA_DIR, 'routines.json');
const EXAMPLE_FILE = path.join(DATA_DIR, 'routines.example.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(BACKUP_DIR, { recursive: true });

if (!fs.existsSync(DATA_FILE) && fs.existsSync(EXAMPLE_FILE)) {
  fs.copyFileSync(EXAMPLE_FILE, DATA_FILE);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

function parseTimeToMinutes(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.min(1440, Math.round(value)));
  }
  if (typeof value === 'string') {
    const match = value.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (match) {
      const h = Number(match[1]);
      const m = Number(match[2]);
      if (h >= 0 && h <= 24 && m >= 0 && m < 60) {
        return Math.min(1440, h * 60 + m);
      }
    }
  }
  return null;
}

function minutesToTime(mins) {
  const clamped = Math.max(0, Math.min(1440, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function normalizeBlock(raw) {
  const start = parseTimeToMinutes(raw.start);
  const end = parseTimeToMinutes(raw.end);
  if (start === null || end === null || end <= start) {
    throw new Error('Horário inválido: informe start e end válidos (ex: "05:40" e "07:00") com end > start.');
  }
  return {
    id: raw.id || makeId('blk'),
    title: String(raw.title || 'Sem título').trim(),
    start: minutesToTime(start),
    end: minutesToTime(end),
    categoryId: String(raw.categoryId || 'pessoal'),
    notes: raw.notes ? String(raw.notes).trim() : '',
    optional: Boolean(raw.optional),
  };
}

function computeRoutineStats(routine, settings) {
  const dayStart = (settings?.startHour ?? 5) * 60;
  const dayEnd = (settings?.endHour ?? 23) * 60;
  const wakeStart = parseTimeToMinutes(settings?.wakeTime || '05:40') ?? 340;
  const sleepTime = parseTimeToMinutes(settings?.sleepTime || '22:00') ?? 1320;

  const byCategory = {};
  let totalScheduled = 0;
  let totalOptional = 0;

  // Build occupied intervals inside wake..sleep for accurate free-time calculation
  const intervals = [];

  for (const blk of routine.blocks || []) {
    const s = parseTimeToMinutes(blk.start);
    const e = parseTimeToMinutes(blk.end);
    if (s === null || e === null || e <= s) continue;
    const dur = e - s;
    totalScheduled += dur;
    if (blk.optional) totalOptional += dur;
    byCategory[blk.categoryId] = (byCategory[blk.categoryId] || 0) + dur;

    const cs = Math.max(s, wakeStart);
    const ce = Math.min(e, sleepTime);
    if (ce > cs) intervals.push([cs, ce]);
  }

  intervals.sort((a, b) => a[0] - b[0]);
  let occupiedWake = 0;
  let curS = -1;
  let curE = -1;
  for (const [s, e] of intervals) {
    if (curS === -1) {
      curS = s;
      curE = e;
    } else if (s <= curE) {
      curE = Math.max(curE, e);
    } else {
      occupiedWake += curE - curS;
      curS = s;
      curE = e;
    }
  }
  if (curS !== -1) occupiedWake += curE - curS;

  const wakeDuration = Math.max(0, sleepTime - wakeStart);
  const freeMinutes = Math.max(0, wakeDuration - occupiedWake);

  return {
    totalMinutes: totalScheduled,
    optionalMinutes: totalOptional,
    freeMinutes,
    wakeMinutes: wakeDuration,
    gridMinutes: Math.max(0, dayEnd - dayStart),
    byCategory,
  };
}

// ---------------------------------------------------------------------------
// State storage + SSE broadcast
// ---------------------------------------------------------------------------

const sseClients = new Set();

function broadcast(event, payload) {
  const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(data);
    } catch {
      sseClients.delete(res);
    }
  }
}

function readState() {
  if (!fs.existsSync(DATA_FILE)) {
    throw new Error('Arquivo de dados routines.json não encontrado.');
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

let lastBackupAt = 0;

function writeState(state, source = 'api') {
  state.updatedAt = new Date().toISOString();
  const json = JSON.stringify(state, null, 2);

  // Periodic lightweight backup (at most once every 5 minutes, keep last 20)
  const now = Date.now();
  if (fs.existsSync(DATA_FILE) && now - lastBackupAt > 5 * 60 * 1000) {
    lastBackupAt = now;
    try {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      fs.copyFileSync(DATA_FILE, path.join(BACKUP_DIR, `routines-${stamp}.json`));
      const files = fs.readdirSync(BACKUP_DIR).sort();
      while (files.length > 20) {
        const oldest = files.shift();
        fs.unlinkSync(path.join(BACKUP_DIR, oldest));
      }
    } catch {
      // Non-fatal
    }
  }

  const tmpFile = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, json, 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);

  broadcast('state-updated', {
    updatedAt: state.updatedAt,
    source,
  });

  return state;
}

function formatDuration(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h${String(m).padStart(2, '0')}`;
}

function buildMarkdownSummary(state) {
  const catMap = Object.fromEntries((state.categories || []).map((c) => [c.id, c.name]));
  const lines = [];
  lines.push(`# Cronograma de Rotinas`);
  lines.push(`Atualizado em: ${state.updatedAt}`);
  lines.push('');

  for (const r of state.routines || []) {
    const stats = computeRoutineStats(r, state.settings);
    lines.push(`## ${r.name}${r.subtitle ? ` — ${r.subtitle}` : ''}`);
    lines.push(`- Visível na comparação: ${r.visible ? 'Sim' : 'Não'}`);
    lines.push(`- Ocupado: ${formatDuration(stats.totalMinutes)} | Livre (acordado): ${formatDuration(stats.freeMinutes)}`);
    const blocks = [...(r.blocks || [])].sort(
      (a, b) => parseTimeToMinutes(a.start) - parseTimeToMinutes(b.start)
    );
    for (const b of blocks) {
      const cat = catMap[b.categoryId] || b.categoryId;
      const opt = b.optional ? ' [Opcional]' : '';
      const notes = b.notes ? ` — ${b.notes}` : '';
      lines.push(`  - ${b.start}–${b.end} | **${b.title}** (${cat})${opt}${notes}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// HTTP Utilities
// ---------------------------------------------------------------------------

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(body);
}

function sendText(res, status, text, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(status, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(text);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > 2 * 1024 * 1024) {
        reject(new Error('Payload muito grande (limite 2MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('JSON inválido no corpo da requisição.'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res, pathname) {
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = path.normalize(filePath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(PUBLIC_DIR, filePath);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    sendText(res, 403, 'Forbidden');
    return;
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      sendText(res, 404, 'Not Found');
      return;
    }
    const ext = path.extname(fullPath);
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
    });
    fs.createReadStream(fullPath).pipe(res);
  });
}

// ---------------------------------------------------------------------------
// API Router
// ---------------------------------------------------------------------------

async function handleApi(req, res, url) {
  const { pathname, searchParams } = url;
  const method = req.method;

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  // SSE stream
  if (method === 'GET' && pathname === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    sseClients.add(res);
    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25000);
    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
    return;
  }

  if (method === 'GET' && pathname === '/api/health') {
    sendJson(res, 200, { ok: true, service: 'rotinas', port: PORT, time: new Date().toISOString() });
    return;
  }

  // GET /api/state
  if (method === 'GET' && pathname === '/api/state') {
    const state = readState();
    const enriched = {
      ...state,
      routines: (state.routines || []).map((r) => ({
        ...r,
        stats: computeRoutineStats(r, state.settings),
      })),
    };
    sendJson(res, 200, enriched);
    return;
  }

  // PUT /api/state (replace entire state)
  if (method === 'PUT' && pathname === '/api/state') {
    const body = await readJsonBody(req);
    if (!Array.isArray(body.routines) || !Array.isArray(body.categories)) {
      sendJson(res, 400, { error: 'Estado inválido: routines e categories devem ser arrays.' });
      return;
    }
    const clean = {
      version: body.version || 1,
      settings: body.settings || readState().settings,
      categories: body.categories,
      routines: body.routines.map((r) => ({
        id: r.id || makeId('rt'),
        name: String(r.name || 'Rotina').trim(),
        subtitle: r.subtitle ? String(r.subtitle).trim() : '',
        color: r.color || '#1a73e8',
        visible: r.visible !== false,
        blocks: (r.blocks || []).map(normalizeBlock),
      })),
      taskBank: Array.isArray(body.taskBank) ? body.taskBank : [],
      weekPlan: body.weekPlan || {},
    };
    const saved = writeState(clean, searchParams.get('source') || 'ui');
    sendJson(res, 200, saved);
    return;
  }

  // GET /api/export/summary (Markdown summary for AI or quick copy)
  if (method === 'GET' && pathname === '/api/export/summary') {
    const state = readState();
    sendText(res, 200, buildMarkdownSummary(state), 'text/markdown; charset=utf-8');
    return;
  }

  // PUT /api/settings
  if ((method === 'PUT' || method === 'PATCH') && pathname === '/api/settings') {
    const body = await readJsonBody(req);
    const state = readState();
    state.settings = { ...state.settings, ...body };
    writeState(state, 'settings');
    sendJson(res, 200, state.settings);
    return;
  }

  // PUT /api/week
  if ((method === 'PUT' || method === 'PATCH') && pathname === '/api/week') {
    const body = await readJsonBody(req);
    const state = readState();
    state.weekPlan = { ...state.weekPlan, ...body };
    writeState(state, 'week');
    sendJson(res, 200, state.weekPlan);
    return;
  }

  // GET /api/routines
  if (method === 'GET' && pathname === '/api/routines') {
    const state = readState();
    sendJson(
      res,
      200,
      state.routines.map((r) => ({ ...r, stats: computeRoutineStats(r, state.settings) }))
    );
    return;
  }

  // POST /api/routines
  if (method === 'POST' && pathname === '/api/routines') {
    const body = await readJsonBody(req);
    const state = readState();
    const routine = {
      id: body.id || makeId('rt'),
      name: String(body.name || 'Nova Rotina').trim(),
      subtitle: body.subtitle ? String(body.subtitle).trim() : '',
      color: body.color || '#1a73e8',
      visible: body.visible !== false,
      blocks: Array.isArray(body.blocks) ? body.blocks.map(normalizeBlock) : [],
    };
    state.routines.push(routine);
    writeState(state, 'routine-create');
    sendJson(res, 201, { ...routine, stats: computeRoutineStats(routine, state.settings) });
    return;
  }

  // POST /api/routines/:id/duplicate
  const dupMatch = pathname.match(/^\/api\/routines\/([^/]+)\/duplicate$/);
  if (method === 'POST' && dupMatch) {
    const routineId = decodeURIComponent(dupMatch[1]);
    const body = await readJsonBody(req);
    const state = readState();
    const orig = state.routines.find((r) => r.id === routineId);
    if (!orig) return sendJson(res, 404, { error: 'Rotina não encontrada.' });

    const copy = {
      id: makeId('rt'),
      name: body.name ? String(body.name).trim() : `${orig.name} (Cópia)`,
      subtitle: body.subtitle !== undefined ? String(body.subtitle).trim() : orig.subtitle,
      color: body.color || orig.color,
      visible: true,
      blocks: orig.blocks.map((b) => ({ ...b, id: makeId('blk') })),
    };
    const idx = state.routines.findIndex((r) => r.id === routineId);
    state.routines.splice(idx + 1, 0, copy);
    writeState(state, 'routine-duplicate');
    sendJson(res, 201, { ...copy, stats: computeRoutineStats(copy, state.settings) });
    return;
  }

  // POST /api/routines/:id/blocks
  const addBlkMatch = pathname.match(/^\/api\/routines\/([^/]+)\/blocks$/);
  if (method === 'POST' && addBlkMatch) {
    const routineId = decodeURIComponent(addBlkMatch[1]);
    const body = await readJsonBody(req);
    const state = readState();
    const routine = state.routines.find((r) => r.id === routineId);
    if (!routine) return sendJson(res, 404, { error: 'Rotina não encontrada.' });

    const block = normalizeBlock(body);
    routine.blocks.push(block);
    writeState(state, 'block-create');
    sendJson(res, 201, block);
    return;
  }

  // PATCH/DELETE /api/routines/:id/blocks/:blockId
  const blkMatch = pathname.match(/^\/api\/routines\/([^/]+)\/blocks\/([^/]+)$/);
  if (blkMatch) {
    const routineId = decodeURIComponent(blkMatch[1]);
    const blockId = decodeURIComponent(blkMatch[2]);
    const state = readState();
    const routine = state.routines.find((r) => r.id === routineId);
    if (!routine) return sendJson(res, 404, { error: 'Rotina não encontrada.' });
    const blkIdx = routine.blocks.findIndex((b) => b.id === blockId);
    if (blkIdx === -1) return sendJson(res, 404, { error: 'Bloco não encontrado.' });

    if (method === 'DELETE') {
      const [removed] = routine.blocks.splice(blkIdx, 1);
      writeState(state, 'block-delete');
      sendJson(res, 200, { deleted: removed });
      return;
    }

    if (method === 'PATCH' || method === 'PUT') {
      const body = await readJsonBody(req);
      const merged = normalizeBlock({ ...routine.blocks[blkIdx], ...body, id: blockId });
      if (body.targetRoutineId && body.targetRoutineId !== routineId) {
        const target = state.routines.find((r) => r.id === body.targetRoutineId);
        if (!target) return sendJson(res, 404, { error: 'Rotina de destino não encontrada.' });
        routine.blocks.splice(blkIdx, 1);
        target.blocks.push(merged);
      } else {
        routine.blocks[blkIdx] = merged;
      }
      writeState(state, 'block-update');
      sendJson(res, 200, merged);
      return;
    }
  }

  // GET/PATCH/DELETE /api/routines/:id
  const rtMatch = pathname.match(/^\/api\/routines\/([^/]+)$/);
  if (rtMatch) {
    const routineId = decodeURIComponent(rtMatch[1]);
    const state = readState();
    const idx = state.routines.findIndex((r) => r.id === routineId);
    if (idx === -1) return sendJson(res, 404, { error: 'Rotina não encontrada.' });

    if (method === 'GET') {
      const r = state.routines[idx];
      sendJson(res, 200, { ...r, stats: computeRoutineStats(r, state.settings) });
      return;
    }

    if (method === 'PATCH' || method === 'PUT') {
      const body = await readJsonBody(req);
      const cur = state.routines[idx];
      const updated = {
        ...cur,
        name: body.name !== undefined ? String(body.name).trim() : cur.name,
        subtitle: body.subtitle !== undefined ? String(body.subtitle).trim() : cur.subtitle,
        color: body.color !== undefined ? body.color : cur.color,
        visible: body.visible !== undefined ? Boolean(body.visible) : cur.visible,
        blocks: Array.isArray(body.blocks) ? body.blocks.map(normalizeBlock) : cur.blocks,
      };
      state.routines[idx] = updated;
      writeState(state, 'routine-update');
      sendJson(res, 200, { ...updated, stats: computeRoutineStats(updated, state.settings) });
      return;
    }

    if (method === 'DELETE') {
      if (state.routines.length <= 1) {
        return sendJson(res, 400, { error: 'Mantenha pelo menos uma rotina.' });
      }
      const [removed] = state.routines.splice(idx, 1);
      // Reassign weekPlan entries pointing to deleted routine
      const fallbackId = state.routines[0].id;
      for (const day of Object.keys(state.weekPlan || {})) {
        if (state.weekPlan[day] === routineId) {
          state.weekPlan[day] = fallbackId;
        }
      }
      writeState(state, 'routine-delete');
      sendJson(res, 200, { deleted: removed });
      return;
    }
  }

  // Task Bank endpoints
  if (method === 'GET' && pathname === '/api/tasks') {
    sendJson(res, 200, readState().taskBank || []);
    return;
  }

  if (method === 'POST' && pathname === '/api/tasks') {
    const body = await readJsonBody(req);
    const state = readState();
    const task = {
      id: body.id || makeId('tsk'),
      title: String(body.title || 'Nova tarefa').trim(),
      duration: Math.max(10, Math.min(480, Number(body.duration) || 60)),
      categoryId: String(body.categoryId || 'estudo'),
      notes: body.notes ? String(body.notes).trim() : '',
      optional: Boolean(body.optional),
    };
    state.taskBank = state.taskBank || [];
    state.taskBank.push(task);
    writeState(state, 'task-create');
    sendJson(res, 201, task);
    return;
  }

  const taskMatch = pathname.match(/^\/api\/tasks\/([^/]+)$/);
  if (method === 'DELETE' && taskMatch) {
    const taskId = decodeURIComponent(taskMatch[1]);
    const state = readState();
    const idx = (state.taskBank || []).findIndex((t) => t.id === taskId);
    if (idx === -1) return sendJson(res, 404, { error: 'Tarefa não encontrada.' });
    const [removed] = state.taskBank.splice(idx, 1);
    writeState(state, 'task-delete');
    sendJson(res, 200, { deleted: removed });
    return;
  }

  // Categories endpoints
  if (method === 'GET' && pathname === '/api/categories') {
    sendJson(res, 200, readState().categories || []);
    return;
  }

  if (method === 'POST' && pathname === '/api/categories') {
    const body = await readJsonBody(req);
    const state = readState();
    const cat = {
      id: body.id || makeId('cat'),
      name: String(body.name || 'Categoria').trim(),
      color: body.color || '#1a73e8',
    };
    state.categories.push(cat);
    writeState(state, 'category-create');
    sendJson(res, 201, cat);
    return;
  }

  sendJson(res, 404, { error: `Endpoint não encontrado: ${method} ${pathname}` });
}

// ---------------------------------------------------------------------------
// Server Bootstrap
// ---------------------------------------------------------------------------

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
    } else {
      serveStatic(req, res, url.pathname);
    }
  } catch (err) {
    console.error('[error]', err);
    if (!res.headersSent) {
      sendJson(res, 400, { error: err.message || 'Erro interno no servidor.' });
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Rotinas server listening on http://${HOST}:${PORT}`);
});
