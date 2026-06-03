# Software Requirements Specification (SRS)

## 1. Introduction

### 1.1 Purpose
This document specifies the software requirements for the **AI Document Intelligence System**, an offline desktop-level web application that parses tabular (CSV, Excel) and textual (PDF) documents, processes natural language queries locally, and outputs structured information and visualizations.

### 1.2 Scope
The scope of this application covers:
*   Local uploading and parsing of PDF, XLSX, XLS, and CSV files.
*   Rule-based and statistical natural language processing (NLP) for spelling correction, grammar checking, intent classification, and entity extraction.
*   Dynamic database schema generation and querying on a local SQLite database for tabular data.
*   Full-Text Search (FTS5) and text chunking indexing for PDFs.
*   Next.js frontend interactive workspace with dark/light themes, data visualizations, and detailed metadata logs.

### 1.3 Definitions, Acronyms, and Abbreviations
*   **FTS5:** SQLite Full-Text Search version 5.
*   **NLP:** Natural Language Processing.
*   **TF-IDF:** Term Frequency-Inverse Document Frequency.
*   **BM25:** Best Matching 25 (a ranking function used by search engines).
*   **ShadCN UI:** A clean, accessible component library based on Radix UI and Tailwind CSS.
*   **FastAPI:** A modern, fast (high-performance) web framework for building APIs with Python.

---

## 2. Overall Description

### 2.1 Product Perspective
The system consists of a Next.js frontend communicating via REST API with a FastAPI Python backend. All components are self-contained and run on the user's localhost environment. SQLite is embedded, and all NLP calculations occur in-memory or on local CPU using pre-packaged libraries.

```
+---------------------------------------------------------+
|                  Presentation Layer                     |
|                 Next.js / TypeScript / ShadCN           |
+---------------------------+-----------------------------+
                            | HTTP / JSON REST
+---------------------------v-----------------------------+
|                      API Layer                          |
|                       FastAPI                           |
+---------------------------+-----------------------------+
                            |
+---------------------------v-----------------------------+
|                 Business Logic Layer                    |
+-------------+-----------------------------+-------------+
              |                             |
+-------------v-------------+ +-------------v-------------+
|        NLP Engine         | | Document Processing Layer |
|  spaCy, TextBlob,         | |  pdfplumber, PyMuPDF,     |
|  Scikit-Learn, RapidFuzz  | |  pandas, openpyxl         |
+-------------+-------------+ +-------------+-------------+
              |                             |
+-------------v-----------------------------v-------------+
|                       Data Layer                        |
|                  SQLite (Dynamic / FTS5)                |
+---------------------------------------------------------+
```

### 2.2 Product Functions
*   **F01: File Ingestion:** Validate file format, read structure, extract text/records, create metadata.
*   **F02: Database Mapping:** Dynamically insert spreadsheet records into separate SQLite tables.
*   **F03: Text Indexing:** Chunk PDF pages, index with SQLite FTS5.
*   **F04: Query Normalizer:** Perform spell-check (TextBlob) and grammatical lemmatization (spaCy).
*   **F05: Intent Classifier:** Detect user goals (Summary, Search, Filter, Count, Aggregation, Sorting, Analytics) and calculate confidence scores.
*   **F06: Semantic Query Builder:** Extract keywords, column targets, comparison operators, and values from queries. Assemble matching SQL or FTS syntax.
*   **F07: Query Execution:** Execute query on SQLite and fetch raw results.
*   **F08: Results Formatting:** Formulate response JSON with file statistics, execution details, and visualization data (charts).

### 2.3 User Classes and Characteristics
*   **General User:** Needs a zero-configuration, simple UI to upload spreadsheets or PDFs and ask questions. Requires clear, structured outputs and automatic chart generation.

### 2.4 Design and Implementation Constraints
*   **No Cloud APIs:** Strict prohibition on external requests to LLMs (OpenAI, Gemini, Claude, Hugging Face Hub, etc.).
*   **Runtime:** Must run on Python 3.10+ and Node.js 18+.
*   **Storage Limits:** Data must be kept inside a local SQLite instance `doc_intelligence.db` initialized inside the backend project path.

---

## 3. Specific System Features

