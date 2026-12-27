let presets = [];
let activePresetId = null;
let lastResult = null;

const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function highlightTerms(text, terms) {
  let html = escapeHtml(text);
  const uniq = [...new Set((terms || []).filter((t) => t.length >= 3))].slice(0, 12);
  for (const term of uniq) {
    const safe = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try {
      html = html.replace(new RegExp(`(${safe})`, 'gi'), '<mark>$1</mark>');
    } catch {
      // skip invalid pattern
    }
  }
  return html;
}

async function init() {
  const [pRes, cRes] = await Promise.all([fetch('/api/presets'), fetch('/api/corpus')]);
  const pData = await pRes.json();
  const cData = await cRes.json();

  presets = pData.presets || [];
  updateCorpusUi(cData);
  renderPresets();

  if (presets.length > 0) {
    selectPreset(presets[0].id);
    await runDemo();
  }
}

function updateCorpusUi(cData) {
  $('kb-pill').textContent = `KB: ${cData.name} (${cData.chunkCount} chunks)`;
  if (typeof cData.raw === 'string') {
    $('corpus-editor').value = cData.raw;
  }
}

function renderPresets() {
  const row = $('preset-row');
  row.innerHTML = '';
  for (const p of presets) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-btn' + (p.id === activePresetId ? ' active' : '');
    btn.textContent = p.label;
    btn.title = p.module;
    btn.onclick = () => {
      selectPreset(p.id);
      runDemo();
    };
    row.appendChild(btn);
  }
}

function selectPreset(id) {
  activePresetId = id;
  const p = presets.find((x) => x.id === id);
  if (p) {
    $('query-input').value = p.query;
  }
  renderPresets();
}

