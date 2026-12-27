# Hướng dẫn chạy & kịch bản Demo trực tiếp — RAG-TCG Companion Demo

- **Người trình bày:** Phan Viết Thiện (`24521666`) — Nhóm 4, SE113 (UIT, VNU-HCM)
- **Vị trí code demo:** `d:\SE113-Software Testing\rag-tcg-survey-replication\demo\`
- **Yêu cầu môi trường:** Chỉ cần **Node.js** (máy bạn đã có `v24.18.0`, **không cần `npm install`**, **không cần Docker**, **không cần API key** vẫn chạy mượt 100%).

---

## 1. Cách mở Demo trong 5 giây (1 dòng lệnh)

Mở PowerShell và chạy:

```powershell
cd "d:\SE113-Software Testing\rag-tcg-survey-replication"
node demo/server.mjs
```

Khi thấy dòng:
```text
Open in browser: http://127.0.0.1:4173
```
→ Mở trình duyệt (Chrome / Edge) truy cập **`http://127.0.0.1:4173`** (phóng to `110%` nếu chiếu máy chiếu). Khi xong bấm `Ctrl + C` ở PowerShell để tắt.

*(Chạy kiểm tra tự động engine demo trước buổi thuyết trình: `node --test demo/rag-engine.test.mjs` — kỳ vọng `4/4 pass`.)*

---

## 2. Kịch bản thuyết trình Demo 4 phút (4 bước ăn điểm trực tiếp)

> **Câu mở đầu định vị (rất quan trọng để khớp 100% với bài báo Survey):**
> *"Thưa cô, bài báo của nhóm em là một **Systematic Survey** tổng quan 25 công trình (2024–2026) kèm gói **Replication Package** trên GitHub. Để minh họa trực quan quy trình RAG sinh Test Case (Hình 1 & Kiến trúc Tham chiếu Hình 8 trong bài báo) thay vì chỉ nói lý thuyết trên slide, em có xây dựng thêm một bản **Proof-of-Concept (PoC) Companion Demo** chạy trực tiếp trên tài liệu **SRS v2.0 của đồ án RMS** nhóm mình."*

### Bước 1 — Chạy kịch bản chủ lực `UC06 — Upload & Validate CV PDF (BR06, BR07)` (~1 phút)
1. Trang mở lên đã nạp sẵn **SRS RMS v2.0** (`16 semantic chunks` có nhãn `UC/FR/BR`) và tự chạy kịch bản đầu tiên (`UC06`).
2. **Chỉ vào 6 ô KPI phía trên** (khớp **Table VII** trong bài báo):
   - **Retrieval:** `Recall@4 = 100%`, `MRR = 1.0` (đoạn SRS đúng nhất `C09` nằm ngay hạng `#1`).
   - **Generation / Grounding:** `Grounding Faithfulness = 100%`, `RCR = 100%`, trích xuất được hơn 30 ràng buộc cụ thể từ SRS.
3. **Chỉ vào Mục 2 (Stage 1 — Top-4 Retrieved SRS Chunks):**
   - Giải thích: hệ thống dùng **Hybrid Retrieval (BM25 + Vector TF-IDF Cosine + RRF + Entity-ID Boost)** — vừa khớp từ khóa chính xác (`%PDF-`, `10485760`, `BR06`), vừa khớp ngữ nghĩa câu, tự highlight từ khóa trùng trong SRS.

### Bước 2 — Điểm ăn tiền nhất: So sánh trực tiếp **Không RAG vs. Có RAG** (~1 phút)
1. **Nhìn cột trái (`3A. Không dùng RAG`):**
   - Nếu chỉ hỏi LLM bình thường không đưa SRS vào, nó sẽ **đoán theo kinh nghiệm phổ thông (Hallucination / Specification Drift)**: đoán nhầm giới hạn `5 MB` (thực tế RMS cho tới `10 MiB`), cho phép file `.docx`, bỏ sót giới hạn **20 CV**, bỏ sót kiểm tra `%PDF-` / `/Encrypt` (`422`) và chặn xóa CV đang dùng (`409` — BR07).
2. **Nhìn cột phải (`3B. Có dùng RAG`):**
   - Sinh đủ các kỹ thuật ISTQB (**EP**, **BVA biên `0 B / 1 B / 10 MiB / 10 MiB+1 B`**, **BVA quota `19/20/21`**, **Negative/Security `415/413/422/503/409`**).
   - **Thao tác "wow":** Bấm trực tiếp vào nút **`📌 C09`** hoặc **`📌 C10`** dưới một test case → màn hình sẽ **cuộn mượt lên và sáng viền xanh đúng đoạn SRS gốc** → chứng minh **Traceability & chống Hallucination**!