### 3.1 File Ingestion System
*   **Inputs:** Binary file upload via HTTP multipart (`PDF`, `XLSX`, `XLS`, `CSV`).
*   **Processing:**
    1. Check MIME type and extension.
    2. Instantiates correct File Processor (CSV, Excel, PDF) using the Parser Factory.
    3. Generate a unique hash token for the file.
    4. Tabular files are loaded via pandas and converted to standard types. SQLite schema is created matching column headers, and data is loaded.
    5. PDFs are parsed via PyMuPDF/pdfplumber, text is divided into ~500 character chunks with a page reference, and stored in the FTS5 virtual table.
*   **Outputs:** JSON schema showing: filename, file token, column names, column data types, row/page count, and status.

### 3.2 Query Processing Pipeline
*   **Inputs:** Text query (e.g. "Summrize this docment").
*   **Processing:**
    1. **Spelling check:** Use TextBlob to correct misspellings in the query.
    2. **Fuzzy mapping:** Use RapidFuzz to align corrected words to actual column names or unique categorical values in the selected document.
    3. **Lemmatization:** Use spaCy to retrieve lemmas, tags, and grammatical structure.
*   **Outputs:** Standardized Lemmatized Query and corrected query display strings.

### 3.3 Intent and Entity Classifier
*   **Inputs:** Corrected text query.
*   **Processing:**
    1. Pass the query through a pre-trained TF-IDF vectorizer + LogisticRegression pipeline (seeded with intent templates) OR rule-based regex patterns.
    2. Calculate probability distribution across the 7 intents.
    3. If max probability (confidence score) is < 70%, trigger confidence fallback.
    4. Extract key grammatical nodes (e.g. entities matching column names, comparative words like "greater than", "above", "top", "average", "count").
*   **Outputs:** Intent, Confidence Score (%), and List of Extracted Entities (Target Columns, Values, Aggregators).

### 3.4 Execution and Rendering Engine
*   **Inputs:** Intent, Document Token, and Extracted Entities.
*   **Processing:**
    *   *If Tabular:* Construct SQLite SQL statements dynamically:
        *   *Aggregation:* `SELECT AVG(salary) FROM table`
        *   *Filter:* `SELECT * FROM table WHERE region = 'Mumbai'`
        *   *Analytics:* `SELECT department, COUNT(*) FROM table GROUP BY department`
    *   *If PDF:* Query FTS5 table:
        *   *Search/Filter:* `SELECT chunk_text, page_number FROM pdf_chunks WHERE pdf_chunks MATCH :query`
        *   *Summary:* Compile paragraphs from top sections, run an extractive frequency-based sentence ranker on the text.
*   **Outputs:** Result dataset (JSON rows or markdown text), charts structure (columns to plot, values), processing duration in milliseconds.

---

## 4. External Interface Requirements

### 4.1 User Interfaces
*   **Landing Dashboard:** List of active documents, status metrics, and "Add New Document" action card.
*   **Workspace Screen:** Split panel:
    *   Left side: Table grid preview (for tabular files) or Document structure viewer (for PDFs).
    *   Right side: Natural Language Chat interface showing query records with expandable "Intelligence details" (Original vs Corrected query, Intent, Confidence, SQL execution, execution time).
*   **Theme Control:** Local toggle for Dark/Light theme saving state in `localStorage`.

### 4.2 Software Interfaces
*   **FastAPI API Server:** Listening on `http://127.0.0.1:8000`.
*   **Next.js Client Dev Server:** Listening on `http://localhost:3000`.
*   **SQLite Client:** Dynamic database queries with standard SQLite bindings in Python (`sqlite3`).

---

## 5. System Non-Functional Requirements

### 5.1 Security Requirements
*   **SQL injection mitigation:** User values mapped from queries must be sanitized or parameterized. Only pre-validated Column names mapped via RapidFuzz are inserted as columns in SQL.
*   **Path traversal protection:** Filenames sanitized to prevent accessing directories outside the local upload folder.

### 5.2 Performance Requirements
*   **NLP Tokenizer memory usage:** Under 150MB of RAM.
*   **Fast execution:** Database queries execution must be completed in < 100ms. NLP intent mapping and query parser completed in < 500ms.
