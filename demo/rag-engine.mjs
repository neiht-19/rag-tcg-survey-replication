import { readFileSync } from 'node:fs';

const STOPWORDS = new Set([
  // Vietnamese common stopwords
  'va', 'la', 'cua', 'cho', 'trong', 'voi', 'cac', 'mot', 'nhung', 'duoc', 'khi', 'neu',
  'thi', 'tai', 'den', 'tu', 'theo', 've', 'hoac', 'nhu', 'de', 'co', 'da', 'se', 'dang',
  'nay', 'do', 'sau', 'truoc', 'chi', 'phai', 'he', 'thong', 'nguoi', 'dung', 'bang', 'qua',
  'bi', 'hay', 'nen', 'con', 'lai', 'moi', 'tat', 'ca', 'viec', 'tren', 'duoi', 'gom', 'cung',
  'sinh', 'test', 'case', 'kiem', 'thu', 'yeu', 'cau', 'chuc', 'nang',
  // English common stopwords
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'have', 'has',
  'not', 'but', 'all', 'can', 'into', 'only', 'when', 'must', 'should', 'will', 'system',
  'generate', 'cases', 'requirement', 'requirements',
]);

export function foldVietnamese(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function tokenize(text) {
  const folded = foldVietnamese(text);
  const raw = folded.match(/[a-z0-9_./%-]+/g) ?? [];
  const tokens = [];
  for (const tok of raw) {
    const clean = tok.replace(/^[./-]+|[./-]+$/g, '');
    if (!clean || clean.length < 2) continue;
    if (STOPWORDS.has(clean)) continue;
    tokens.push(clean);
  }
  return tokens;
}

export function bigrams(tokens) {
  const out = [];
  for (let i = 0; i < tokens.length - 1; i++) {
    out.push(`${tokens[i]}_${tokens[i + 1]}`);
  }
  return out;
}

export function extractRuleTags(text) {
  const matches = String(text ?? '').match(/\b(?:UC\d{2}|FR\d{2}|BR\d{2}|NFR\d{2}|DI-\d+|SEC-\d+|PER-\d+|SAF-\d+)\b/gi) ?? [];
  return [...new Set(matches.map((m) => m.toUpperCase()))];
}

export function chunkMarkdownSrs(markdown, sourceName = 'rms_srs_v2.md') {
  const lines = String(markdown ?? '').replace(/\r\n/g, '\n').split('\n');
  const chunks = [];
  let currentSection = 'General Specification';
  let currentTitle = '';
  let currentLines = [];

  const flush = () => {
    const body = currentLines.join('\n').trim();
    if (!body) return;
    const id = `C${String(chunks.length + 1).padStart(2, '0')}`;
    const fullText = `${currentSection} | ${currentTitle}\n${body}`.trim();
    const tags = extractRuleTags(fullText);
    const tokens = tokenize(fullText);
    chunks.push({
      id,
      source: sourceName,
      section: currentSection,
      title: currentTitle || currentSection,
      text: body,
      tags,
      tokens,
      bigrams: bigrams(tokens),
      tokenCount: tokens.length,
    });
  };

  let sawSubheading = false;
  for (const line of lines) {
    if (line.startsWith('## ')) {
      flush();
      currentSection = line.slice(3).trim();
      currentTitle = '';
      currentLines = [];
    } else if (line.startsWith('### ')) {
      sawSubheading = true;
      flush();
      currentTitle = line.slice(4).trim();
      currentLines = [];
    } else if (!line.startsWith('# ')) {
      currentLines.push(line);
    }
  }
  flush();

  // Fallback paragraph chunking for arbitrary plain-text SRS uploads without ### headings
  if (!sawSubheading && chunks.length <= 1) {
    const paragraphs = String(markdown ?? '')
      .replace(/\r\n/g, '\n')
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter((p) => p.length > 20);
    if (paragraphs.length > 1) {
      return paragraphs.map((p, idx) => {
        const firstLine = p.split('\n')[0].replace(/^#+\s*/, '').slice(0, 90);
        const tokens = tokenize(p);
        return {
          id: `C${String(idx + 1).padStart(2, '0')}`,
          source: sourceName,
          section: sourceName,
          title: firstLine,
          text: p,
          tags: extractRuleTags(p),
          tokens,
          bigrams: bigrams(tokens),
          tokenCount: tokens.length,
        };
      });
    }
  }

  return chunks;
}

export function loadDefaultCorpus(corpusPath) {
  const raw = readFileSync(corpusPath, 'utf8');
  return { raw, chunks: chunkMarkdownSrs(raw, 'SRS_RMS_v2.0_COS.md') };
}

export function retrieveChunks(chunks, query, { strategy = 'hybrid', topK = 4 } = {}) {
  const k = Math.max(1, Math.min(Number(topK) || 4, chunks.length));
  const qTokens = tokenize(query);
  const qBigrams = bigrams(qTokens);
  const qTags = extractRuleTags(query);
  const N = chunks.length;
  if (N === 0) return [];

  // Document frequency for BM25 and TF-IDF
  const df = new Map();
  const dfBi = new Map();
  let totalLen = 0;
  for (const ch of chunks) {
    totalLen += ch.tokenCount || 1;
    for (const t of new Set(ch.tokens)) df.set(t, (df.get(t) ?? 0) + 1);
    for (const b of new Set(ch.bigrams)) dfBi.set(b, (dfBi.get(b) ?? 0) + 1);
  }
  const avgdl = totalLen / N;
  const k1 = 1.5;
  const bParam = 0.75;

  // Query TF-IDF vector (unigrams + bigrams)
  const qVec = new Map();
  for (const t of qTokens) {
    const idf = Math.log(1 + (N + 1) / ((df.get(t) ?? 0) + 1));
    qVec.set(`u:${t}`, (qVec.get(`u:${t}`) ?? 0) + idf);
  }
  for (const bg of qBigrams) {
    const idf = Math.log(1 + (N + 1) / ((dfBi.get(bg) ?? 0) + 1)) * 1.4;
    qVec.set(`b:${bg}`, (qVec.get(`b:${bg}`) ?? 0) + idf);
  }
  let qNorm = 0;
  for (const v of qVec.values()) qNorm += v * v;
  qNorm = Math.sqrt(qNorm) || 1;

  const scored = chunks.map((ch) => {
    const tf = new Map();
    for (const t of ch.tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
    const tfBi = new Map();
    for (const bg of ch.bigrams) tfBi.set(bg, (tfBi.get(bg) ?? 0) + 1);

    // 1. BM25 score
    let bm25 = 0;
    const matched = new Set();
    for (const t of new Set(qTokens)) {
      const f = tf.get(t) ?? 0;
      if (f === 0) continue;
      matched.add(t);
      const idf = Math.log(1 + (N - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5));
      bm25 += idf * ((f * (k1 + 1)) / (f + k1 * (1 - bParam + bParam * (ch.tokenCount / avgdl))));
    }

    // 2. Sublinear TF-IDF Cosine Vector Similarity (unigram + phrase bigram)
    let dot = 0;
    let dNormSq = 0;
    for (const [t, f] of tf.entries()) {
      const w = (1 + Math.log(f)) * Math.log(1 + (N + 1) / ((df.get(t) ?? 0) + 1));
      dNormSq += w * w;
      const qw = qVec.get(`u:${t}`);
      if (qw) dot += w * qw;
    }
    for (const [bg, f] of tfBi.entries()) {
      const w = (1 + Math.log(f)) * Math.log(1 + (N + 1) / ((dfBi.get(bg) ?? 0) + 1)) * 1.4;
      dNormSq += w * w;
      const qw = qVec.get(`b:${bg}`);
      if (qw) dot += w * qw;
    }
    const vectorCosine = dot / ((Math.sqrt(dNormSq) || 1) * qNorm);

    // 3. Entity-Graph Tag Boost (UC/BR/FR exact match — mirrors Layer 1 Graph/Entity boost)
    const matchedTags = qTags.filter((tag) => ch.tags.includes(tag));
    const tagBoost = matchedTags.length > 0 ? 0.045 * matchedTags.length : 0;

    return {
      ...ch,
      bm25Raw: bm25,
      vectorScore: Number(vectorCosine.toFixed(4)),
      matchedTerms: [...matched],
      matchedTags,
      tagBoost,
    };
  });

  // Normalize BM25 to 0..1 for display
  const maxBm25 = Math.max(...scored.map((s) => s.bm25Raw), 0.0001);
  for (const s of scored) {
    s.bm25Score = Number((s.bm25Raw / maxBm25).toFixed(4));
  }

  // Compute ranks for RRF
  const byBm25 = [...scored].sort((a, b) => b.bm25Raw - a.bm25Raw || b.tagBoost - a.tagBoost);
  const byVec = [...scored].sort((a, b) => b.vectorScore - a.vectorScore || b.tagBoost - a.tagBoost);
  const bm25Rank = new Map(byBm25.map((s, idx) => [s.id, idx + 1]));
  const vecRank = new Map(byVec.map((s, idx) => [s.id, idx + 1]));

  const rrfK = 20;
  for (const s of scored) {
    const rrf = 1 / (rrfK + bm25Rank.get(s.id)) + 1 / (rrfK + vecRank.get(s.id)) + s.tagBoost;
    s.rrfRaw = rrf;
  }
  const maxRrf = Math.max(...scored.map((s) => s.rrfRaw), 0.0001);
  for (const s of scored) {
    s.hybridScore = Number((s.rrfRaw / maxRrf).toFixed(4));
    s.finalScore =
      strategy === 'bm25'
        ? s.bm25Score
        : strategy === 'vector'
          ? s.vectorScore
          : s.hybridScore;
  }

  scored.sort((a, b) => b.finalScore - a.finalScore || b.bm25Raw - a.bm25Raw);

  return scored.slice(0, k).map((item, idx) => ({
    rank: idx + 1,
    id: item.id,
    source: item.source,
    section: item.section,
    title: item.title,
    text: item.text,
    tags: item.tags,
    tokenCount: item.tokenCount,
    bm25Score: item.bm25Score,
    vectorScore: item.vectorScore,
    hybridScore: item.hybridScore,
    finalScore: item.finalScore,
    matchedTerms: item.matchedTerms,
    matchedTags: item.matchedTags,
  }));
}

export const DEMO_PRESETS = [
  {
    id: 'uc06-cv-upload',
    label: 'UC06 — Upload & Validate CV PDF (BR06, BR07)',
    module: 'Module B (Phan Viết Thiện)',
    query:
      'Sinh test case kiểm thử chức năng tải lên CV PDF (UC06, BR06, BR07): kiểm tra định dạng .pdf, MIME application/pdf, magic bytes %PDF-, dung lượng tối đa 10 MiB, giới hạn 20 bản CV, PDF mã hóa và chặn xóa CV đang được tham chiếu.',
    goldTags: ['UC06', 'BR06', 'BR07'],
    goldChunkKeywords: ['10485760', '20', '%PDF-'],
    nonRagFlaws: [
      'Đoán sai giới hạn dung lượng (dùng mức phổ biến 5 MB thay vì 10 MiB = 10.485.760 bytes trong BR06).',
      'Bỏ sót giới hạn tối đa 20 bản CV chưa DELETED và quy tắc chặn xóa CV đang tham chiếu (BR07).',
      'Không kiểm tra magic bytes %PDF-, PDF mã hóa /Encrypt (422) và giữ QUARANTINED (503) khi scanner lỗi.',
      'Không có mã truy vết BR06/BR07 hay nguồn trích dẫn SRS.',
    ],
  },
  {
    id: 'uc06-07-cv-change-review',
    label: 'UC06/07 — Thay CV & Xét duyệt trạng thái hồ sơ (BR08, BR09)',
    module: 'Module B (Phan Viết Thiện)',
    query:
      'Sinh test case cho quy trình thay đổi CV đã nộp ở SUBMITTED và SCREENING (BR08), Recruiter duyệt APPROVE/REJECT, xét duyệt chuyển trạng thái đúng cạnh không nhảy cóc và ứng viên rút hồ sơ WITHDRAWN (UC07, BR09).',
    goldTags: ['UC06', 'UC07', 'BR08', 'BR09'],
    goldChunkKeywords: ['SUBMITTED', 'SCREENING', 'SHORTLISTED', 'WITHDRAWN'],
    nonRagFlaws: [
      'Dùng tên trạng thái chung chung (Pending / Under Review / Accepted) không khớp 8 trạng thái RMS.',
      'Không tách hành vi thay CV trực tiếp (SUBMITTED) vs tạo đề nghị chờ duyệt (SCREENING) theo BR08.',
      'Bỏ sót kiểm tra optimistic version (expectedVersion = -1, stale version) và chặn nhảy cóc SUBMITTED -> SHORTLISTED/HIRED.',
    ],
  },
  {
    id: 'uc02-apply-self',
    label: 'UC02 — Nộp hồ sơ, Idempotency & Chống tự ứng tuyển (BR05)',
    module: 'Module B (Phan Viết Thiện)',
    query:
      'Sinh test case cho chức năng nộp hồ sơ ứng tuyển UC02 (BR05, BR07): Idempotency-Key chống nộp đúp, chặn thành viên active tự ứng tuyển công ty mình, chụp candidate_snapshot bất biến khi sửa profile.',
    goldTags: ['UC02', 'BR05', 'BR07'],
    goldChunkKeywords: ['Idempotency-Key', 'candidate_snapshot', '409'],
    nonRagFlaws: [
      'Chỉ kiểm tra nộp form cơ bản, bỏ sót cơ chế replay cùng Idempotency-Key vs từ chối 409 khi khác key.',
      'Hoàn toàn không biết quy tắc BR05 cấm thành viên active tự ứng tuyển vào công ty của chính mình.',
      'Bỏ sót ràng buộc bất biến candidate_snapshot khi ứng viên cập nhật Profile (UC12 / BR07).',
    ],
  },
  {
    id: 'uc08-03-interview-jitsi',
    label: 'UC08/03 — Đặt lịch chống trùng slot & Phòng Jitsi (BR10–BR12)',
    module: 'Module C (Đặng Trần Thiện)',
    query:
      'Sinh test case cho đặt lịch phỏng vấn UC08 (BR10, BR11) thời lượng 15-120 phút, chống trùng slot cho phép lịch nối tiếp, đổi lịch nguyên tử và vào phòng video Jitsi trong cửa sổ [start_at - 10 phút, end_at + 30 phút) TTL <= 5 phút (UC03, BR12).',
    goldTags: ['UC08', 'UC03', 'BR10', 'BR11', 'BR12'],
    goldChunkKeywords: ['15–120', 'EXCLUDE USING gist', 'TTL <= 5'],
    nonRagFlaws: [
      'Đoán sai khung thời lượng (30-60 phút) thay vì biên thật 15–120 phút (chặn 14p và 121p).',
      'Không biết cửa sổ vào phòng [start_at - 10p, end_at + 30p) nửa mở (biên cuối không bao gồm) và TTL <= 5 phút.',
      'Bỏ sót kiểm tra lịch nối tiếp [10:00, 11:00) -> [11:00, 12:00) và rollback nguyên tử khi trùng slot.',
    ],
  },
  {
    id: 'uc04-auth-password',
    label: 'UC04 — Đăng ký, Mật khẩu 72-byte BCrypt & Reset Password (BR15, BR18)',
    module: 'Module A (Tô Quang Trường)',
    query:
      'Sinh test case cho UC04 (BR15, BR18): đăng ký mật khẩu tối thiểu 8 ký tự và tối đa 72 bytes UTF-8 không trim, email trùng trả 202, khóa tài khoản LOCKED và đặt lại mật khẩu thu hồi toàn bộ phiên cũ.',
    goldTags: ['UC04', 'BR15', 'BR18'],
    goldChunkKeywords: ['72 bytes', '202', 'LOCKED'],
    nonRagFlaws: [
      'Dùng quy tắc mật khẩu mặc định (1 chữ hoa + ký tự đặc biệt) và không kiểm tra biên 72 bytes UTF-8 tiếng Việt cho BCrypt (BR18).',
      'Kỳ vọng email trùng trả lỗi 409 Conflict thay vì 202 chung chống dò tài khoản (Auth.Register.Dup).',
      'Bỏ sót yêu cầu thu hồi ngay toàn bộ AuthSession đang mở khi reset password hoặc LOCKED (BR15).',
    ],
  },
];

function extractNumericConstraints(text) {
  const found = [];
  const patterns = [
    { re: /1\s*<=\s*size_bytes\s*<=\s*10485760|10\.485\.760\s*bytes|10\s*MiB/gi, label: 'Kích thước tệp CV: 1 B .. 10.485.760 B (10 MiB)', min: '1 byte', max: '10.485.760 bytes (10 MiB)', belowMin: '0 bytes (415)', aboveMax: '10.485.761 bytes = 10 MiB + 1 B (413)' },
    { re: /tối đa\s*`?20`?\s*bản\s*CV/gi, label: 'Giới hạn kho CV: tối đa 20 bản chưa DELETED', min: '0 bản', max: '19 -> 20 bản (hợp lệ)', belowMin: null, aboveMax: 'Bản thứ 21 khi đã có 20 bản active (409)' },
    { re: /15[–-]120\s*phút/gi, label: 'Thời lượng lịch phỏng vấn: 15–120 phút', min: '15 phút', max: '120 phút', belowMin: '14 phút (400)', aboveMax: '121 phút (400)' },
    { re: /tối thiểu\s*8\s*ký tự.*?72\s*bytes?\s*UTF-8/gi, label: 'Mật khẩu BCrypt: >= 8 ký tự và <= 72 bytes UTF-8 (không trim)', min: '8 ký tự', max: '72 bytes UTF-8', belowMin: '7 ký tự (400)', aboveMax: '73 bytes tiếng Việt có dấu (400)' },
    { re: /10[–-]150\s*ký tự/gi, label: 'Tiêu đề tin (job.title): 10–150 code points NFC', min: '10 ký tự', max: '150 ký tự', belowMin: '9 ký tự (400)', aboveMax: '151 ký tự (400)' },
    { re: /100[–-]10000\s*ký tự/gi, label: 'Mô tả công việc (job.description): 100–10000 ký tự', min: '100 ký tự', max: '10.000 ký tự', belowMin: '99 ký tự (400)', aboveMax: '10.001 ký tự (400)' },
    { re: /`?1[–-]5`?\s*\(`?technical/gi, label: 'Điểm đánh giá phỏng vấn: số nguyên 1–5', min: '1', max: '5', belowMin: '0 (400)', aboveMax: '6 (400)' },
    { re: /366\s*ngày/gi, label: 'Khoảng thời gian thống kê cohort: tối đa 366 ngày', min: '1 ngày (from < to)', max: '366 ngày', belowMin: 'from >= to (400)', aboveMax: '367 ngày (400)' },
    { re: /TTL\s*<=\s*5\s*phút|TTL.*?300\s*giây/gi, label: 'Thời hạn token/URL ký: TTL <= 5 phút (300 giây)', min: '1 giây', max: '300 giây (5 phút)', belowMin: '0 giây / ngoài cửa sổ (409)', aboveMax: '> 300 giây (bị kẹp / từ chối)' },
    { re: /\[start_at\s*-\s*10\s*phút,\s*end_at\s*\+\s*30\s*phút\)/gi, label: 'Cửa sổ vào phòng Jitsi: [start_at - 10p, end_at + 30p)', min: 'start_at - 10 phút (bao gồm)', max: 'end_at + 30 phút - 1 giây', belowMin: 'start_at - 15 phút (409 TIME_CONFLICT)', aboveMax: 'Đúng end_at + 30 phút (409 TIME_CONFLICT)' },
    { re: /0[–-]3000\s*ký tự/gi, label: 'Cover letter: 0–3000 ký tự', min: '0 ký tự (tùy chọn)', max: '3.000 ký tự', belowMin: null, aboveMax: '3.001 ký tự (400)' },
    { re: /expectedVersion\s*<\s*0|version\s*=\s*0/gi, label: 'Optimistic version: số nguyên >= 0 khớp application.version', min: 'version = 0', max: 'khớp application.version', belowMin: 'expectedVersion = -1 (400 VALIDATION_FAILED)', aboveMax: 'stale version != current (409 VERSION_CONFLICT)' },
  ];

  for (const p of patterns) {
    const m = text.match(p.re);
    if (m) {
      found.push({ ...p, rawMatch: m[0] });
    }
  }

  // Generic numeric range extractor for custom uploaded SRS documents
  if (found.length === 0) {
    const genericRe = /(\d+(?:[.,]\d+)?)\s*(?:[–-]|\.\.|to|đến)\s*(\d+(?:[.,]\d+)?)\s*([a-zA-ZÀ-ỹ%/_-]+)?/g;
    let m;
    while ((m = genericRe.exec(text)) !== null && found.length < 2) {
      const unit = m[3] ? ` ${m[3]}` : '';
      found.push({
        label: `Ràng buộc miền giá trị ${m[1]}..${m[2]}${unit}`,
        min: `${m[1]}${unit}`,
        max: `${m[2]}${unit}`,
        belowMin: `< ${m[1]}${unit} (bị từ chối)`,
        aboveMax: `> ${m[2]}${unit} (bị từ chối)`,
        rawMatch: m[0],
      });
    }
  }
  return found;
}

function extractSentences(text) {
  return String(text ?? '')
    .split(/(?:\n+|[.;](?:\s+|$))/)
    .map((s) => s.replace(/^[-*•]\s*/, '').trim())
    .filter((s) => s.length >= 22);
}

function extractKeyTermsFromSentence(sentence) {
  const terms = [];
  const codeMatches = sentence.match(/`([^`]+)`/g) ?? [];
  for (const cm of codeMatches) terms.push(cm.replace(/`/g, ''));
  const numMatches = sentence.match(/\b(?:400|401|403|404|409|413|415|422|503|200|201|202|204|10\s*MiB|10\.?485\.?760|72\s*bytes?|15[–-]120|366|300|%PDF-|\/Encrypt|Idempotency-Key|SUBMITTED|SCREENING|SHORTLISTED|WITHDRAWN|CONFIRMED|PROPOSED|LOCKED|QUARANTINED|READY|DIRECT_REPLACE|CREATE_REQUEST)\b/gi) ?? [];
  for (const nm of numMatches) terms.push(nm);
  return [...new Set(terms)].slice(0, 6);
}

export function generateOfflineGroundedTestCases(query, retrievedChunks) {
  const testCases = [];
  const seenSignatures = new Set();
  let tcSeq = 1;

  const pushTc = (tc) => {
    const sig = `${tc.technique}:${tc.title.toLowerCase().slice(0, 48)}`;
    if (seenSignatures.has(sig) || testCases.length >= 8) return;
    seenSignatures.add(sig);
    testCases.push({
      id: `RAG-TC-${String(tcSeq++).padStart(2, '0')}`,
      ...tc,
    });
  };

  if (retrievedChunks.length === 0) return testCases;

  // 1. Primary Happy Path (EP-Valid) from Top #1 chunk
  const top1 = retrievedChunks[0];
  const topSentences = extractSentences(top1.text);
  const happySentence =
    topSentences.find((s) => !/(từ chối|chặn|cấm|lỗi|không được|409|413|415|422|401|403)/i.test(s)) ??
    topSentences[0] ??
    top1.title;
  pushTc({
    technique: 'EP (Valid)',
    priority: 'High',
    title: `Luồng hợp lệ chính: ${top1.title}`,
    input: `Dữ liệu đầu vào hợp lệ thỏa mãn toàn bộ điều kiện đặc tả trong [${top1.id}] (${top1.tags.slice(0, 3).join(', ') || top1.section}).`,
    steps: `1. Đăng nhập đúng vai trò theo quyền trong [${top1.id}].\n2. Thực hiện thao tác nghiệp vụ chính với dữ liệu nằm trong miền hợp lệ.\n3. Kiểm tra phản hồi HTTP, trạng thái DB và bản ghi lịch sử/Outbox liên quan.`,
    expectedResult: happySentence,
    citedChunks: [top1.id],
    citedRules: top1.tags.slice(0, 4),
    groundedTerms: extractKeyTermsFromSentence(happySentence),
  });

  // 2. Boundary Value Analysis (BVA) extracted dynamically from retrieved chunks
  for (const ch of retrievedChunks) {
    const constraints = extractNumericConstraints(ch.text);
    for (const c of constraints) {
      if (testCases.length >= 7) break;
      const boundaryInputs = [
        `Biên hợp lệ dưới: ${c.min}`,
        `Biên hợp lệ trên: ${c.max}`,
        c.belowMin ? `Biên lỗi dưới: ${c.belowMin}` : null,
        c.aboveMax ? `Biên lỗi trên: ${c.aboveMax}` : null,
      ]
        .filter(Boolean)
        .join(' | ');
      pushTc({
        technique: 'BVA (Boundary)',
        priority: 'High',
        title: `Kiểm tra giá trị biên — ${c.label}`,
        input: boundaryInputs,
        steps: `1. Gửi dữ liệu tại biên hợp lệ (${c.min} và ${c.max}).\n2. Gửi dữ liệu vượt biên (${[c.belowMin, c.aboveMax].filter(Boolean).join(' và ')}).\n3. Đối chiếu mã lỗi HTTP và đảm bảo không ghi dữ liệu sai vào DB.`,
        expectedResult: `Chấp nhận chính xác hai biên hợp lệ (${c.min}, ${c.max}); từ chối dứt khoát dữ liệu ngoài biên (${[c.belowMin, c.aboveMax].filter(Boolean).join('; ')}) theo [${ch.id}].`,
        citedChunks: [ch.id],
        citedRules: ch.tags.slice(0, 4),
        groundedTerms: [...new Set([c.rawMatch, ...extractKeyTermsFromSentence(ch.text)].slice(0, 5))],
      });
    }
  }

  // 3. State Transition (ST) extracted dynamically from arrow chains in retrieved chunks
  for (const ch of retrievedChunks) {
    const arrowMatch = ch.text.match(/[A-Z_]{4,}\s*->\s*[A-Z_]{4,}(?:\s*->\s*[A-Z_]{4,})*/);
    if (arrowMatch) {
      const chain = arrowMatch[0];
      const states = chain.split(/\s*->\s*/);
      pushTc({
        technique: 'State Transition',
        priority: 'High',
        title: `Chuyển trạng thái hợp lệ vs. Chặn nhảy cóc (${chain})`,
        input: `Cạnh hợp lệ: ${states[0]} -> ${states[1]} | Cạnh cấm nhảy cóc: ${states[0]} -> ${states[states.length - 1]} (hoặc mở lại trạng thái cuối).`,
        steps: `1. Khởi tạo thực thể ở trạng thái ${states[0]}.\n2. Thử gọi API chuyển nhảy cóc bỏ qua bước trung gian.\n3. Chuyển tuần tự theo đúng cạnh ${chain} kèm đúng version.`,
        expectedResult: `Chặn nhảy cóc (409/400) và không thay đổi DB; chỉ chấp nhận chuyển đúng cạnh theo sơ đồ trạng thái trong [${ch.id}].`,
        citedChunks: [ch.id],
        citedRules: ch.tags.slice(0, 4),
        groundedTerms: [...new Set([...states.slice(0, 4), '409'])],
      });
    }
  }

  // 4. Negative, Security, Idempotency & Data Integrity rules from retrieved chunks
  for (const ch of retrievedChunks) {
    const sentences = extractSentences(ch.text);
    for (const s of sentences) {
      if (testCases.length >= 8) break;
      const isSecOrNeg = /(từ chối|chặn|cấm|không được|409|413|415|422|401|403|503|idempoten|snapshot|bất biến|thu hồi|ẩn khỏi|rollback|xung đột|lỗi kỹ thuật)/i.test(
        s,
      );
      if (!isSecOrNeg) continue;
      const terms = extractKeyTermsFromSentence(s);
      if (terms.length === 0 && ch.rank > 2) continue;

      const isIntegrity = /(idempoten|snapshot|bất biến|rollback|transaction|version)/i.test(s);
      const isSecurity = /(quyền|chéo công ty|tự ứng tuyển|LOCKED|thu hồi|ẩn khỏi|401|403|404)/i.test(s);
      const technique = isSecurity
        ? 'Security / AuthZ'
        : isIntegrity
          ? 'Integrity / Idempotency'
          : 'Negative / Error Handling';

      const shortTitle = s.replace(/`/g, '').slice(0, 82) + (s.length > 82 ? '…' : '');
      pushTc({
        technique,
        priority: isSecurity ? 'Critical' : 'High',
        title: shortTitle,
        input: `Kịch bản bất thường / vi phạm quy tắc đặc tả tại [${ch.id}] (${terms.slice(0, 4).join(', ') || ch.tags.join(', ')}).`,
        steps: `1. Thiết lập tiền điều kiện đúng ngữ cảnh của [${ch.id}].\n2. Thực thi thao tác vi phạm hoặc gửi yêu cầu lặp lại.\n3. Kiểm tra mã trạng thái HTTP, nội dung lỗi an toàn và trạng thái nhất quán của DB.`,
        expectedResult: s,
        citedChunks: [ch.id],
        citedRules: ch.tags.slice(0, 4),
        groundedTerms: terms,
      });
    }
  }

  return testCases;
}

export function buildNonRagBaseline(query, preset = null) {
  const qFold = foldVietnamese(query);
  if (qFold.includes('cv') && (qFold.includes('upload') || qFold.includes('tai len') || qFold.includes('pdf'))) {
    return {
      modeLabel: 'Non-RAG Generic Baseline (Không có ngữ cảnh SRS)',
      flaws: preset?.nonRagFlaws ?? [
        'Tự suy đoán ngưỡng dung lượng phổ biến (5 MB) thay vì ngưỡng thật trong SRS (10 MiB = 10.485.760 bytes).',
        'Thiếu quy tắc nghiệp vụ riêng của dự án (quota 20 CV, kiểm tra %PDF- / /Encrypt, chặn xóa CV đang dùng).',
        'Không có mã truy vết BR/Chunk từ tài liệu SRS.',
      ],
      testCases: [
        {
          id: 'BASE-TC-01',
          technique: 'Generic Valid',
          title: 'Upload file CV định dạng PDF/DOCX hợp lệ (< 5 MB)',
          input: 'File resume.pdf hoặc resume.docx dung lượng 2 MB',
          expectedResult: 'Hệ thống lưu file và hiển thị thành công.',
          hallucinationFlag: 'SAI ĐẶC TẢ: SRS cấm .docx và quy định tối đa 10 MiB (không phải 5 MB).',
        },
        {
          id: 'BASE-TC-02',
          technique: 'Generic Negative',
          title: 'Upload file quá kích thước 5 MB',
          input: 'File dung lượng 6 MB',
          expectedResult: 'Hệ thống báo lỗi file quá lớn.',
          hallucinationFlag: 'HALLUCINATION BIÊN: File 6 MB thực tế HỢP LỆ theo BR06 (<= 10 MiB).',
        },
        {
          id: 'BASE-TC-03',
          technique: 'Generic Delete',
          title: 'Xóa file CV khỏi danh sách',
          input: 'Nhấn nút Xóa trên một CV bất kỳ',
          expectedResult: 'CV bị xóa khỏi danh sách ngay lập tức.',
          hallucinationFlag: 'THIẾU RÀNG BUỘC BR07: Không kiểm tra chặn xóa 409 khi CV đang gắn hồ sơ.',
        },
      ],
    };
  }

  if (qFold.includes('nop ho so') || qFold.includes('ung tuyen') || qFold.includes('uc02') || qFold.includes('idempotency')) {
    return {
      modeLabel: 'Non-RAG Generic Baseline (Không có ngữ cảnh SRS)',
      flaws: preset?.nonRagFlaws ?? [
        'Chỉ kiểm tra nộp form cơ bản, bỏ sót cơ chế Idempotency-Key replay vs từ chối 409 khi khác key.',
        'Hoàn toàn không biết quy tắc BR05 cấm thành viên active tự ứng tuyển công ty mình.',
        'Bỏ sót bất biến candidate_snapshot khi ứng viên sửa Profile sau khi nộp (UC12 / BR07).',
      ],
      testCases: [
        {
          id: 'BASE-TC-01',
          technique: 'Generic Valid',
          title: 'Ứng viên chọn CV và nộp đơn vào một tin tuyển dụng',
          input: 'Chọn 1 CV bất kỳ, nhập thư giới thiệu và bấm Nộp đơn',
          expectedResult: 'Hiển thị thông báo nộp đơn thành công.',
          hallucinationFlag: 'THIẾU RÀNG BUỘC BR02/BR06: Không kiểm tra CV phải ở trạng thái READY và DB time < deadline.',
        },
        {
          id: 'BASE-TC-02',
          technique: 'Generic Duplicate',
          title: 'Bấm nút Nộp đơn hai lần liên tiếp',
          input: 'Click đúp nút Gửi hồ sơ',
          expectedResult: 'Vô hiệu hóa nút trên giao diện để tránh gửi 2 lần.',
          hallucinationFlag: 'THIẾU IDEMPOTENCY & BR05: Chỉ chặn ở UI, không kiểm tra Idempotency-Key ở API hay chặn 409 khi nộp trùng / tự ứng tuyển.',
        },
        {
          id: 'BASE-TC-03',
          technique: 'Generic Profile',
          title: 'Ứng viên sửa hồ sơ cá nhân sau khi nộp đơn',
          input: 'Đổi tên/kỹ năng trong Profile',
          expectedResult: 'Nhà tuyển dụng thấy thông tin mới nhất của ứng viên trên đơn cũ.',
          hallucinationFlag: 'NGƯỢC ĐẶC TẢ BR07/DI-1: SRS yêu cầu candidate_snapshot của đơn đã nộp phải BẤT BIẾN.',
        },
      ],
    };
  }

  if (qFold.includes('thay') || qFold.includes('xet duyet') || qFold.includes('screening') || qFold.includes('rut')) {
    return {
      modeLabel: 'Non-RAG Generic Baseline (Không có ngữ cảnh SRS)',
      flaws: preset?.nonRagFlaws ?? [
        'Suy đoán tên trạng thái tự do (Pending/Approved) không khớp 8 trạng thái RMS.',
        'Không phân biệt thay CV trực tiếp ở SUBMITTED vs gửi yêu cầu PENDING ở SCREENING (BR08).',
        'Bỏ sót optimistic version locking và quy tắc cấm nhảy cóc trạng thái (BR09).',
      ],
      testCases: [
        {
          id: 'BASE-TC-01',
          technique: 'Generic Flow',
          title: 'Ứng viên cập nhật lại CV cho đơn đang Pending',
          input: 'Chọn file CV mới và bấm Lưu',
          expectedResult: 'CV của đơn ứng tuyển được thay thế ngay lập tức.',
          hallucinationFlag: 'SAI NGHIỆP VỤ BR08: Không tách SUBMITTED (trực tiếp) vs SCREENING (chờ duyệt).',
        },
        {
          id: 'BASE-TC-02',
          technique: 'Generic Flow',
          title: 'Nhà tuyển dụng chuyển thẳng đơn mới nộp sang Hired/Rejected',
          input: 'Đổi dropdown trạng thái sang Hired',
          expectedResult: 'Trạng thái hồ sơ cập nhật thành Hired.',
          hallucinationFlag: 'VI PHẠM BR09: Cấm nhảy cóc; HIRED chỉ được công bố qua UC09 từ INTERVIEWED.',
        },
        {
          id: 'BASE-TC-03',
          technique: 'Generic Flow',
          title: 'Ứng viên hủy đơn và nộp lại sau đó',
          input: 'Bấm Hủy đơn rồi nộp đơn mới vào cùng công việc',
          expectedResult: 'Cho phép nộp lại đơn mới.',
          hallucinationFlag: 'SAI BR05/BR09: WITHDRAWN là trạng thái cuối, không được nộp lại cùng tin (409).',
        },
      ],
    };
  }

  if (qFold.includes('phong van') || qFold.includes('jitsi') || qFold.includes('lich')) {
    return {
      modeLabel: 'Non-RAG Generic Baseline (Không có ngữ cảnh SRS)',
      flaws: preset?.nonRagFlaws ?? [
        'Tự đoán thời lượng 30–60 phút thay vì 15–120 phút (BR10).',
        'Không biết cửa sổ vào phòng [start_at - 10p, end_at + 30p) và TTL token <= 5 phút (BR12).',
      ],
      testCases: [
        {
          id: 'BASE-TC-01',
          technique: 'Generic Valid',
          title: 'Tạo lịch phỏng vấn 60 phút',
          input: 'Chọn ngày giờ tương lai, thời lượng 60 phút',
          expectedResult: 'Tạo lịch phỏng vấn thành công và gửi link phòng họp.',
          hallucinationFlag: 'THIẾU BIÊN BR10: Bỏ sót biên 14/15/120/121 phút và trạng thái PROPOSED chưa giữ chỗ.',
        },
        {
          id: 'BASE-TC-02',
          technique: 'Generic Join',
          title: 'Mở link phòng phỏng vấn video',
          input: 'Nhấn vào link Jitsi bất cứ lúc nào sau khi đặt lịch',
          expectedResult: 'Vào được phòng họp video.',
          hallucinationFlag: 'SAI BR12: Chỉ cho vào trong [start_at - 10p, end_at + 30p) với TTL <= 5 phút.',
        },
      ],
    };
  }

  if (qFold.includes('mat khau') || qFold.includes('dang ky') || qFold.includes('password') || qFold.includes('uc04')) {
    return {
      modeLabel: 'Non-RAG Generic Baseline (Không có ngữ cảnh SRS)',
      flaws: preset?.nonRagFlaws ?? [
        'Không biết giới hạn 72 bytes UTF-8 của BCrypt (BR18) và quy tắc email trùng trả 202 (Auth.Register.Dup).',
      ],
      testCases: [
        {
          id: 'BASE-TC-01',
          technique: 'Generic Auth',
          title: 'Đăng ký email đã tồn tại',
          input: 'Nhập email đã có trong hệ thống',
          expectedResult: 'Trả về lỗi 409 "Email đã tồn tại".',
          hallucinationFlag: 'SAI ĐẶC TẢ Auth.Register.Dup: Phải trả 202 chung chống dò tài khoản.',
        },
        {
          id: 'BASE-TC-02',
          technique: 'Generic Auth',
          title: 'Kiểm tra mật khẩu mạnh >= 8 ký tự',
          input: 'Mật khẩu 7 ký tự vs 10 ký tự',
          expectedResult: 'Chặn < 8 ký tự, chấp nhận >= 8 ký tự.',
          hallucinationFlag: 'THIẾU BR18: Bỏ sót biên 72 bytes UTF-8 tiếng Việt và quy tắc không trim mật khẩu.',
        },
      ],
    };
  }

  return {
    modeLabel: 'Non-RAG Generic Baseline (Không có ngữ cảnh SRS)',
    flaws: preset?.nonRagFlaws ?? [
      'Sinh test case chung chung theo kiến thức phổ thông, không đọc ràng buộc cụ thể trong SRS.',
      'Thiếu ngưỡng biên chính xác, mã lỗi HTTP đặc thù và mã truy vết BR/UC.',
    ],
    testCases: [
      {
        id: 'BASE-TC-01',
        technique: 'Generic Valid',
        title: 'Thực hiện chức năng với dữ liệu hợp lệ mặc định',
        input: 'Nhập đầy đủ các trường cơ bản trên giao diện và nhấn Gửi',
        expectedResult: 'Hệ thống xử lý thành công và hiển thị thông báo.',
        hallucinationFlag: 'KHÔNG TRUY VẾT: Không trích dẫn quy tắc BR hay ràng buộc dữ liệu cụ thể từ SRS.',
      },
      {
        id: 'BASE-TC-02',
        technique: 'Generic Invalid',
        title: 'Bỏ trống trường bắt buộc',
        input: 'Để trống input và nhấn Gửi',
        expectedResult: 'Hiển thị thông báo lỗi yêu cầu nhập.',
        hallucinationFlag: 'THIẾU NGỮ CẢNH: Bỏ sót kiểm tra idempotency, phân quyền tenant và xung đột trạng thái.',
      },
    ],
  };
}

function parseLlmJson(text) {
  const cleaned = String(text ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('LLM response did not contain valid JSON object');
  return JSON.parse(cleaned.slice(start, end + 1));
}

export async function runLiveLlmGeneration({ provider, apiKey, model, query, retrievedChunks }) {
  if (!apiKey || !apiKey.trim()) {
    throw new Error('API key is required for Live LLM mode');
  }

  const contextBlock = retrievedChunks
    .map(
      (c) =>
        `[${c.id}] Section: ${c.section} | Title: ${c.title} | Tags: ${c.tags.join(', ') || 'None'}\n${c.text}`,
    )
    .join('\n\n---\n\n');

  const ragPrompt = `You are a Senior QA Engineer following IEEE 829 & ISTQB test design techniques (EP, BVA, State Transition, Security).
Using ONLY the retrieved Software Requirements Specification (SRS) chunks below, generate 5 to 7 concise, concrete test cases in Vietnamese for the user's request.
Every test case MUST cite exact chunk IDs from the provided context (e.g. ["C08"]) and exact BR/UC tags when present. Do NOT invent limits not supported by the retrieved chunks.

USER REQUEST:
${query}

RETRIEVED SRS CHUNKS:
${contextBlock}

Return STRICT JSON matching this schema (no extra prose):
{
  "testCases": [
    {
      "id": "RAG-TC-01",
      "technique": "EP (Valid) | BVA (Boundary) | State Transition | Security / AuthZ | Negative / Error Handling",
      "priority": "Critical | High | Medium",
      "title": "...",
      "input": "...",
      "steps": "1. ...\\n2. ...",
      "expectedResult": "...",
      "citedChunks": ["C01"],
      "citedRules": ["BR06"],
      "groundedTerms": ["10 MiB", "413"]
    }
  ]
}`;

  const nonRagPrompt = `You are a QA assistant WITHOUT access to the project's SRS document.
Generate 3 concise test cases in Vietnamese for the following brief request based only on general software testing intuition.

USER REQUEST:
${query}

Return STRICT JSON matching this schema:
{
  "testCases": [
    {
      "id": "BASE-TC-01",
      "technique": "Generic",
      "title": "...",
      "input": "...",
      "expectedResult": "...",
      "hallucinationFlag": "Chưa đối chiếu với SRS của dự án"
    }
  ]
}`;

  async function callProvider(prompt) {
    if (provider === 'gemini') {
      const m = (model || 'gemini-2.5-flash').trim();
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Gemini API HTTP ${res.status}: ${body.slice(0, 220)}`);
      }
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      return parseLlmJson(text);
    }

    if (provider === 'openai') {
      const m = (model || 'gpt-4o-mini').trim();
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: m,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`OpenAI API HTTP ${res.status}: ${body.slice(0, 220)}`);
      }
      const data = await res.json();
      const text = data.choices?.[0]?.message?.content ?? '';
      return parseLlmJson(text);
    }

    throw new Error(`Unsupported LLM provider: ${provider}`);
  }

  const [ragJson, nonRagJson] = await Promise.all([
    callProvider(ragPrompt),
    callProvider(nonRagPrompt),
  ]);

  return {
    ragTestCases: Array.isArray(ragJson.testCases) ? ragJson.testCases : [],
    nonRagBaseline: {
      modeLabel: `Live Non-RAG (${provider.toUpperCase()} không có ngữ cảnh SRS)`,
      flaws: [
        'Gọi trực tiếp LLM không kèm đoạn trích SRS — dễ suy đoán sai biên nghiệp vụ hoặc thiếu ràng buộc nội bộ.',
      ],
      testCases: Array.isArray(nonRagJson.testCases) ? nonRagJson.testCases : [],
    },
  };
}

export function evaluateRagRun({ retrievedChunks, ragTestCases, preset = null, retrievalMs = 0, generationMs = 0 }) {
  const chunkMap = new Map(retrievedChunks.map((c) => [c.id, c]));

  // 1. Retrieval metrics (Recall@K & MRR) — computed honestly ONLY when gold preset labels exist
  let recallAtK = null;
  let mrr = null;
  if (preset && Array.isArray(preset.goldTags) && preset.goldTags.length > 0) {
    const retrievedTags = new Set(retrievedChunks.flatMap((c) => c.tags));
    const hits = preset.goldTags.filter((t) => retrievedTags.has(t)).length;
    recallAtK = Number(((hits / preset.goldTags.length) * 100).toFixed(1));

    const firstRelIdx = retrievedChunks.findIndex((c) =>
      c.tags.some((t) => preset.goldTags.includes(t)),
    );
    mrr = firstRelIdx >= 0 ? Number((1 / (firstRelIdx + 1)).toFixed(3)) : 0;
  }

  // 2. Grounding / Citation Faithfulness (%)
  let faithfulCount = 0;
  const citedChunkSet = new Set();
  const groundedConstraints = new Set();

  for (const tc of ragTestCases) {
    const validIds = (tc.citedChunks ?? []).filter((id) => chunkMap.has(id));
    validIds.forEach((id) => citedChunkSet.add(id));

    const citedText = validIds.map((id) => foldVietnamese(chunkMap.get(id).text)).join(' ');
    const terms = Array.isArray(tc.groundedTerms) ? tc.groundedTerms : [];
    const verifiedTerms = terms.filter((term) => {
      const f = foldVietnamese(term).trim();
      return f.length >= 2 && citedText.includes(f);
    });
    verifiedTerms.forEach((t) => groundedConstraints.add(t));

    // A test case is grounded if it cites >=1 valid retrieved chunk AND (has verified terms or valid BR tag in chunk)
    const validRuleHit = (tc.citedRules ?? []).some((r) =>
      validIds.some((id) => chunkMap.get(id).tags.includes(String(r).toUpperCase())),
    );
    if (validIds.length > 0 && (verifiedTerms.length > 0 || validRuleHit)) {
      faithfulCount++;
    }
  }

  const faithfulnessPct =
    ragTestCases.length > 0 ? Number(((faithfulCount / ragTestCases.length) * 100).toFixed(1)) : 0;
  const rcrPct =
    retrievedChunks.length > 0
      ? Number(((citedChunkSet.size / retrievedChunks.length) * 100).toFixed(1))
      : 0;

  return {
    recallAtK,
    mrr,
    faithfulnessPct,
    rcrPct,
    groundedConstraintCount: groundedConstraints.size,
    citedChunksCount: citedChunkSet.size,
    totalRetrieved: retrievedChunks.length,
    totalGenerated: ragTestCases.length,
    retrievalMs: Number(retrievalMs.toFixed(2)),
    generationMs: Number(generationMs.toFixed(2)),
  };
}

export function generateJUnit5Skeleton(query, testCases) {
  const safeMethodName = (tc, idx) => {
    const slug = foldVietnamese(tc.title)
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 42);
    return `tc${String(idx + 1).padStart(2, '0')}_${slug || 'generated_case'}`;
  };
  const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ');

  const methods = testCases
    .map((tc, idx) => {
      const cites = [...(tc.citedChunks ?? []), ...(tc.citedRules ?? [])].join(', ');
      return `    @Test
    @DisplayName("${esc(tc.id)} [${esc(tc.technique)}] ${esc(tc.title)} (Grounded: ${esc(cites)})")
    void ${safeMethodName(tc, idx)}() {
        // Input: ${esc(tc.input)}
        // Expected: ${esc(tc.expectedResult)}
        // Grounded Sources: ${esc(cites)}
        assertTrue(true, "Replace with target service/API call assertion");
    }`;
    })
    .join('\n\n');

  return `package com.rms.rag.generated;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

/**
 * Auto-generated JUnit 5 skeleton from RAG-TCG Companion Demo (SE113 Group 4).
 * Query: ${esc(query)}
 */
@DisplayName("RAG-TCG Grounded Test Suite")
class RagGeneratedTest {

${methods}
}
`;
}