### Bước 3 — Đổi kịch bản State Transition (`UC06/07`) & đổi chiến lược Retrieval (~1 phút)
1. Bấm chip thứ 2: **`UC06/07 — Thay CV & Xét duyệt trạng thái hồ sơ (BR08, BR09)`**.
   - Chỉ ra ngay sự khác biệt: **Không RAG** tưởng đổi CV lúc nào cũng được và chuyển thẳng sang `Hired`; **Có RAG** tách rành mạch `SUBMITTED` (thay trực tiếp) vs `SCREENING` (tạo đề nghị `PENDING`), sinh test case State Transition chặn nhảy cóc `SUBMITTED -> SHORTLISTED/HIRED` và kiểm tra biên `expectedVersion = -1` / stale version.
2. Thử đổi dropdown **Chiến lược truy xuất** từ `Hybrid RRF` sang `BM25` hoặc `Vector Cosine` rồi bấm chạy lại để chứng minh điểm số & thứ hạng thay đổi thật theo thuật toán (không phải ảnh tĩnh!).
3. Bấm nút **`{ } JUnit 5 (.java)`** (hoặc **`⬇ Excel CSV`**) để cho cô thấy đầu ra có thể xuất thẳng thành **bảng Excel test case** hoặc **khung code JUnit 5 `@DisplayName`** gắn với Lab 2/Lab 3 của môn SE113!

### Bước 4 — Chứng minh tính tổng quát (nạp SRS bất kỳ hoặc nối LLM thật) (~1 phút)
- Bấm nút **`Quản lý / Tải SRS khác`** ở góc phải trên → cho cô thấy có thể **dán/tải bất kỳ file SRS `.md`/`.txt` nào** và bấm **Lập chỉ mục lại (Re-index)** để chạy RAG trên bài toán mới ngay lập tức.
- *(Tùy chọn nếu bạn có Gemini API Key / OpenAI API Key hôm đó)*: chọn chế độ **`Live Gemini API`** ở dropdown `Chế độ sinh Test Case`, dán key (chỉ giữ trên RAM trình duyệt, không lưu ra file) → gọi thẳng LLM thật để sinh song song Non-RAG vs RAG ngay trên lớp! Nếu mất mạng hoặc hết quota, app tự fallback an toàn sang **Offline Grounded Engine** nên không bao giờ chết demo.

---

## 3. Bộ câu hỏi phản biện Q&A (Học thuộc 4 ý ngắn này là đủ)

1. **Hỏi: "Bài báo là Survey sao lại có code demo này? Có mâu thuẫn không?"**
   - **Đáp:** *Không mâu thuẫn ạ. Trong bài báo và trên banner của ứng dụng em đều ghi rõ đây là **Proof-of-Concept Companion Demo** để minh họa trực quan quy trình RAG-TCG (Hình 1 & Hình 8) trên chính SRS đồ án RMS của môn SE113, hoàn toàn tách biệt với 25 nghiên cứu cốt lõi trong bảng PRISMA.*
2. **Hỏi: "Tại sao cần RAG, không copy thẳng cả file SRS vào ChatGPT/Gemini luôn?"**
   - **Đáp:** *Với SRS nhỏ thì long-context dùng được (bài báo em cũng phân tích thẳng ở **Bảng VIII & Cây quyết định Hình 7: khi nào KHÔNG nên dùng RAG**). Nhưng với hệ thống lớn có hàng trăm trang SRS, Data Dictionary, chuẩn quy định và lịch sử thay đổi, đưa cả tài liệu vào prompt gây **lost-in-the-middle**, tốn token, khó truy vết test case xuất phát từ dòng nào. RAG chỉ kéo đúng Top-K đoạn liên quan và bắt buộc trích dẫn `[Chunk ID + BR]`.*
3. **Hỏi: "Chế độ Offline hoạt động thế nào khi không có API Key?"**
   - **Đáp:** *Phần **Retrieval** (tách chunk, BM25, TF-IDF Cosine, Reciprocal Rank Fusion, trích xuất nhãn UC/BR) chạy thật 100% trên Node.js. Phần **Generation** có 2 chế độ: chế độ **Live LLM** gọi thẳng Gemini/OpenAI API bằng prompt có/không có context; còn chế độ **Offline Grounded Engine** dùng bộ trích xuất ràng buộc quy tắc (biên số, chuỗi chuyển trạng thái `->`, mã lỗi HTTP, từ khóa bảo mật) đọc trực tiếp từ Top-K đoạn vừa truy xuất để bảo đảm buổi demo chạy ổn định cả khi không có mạng.*
4. **Hỏi: "Các chỉ số Recall@K, MRR, Faithfulness, RCR trên màn hình tính từ đâu?"**
   - **Đáp:** *Khớp đúng **Bảng VII** trong bài báo: `Recall@K` đo tỷ lệ mã UC/BR mục tiêu lọt vào Top-K, `MRR` là nghịch đảo thứ hạng của đoạn đúng đầu tiên, `Faithfulness` kiểm tra lập trình xem mã Chunk và ràng buộc trong test case có thực sự xuất hiện trong Top-K hay không, còn `RCR` là tỷ lệ đoạn SRS truy xuất được phủ test case.*
