# Replication Package — RAG-Based Test Case Generation Using Software Requirements: A Systematic Survey (v2.0)

[![Artifact Type](https://img.shields.io/badge/Artifact-Systematic%20Survey%20%2B%20PoC%20Replication%20Package-0A66C2)](#repository-structure)
[![PRISMA](https://img.shields.io/badge/PRISMA-584%20%E2%86%92%2025%20Core%20Studies-2EA043)](#prisma--verification-summary)
[![Peer-Reviewed](https://img.shields.io/badge/Core%20Peer--Reviewed-18%2F25%20(72.0%25)-1F883D)](#prisma--verification-summary)
[![DOI Audit](https://img.shields.io/badge/DOI%20%2F%20arXiv%20Audit-37%2F37%20Verified-1F883D)](#prisma--verification-summary)
[![PoC Ablation](https://img.shields.io/badge/3--Layer%20PoC-96.7%25%20RCR%20(p%3D0.016)-6E40C9)](#controlled-3-layer-poc-ablation--quantitative-synthesis)

This repository contains the complete, auditable **v2.0 Replication Package**, deterministic quantitative synthesis & cross-audit scripts, controlled 3-Layer PoC ablation experiments, and interactive companion demo accompanying our survey:

> **Title:** *RAG-Based Test Case Generation Using Software Requirements: A Systematic Survey*  
> **Authors:** Phan Viết Thiện (`24521666`), Lê Trần Quang Thắng (`24521605`), Tô Quang Trường (`24521900`), Đặng Trần Thiện (`24521657`), Hồ Đình Phước Thịnh (`24521679`)  
> **Supervisor:** Nguyễn Thị Thanh Trúc\*  
> **Affiliation:** Faculty of Software Engineering, University of Information Technology (UIT), VNU-HCM  
> **Initial Search Cutoff:** December 14, 2026 | **Live Crossref/arXiv DOI Re-Audit & v2.0 Upgrade:** December 29, 2026

> **v2.0 Highlights (Addressing Peer-Review Round 2):**
> 1. **Controlled 3-Layer Reference Architecture PoC Ablation (`experiments/run_poc_ablation.mjs`):** Zero-API-key deterministic evaluation (`A0–A4`) on `RMS SRS v2.0` (17 clauses, 37 dependency graph edges, 10 queries) showing statistically significant gains on RCR (`96.7%`, exact Wilcoxon $p = 0.0156$), Faithfulness (`89.6%`, $p = 0.0313$), and Spec-Drift reduction (`-10.2` pp, $p = 0.0313$).
> 2. **Live Crossref Re-Audit & Preprint Reduction (`40.0% → 28.0%`):** Upgraded three former preprints to formal peer-reviewed venues — `[14]` **ACL 2026 Industry**, `[31]` **ACM BotSE 2026**, and `[32]` **Elsevier JSS 2025 (ISI Q1)** — raising core peer-reviewed share to **18/25 (72.0%, 100% with publisher DOIs)** and overall bibliography to **26/37 (70.3%)**.
> 3. **Cochrane SWiM Quantitative Synthesis & Sensitivity Proofs (`experiments/audit_screening_and_meta.py`):** Exact binomial sign test (`19/21 = 90.5%` positive, $p = 0.00022$; K3–K5 `16/17 = 94.1%`, $p = 0.00028$), Cramér's $V = 0.368$ ($R \times K$), exact Fisher white-space tests, plus **0%-preprint ($n = 18$, $\rho = 0.889$)** and **Perfect-QA ($n = 17$, $\rho = 0.888$)** invariance proofs (**6/6 white spaces strictly 0**).
> 4. **Honest Single-Curator Mitigation ($\kappa_{\text{auto}}$):** Added an independent deterministic algorithmic rubric cross-audit ($\kappa_{\text{auto}} = 0.8818$ screening; $\kappa_{\text{auto}} = 0.9437$ across 325 R–K–O tags) while keeping `External_Rater_2` open for human co-author sign-off (zero fabricated human $\kappa$).

---

## Repository Structure

```text
rag-tcg-survey-replication/
├── README.md
├── CITATION.cff
├── data/
│   ├── Replication_Package_RAG_TCG_Survey.xlsx      # 9-sheet formula-driven workbook (PRISMA, QA1–QA6, Core 25, R×K/K×O, 37 DOI audit, SWiM Meta-Synthesis, Sensitivity, PoC Ablation)
│   └── Screening_and_Cohen_Kappa_Workbook.xlsx      # Two-pass self-audit + deterministic κ_auto cross-audit + open External_Rater_2 column
├── experiments/                                     # 100% deterministic, zero-API-key reproducible experiments (v2.0)
│   ├── run_poc_ablation.mjs                         # Controlled 3-Layer Reference Architecture PoC ablation (A0–A4, exact Wilcoxon & Cliff's δ)
│   ├── audit_screening_and_meta.py                  # SWiM effect-direction synthesis, exact Fisher/Chi-square, Preprint/QA sensitivity, κ_auto audit
│   ├── rms_srs_v2.md                                # Multi-tenant RMS SRS v2.0 baseline corpus (17 clauses, UC01–UC16, BR01–BR20)
│   ├── poc_ablation_results.json                    # Verified raw PoC ablation metrics & per-query outputs
│   └── meta_synthesis_and_audit.json                # Verified raw SWiM, sensitivity & κ_auto outputs
├── demo/                                            # Optional Interactive RAG-TCG Companion Web Demo (zero dependencies, Node.js)
│   ├── server.mjs                                   # Local HTTP server (http://127.0.0.1:4173)
│   ├── rag-engine.mjs                               # Hybrid BM25 + TF-IDF Cosine + RRF retriever, Offline/Gemini/OpenAI generator, Table VIII metrics
│   ├── rag-engine.test.mjs                          # Node built-in unit tests (4/4 passing)
│   ├── corpus/rms_srs_v2.md                         # RMS SRS v2.0 knowledge base
│   ├── public/                                      # Interactive Web UI (Non-RAG vs RAG comparison, CSV/JSON/JUnit 5 export)
│   └── HUONG_DAN_DEMO.md                            # 4-minute live presentation script & Q&A guide (Vietnamese)
├── latex_ieeetran/
│   ├── main.tex                                     # Camera-ready IEEEtran 2-column LaTeX source (11 tables, 10 figures)
│   ├── main_blind.tex                               # Double-blind anonymized IEEEtran LaTeX source (0 identity leaks)
│   ├── references.bib                               # 37 Crossref/arXiv-verified BibTeX entries (re-audited 2026-12-29)
│   └── figures/                                     # 10 publication-ready figures (300 DPI)
├── manuscripts/
│   ├── RAG_Based_Test_Case_Generation_IEEE_EN.docx       # Full English IEEE 2-column manuscript (v2.0)
│   ├── RAG_Based_Test_Case_Generation_IEEE_EN_BLIND.docx # Double-blind anonymized English manuscript (v2.0)
│   ├── RAG_Based_Test_Case_Generation_IEEE_VI.docx       # Full Vietnamese IEEE 2-column manuscript (v2.0)
│   └── Response_to_Reviewers_and_Final_Checklist.docx    # Round 1 & Round 2 response matrices + 12-point ISI Q1 / CORE A* checklist
├── slides/
│   └── Slide_Bao_Ve_RAG_TCG_Survey.pptx             # 16-slide defense & conference presentation deck
└── docs/
    └── Track_Strategy_and_Submission_Checklist.md   # Target ISI Q1 journal & CORE A/A* conference strategy
```

---

## PRISMA & Verification Summary (Re-Audited `2026-12-29`)

| Stage / Metric | Exact Count | Notes |
| :--- | :---: | :--- |
| **Database Records Identified** | `548` | IEEE Xplore (`118`), ACM DL (`94`), Scopus (`132`), arXiv (`126`), Google Scholar (`78`) |
| **Backward/Forward Snowballing** | `+36` | Total identified records = **`584`** |
| **Duplicates Removed** | `-142` | Unique records screened = **`442`** |
| **Excluded at Title/Abstract** | `-344` | Full-text eligibility candidates = **`98`** |
| **Excluded at Full-Text (EC1–EC4)** | `-73` | EC1 (`18`), EC2 (`29`), EC3 (`15`), EC4 (`11`) |
| **Verified Core Primary Studies** | **`25`** | **18 formally peer-reviewed (72.0%, 100% publisher DOIs)**, 7 arXiv preprints (**28.0%**) |
| **Full Bibliography (Core + Foundational)** | **`37`** | **26 formally peer-reviewed (70.3%)**, 11 arXiv preprints (**29.7%**) |
| **Live API Citation Verification** | **`37 / 37 (100%)`** | Re-audited directly via Crossref & arXiv APIs on `2026-12-29` |
| **SWiM Effect-Direction Consistency** | **`19 / 21 (90.5%)`** | Exact two-sided binomial $p = 0.00022$ (`K3–K5`: `16/17 = 94.1%`, $p = 0.00028$) |
| **0%-Preprint Sensitivity ($n = 18$)** | **$\rho = 0.889$ ($R\times K$)** | $\rho = 0.799$ ($K\times O$); **6/6 research white spaces invariant at 0** |
| **Deterministic Rubric Cross-Audit** | **$\kappa_{\text{auto}} = 0.8818$** | Screening ($N=37$, $P_o=94.6\%$); R–K–O tags ($325$ labels): $\kappa_{\text{auto}} = 0.9437$ ($P_o=97.5\%$) |

---

## Controlled 3-Layer PoC Ablation & Quantitative Synthesis

**SWiM Effect Direction & Preprint/QA Sensitivity (`Fig. 9`)**

![SWiM Quantitative Meta-Synthesis & Sensitivity](latex_ieeetran/figures/fig9_quant_meta_sensitivity.png)

**Controlled 3-Layer Reference Architecture PoC Ablation on RMS SRS v2.0 (`Fig. 10`)**

![Controlled 3-Layer PoC Ablation](latex_ieeetran/figures/fig10_poc_ablation.png)

| Ablation Config | Recall@4 | MRR | Faithfulness | Spec-Drift ↓ | RCR | RTM | ISTQB Div | Avg Latency |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `A0`: Non-RAG Generic Baseline (`K1`) | 0.0% | 0.000 | 24.0% | 100.0% | 0.0% | 0.0% | 1.0 | 0.04 ms |
| `A1`: Sparse BM25 Flat RAG | 88.3% | 1.000 | 83.3% | 33.3% | 62.5% | 100.0% | 2.0 | 2.50 ms |
| `A2`: Vector Cosine Flat RAG | 93.3% | 1.000 | 85.0% | 30.0% | 62.5% | 100.0% | 2.0 | 1.11 ms |
| `A3`: Layer 1 (GraphRAG) + Layer 2 (ISTQB) | 93.3% | 1.000 | 84.5% | 31.1% | 93.3% | 100.0% | 4.1 | 1.38 ms |
| **`A4`: Full 3-Layer PoC (`L1+L2+L3`)** | **93.3%** | **1.000** | **89.6%\*** | **20.9%\*** | **96.7%\*\*** | **100.0%** | **3.7** | **1.19 ms** |

*\*Exact two-sided Wilcoxon signed-rank $p = 0.0313$ vs. `A3` ($d = \pm 0.90$); \*\*$p = 0.0156$ vs. `A1`/`A2` (Cliff's $\delta = 0.72$, $d = 1.07$) and $p = 0.00195$ vs. `A0` ($\delta = 1.00$).*

---

## How to Audit & Reproduce

1. **Reproduce All Quantitative Synthesis, Sensitivity & $\kappa_{\text{auto}}$ Metrics (Python 3.9+ with NumPy):**
   ```powershell
   py experiments/audit_screening_and_meta.py
   ```
2. **Reproduce the Controlled 3-Layer Reference Architecture PoC Ablation (Node.js 20+, zero dependencies, <1s):**
   ```powershell
   node experiments/run_poc_ablation.mjs
   ```
3. **Audit Formula-Driven Excel Artifacts:**
   - Open `data/Replication_Package_RAG_TCG_Survey.xlsx` (9 sheets) and `data/Screening_and_Cohen_Kappa_Workbook.xlsx`.
   - **Honesty Disclosure:** We explicitly distinguish deterministic algorithmic cross-audit ($\kappa_{\text{auto}}$) from independent human dual-rater voting and keep `External_Rater_2` open for co-author sign-off.
4. **Compile IEEEtran LaTeX Manuscripts (Overleaf / TeX Live):**
   - Upload `latex_ieeetran/` using `main.tex` (camera-ready) or `main_blind.tex` (double-blind review).
5. **Run the Optional Interactive Companion Web Demo:**
   ```powershell
   node --test demo/rag-engine.test.mjs
   node demo/server.mjs
   # Open http://127.0.0.1:4173
   ```

---

## Citation

```bibtex
@misc{phan2026ragtcgsurvey,
  author       = {Phan, Viet Thien and Le, Tran Quang Thang and To, Quang Truong and Dang, Tran Thien and Ho, Dinh Phuoc Thinh and Nguyen, Thi Thanh Truc},
  title        = {{RAG}-Based Test Case Generation Using Software Requirements: A Systematic Survey (Replication Package v2.0)},
  year         = {2026},
  howpublished = {GitHub Repository, University of Information Technology (UIT), VNU-HCM},
  url          = {https://github.com/neiht-19/rag-tcg-survey-replication},
  note         = {SE113 Software Testing Systematic Survey Replication Package}
}
```