async function runDemo() {
  const query = $('query-input').value.trim();
  if (!query) return;

  const btn = $('run-btn');
  btn.disabled = true;
  btn.textContent = '⏳ Đang truy xuất SRS & sinh Test Case...';
  $('warning-box').classList.add('hidden');

  try {
    const mode = $('mode-select').value;
    const res = await fetch('/api/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query,
        presetId: activePresetId,
        strategy: $('strategy-select').value,
        topK: Number($('topk-select').value),
        mode,
        apiKey: $('api-key-input').value,
        model: $('model-input').value,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Lỗi khi chạy RAG-TCG');

    lastResult = data;
    renderResult(data);
  } catch (err) {
    $('warning-box').textContent = `Lỗi: ${err.message}`;
    $('warning-box').classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = '▶ Chạy RAG-TCG & So sánh Non-RAG vs. RAG';
  }
}

function renderResult(data) {
  $('results-root').classList.remove('hidden');
  $('active-mode-badge').textContent = data.modeLabel;

  if (data.llmWarning) {
    $('warning-box').textContent = data.llmWarning;
    $('warning-box').classList.remove('hidden');
  }

  const m = data.metrics;
  $('kpi-recall').textContent = m.recallAtK !== null ? `${m.recallAtK}%` : 'N/A';
  $('kpi-mrr').textContent = m.mrr !== null ? String(m.mrr) : 'N/A';
  $('kpi-faith').textContent = `${m.faithfulnessPct}%`;
  $('kpi-rcr').textContent = `${m.rcrPct}%`;
  $('kpi-constraints').textContent = `${m.groundedConstraintCount}`;
  $('kpi-latency').textContent = `${(m.retrievalMs + m.generationMs).toFixed(1)} ms`;

  $('retrieve-summary').textContent =
    `Chiến lược: ${data.strategy.toUpperCase()} · Top-${data.retrievedChunks.length} đoạn liên quan nhất từ ${data.corpusName}`;

  // Stage 1: Chunks
  const cGrid = $('chunks-grid');
  cGrid.innerHTML = data.retrievedChunks
    .map((ch) => {
      const tagsHtml = (ch.tags || [])
        .map((t) => `<span class="tag ${(ch.matchedTags || []).includes(t) ? 'hit' : ''}">${escapeHtml(t)}</span>`)
        .join('');
      return `
      <article class="chunk-card" id="chunk-${escapeHtml(ch.id)}">
        <div class="chunk-top">
          <span class="chunk-id">#${ch.rank} · ${escapeHtml(ch.id)}</span>
          <span class="chunk-score">Score: ${(ch.finalScore * 100).toFixed(1)}%</span>
        </div>
        <div class="chunk-title">${escapeHtml(ch.title)}</div>
        <div class="score-bars">
          <span>Hybrid: <strong>${(ch.hybridScore * 100).toFixed(0)}%</strong></span>
          <span>BM25: <strong>${(ch.bm25Score * 100).toFixed(0)}%</strong></span>
          <span>Vector: <strong>${(ch.vectorScore * 100).toFixed(0)}%</strong></span>
        </div>
        <div class="tag-row">${tagsHtml}</div>
        <div class="chunk-text">${highlightTerms(ch.text, ch.matchedTerms)}</div>
      </article>`;
    })
    .join('');

  // Stage 2A: Non-RAG Baseline
  const base = data.nonRagBaseline;
  $('nonrag-flaws').innerHTML = (base.flaws || []).map((f) => `<li>${escapeHtml(f)}</li>`).join('');
  $('nonrag-list').innerHTML = (base.testCases || [])
    .map(
      (tc) => `
      <div class="tc-item nonrag-item">
        <div class="tc-head">
          <span class="tc-id">${escapeHtml(tc.id)}</span>
          <span class="badge badge-crit">${escapeHtml(tc.technique || 'Generic')}</span>
        </div>
        <div class="tc-title">${escapeHtml(tc.title)}</div>
        <div class="tc-meta"><strong>Input:</strong> ${escapeHtml(tc.input)}</div>
        <div class="tc-meta"><strong>Expected:</strong> ${escapeHtml(tc.expectedResult)}</div>
        ${tc.hallucinationFlag ? `<div class="hallucination-flag">⚠ ${escapeHtml(tc.hallucinationFlag)}</div>` : ''}
      </div>`,
    )
    .join('');

  // Stage 2B: RAG-Grounded Test Cases
  $('rag-list').innerHTML = (data.ragTestCases || [])
    .map((tc) => {
      const chunkBtns = (tc.citedChunks || [])
        .map(
          (cid) =>
            `<button type="button" class="tag cite-btn" data-jump="${escapeHtml(cid)}" title="Bấm để nhảy tới đoạn SRS ${escapeHtml(cid)}">📌 ${escapeHtml(cid)}</button>`,
        )
        .join('');
      const ruleTags = (tc.citedRules || [])
        .map((r) => `<span class="tag hit">${escapeHtml(r)}</span>`)
        .join('');
      const prioClass = tc.priority === 'Critical' ? 'badge-crit' : 'badge-high';
      return `
      <div class="tc-item">
        <div class="tc-head">
          <span class="tc-id">${escapeHtml(tc.id)}</span>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <span class="badge badge-tech">${escapeHtml(tc.technique)}</span>
            <span class="badge ${prioClass}">${escapeHtml(tc.priority || 'High')}</span>
          </div>
        </div>
        <div class="tc-title">${escapeHtml(tc.title)}</div>
        <div class="tc-meta"><strong>Input:</strong> ${escapeHtml(tc.input)}</div>
        ${tc.steps ? `<div class="tc-meta"><strong>Steps:</strong>\n${escapeHtml(tc.steps)}</div>` : ''}
        <div class="tc-meta"><strong>Expected Result:</strong> ${escapeHtml(tc.expectedResult)}</div>
        <div class="tag-row" style="margin-top:8px; margin-bottom:0;">
          ${chunkBtns} ${ruleTags}
        </div>
      </div>`;
    })
    .join('');

  // Wire citation jump buttons
  document.querySelectorAll('[data-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(`chunk-${btn.dataset.jump}`);
      if (!target) return;
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.classList.add('pulse');
      setTimeout(() => target.classList.remove('pulse'), 1600);
    });
  });
}

