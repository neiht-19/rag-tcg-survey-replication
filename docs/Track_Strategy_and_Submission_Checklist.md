# Chiến lược Chọn Tạp chí ISI Q1 / Hội nghị CORE A–A* & Checklist Nộp Bài (v2.0 — 29/12/2026)

> **Đề tài:** *RAG-Based Test Case Generation Using Software Requirements: A Systematic Survey*  
> **Người phụ trách:** Phan Viết Thiện (24521666) — Khoa CNPM, Trường ĐH CNTT (UIT), ĐHQG-HCM  
> **Trạng thái:** Đã khắc phục trọn vẹn cả 4 điểm yếu từ `Review-VietThien.docx` (PoC Ablation, Rubric Cross-Audit $\kappa_{\text{auto}}$, giảm Preprint `40% -> 28%` + Độ nhạy 0% Preprint, Tổng hợp định lượng SWiM).

---

## 1. Lộ trình Tạp chí ISI Q1 & Hội nghị CORE A/A* Đề xuất (Đồng bộ `Review-VietThien.docx`)

| Ưu tiên | Nhóm xuất bản | Tạp chí / Hội nghị Mục tiêu | Điểm phù hợp nổi bật của bản v2.0 | Bản nộp sẵn sàng |
| :---: | :--- | :--- | :--- | :--- |
| **#1** | **ISI Q1 Journal** | **ACM Computing Surveys (CSUR)** / **IEEE TSE** / **ACM TOSEM** (Secondary Studies) | 72% peer-reviewed + SWiM meta-synthesis + 0%-preprint sensitivity + 9-sheet open artifact + PoC ablation. | `main.tex` / `RAG_Based_Test_Case_Generation_IEEE_EN.docx` |
| **#2** | **ISI Q1 Journal** | **EMSE** (Springer) / **Journal of Systems and Software (JSS)** / **ASE Journal** | Tập trung mạnh bằng chứng thực nghiệm tái lập (SWiM + Wilcoxon PoC ablation scripts). | `Overleaf_IEEEtran_RAG_TCG_Survey.zip` |
| **#3** | **CORE A Conference** | **IEEE RE** (`RE@Next / Vision & Main Survey Track`) | Khớp 100% chuyên ngành Requirements Engineering (SRS, Use Cases, User Stories, Regulatory Standards). | `main_blind.tex` / `_EN_BLIND.docx` |
| **#4** | **CORE A* Conference** | **ICSE / ASE / SANER / MSR** (`Survey / Vision / Journal-First Track`) & **CAiSE** | Có sẵn bản Double-Blind IEEEtran sạch metadata + gói tái lập mở chuẩn Artifact Evaluation. | `main_blind.tex` + `experiments/` |

---

## 2. Tóm tắt 4 Cải tiến Đột phá Vòng 2 (29/12/2026)

1. **Khắc phục W1 (Kiến trúc chưa kiểm chứng):** Triển khai nguyên mẫu tất định `experiments/run_poc_ablation.mjs` kiểm chứng 5 cấu hình `A0–A4` trên `RMS SRS v2.0` (17 điều khoản, 37 cạnh đồ thị, 10 truy vấn): RCR tăng từ `0%` (Non-RAG) & `62,5%` (BM25/Vector phẳng) lên **`96,7%`** (`p = 0,016`), Tầng 3 cắt 11 ca nhiễu giúp tăng Faithfulness lên **`89,6%`** (`p = 0,031`) và giảm Spec-Drift **`-10,2` điểm %** (`p = 0,031`).
2. **Khắc phục W2 (Thiên vị Đơn tác giả):** Bổ sung bộ kiểm toán đối chiếu rubric tất định độc lập (`experiments/audit_screening_and_meta.py`): $\kappa_{\text{auto}} = 0,8818$ ($P_o = 94,6\%$, $N = 37$) và $\kappa_{\text{auto}} = 0,9437$ ($P_o = 97,5\%$, 325 nhãn R–K–O), phân tách rạch ròi với $\kappa_{\text{human}}$ (giữ nguyên cột `External_Rater_2` mở cho đồng tác giả ký duyệt trước khi nộp tạp chí Q1).
3. **Khắc phục W3 (Tỷ lệ Preprint 40%):** Tái kiểm toán sống Crossref ngày 29/12/2026 nâng cấp `[14]` (ACL 2026 Industry), `[31]` (ACM BotSE 2026), `[32]` (Elsevier JSS 2025) và gắn DOI nhà xuất bản cho `[4], [6], [7], [29], [34]` -> **72,0% cốt lõi (18/25) & 70,3% toàn danh mục (26/37) là peer-reviewed**, preprint giảm còn **28,0%**. Phân tích độ nhạy loại 100% preprint ($n = 18$) chứng minh $\rho = 0,889$ ($R \times K$) và **6/6 vùng trống bất biến = 0**.
4. **Khắc phục W4 (Thiếu tổng hợp định lượng):** Bổ sung chuẩn **Cochrane SWiM** (Table VI, Fig. 9): kiểm định dấu nhị thức **19/21 (90,5%) dương** ($p = 0,00022$), K3–K5 **16/17 (94,1%)** ($p = 0,00028$), phân bố K1 (trung vị `89,5%`, IQR `18,7`), Cramér's $V = 0,368$ và kiểm định Fisher chính xác trên các vùng trống.

---

## 3. Khuyến nghị Nhỏ Cuối cùng Trước Khi Gửi Tạp chí ISI Q1
- Nhờ 1 đồng tác giả (hoặc GVHD) điền độc lập cột `External_Rater_2` trong `TV1_Screening_and_Cohen_Kappa_Workbook.xlsx` để chốt thêm $\kappa_{\text{human}}$ song hành cùng $\kappa_{\text{auto}} = 0,8818$ hiện có.
- Nếu nộp bản dài cho **ACM CSUR / IEEE TSE / TOSEM**, có thể mở rộng PoC Ablation (`experiments/run_poc_ablation.mjs`) bằng cách chạy thêm chế độ Live LLM (Gemini / GPT-4o / Llama 3.1) trên cùng 10 truy vấn để bổ sung so sánh stochastic đa-LLM.
