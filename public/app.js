(() => {
  'use strict';

  // -------------------------------------------------------------------------
  // State & Constants
  // -------------------------------------------------------------------------
  const WEEK_DAYS = [
    { key: 'seg', label: 'Segunda', short: 'SEG' },
    { key: 'ter', label: 'Terça', short: 'TER' },
    { key: 'qua', label: 'Quarta', short: 'QUA' },
    { key: 'qui', label: 'Quinta', short: 'QUI' },
    { key: 'sex', label: 'Sexta', short: 'SEX' },
    { key: 'sab', label: 'Sábado', short: 'SÁB' },
    { key: 'dom', label: 'Domingo', short: 'DOM' },
  ];

  let appState = null;
  let currentView = 'compare'; // 'compare' | 'week' | 'summary'
  let undoStack = [];
  let isSavingLocal = false;
  let lastLocalSaveAt = 0;

  // Pointer drag/resize state
  let activeDrag = null;

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function parseMin(str) {
    const [h, m] = String(str || '00:00').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  }

  function fmtTime(mins) {
    const c = Math.max(0, Math.min(1440, Math.round(mins)));
    const h = Math.floor(c / 60);
    const m = c % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function fmtDur(mins) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h${String(m).padStart(2, '0')}`;
  }

  function snapMin(mins) {
    const step = appState?.settings?.snapMinutes || 10;
    return Math.round(mins / step) * step;
  }

  function hexToRgba(hex, alpha) {
    const clean = (hex || '#1a73e8').replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean.padEnd(6, '0');
    const n = parseInt(full, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function getCategory(id) {
    return (appState?.categories || []).find((c) => c.id === id) || {
      id: 'pessoal',
      name: 'Pessoal',
      color: '#1a73e8',
    };
  }

  function getRoutine(id) {
    return (appState?.routines || []).find((r) => r.id === id);
  }

  function getHourHeight() {
    if (window.matchMedia('print').matches) return 32;
    return Number(appState?.settings?.hourHeight || 58);
  }

  function minutesToPx(mins) {
    const startMin = (appState?.settings?.startHour ?? 5) * 60;
    return ((mins - startMin) / 60) * getHourHeight();
  }

  function pxToMinutes(px) {
    const startMin = (appState?.settings?.startHour ?? 5) * 60;
    return startMin + (px / getHourHeight()) * 60;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(msg) {
    const container = $('#toast-container');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s';
      setTimeout(() => el.remove(), 220);
    }, 2400);
  }

  function computeLocalStats(routine) {
    const wakeStart = parseMin(appState?.settings?.wakeTime || '05:40');
    const sleepTime = parseMin(appState?.settings?.sleepTime || '22:00');
    const byCategory = {};
    let total = 0;
    let optional = 0;
    const intervals = [];

    for (const blk of routine.blocks || []) {
      const s = parseMin(blk.start);
      const e = parseMin(blk.end);
      if (e <= s) continue;
      total += e - s;
      if (blk.optional) optional += e - s;
      byCategory[blk.categoryId] = (byCategory[blk.categoryId] || 0) + (e - s);
      const cs = Math.max(s, wakeStart);
      const ce = Math.min(e, sleepTime);
      if (ce > cs) intervals.push([cs, ce]);
    }

    intervals.sort((a, b) => a[0] - b[0]);
    let occ = 0;
    let cs = -1;
    let ce = -1;
    for (const [s, e] of intervals) {
      if (cs === -1) { cs = s; ce = e; }
      else if (s <= ce) ce = Math.max(ce, e);
      else { occ += ce - cs; cs = s; ce = e; }
    }
    if (cs !== -1) occ += ce - cs;

    const wakeDur = Math.max(0, sleepTime - wakeStart);
    return {
      totalMinutes: total,
      optionalMinutes: optional,
      freeMinutes: Math.max(0, wakeDur - occ),
      wakeMinutes: wakeDur,
      byCategory,
    };
  }

  // Overlap layout (Google Calendar side-by-side columns for overlapping blocks)
  function layoutBlocks(blocks) {
    const sorted = [...blocks]
      .map((b) => ({ block: b, start: parseMin(b.start), end: parseMin(b.end) }))
      .filter((x) => x.end > x.start)
      .sort((a, b) => a.start - b.start || b.end - a.end);

    const clusters = [];
    let cluster = [];
    let clusterEnd = -1;

    for (const item of sorted) {
      if (cluster.length === 0 || item.start < clusterEnd) {
        cluster.push(item);
        clusterEnd = Math.max(clusterEnd, item.end);
      } else {
        clusters.push(cluster);
        cluster = [item];
        clusterEnd = item.end;
      }
    }
    if (cluster.length) clusters.push(cluster);

    const positioned = [];
    for (const group of clusters) {
      const cols = [];
      for (const item of group) {
        let placed = false;
        for (let i = 0; i < cols.length; i++) {
          if (cols[i][cols[i].length - 1].end <= item.start) {
            cols[i].push(item);
            item.col = i;
            placed = true;
            break;
          }
        }
        if (!placed) {
          item.col = cols.length;
          cols.push([item]);
        }
      }
      const totalCols = cols.length;
      for (const item of group) {
        positioned.push({
          ...item,
          colCount: totalCols,
        });
      }
    }
    return positioned;
  }

  // -------------------------------------------------------------------------
  // API Communication + Undo
  // -------------------------------------------------------------------------
  async function api(url, opts = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts,
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) {
      throw new Error(data?.error || `Erro HTTP ${res.status}`);
    }
    return data;
  }

  function pushUndoSnapshot() {
    if (!appState) return;
    undoStack.push(JSON.stringify(appState));
    if (undoStack.length > 30) undoStack.shift();
    $('#btn-undo').disabled = undoStack.length === 0;
  }

  async function saveFullState(toastMsg = null) {
    isSavingLocal = true;
    lastLocalSaveAt = Date.now();
    try {
      const payload = {
        version: appState.version || 1,
        settings: appState.settings,
        categories: appState.categories,
        routines: appState.routines.map(({ stats, ...rest }) => rest),
        taskBank: appState.taskBank,
        weekPlan: appState.weekPlan,
      };
      await api('/api/state?source=ui', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      if (toastMsg) toast(toastMsg);
    } catch (err) {
      toast(`Erro ao salvar: ${err.message}`);
    } finally {
      isSavingLocal = false;
    }
  }

  async function loadState(silent = false) {
    try {
      appState = await api('/api/state');
      applySettingsToUI();
      renderAll();
      if (!silent) {
        scrollToWakeTime();
      }
    } catch (err) {
      toast(`Erro ao carregar dados: ${err.message}`);
    }
  }

  function connectSSE() {
    const statusEl = $('#sync-status');
    const es = new EventSource('/api/events');

    es.addEventListener('connected', () => {
      statusEl.classList.remove('offline');
      statusEl.innerHTML = '<span class="sync-dot"></span> Online';
    });

    es.addEventListener('state-updated', (e) => {
      // Avoid double-reloading immediately after our own PUT
      if (isSavingLocal || Date.now() - lastLocalSaveAt < 900) return;
      let payload = {};
      try { payload = JSON.parse(e.data); } catch {}
      loadState(true).then(() => {
        if (payload.source !== 'ui') {
          toast('Cronograma atualizado em tempo real');
        }
      });
    });

    es.onerror = () => {
      statusEl.classList.add('offline');
      statusEl.innerHTML = '<span class="sync-dot"></span> Reconectando...';
    };
  }

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------
  function applySettingsToUI() {
    const s = appState.settings || {};
    document.documentElement.style.setProperty('--hour-h', `${s.hourHeight || 58}px`);

    const startSel = $('#setting-start-hour');
    const endSel = $('#setting-end-hour');
    if (startSel.options.length === 0) {
      for (let h = 0; h <= 12; h++) {
        startSel.add(new Option(`${String(h).padStart(2, '0')}:00`, String(h)));
      }
      for (let h = 18; h <= 24; h++) {
        endSel.add(new Option(`${String(h).padStart(2, '0')}:00`, String(h)));
      }
    }
    startSel.value = String(s.startHour ?? 5);
    endSel.value = String(s.endHour ?? 23);
    $('#setting-snap').value = String(s.snapMinutes ?? 10);
    $('#setting-zoom').value = String(s.hourHeight ?? 58);
  }

  function renderAll() {
    if (!appState) return;
    renderSidebarRoutines();
    renderTaskBank();
    renderPrintMeta();

    const calView = $('#calendar-view');
    const sumView = $('#summary-view');

    if (currentView === 'summary') {
      calView.style.display = 'none';
      sumView.style.display = 'block';
      renderSummaryView();
    } else {
      calView.style.display = 'flex';
      sumView.style.display = 'none';
      renderCalendarGrid();
    }
  }

  function getTodayKey() {
    // JS getDay(): 0 = Sun, 1 = Mon ... 6 = Sat
    const map = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
    return map[new Date().getDay()];
  }

  function renderSidebarRoutines() {
    const list = $('#routine-list');
    list.innerHTML = '';

    for (const rt of appState.routines) {
      const li = document.createElement('li');
      li.className = 'routine-item';
      li.style.setProperty('--rt-color', rt.color || '#1a73e8');

      li.innerHTML = `
        <span class="routine-drag-handle" title="Arraste para aplicar este template em um dia da semana">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="5" r="2"/><circle cx="15" cy="5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="19" r="2"/><circle cx="15" cy="19" r="2"/></svg>
        </span>
        <input type="checkbox" class="routine-check" ${rt.visible ? 'checked' : ''} aria-label="Mostrar ${escapeHtml(rt.name)}" />
        <div class="routine-meta">
          <span class="routine-name">${escapeHtml(rt.name)}</span>
          <span class="routine-sub">${escapeHtml(rt.subtitle || `${rt.blocks.length} blocos`)}</span>
        </div>
        <div class="routine-actions">
          <button class="mini-icon-btn act-dup" title="Duplicar para comparar">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          </button>
          <button class="mini-icon-btn act-edit" title="Editar rotina">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
        </div>
      `;

      const check = $('.routine-check', li);
      check.addEventListener('change', () => {
        pushUndoSnapshot();
        rt.visible = check.checked;
        if (appState.routines.every((r) => !r.visible)) {
          rt.visible = true;
          check.checked = true;
          toast('Pelo menos uma rotina precisa ficar visível.');
          return;
        }
        renderAll();
        saveFullState();
      });

      $('.routine-meta', li).addEventListener('click', () => {
        check.checked = !check.checked;
        check.dispatchEvent(new Event('change'));
      });

      $('.routine-drag-handle', li).addEventListener('pointerdown', (e) => {
        startTemplateDayDrag(e, rt, false);
      });

      $('.act-dup', li).addEventListener('click', (e) => {
        e.stopPropagation();
        duplicateRoutine(rt.id);
      });

      $('.act-edit', li).addEventListener('click', (e) => {
        e.stopPropagation();
        openRoutineModal(rt);
      });

      list.appendChild(li);
    }
  }

  function renderWeekTemplateTray() {
    const tray = $('#week-template-tray');
    if (currentView !== 'week') {
      tray.style.display = 'none';
      return;
    }
    tray.style.display = 'flex';
    const todayInfo = WEEK_DAYS.find((d) => d.key === getTodayKey());
    tray.innerHTML = `
      <span class="tray-label">Templates (arraste p/ um dia ou clique p/ aplicar em ${todayInfo?.label || 'Hoje'}):</span>
      <div class="tray-pills"></div>
    `;
    const pillsWrap = $('.tray-pills', tray);

    for (const rt of appState.routines) {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'template-pill';
      pill.style.setProperty('--tpl-color', rt.color || '#1a73e8');
      pill.title = `Arraste para qualquer dia da semana ou clique para aplicar em ${todayInfo?.label || 'Hoje'}`;
      pill.innerHTML = `<span class="template-pill-dot"></span><span>${escapeHtml(rt.name)}</span>`;
      pill.addEventListener('pointerdown', (e) => startTemplateDayDrag(e, rt, true));
      pillsWrap.appendChild(pill);
    }
  }

  function renderTaskBank() {
    const bank = $('#task-bank');
    bank.innerHTML = '';

    for (const tsk of appState.taskBank || []) {
      const cat = getCategory(tsk.categoryId);
      const el = document.createElement('div');
      el.className = 'task-chip';
      el.style.setProperty('--cat-color', cat.color);
      el.innerHTML = `
        <div class="task-chip-info">
          <span class="task-chip-title">${escapeHtml(tsk.title)}</span>
          <span class="task-chip-dur">${fmtDur(tsk.duration)} · ${escapeHtml(cat.name)}</span>
        </div>
        <button class="task-chip-del" title="Remover do banco">&times;</button>
      `;

      $('.task-chip-del', el).addEventListener('click', (e) => {
        e.stopPropagation();
        pushUndoSnapshot();
        appState.taskBank = appState.taskBank.filter((t) => t.id !== tsk.id);
        renderTaskBank();
        saveFullState('Tarefa removida');
      });

      el.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.task-chip-del')) return;
        startTaskBankDrag(e, tsk);
      });

      bank.appendChild(el);
    }
  }

  function getActiveColumns() {
    if (currentView === 'week') {
      return WEEK_DAYS.map((d) => {
        const rtId = appState.weekPlan?.[d.key] || appState.routines[0]?.id;
        const rt = getRoutine(rtId) || appState.routines[0];
        return {
          colKey: `week_${d.key}`,
          weekDay: d,
          routine: rt,
        };
      });
    }
    const visible = appState.routines.filter((r) => r.visible);
    const list = visible.length ? visible : appState.routines.slice(0, 1);
    return list.map((rt) => ({
      colKey: rt.id,
      weekDay: null,
      routine: rt,
    }));
  }

  function renderCalendarGrid() {
    renderWeekTemplateTray();
    const startH = appState.settings?.startHour ?? 5;
    const endH = appState.settings?.endHour ?? 23;
    const totalHours = Math.max(1, endH - startH);
    const hourH = getHourHeight();
    const todayKey = getTodayKey();

    const cols = getActiveColumns();
    const headerRow = $('#calendar-columns-header');
    const timeGutter = $('#time-gutter');
    const colsContainer = $('#columns-container');

    // 1. Header row
    headerRow.innerHTML = `<div class="gutter-header">Horário</div>`;
    for (const col of cols) {
      const rt = col.routine;
      const stats = computeLocalStats(rt);
      const colH = document.createElement('div');
      colH.className = 'col-header';
      colH.style.setProperty('--col-color', rt.color || '#1a73e8');
      if (col.weekDay) {
        colH.dataset.weekDay = col.weekDay.key;
        if (col.weekDay.key === todayKey) colH.classList.add('is-today');
      }

      // Stacked mini bar
      const segs = Object.entries(stats.byCategory)
        .sort((a, b) => b[1] - a[1])
        .map(([catId, mins]) => {
          const cat = getCategory(catId);
          const pct = stats.wakeMinutes > 0 ? Math.min(100, (mins / stats.wakeMinutes) * 100) : 0;
          return `<div style="width:${pct.toFixed(1)}%;background:${cat.color}" title="${escapeHtml(cat.name)}: ${fmtDur(mins)}"></div>`;
        })
        .join('');

      if (col.weekDay) {
        const isToday = col.weekDay.key === todayKey;
        const options = appState.routines
          .map((r) => `<option value="${r.id}" ${r.id === rt.id ? 'selected' : ''}>${escapeHtml(r.name)}</option>`)
          .join('');
        colH.innerHTML = `
          <div class="col-header-top">
            <div class="col-title-wrap" style="width:100%">
              <div class="week-day-header-row">
                <span class="week-day-badge">${col.weekDay.label}</span>
                ${isToday ? '<span class="today-pill">HOJE</span>' : ''}
              </div>
              <select class="week-routine-select" data-day="${col.weekDay.key}">${options}</select>
            </div>
          </div>
          <div class="col-stats-bar">${segs}</div>
          <div class="col-stats-text">
            <span>Ocupado: <strong>${fmtDur(stats.totalMinutes)}</strong></span>
            <span>Livre: <strong>${fmtDur(stats.freeMinutes)}</strong></span>
          </div>
        `;
        $('.week-routine-select', colH).addEventListener('change', (e) => {
          pushUndoSnapshot();
          appState.weekPlan = appState.weekPlan || {};
          appState.weekPlan[col.weekDay.key] = e.target.value;
          renderAll();
          saveFullState(`${col.weekDay.label} atualizada`);
        });
      } else {
        colH.innerHTML = `
          <div class="col-header-top">
            <div class="col-title-wrap">
              <h3 class="col-title" title="${escapeHtml(rt.name)}">${escapeHtml(rt.name)}</h3>
              <p class="col-subtitle" title="${escapeHtml(rt.subtitle)}">${escapeHtml(rt.subtitle || ' ')}</p>
            </div>
            <div class="col-header-actions">
              <button class="mini-icon-btn col-add" title="Adicionar bloco nesta rotina">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              </button>
              <button class="mini-icon-btn col-dup" title="Duplicar rotina para comparar">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              </button>
            </div>
          </div>
          <div class="col-stats-bar">${segs}</div>
          <div class="col-stats-text">
            <span>Ocupado: <strong>${fmtDur(stats.totalMinutes)}</strong></span>
            <span>Livre: <strong>${fmtDur(stats.freeMinutes)}</strong></span>
          </div>
        `;
        $('.col-add', colH).addEventListener('click', () => {
          openBlockModal({ routineId: rt.id, start: '08:00', end: '09:00' });
        });
        $('.col-dup', colH).addEventListener('click', () => {
          duplicateRoutine(rt.id);
        });
      }

      headerRow.appendChild(colH);
    }

    // 2. Time Gutter
    timeGutter.innerHTML = '';
    timeGutter.style.height = `calc(${totalHours} * var(--hour-h))`;
    for (let h = startH; h < endH; h++) {
      const div = document.createElement('div');
      div.className = 'time-label';
      div.innerHTML = `<span>${String(h).padStart(2, '0')}:00</span>`;
      timeGutter.appendChild(div);
    }

    // 3. Routine Columns
    colsContainer.innerHTML = '';
    const isDark = document.documentElement.dataset.theme === 'dark';
    const wakeMin = parseMin(appState.settings?.wakeTime || '05:40');
    const sleepMin = parseMin(appState.settings?.sleepTime || '22:00');
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();

    for (const col of cols) {
      const rt = col.routine;
      const colEl = document.createElement('div');
      colEl.className = 'routine-column';
      colEl.dataset.routineId = rt.id;
      colEl.dataset.colKey = col.colKey;
      if (col.weekDay) colEl.dataset.weekDay = col.weekDay.key;
      colEl.style.height = `calc(${totalHours} * var(--hour-h))`;

      // Hour slots background
      for (let h = startH; h < endH; h++) {
        const slot = document.createElement('div');
        slot.className = 'hour-slot';
        colEl.appendChild(slot);
      }

      // Subtle wake/sleep lines
      if (wakeMin >= startH * 60 && wakeMin <= endH * 60) {
        const line = document.createElement('div');
        line.className = 'boundary-line';
        const wakeHrs = (wakeMin - startH * 60) / 60;
        line.style.top = `calc(${wakeHrs} * var(--hour-h))`;
        line.innerHTML = `<span>Acordar ${fmtTime(wakeMin)}</span>`;
        colEl.appendChild(line);
      }
      if (sleepMin >= startH * 60 && sleepMin <= endH * 60) {
        const line = document.createElement('div');
        line.className = 'boundary-line';
        const sleepHrs = (sleepMin - startH * 60) / 60;
        line.style.top = `calc(${sleepHrs} * var(--hour-h))`;
        line.innerHTML = `<span>Dormir ${fmtTime(sleepMin)}</span>`;
        colEl.appendChild(line);
      }

      // Current time red line
      if (nowMin >= startH * 60 && nowMin <= endH * 60) {
        const nowEl = document.createElement('div');
        nowEl.className = 'now-line';
        const nowHrs = (nowMin - startH * 60) / 60;
        nowEl.style.top = `calc(${nowHrs} * var(--hour-h))`;
        colEl.appendChild(nowEl);
      }

      // Render positioned event blocks
      const laidOut = layoutBlocks(rt.blocks || []);
      for (const item of laidOut) {
        const blk = item.block;
        const cat = getCategory(blk.categoryId);
        const clampedStart = Math.max(item.start, startH * 60);
        const clampedEnd = Math.min(item.end, endH * 60);
        if (clampedEnd <= clampedStart) continue;

        const startHrs = (clampedStart - startH * 60) / 60;
        const durHrs = (clampedEnd - clampedStart) / 60;
        const height = Math.max(18, durHrs * hourH - 2);
        const dur = item.end - item.start;

        const widthPct = 100 / item.colCount;
        const leftPct = item.col * widthPct;

        const el = document.createElement('div');
        el.className = 'event-block';
        if (blk.optional) el.classList.add('is-optional');
        if (height < 34) el.classList.add('compact');

        el.dataset.blockId = blk.id;
        el.dataset.routineId = rt.id;

        el.style.top = `calc(${startHrs} * var(--hour-h) + 1px)`;
        el.style.height = `max(16px, calc(${durHrs} * var(--hour-h) - 2px))`;
        el.style.left = `calc(${leftPct}% + 3px)`;
        el.style.width = `calc(${widthPct}% - 6px)`;
        el.style.setProperty('--blk-accent', cat.color);
        el.style.setProperty('--blk-bg', hexToRgba(cat.color, isDark ? 0.24 : 0.13));
        el.style.setProperty('--blk-border', hexToRgba(cat.color, isDark ? 0.42 : 0.3));
        el.style.setProperty('--blk-text', isDark ? '#f1f3f4' : '#1f1f1f');

        const notesHtml = height >= 68 && blk.notes
          ? `<div class="event-notes">${escapeHtml(blk.notes)}</div>`
          : '';
        const optHtml = height >= 52 && blk.optional
          ? `<span class="event-opt-badge">Opcional</span>`
          : '';

        el.innerHTML = `
          <div class="resize-handle top" data-edge="top"></div>
          <div class="event-title">${escapeHtml(blk.title)}</div>
          <div class="event-time">${blk.start}–${blk.end}${height >= 36 ? ` (${fmtDur(dur)})` : ''}</div>
          ${optHtml}
          ${notesHtml}
          <div class="resize-handle bottom" data-edge="bottom"></div>
        `;

        el.addEventListener('pointerdown', (e) => handleBlockPointerDown(e, rt.id, blk, el));
        colEl.appendChild(el);
      }

      // Click empty space to create a block
      colEl.addEventListener('click', (e) => {
        if (e.target.closest('.event-block')) return;
        const rect = colEl.getBoundingClientRect();
        const y = e.clientY - rect.top;
        const clickedMin = snapMin(pxToMinutes(y));
        const endMin = Math.min(endH * 60, clickedMin + 60);
        if (endMin > clickedMin) {
          openBlockModal({
            routineId: rt.id,
            start: fmtTime(clickedMin),
            end: fmtTime(endMin),
          });
        }
      });

      colsContainer.appendChild(colEl);
    }
  }

  function renderSummaryView() {
    const view = $('#summary-view');
    const routines = appState.routines.filter((r) => r.visible);
    const list = routines.length ? routines : appState.routines;
    const cats = appState.categories || [];

    const cardsHtml = list.map((rt) => {
      const stats = computeLocalStats(rt);
      const catRows = Object.entries(stats.byCategory)
        .sort((a, b) => b[1] - a[1])
        .map(([catId, mins]) => {
          const cat = getCategory(catId);
          const pct = stats.wakeMinutes > 0 ? Math.min(100, (mins / stats.wakeMinutes) * 100) : 0;
          return `
            <div class="summary-cat-row">
              <span class="cat-dot" style="background:${cat.color}"></span>
              <span style="min-width:118px">${escapeHtml(cat.name)}</span>
              <div class="cat-bar-track"><div class="cat-bar-fill" style="width:${pct.toFixed(1)}%;background:${cat.color}"></div></div>
              <strong style="min-width:44px;text-align:right">${fmtDur(mins)}</strong>
            </div>
          `;
        })
        .join('');

      return `
        <div class="summary-card" style="--rt-color:${rt.color || '#1a73e8'}">
          <div>
            <h3>${escapeHtml(rt.name)}</h3>
            <p>${escapeHtml(rt.subtitle || 'Sem subtítulo')}</p>
          </div>
          <div class="summary-kpis">
            <div class="summary-kpi"><strong>${fmtDur(stats.totalMinutes)}</strong><span>Agendado</span></div>
            <div class="summary-kpi"><strong>${fmtDur(stats.freeMinutes)}</strong><span>Livre</span></div>
            <div class="summary-kpi"><strong>${fmtDur(stats.optionalMinutes)}</strong><span>Opcional</span></div>
          </div>
          <div class="summary-cat-list">${catRows || '<span style="color:var(--text-muted);font-size:12px">Sem blocos</span>'}</div>
        </div>
      `;
    }).join('');

    // Matrix rows
    const headerCols = list.map((r) => `<th>${escapeHtml(r.name)}</th>`).join('');
    const catMatrixRows = cats.map((cat) => {
      const cells = list.map((rt) => {
        const mins = computeLocalStats(rt).byCategory[cat.id] || 0;
        return `<td>${mins > 0 ? `<strong>${fmtDur(mins)}</strong>` : '<span style="color:var(--text-muted)">—</span>'}</td>`;
      }).join('');
      return `
        <tr>
          <td><span style="display:inline-flex;align-items:center;gap:8px"><span class="cat-dot" style="background:${cat.color}"></span>${escapeHtml(cat.name)}</span></td>
          ${cells}
        </tr>
      `;
    }).join('');

    const totalCells = list.map((rt) => `<td>${fmtDur(computeLocalStats(rt).totalMinutes)}</td>`).join('');
    const freeCells = list.map((rt) => `<td>${fmtDur(computeLocalStats(rt).freeMinutes)}</td>`).join('');

    view.innerHTML = `
      <div class="summary-header">
        <div>
          <h2>Resumo & Comparação de Rotinas</h2>
          <p style="margin:3px 0 0;color:var(--text-secondary);font-size:13px">
            Comparando ${list.length} rotina(s) marcada(s) · Janela acordado: ${appState.settings.wakeTime}–${appState.settings.sleepTime}
          </p>
        </div>
        <div style="display:flex;gap:8px">
          <button id="btn-copy-md" class="btn btn-outline">Copiar texto (Markdown)</button>
        </div>
      </div>

      <div class="summary-cards">${cardsHtml}</div>

      <div class="matrix-wrap">
        <table class="matrix-table">
          <thead>
            <tr>
              <th>Categoria</th>
              ${headerCols}
            </tr>
          </thead>
          <tbody>
            ${catMatrixRows}
            <tr class="total-row">
              <td>Total Agendado</td>
              ${totalCells}
            </tr>
            <tr class="total-row">
              <td>Tempo Livre (na janela acordado)</td>
              ${freeCells}
            </tr>
          </tbody>
        </table>
      </div>
    `;

    $('#btn-copy-md').addEventListener('click', async () => {
      try {
        const md = await api('/api/export/summary');
        await navigator.clipboard.writeText(md);
        toast('Resumo copiado em Markdown!');
      } catch {
        toast('Não foi possível copiar para a área de transferência.');
      }
    });
  }

  function renderPrintMeta() {
    const titleEl = $('#print-title');
    const subEl = $('#print-subtitle');
    const legendEl = $('#print-legend');
    const footerEl = $('#print-footer');

    const dateStr = new Date().toLocaleDateString('pt-BR', {
      day: '2-digit', month: 'long', year: 'numeric',
    });

    titleEl.textContent = currentView === 'week'
      ? 'MyCalendar — Cronograma Semanal'
      : 'MyCalendar — Comparação de Rotinas';
    subEl.textContent = `Gerado em ${dateStr} · Grade ${String(appState.settings.startHour).padStart(2, '0')}:00–${String(appState.settings.endHour).padStart(2, '0')}:00`;

    legendEl.innerHTML = (appState.categories || [])
      .map((c) => `<span class="print-legend-item"><span class="print-legend-dot" style="background:${c.color}"></span>${escapeHtml(c.name)}</span>`)
      .join('');

    const visible = appState.routines.filter((r) => r.visible);
    footerEl.innerHTML = visible
      .map((r) => {
        const st = computeLocalStats(r);
        return `<span><strong>${escapeHtml(r.name)}:</strong> ${fmtDur(st.totalMinutes)} agendado · ${fmtDur(st.freeMinutes)} livre</span>`;
      })
      .join('');
  }

  function scrollToWakeTime() {
    const scroll = $('#calendar-scroll');
    if (!scroll || !appState) return;
    const wakeMin = parseMin(appState.settings?.wakeTime || '05:40');
    const targetY = Math.max(0, minutesToPx(wakeMin - 30));
    scroll.scrollTop = targetY;
  }

  // -------------------------------------------------------------------------
  // Drag, Drop & Resize (Pointer Events — Mouse + Touch friendly)
  // -------------------------------------------------------------------------
  function findColumnAtPoint(clientX, clientY) {
    const cols = $$('.routine-column');
    for (const col of cols) {
      const rect = col.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top - 40 && clientY <= rect.bottom + 40) {
        return col;
      }
    }
    return null;
  }

  function handleBlockPointerDown(e, routineId, block, blockEl) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const resizeEdge = e.target.closest('.resize-handle')?.dataset.edge || null;

    // On touch, allow normal scroll unless resizing; tap opens modal cleanly
    if (e.pointerType === 'touch' && !resizeEdge) {
      let moved = false;
      const startX = e.clientX;
      const startY = e.clientY;
      const onMove = (ev) => {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 10) moved = true;
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (!moved) openBlockModal({ routineId, block });
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origStart = parseMin(block.start);
    const origEnd = parseMin(block.end);
    const duration = origEnd - origStart;
    const minGrid = (appState.settings.startHour ?? 5) * 60;
    const maxGrid = (appState.settings.endHour ?? 23) * 60;
    const step = appState.settings.snapMinutes || 10;

    let started = false;
    let ghostEl = null;
    let targetColEl = blockEl.closest('.routine-column');
    let previewStart = origStart;
    let previewEnd = origEnd;
    let isCopy = false;

    const ensureGhost = (colEl) => {
      if (ghostEl && ghostEl.parentElement !== colEl) {
        ghostEl.remove();
        ghostEl = null;
      }
      if (!ghostEl) {
        ghostEl = document.createElement('div');
        ghostEl.className = 'drag-ghost';
        colEl.appendChild(ghostEl);
      }
    };

    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!started && Math.hypot(dx, dy) < 5) return;

      if (!started) {
        started = true;
        blockEl.classList.add('is-dragging');
        document.body.style.userSelect = 'none';
      }

      isCopy = ev.altKey && !resizeEdge;
      const deltaMin = (dy / getHourHeight()) * 60;

      if (resizeEdge === 'bottom') {
        previewStart = origStart;
        previewEnd = Math.min(maxGrid, Math.max(origStart + step, snapMin(origEnd + deltaMin)));
      } else if (resizeEdge === 'top') {
        previewEnd = origEnd;
        previewStart = Math.max(minGrid, Math.min(origEnd - step, snapMin(origStart + deltaMin)));
      } else {
        const hoverCol = findColumnAtPoint(ev.clientX, ev.clientY);
        if (hoverCol) targetColEl = hoverCol;
        let ns = snapMin(origStart + deltaMin);
        ns = Math.max(minGrid, Math.min(maxGrid - duration, ns));
        previewStart = ns;
        previewEnd = ns + duration;
      }

      $$('.routine-column.drop-target').forEach((c) => c.classList.remove('drop-target'));
      if (targetColEl) {
        targetColEl.classList.add('drop-target');
        ensureGhost(targetColEl);
        const top = minutesToPx(previewStart);
        const h = Math.max(20, minutesToPx(previewEnd) - top - 2);
        ghostEl.style.top = `${top + 1}px`;
        ghostEl.style.height = `${h}px`;
        ghostEl.innerHTML = `
          <span class="drag-ghost-title">${isCopy ? '+ Copiar: ' : ''}${escapeHtml(block.title)}</span>
          <span class="drag-ghost-time">${fmtTime(previewStart)} – ${fmtTime(previewEnd)} (${fmtDur(previewEnd - previewStart)})</span>
        `;
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.body.style.userSelect = '';
      blockEl.classList.remove('is-dragging');
      $$('.routine-column.drop-target').forEach((c) => c.classList.remove('drop-target'));
      if (ghostEl) ghostEl.remove();

      if (!started) {
        openBlockModal({ routineId, block });
        return;
      }

      const targetRoutineId = targetColEl?.dataset.routineId || routineId;
      const changed =
        previewStart !== origStart ||
        previewEnd !== origEnd ||
        targetRoutineId !== routineId ||
        isCopy;

      if (!changed) return;

      pushUndoSnapshot();
      const srcRt = getRoutine(routineId);
      const dstRt = getRoutine(targetRoutineId);
      if (!srcRt || !dstRt) return;

      if (isCopy) {
        dstRt.blocks.push({
          ...block,
          id: `blk_${Math.random().toString(36).slice(2, 10)}`,
          start: fmtTime(previewStart),
          end: fmtTime(previewEnd),
        });
        renderAll();
        saveFullState(`Bloco copiado para ${dstRt.name}`);
      } else if (targetRoutineId !== routineId) {
        srcRt.blocks = srcRt.blocks.filter((b) => b.id !== block.id);
        dstRt.blocks.push({
          ...block,
          start: fmtTime(previewStart),
          end: fmtTime(previewEnd),
        });
        renderAll();
        saveFullState(`Movido para ${dstRt.name}`);
      } else {
        block.start = fmtTime(previewStart);
        block.end = fmtTime(previewEnd);
        renderAll();
        saveFullState(`${block.title}: ${block.start}–${block.end}`);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  function startTaskBankDrag(e, task) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();

    // If mobile drawer is open, close it once drag starts
    let started = false;
    const startX = e.clientX;
    const startY = e.clientY;
    const minGrid = (appState.settings.startHour ?? 5) * 60;
    const maxGrid = (appState.settings.endHour ?? 23) * 60;

    let pillEl = null;
    let ghostEl = null;
    let targetColEl = null;
    let dropStart = null;
    let dropEnd = null;

    const onMove = (ev) => {
      if (!started && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
      if (!started) {
        started = true;
        $('#app').classList.remove('mobile-sidebar-open');
        pillEl = document.createElement('div');
        pillEl.className = 'floating-drag-pill';
        pillEl.textContent = `${task.title} (${fmtDur(task.duration)})`;
        document.body.appendChild(pillEl);
        document.body.style.userSelect = 'none';
      }

      pillEl.style.left = `${ev.clientX}px`;
      pillEl.style.top = `${ev.clientY}px`;

      const col = findColumnAtPoint(ev.clientX, ev.clientY);
      $$('.routine-column.drop-target').forEach((c) => c.classList.remove('drop-target'));

      if (col) {
        targetColEl = col;
        col.classList.add('drop-target');
        const rect = col.getBoundingClientRect();
        const y = ev.clientY - rect.top;
        let s = snapMin(pxToMinutes(y) - task.duration / 2);
        s = Math.max(minGrid, Math.min(maxGrid - task.duration, s));
        dropStart = s;
        dropEnd = s + task.duration;

        if (ghostEl && ghostEl.parentElement !== col) {
          ghostEl.remove();
          ghostEl = null;
        }
        if (!ghostEl) {
          ghostEl = document.createElement('div');
          ghostEl.className = 'drag-ghost';
          col.appendChild(ghostEl);
        }
        const top = minutesToPx(dropStart);
        const h = Math.max(20, minutesToPx(dropEnd) - top - 2);
        ghostEl.style.top = `${top + 1}px`;
        ghostEl.style.height = `${h}px`;
        ghostEl.innerHTML = `
          <span class="drag-ghost-title">+ ${escapeHtml(task.title)}</span>
          <span class="drag-ghost-time">${fmtTime(dropStart)} – ${fmtTime(dropEnd)}</span>
        `;
      } else {
        targetColEl = null;
        if (ghostEl) { ghostEl.remove(); ghostEl = null; }
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.body.style.userSelect = '';
      if (pillEl) pillEl.remove();
      if (ghostEl) ghostEl.remove();
      $$('.routine-column.drop-target').forEach((c) => c.classList.remove('drop-target'));

      if (!started) {
        // Click on task bank item opens quick-create modal with that template
        const firstRt = appState.routines.find((r) => r.visible) || appState.routines[0];
        openBlockModal({
          routineId: firstRt.id,
          start: '19:30',
          end: fmtTime(19 * 60 + 30 + task.duration),
          title: task.title,
          categoryId: task.categoryId,
          notes: task.notes || '',
          optional: task.optional,
        });
        return;
      }

      if (targetColEl && dropStart !== null) {
        const rt = getRoutine(targetColEl.dataset.routineId);
        if (!rt) return;
        pushUndoSnapshot();
        rt.blocks.push({
          id: `blk_${Math.random().toString(36).slice(2, 10)}`,
          title: task.title,
          start: fmtTime(dropStart),
          end: fmtTime(dropEnd),
          categoryId: task.categoryId,
          notes: task.notes || '',
          optional: Boolean(task.optional),
        });
        renderAll();
        saveFullState(`"${task.title}" adicionado em ${rt.name}`);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  // Drag a full day template (routine) onto any weekday column in Week view
  function switchView(viewName) {
    currentView = viewName;
    $$('.view-tab').forEach((b) => {
      const active = b.dataset.view === viewName;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    renderAll();
  }

  function findWeekDayAtPoint(clientX, clientY) {
    const candidates = $$('.col-header[data-week-day], .routine-column[data-week-day]');
    for (const el of candidates) {
      const rect = el.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
        return el.dataset.weekDay;
      }
    }
    return null;
  }

  function startTemplateDayDrag(e, routine, clickAppliesToToday) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.stopPropagation();

    const startX = e.clientX;
    const startY = e.clientY;
    let started = false;
    let pillEl = null;
    let hoveredDay = null;
    let dropBannerEl = null;

    const clearHover = () => {
      $$('.template-drop-hover').forEach((el) => el.classList.remove('template-drop-hover'));
      $$('.view-tab.drag-hover').forEach((el) => el.classList.remove('drag-hover'));
      if (dropBannerEl) {
        dropBannerEl.remove();
        dropBannerEl = null;
      }
    };

    const onMove = (ev) => {
      if (!started && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
      if (!started) {
        started = true;
        $('#app').classList.remove('mobile-sidebar-open');
        // Auto-switch to Week view when dragging a day template so user can drop right on a weekday!
        if (currentView !== 'week') {
          switchView('week');
        }
        pillEl = document.createElement('div');
        pillEl.className = 'floating-drag-pill';
        pillEl.style.borderColor = routine.color || '#1a73e8';
        pillEl.textContent = `Template: ${routine.name}`;
        document.body.appendChild(pillEl);
        document.body.style.userSelect = 'none';
      }

      pillEl.style.left = `${ev.clientX}px`;
      pillEl.style.top = `${ev.clientY}px`;

      const dayKey = findWeekDayAtPoint(ev.clientX, ev.clientY);
      if (dayKey !== hoveredDay) {
        clearHover();
        hoveredDay = dayKey;
        if (dayKey) {
          const dayMeta = WEEK_DAYS.find((d) => d.key === dayKey);
          const colH = $(`.col-header[data-week-day="${dayKey}"]`);
          const colBody = $(`.routine-column[data-week-day="${dayKey}"]`);
          if (colH) {
            colH.classList.add('template-drop-hover');
            colH.style.setProperty('--tpl-hover-color', routine.color || '#1a73e8');
          }
          if (colBody) {
            colBody.classList.add('template-drop-hover');
            colBody.style.setProperty('--tpl-hover-color', routine.color || '#1a73e8');
            dropBannerEl = document.createElement('div');
            dropBannerEl.className = 'template-drop-banner';
            dropBannerEl.style.setProperty('--tpl-hover-color', routine.color || '#1a73e8');
            dropBannerEl.textContent = `Soltar para aplicar "${routine.name}" em ${dayMeta?.label || dayKey}`;
            colBody.appendChild(dropBannerEl);
          }
        }
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.body.style.userSelect = '';
      if (pillEl) pillEl.remove();
      clearHover();

      if (!started) {
        if (clickAppliesToToday) {
          const todayKey = getTodayKey();
          const dayMeta = WEEK_DAYS.find((d) => d.key === todayKey);
          pushUndoSnapshot();
          appState.weekPlan = appState.weekPlan || {};
          appState.weekPlan[todayKey] = routine.id;
          renderAll();
          saveFullState(`"${routine.name}" aplicado em Hoje (${dayMeta?.label})`);
        }
        return;
      }

      if (hoveredDay) {
        const dayMeta = WEEK_DAYS.find((d) => d.key === hoveredDay);
        pushUndoSnapshot();
        appState.weekPlan = appState.weekPlan || {};
        appState.weekPlan[hoveredDay] = routine.id;
        renderAll();
        saveFullState(`Template "${routine.name}" aplicado em ${dayMeta?.label}`);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  // -------------------------------------------------------------------------
  // Modals & CRUD Actions
  // -------------------------------------------------------------------------
  function populateCategorySelect(sel, selectedId) {
    sel.innerHTML = (appState.categories || [])
      .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
      .join('');
    if (selectedId) sel.value = selectedId;
  }

  function populateRoutineSelect(sel, selectedId) {
    sel.innerHTML = (appState.routines || [])
      .map((r) => `<option value="${r.id}">${escapeHtml(r.name)}</option>`)
      .join('');
    if (selectedId) sel.value = selectedId;
  }

  function openBlockModal({ routineId, block = null, start = '08:00', end = '09:00', title = '', categoryId = 'estudo', notes = '', optional = false }) {
    const isEdit = Boolean(block);
    $('#modal-block-title').textContent = isEdit ? 'Editar bloco' : 'Novo bloco';
    $('#blk-id').value = isEdit ? block.id : '';
    $('#blk-orig-routine').value = routineId;
    $('#blk-title').value = isEdit ? block.title : title;
    $('#blk-start').value = isEdit ? block.start : start;
    $('#blk-end').value = isEdit ? block.end : end;
    $('#blk-notes').value = isEdit ? (block.notes || '') : notes;
    $('#blk-optional').checked = isEdit ? Boolean(block.optional) : Boolean(optional);

    populateRoutineSelect($('#blk-routine'), routineId);
    populateCategorySelect($('#blk-category'), isEdit ? block.categoryId : categoryId);

    $('#btn-delete-block').style.display = isEdit ? 'inline-flex' : 'none';
    $('#btn-copy-block').style.display = isEdit ? 'inline-flex' : 'none';
    $('#modal-block').hidden = false;
    setTimeout(() => $('#blk-title').focus(), 20);
  }

  function openRoutineModal(routine = null) {
    const isEdit = Boolean(routine);
    $('#modal-routine-title').textContent = isEdit ? 'Editar rotina' : 'Nova rotina';
    $('#rt-id').value = isEdit ? routine.id : '';
    $('#rt-name').value = isEdit ? routine.name : '';
    $('#rt-subtitle').value = isEdit ? (routine.subtitle || '') : '';
    $('#rt-color').value = isEdit ? (routine.color || '#1a73e8') : '#1a73e8';

    const cloneWrap = $('#rt-clone-wrapper');
    const cloneSel = $('#rt-clone-from');
    if (isEdit) {
      cloneWrap.style.display = 'none';
    } else {
      cloneWrap.style.display = 'flex';
      cloneSel.innerHTML = `<option value="">Em branco</option>` +
        appState.routines.map((r) => `<option value="${r.id}">Copiar de: ${escapeHtml(r.name)}</option>`).join('');
    }

    $('#btn-delete-routine').style.display = isEdit && appState.routines.length > 1 ? 'inline-flex' : 'none';
    $('#modal-routine').hidden = false;
    setTimeout(() => $('#rt-name').focus(), 20);
  }

  function openTaskModal() {
    $('#tsk-title').value = '';
    $('#tsk-duration').value = '60';
    $('#tsk-optional').checked = false;
    populateCategorySelect($('#tsk-category'), 'estudo');
    $('#modal-task').hidden = false;
    setTimeout(() => $('#tsk-title').focus(), 20);
  }

  function duplicateRoutine(routineId) {
    const orig = getRoutine(routineId);
    if (!orig) return;
    pushUndoSnapshot();
    const copy = {
      id: `rt_${Math.random().toString(36).slice(2, 10)}`,
      name: `${orig.name} (Cópia)`,
      subtitle: orig.subtitle,
      color: orig.color,
      visible: true,
      blocks: orig.blocks.map((b) => ({
        ...b,
        id: `blk_${Math.random().toString(36).slice(2, 10)}`,
      })),
    };
    const idx = appState.routines.findIndex((r) => r.id === routineId);
    appState.routines.splice(idx + 1, 0, copy);
    renderAll();
    saveFullState(`Rotina "${copy.name}" criada para comparação`);
  }

  // -------------------------------------------------------------------------
  // Event Listeners
  // -------------------------------------------------------------------------
  function bindEvents() {
    // View tabs
    $$('.view-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    // Sidebar toggle
    $('#btn-toggle-sidebar').addEventListener('click', () => {
      const app = $('#app');
      if (window.innerWidth <= 820) {
        app.classList.toggle('mobile-sidebar-open');
      } else {
        app.classList.toggle('sidebar-collapsed');
      }
    });

    $('#sidebar-backdrop').addEventListener('click', () => {
      $('#app').classList.remove('mobile-sidebar-open');
    });

    // Create buttons
    $('#btn-create-block').addEventListener('click', () => {
      const firstRt = appState.routines.find((r) => r.visible) || appState.routines[0];
      openBlockModal({ routineId: firstRt.id, start: '09:00', end: '10:00' });
    });

    $('#btn-new-routine').addEventListener('click', () => openRoutineModal(null));
    $('#btn-new-task').addEventListener('click', () => openTaskModal());

    // Undo
    const doUndo = async () => {
      if (undoStack.length === 0) return;
      appState = JSON.parse(undoStack.pop());
      $('#btn-undo').disabled = undoStack.length === 0;
      applySettingsToUI();
      renderAll();
      await saveFullState('Alteração desfeita');
    };
    $('#btn-undo').addEventListener('click', doUndo);
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.target.matches('input, textarea, select')) {
        e.preventDefault();
        doUndo();
      }
      if (e.key === 'Escape') {
        $$('.modal-overlay').forEach((m) => (m.hidden = true));
      }
    });

    // Print / PDF
    $('#btn-print').addEventListener('click', () => {
      renderPrintMeta();
      window.print();
    });

    // Theme toggle
    const applyTheme = (theme) => {
      document.documentElement.dataset.theme = theme;
      localStorage.setItem('rotinas_theme', theme);
      $('#icon-moon').style.display = theme === 'dark' ? 'none' : 'block';
      $('#icon-sun').style.display = theme === 'dark' ? 'block' : 'none';
      if (appState) renderAll();
    };
    const savedTheme = localStorage.getItem('rotinas_theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    applyTheme(savedTheme);

    $('#btn-theme').addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    });

    // Settings
    const onSettingChange = () => {
      pushUndoSnapshot();
      const sH = Number($('#setting-start-hour').value);
      const eH = Number($('#setting-end-hour').value);
      if (eH > sH) {
        appState.settings.startHour = sH;
        appState.settings.endHour = eH;
      }
      appState.settings.snapMinutes = Number($('#setting-snap').value);
      appState.settings.hourHeight = Number($('#setting-zoom').value);
      applySettingsToUI();
      renderAll();
      saveFullState();
    };
    $('#setting-start-hour').addEventListener('change', onSettingChange);
    $('#setting-end-hour').addEventListener('change', onSettingChange);
    $('#setting-snap').addEventListener('change', onSettingChange);
    $('#setting-zoom').addEventListener('change', onSettingChange);

    // Modal close buttons & backdrop click
    $$('.modal-close').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.close;
        if (id) $(`#${id}`).hidden = true;
      });
    });
    $$('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.hidden = true;
      });
    });

    // Duration quick presets inside Block Modal
    $$('.duration-presets .chip-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const startMin = parseMin($('#blk-start').value);
        const dur = Number(btn.dataset.dur);
        const endMin = Math.min(24 * 60, startMin + dur);
        $('#blk-end').value = fmtTime(endMin);
      });
    });

    // Submit Block Form
    $('#form-block').addEventListener('submit', (e) => {
      e.preventDefault();
      const blkId = $('#blk-id').value;
      const origRtId = $('#blk-orig-routine').value;
      const targetRtId = $('#blk-routine').value;
      const title = $('#blk-title').value.trim();
      const start = $('#blk-start').value;
      const end = $('#blk-end').value;
      const categoryId = $('#blk-category').value;
      const notes = $('#blk-notes').value.trim();
      const optional = $('#blk-optional').checked;

      if (parseMin(end) <= parseMin(start)) {
        toast('O horário final precisa ser maior que o inicial.');
        return;
      }

      pushUndoSnapshot();
      const dstRt = getRoutine(targetRtId);

      if (blkId) {
        const srcRt = getRoutine(origRtId);
        const idx = srcRt.blocks.findIndex((b) => b.id === blkId);
        if (idx !== -1) {
          const updated = { id: blkId, title, start, end, categoryId, notes, optional };
          if (origRtId === targetRtId) {
            srcRt.blocks[idx] = updated;
          } else {
            srcRt.blocks.splice(idx, 1);
            dstRt.blocks.push(updated);
          }
        }
      } else {
        dstRt.blocks.push({
          id: `blk_${Math.random().toString(36).slice(2, 10)}`,
          title,
          start,
          end,
          categoryId,
          notes,
          optional,
        });
      }

      $('#modal-block').hidden = true;
      renderAll();
      saveFullState(blkId ? 'Bloco atualizado' : 'Bloco adicionado');
    });

    // Delete Block
    $('#btn-delete-block').addEventListener('click', () => {
      const blkId = $('#blk-id').value;
      const origRtId = $('#blk-orig-routine').value;
      const rt = getRoutine(origRtId);
      if (!rt || !blkId) return;
      pushUndoSnapshot();
      rt.blocks = rt.blocks.filter((b) => b.id !== blkId);
      $('#modal-block').hidden = true;
      renderAll();
      saveFullState('Bloco excluído');
    });

    // Copy Block to all visible routines
    $('#btn-copy-block').addEventListener('click', () => {
      const origRtId = $('#blk-orig-routine').value;
      const title = $('#blk-title').value.trim();
      const start = $('#blk-start').value;
      const end = $('#blk-end').value;
      const categoryId = $('#blk-category').value;
      const notes = $('#blk-notes').value.trim();
      const optional = $('#blk-optional').checked;

      pushUndoSnapshot();
      let count = 0;
      for (const rt of appState.routines) {
        if (!rt.visible || rt.id === origRtId) continue;
        rt.blocks.push({
          id: `blk_${Math.random().toString(36).slice(2, 10)}`,
          title, start, end, categoryId, notes, optional,
        });
        count++;
      }
      $('#modal-block').hidden = true;
      renderAll();
      saveFullState(count > 0 ? `Copiado para ${count} rotina(s)` : 'Nenhuma outra rotina visível');
    });

    // Submit Routine Form
    $('#form-routine').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = $('#rt-id').value;
      const name = $('#rt-name').value.trim();
      const subtitle = $('#rt-subtitle').value.trim();
      const color = $('#rt-color').value;

      pushUndoSnapshot();
      if (id) {
        const rt = getRoutine(id);
        if (rt) {
          rt.name = name;
          rt.subtitle = subtitle;
          rt.color = color;
        }
      } else {
        const cloneId = $('#rt-clone-from').value;
        const src = cloneId ? getRoutine(cloneId) : null;
        appState.routines.push({
          id: `rt_${Math.random().toString(36).slice(2, 10)}`,
          name,
          subtitle,
          color,
          visible: true,
          blocks: src
            ? src.blocks.map((b) => ({ ...b, id: `blk_${Math.random().toString(36).slice(2, 10)}` }))
            : [],
        });
      }

      $('#modal-routine').hidden = true;
      renderAll();
      saveFullState(id ? 'Rotina atualizada' : 'Nova rotina criada');
    });

    // Delete Routine
    $('#btn-delete-routine').addEventListener('click', () => {
      const id = $('#rt-id').value;
      if (!id || appState.routines.length <= 1) return;
      pushUndoSnapshot();
      appState.routines = appState.routines.filter((r) => r.id !== id);
      const fallback = appState.routines[0].id;
      for (const day of Object.keys(appState.weekPlan || {})) {
        if (appState.weekPlan[day] === id) appState.weekPlan[day] = fallback;
      }
      if (appState.routines.every((r) => !r.visible)) {
        appState.routines[0].visible = true;
      }
      $('#modal-routine').hidden = true;
      renderAll();
      saveFullState('Rotina excluída');
    });

    // Submit Task Bank Form
    $('#form-task').addEventListener('submit', (e) => {
      e.preventDefault();
      pushUndoSnapshot();
      appState.taskBank = appState.taskBank || [];
      appState.taskBank.push({
        id: `tsk_${Math.random().toString(36).slice(2, 10)}`,
        title: $('#tsk-title').value.trim(),
        duration: Number($('#tsk-duration').value) || 60,
        categoryId: $('#tsk-category').value,
        notes: '',
        optional: $('#tsk-optional').checked,
      });
      $('#modal-task').hidden = true;
      renderTaskBank();
      saveFullState('Tarefa adicionada ao banco');
    });

    // Update current time line every minute
    setInterval(() => {
      if (appState && currentView !== 'summary') renderCalendarGrid();
    }, 60 * 1000);
  }

  // -------------------------------------------------------------------------
  // Init
  // -------------------------------------------------------------------------
  bindEvents();
  loadState(false);
  connectSSE();
})();
