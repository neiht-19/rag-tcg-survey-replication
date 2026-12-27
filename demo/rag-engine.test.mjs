import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  chunkMarkdownSrs,
  loadDefaultCorpus,
  retrieveChunks,
  generateOfflineGroundedTestCases,
  buildNonRagBaseline,
  evaluateRagRun,
  generateJUnit5Skeleton,
  DEMO_PRESETS,
} from './rag-engine.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const corpusPath = path.join(__dirname, 'corpus', 'rms_srs_v2.md');

test('loads RMS SRS v2.0 corpus and extracts semantic chunks with UC/BR tags', () => {
  const { chunks } = loadDefaultCorpus(corpusPath);
  assert.ok(chunks.length >= 12, `Expected >= 12 chunks, got ${chunks.length}`);
  const cvChunk = chunks.find((c) => c.tags.includes('BR06') && c.text.includes('10485760'));
  assert.ok(cvChunk, 'Expected CV validation chunk with BR06 and 10485760');
});

test('hybrid retrieval achieves 100% Recall@4 and MRR=1.0 on UC06 CV preset', () => {
  const { chunks } = loadDefaultCorpus(corpusPath);
  const preset = DEMO_PRESETS[0];
  const top = retrieveChunks(chunks, preset.query, { strategy: 'hybrid', topK: 4 });
  assert.equal(top.length, 4);
  assert.ok(top[0].tags.includes('BR06') || top[0].tags.includes('UC06'));

  const ragTcs = generateOfflineGroundedTestCases(preset.query, top);
  assert.ok(ragTcs.length >= 4, `Expected >= 4 generated test cases, got ${ragTcs.length}`);
  const metrics = evaluateRagRun({ retrievedChunks: top, ragTestCases: ragTcs, preset });
  assert.equal(metrics.recallAtK, 100);
  assert.equal(metrics.mrr, 1);
  assert.equal(metrics.faithfulnessPct, 100);
  assert.ok(metrics.groundedConstraintCount >= 2);
});

test('all 5 built-in presets produce grounded RAG test cases and Non-RAG baselines', () => {
  const { chunks } = loadDefaultCorpus(corpusPath);
  for (const preset of DEMO_PRESETS) {
    const top = retrieveChunks(chunks, preset.query, { strategy: 'hybrid', topK: 4 });
    const rag = generateOfflineGroundedTestCases(preset.query, top);
    const base = buildNonRagBaseline(preset.query, preset);
    const m = evaluateRagRun({ retrievedChunks: top, ragTestCases: rag, preset });
    assert.ok(rag.length >= 3, `${preset.id}: expected >=3 RAG TCs`);
    assert.ok(base.testCases.length >= 2, `${preset.id}: expected >=2 baseline TCs`);
    assert.ok(m.recallAtK >= 66, `${preset.id}: expected Recall@4 >= 66%, got ${m.recallAtK}`);
    assert.equal(m.faithfulnessPct, 100, `${preset.id}: expected 100% citation faithfulness`);
  }
});

test('supports custom plain-text SRS ingestion and JUnit 5 skeleton export', () => {
  const customSrs = `
Yêu cầu thanh toán đơn hàng [UC99 | BR99]: Số tiền giao dịch phải nằm trong khoảng 10000-50000000 VND. Từ chối giao dịch 0 VND hoặc vượt 50000000 VND với mã lỗi 400.

Chuyển trạng thái đơn hàng [UC99]: CREATED -> PAID -> SHIPPED. Cấm nhảy cóc từ CREATED -> SHIPPED (409).
`;
  const chunks = chunkMarkdownSrs(customSrs, 'custom_payment_srs.txt');
  assert.equal(chunks.length, 2);
  const top = retrieveChunks(chunks, 'Kiểm thử giới hạn số tiền và trạng thái đơn hàng UC99', {
    strategy: 'hybrid',
    topK: 2,
  });
  const tcs = generateOfflineGroundedTestCases('UC99 payment', top);
  assert.ok(tcs.some((t) => t.technique === 'BVA (Boundary)'));
  assert.ok(tcs.some((t) => t.technique === 'State Transition'));

  const junit = generateJUnit5Skeleton('UC99 payment', tcs);
  assert.ok(junit.includes('class RagGeneratedTest'));
  assert.ok(junit.includes('@DisplayName'));
});
