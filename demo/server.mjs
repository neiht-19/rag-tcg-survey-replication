import http from 'node:http';
import path from 'node:path';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import {
  DEMO_PRESETS,
  loadDefaultCorpus,
  chunkMarkdownSrs,
  retrieveChunks,
  generateOfflineGroundedTestCases,
  buildNonRagBaseline,
  runLiveLlmGeneration,
  evaluateRagRun,
  generateJUnit5Skeleton,
} from './rag-engine.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const DEFAULT_CORPUS_PATH = path.join(__dirname, 'corpus', 'rms_srs_v2.md');
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';

let activeCorpus = loadDefaultCorpus(DEFAULT_CORPUS_PATH);
let activeCorpusName = 'SRS_RMS_v2.0_COS.md';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request body exceeds 2 MiB limit'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export function createDemoServer() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);
      const pathname = url.pathname;

      if (req.method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, { status: 'ok', corpus: activeCorpusName, chunks: activeCorpus.chunks.length });
      }

      if (req.method === 'GET' && pathname === '/api/presets') {
        return sendJson(res, 200, { presets: DEMO_PRESETS });
      }

      if (req.method === 'GET' && pathname === '/api/corpus') {
        return sendJson(res, 200, {
          name: activeCorpusName,
          isDefault: activeCorpusName === 'SRS_RMS_v2.0_COS.md',
          chunkCount: activeCorpus.chunks.length,
          raw: activeCorpus.raw,
          chunks: activeCorpus.chunks.map(({ id, section, title, tags, tokenCount }) => ({
            id,
            section,
            title,
            tags,
            tokenCount,
          })),
        });
      }

      if (req.method === 'POST' && pathname === '/api/corpus') {
        const body = JSON.parse((await readBody(req)) || '{}');
        if (body.reset) {
          activeCorpus = loadDefaultCorpus(DEFAULT_CORPUS_PATH);
          activeCorpusName = 'SRS_RMS_v2.0_COS.md';
        } else {
          const text = String(body.text ?? '').trim();
          if (text.length < 30) {
            return sendJson(res, 400, { error: 'Nội dung SRS cần tối thiểu 30 ký tự để lập chỉ mục.' });
          }
          const name = String(body.name || 'custom_srs.md').replace(/[^\w.\- ]+/g, '_').slice(0, 80);
          const chunks = chunkMarkdownSrs(text, name);
          if (chunks.length === 0) {
            return sendJson(res, 400, { error: 'Không tách được chunk hợp lệ từ nội dung SRS.' });
          }
          activeCorpus = { raw: text, chunks };
          activeCorpusName = name;
        }
        return sendJson(res, 200, {
          name: activeCorpusName,
          isDefault: activeCorpusName === 'SRS_RMS_v2.0_COS.md',
          chunkCount: activeCorpus.chunks.length,
        });
      }

      if (req.method === 'POST' && pathname === '/api/run') {
        const body = JSON.parse((await readBody(req)) || '{}');
        const query = String(body.query ?? '').trim();
        if (!query) {
          return sendJson(res, 400, { error: 'Vui lòng nhập yêu cầu phần mềm hoặc chọn một kịch bản mẫu.' });
        }

        const strategy = ['hybrid', 'bm25', 'vector'].includes(body.strategy) ? body.strategy : 'hybrid';
        const topK = Math.max(1, Math.min(8, Number(body.topK) || 4));
        const mode = ['offline', 'gemini', 'openai'].includes(body.mode) ? body.mode : 'offline';
        const preset =
          activeCorpusName === 'SRS_RMS_v2.0_COS.md'
            ? DEMO_PRESETS.find((p) => p.id === body.presetId) ?? null
            : null;

        const t0 = performance.now();
        const retrievedChunks = retrieveChunks(activeCorpus.chunks, query, { strategy, topK });
        const retrievalMs = performance.now() - t0;

        const t1 = performance.now();
        let ragTestCases;
        let nonRagBaseline;
        let activeModeLabel;
        let llmWarning = null;

        if (mode === 'gemini' || mode === 'openai') {
          try {
            const live = await runLiveLlmGeneration({
              provider: mode,
              apiKey: body.apiKey,
              model: body.model,
              query,
              retrievedChunks,
            });
            ragTestCases = live.ragTestCases;
            nonRagBaseline = live.nonRagBaseline;
            activeModeLabel = `Live ${mode.toUpperCase()} (${body.model || (mode === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini')})`;
          } catch (err) {
            llmWarning = `Không gọi được ${mode.toUpperCase()} API (${err.message}). Đã tự động chuyển sang Offline Grounded Engine để buổi demo không bị gián đoạn.`;
            ragTestCases = generateOfflineGroundedTestCases(query, retrievedChunks);
            nonRagBaseline = buildNonRagBaseline(query, preset);
            activeModeLabel = 'Offline Grounded Engine (Auto-fallback)';
          }
        } else {
          ragTestCases = generateOfflineGroundedTestCases(query, retrievedChunks);
          nonRagBaseline = buildNonRagBaseline(query, preset);
          activeModeLabel = 'Offline Grounded Synthesis Engine (Zero API Key)';
        }
        const generationMs = performance.now() - t1;

        const metrics = evaluateRagRun({
          retrievedChunks,
          ragTestCases,
          preset,
          retrievalMs,
          generationMs,
        });

        const junitCode = generateJUnit5Skeleton(query, ragTestCases);

        return sendJson(res, 200, {
          corpusName: activeCorpusName,
          strategy,
          topK,
          modeLabel: activeModeLabel,
          llmWarning,
          query,
          retrievedChunks,
          ragTestCases,
          nonRagBaseline,
          metrics,
          junitCode,
        });
      }

      // Static files from demo/public
      const safeRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const filePath = path.resolve(PUBLIC_DIR, safeRel);
      if (!filePath.startsWith(PUBLIC_DIR) || !existsSync(filePath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Not Found');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(readFileSync(filePath));
    } catch (err) {
      sendJson(res, 500, { error: err?.message || 'Internal Server Error' });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createDemoServer();
  server.listen(PORT, HOST, () => {
    console.log('');
    console.log('==============================================================');
    console.log('  RAG-TCG Interactive Companion Demo (SE113 — Group 4, UIT)');
    console.log(`  Open in browser: http://${HOST}:${PORT}`);
    console.log(`  Loaded corpus  : ${activeCorpusName} (${activeCorpus.chunks.length} semantic chunks)`);
    console.log('  Press Ctrl+C to stop.');
    console.log('==============================================================');
    console.log('');
  });
}
