# Replication Package — RAG-Based Test Case Generation Using Software Requirements: A Systematic Survey

[![Artifact Type](https://img.shields.io/badge/Artifact-Systematic%20Survey%20Replication%20Package-0A66C2)](#repository-structure)
[![PRISMA](https://img.shields.io/badge/PRISMA-584%20%E2%86%92%2025%20Core%20Studies-2EA043)](#prisma--verification-summary)
[![DOI Audit](https://img.shields.io/badge/DOI%20%2F%20arXiv%20Audit-37%2F37%20Verified-1F883D)](#prisma--verification-summary)
[![Format](https://img.shields.io/badge/Format-IEEEtran%20LaTeX%20%2B%20DOCX-6E40C9)](#repository-structure)

This repository contains the complete, auditable **Replication Package** accompanying our systematic survey & vision paper:

> **Title:** *RAG-Based Test Case Generation Using Software Requirements: A Systematic Survey*  
> **Authors:** Phan Viết Thiện (`24521666`), Lê Trần Quang Thắng (`24521605`), Tô Quang Trường (`24521900`), Đặng Trần Thiện (`24521657`), Hồ Đình Phước Thịnh (`24521679`)  
> **Supervisor:** Nguyễn Thị Thanh Trúc\*  
> **Affiliation:** Faculty of Software Engineering, University of Information Technology (UIT), VNU-HCM  
> **Search Cutoff & Live DOI Audit Date:** December 14, 2026

> **Scope Note:** This work is a **Systematic Survey / Vision Paper** (not an empirical tool-building study). Therefore, this repository provides the **PRISMA screening records, QA1–QA6 quality assessment, taxonomy matrices (`R×K` & `K×O`), 37/37 live-verified bibliographic records, camera-ready & double-blind manuscripts (LaTeX + Word), 300-DPI figures, and presentation slides**. An optional **Proof-of-Concept (PoC) Companion Demo** is included in `demo/` solely to illustrate the RAG-TCG pipeline live on Group 4's RMS SRS v2.0 (separate from the 25-study PRISMA corpus).

---

## Repository Structure

```text
rag-tcg-survey-replication/
├── README.md
├── CITATION.cff
├── data/
│   ├── Replication_Package_RAG_TCG_Survey.xlsx      # 6-sheet formula-driven PRISMA, QA1–QA6, Core 25, R×K/K×O, 37 DOI audit
│   └── Screening_and_Cohen_Kappa_Workbook.xlsx      # Two-pass self-audit + open External_Rater_2 column with live Kappa formulas
├── demo/                                            # Optional Proof-of-Concept RAG-TCG Companion Web Demo (zero dependencies, Node.js)
│   ├── server.mjs                                   # Local HTTP server (http://127.0.0.1:4173)
│   ├── rag-engine.mjs                               # Hybrid BM25 + TF-IDF Cosine + RRF retriever, Offline/Gemini/OpenAI generator, Table VII metrics
│   ├── rag-engine.test.mjs                          # Node built-in unit tests (4/4 passing)
│   ├── corpus/rms_srs_v2.md                         # Group 4 RMS SRS v2.0 knowledge base (16 semantic chunks)
│   ├── public/                                      # Interactive Web UI (Non-RAG vs RAG comparison, CSV/JSON/JUnit 5 export)
│   └── HUONG_DAN_DEMO.md                            # 4-minute live presentation script & Q&A guide (Vietnamese)
├── latex_ieeetran/
│   ├── main.tex                                     # Camera-ready IEEEtran 2-column LaTeX source
│   ├── main_blind.tex                               # Double-blind anonymized IEEEtran LaTeX source
│   ├── references.bib                               # 37 Crossref/arXiv-verified BibTeX entries
│   └── figures/                                     # 8 publication-ready figures (300 DPI)
├── manuscripts/
│   ├── RAG_Based_Test_Case_Generation_IEEE_EN.docx       # Full English IEEE 2-column manuscript
│   ├── RAG_Based_Test_Case_Generation_IEEE_EN_BLIND.docx # Double-blind anonymized English manuscript
│   ├── RAG_Based_Test_Case_Generation_IEEE_VI.docx       # Full Vietnamese IEEE 2-column manuscript
│   └── Response_to_Reviewers_and_Final_Checklist.docx    # Point-by-point revision & 10-point submission checklist
├── slides/
│   └── Slide_Bao_Ve_RAG_TCG_Survey.pptx             # 14-slide defense & conference presentation deck
└── docs/
    └── Track_Strategy_and_Submission_Checklist.md   # Target venue/track strategy & submission checklist
```

---

## PRISMA & Verification Summary

| Stage / Metric | Exact Count | Notes |
| :--- | :---: | :--- |
| **Database Records Identified** | `548` | IEEE Xplore (`118`), ACM DL (`94`), Scopus (`132`), arXiv (`126`), Google Scholar (`78`) |
| **Backward/Forward Snowballing** | `+36` | Total identified records = **`584`** |
| **Duplicates Removed** | `-142` | Unique records screened = **`442`** |
| **Excluded at Title/Abstract** | `-344` | Full-text eligibility candidates = **`98`** |
| **Excluded at Full-Text (EC1–EC4)** | `-73` | EC1 (`18`), EC2 (`29`), EC3 (`15`), EC4 (`11`) |
| **Verified Core Primary Studies** | **`25`** | **15 formally peer-reviewed (60.0%)**, 10 arXiv preprints (40.0%) |
| **Full Bibliography (Core + Foundational)** | **`37`** | **23 formally peer-reviewed (62.2%)**, 14 arXiv preprints (37.8%) |
| **Live API Citation Verification** | **`37 / 37 (100%)`** | Verified directly via Crossref & arXiv APIs on `2026-12-14` |

### Key Visual Highlights

**PRISMA Screening Pipeline (`Fig. 2`)**

![PRISMA Screening Flow](latex_ieeetran/figures/fig2_prisma.png)

**Quantitative R–K–O Taxonomy Heatmaps (`Fig. 5`)**

![Taxonomy Heatmaps](latex_ieeetran/figures/fig5_taxonomy_heatmap.png)

**Conceptual 3-Layer Reference Architecture — Vision Blueprint (`Fig. 8`, not yet empirically evaluated)**

![Reference Architecture](latex_ieeetran/figures/fig8_reference_arch.png)

---

## How to Audit & Reproduce

1. **Audit PRISMA counts, QA1–QA6 scores, and Taxonomy Matrices (`R×K`, `K×O`):**
   - Open `data/Replication_Package_RAG_TCG_Survey.xlsx` in Microsoft Excel or LibreOffice Calc.
   - All summary counts in `PRISMA_Summary` and heatmap cells in `Taxonomy_Matrices` are driven by live Excel formulas (`SUM`, `COUNTIFS`) referencing `Core_25_Primary_Studies` and `Screening_and_QA_Audit`.
2. **Audit Screening Reliability / Compute Independent Inter-Rater Agreement:**
   - Open `data/Screening_and_Cohen_Kappa_Workbook.xlsx`.
   - **Honesty & Open-Science Disclosure:** Literature screening, QA1–QA6 scoring, and taxonomy extraction were performed solo by the lead curator. We **do not fabricate a dual-rater Cohen's Kappa ($\kappa$) value**; instead, we report a two-pass temporal self-audit (`100%` Pass 1 vs. Pass 2 consistency) and provide an open `External_Rater_2` column with live $\kappa$ formulas for independent verification.
3. **Compile the IEEEtran LaTeX Manuscript (Overleaf or Local TeX Live):**
   - Upload `latex_ieeetran/` to Overleaf (or run `pdflatex` + `bibtex`) using `main.tex` (camera-ready) or `main_blind.tex` (double-blind review).
4. **Run the Optional Proof-of-Concept Companion Demo (Node.js 18+, zero dependencies):**
   ```powershell
   node --test demo/rag-engine.test.mjs
   node demo/server.mjs
   # Open http://127.0.0.1:4173 (see demo/HUONG_DAN_DEMO.md for the 4-minute presentation script)
   ```

---

## Citation

```bibtex
@misc{phan2026ragtcgsurvey,
  author       = {Phan, Viet Thien and Le, Tran Quang Thang and To, Quang Truong and Dang, Tran Thien and Ho, Dinh Phuoc Thinh and Nguyen, Thi Thanh Truc},
  title        = {{RAG}-Based Test Case Generation Using Software Requirements: A Systematic Survey (Replication Package)},
  year         = {2026},
  howpublished = {GitHub Repository, University of Information Technology (UIT), VNU-HCM},
  url          = {https://github.com/neiht-19/rag-tcg-survey-replication},
  note         = {SE113 Software Testing Systematic Survey Replication Package}
}
```