function downloadBlob(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// Event Listeners
$('query-input').addEventListener('input', () => {
  const current = $('query-input').value.trim();
  const match = presets.find((p) => p.query.trim() === current);
  activePresetId = match ? match.id : null;
  renderPresets();
});

$('mode-select').addEventListener('change', () => {
  const mode = $('mode-select').value;
  const box = $('llm-config');
  if (mode === 'gemini' || mode === 'openai') {
    box.classList.add('show');
    $('model-input').value = mode === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini';
  } else {
    box.classList.remove('show');
  }
});

$('run-btn').addEventListener('click', runDemo);

$('toggle-corpus-btn').addEventListener('click', () => {
  $('corpus-drawer').classList.toggle('show');
});

$('srs-file-input').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const text = await file.text();
  $('corpus-editor').value = text;
  $('corpus-editor').dataset.filename = file.name;
  $('corpus-status').textContent = `Đã nạp tệp "${file.name}" (${text.length} ký tự). Nhấn "Lập chỉ mục lại" để áp dụng.`;
});

$('save-corpus-btn').addEventListener('click', async () => {
  const text = $('corpus-editor').value;
  const name = $('corpus-editor').dataset.filename || 'custom_srs.md';
  const res = await fetch('/api/corpus', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, text }),
  });
  const data = await res.json();
  if (!res.ok) {
    $('corpus-status').style.color = '#b91c1c';
    $('corpus-status').textContent = data.error;
    return;
  }
  $('corpus-status').style.color = '#047857';
  $('corpus-status').textContent = `Đã lập chỉ mục lại thành công: ${data.name} (${data.chunkCount} chunks).`;
  updateCorpusUi(data);
  activePresetId = null;
  renderPresets();
});

$('reset-corpus-btn').addEventListener('click', async () => {
  const res = await fetch('/api/corpus', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reset: true }),
  });
  await res.json();
  const cRes = await fetch('/api/corpus');
  const cData = await cRes.json();
  updateCorpusUi(cData);
  $('corpus-status').style.color = '#047857';
  $('corpus-status').textContent = 'Đã khôi phục kho tri thức SRS RMS v2.0 gốc.';
});

$('export-csv-btn').addEventListener('click', () => {
  if (!lastResult) return;
  const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const header = ['TC_ID', 'Technique', 'Priority', 'Title', 'Input', 'Steps', 'Expected_Result', 'Cited_Chunks', 'Cited_Rules'];
  const rows = lastResult.ragTestCases.map((tc) => [
    tc.id,
    tc.technique,
    tc.priority,
    tc.title,
    tc.input,
    tc.steps,
    tc.expectedResult,
    (tc.citedChunks || []).join('; '),
    (tc.citedRules || []).join('; '),
  ]);
  const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
  downloadBlob('rag_generated_test_cases.csv', csv, 'text/csv;charset=utf-8');
});

$('export-json-btn').addEventListener('click', () => {
  if (!lastResult) return;
  downloadBlob('rag_tcg_run_result.json', JSON.stringify(lastResult, null, 2), 'application/json;charset=utf-8');
});

$('preview-junit-btn').addEventListener('click', () => {
  if (!lastResult) return;
  $('junit-code-view').textContent = lastResult.junitCode;
  $('junit-modal').classList.add('show');
});

$('download-junit-btn').addEventListener('click', () => {
  if (!lastResult) return;
  downloadBlob('RagGeneratedTest.java', lastResult.junitCode, 'text/plain;charset=utf-8');
});

$('close-junit-btn').addEventListener('click', () => {
  $('junit-modal').classList.remove('show');
});

$('junit-modal').addEventListener('click', (e) => {
  if (e.target === $('junit-modal')) $('junit-modal').classList.remove('show');
});

init();
