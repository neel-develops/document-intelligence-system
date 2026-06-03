# Product Requirements Document (PRD)

## 1. Introduction & Overview
The **AI Document Intelligence System** is an offline, privacy-first business intelligence application designed to analyze, parse, and query unstructured (PDF) and structured (Excel, CSV) documents using natural language. This system is developed for the VSQC Internship Assignment to demonstrate how advanced NLP and structured query execution can be run fully locally without relying on expensive, cloud-based LLM APIs (like OpenAI, Gemini, or Claude).

### 1.1 Goals
*   **Privacy-First:** Ensure all document processing and query execution happen locally.
*   **Multi-Format Support:** Handle CSV, XLSX, XLS, and PDF seamlessly.
*   **Natural Language Interaction:** Allow non-technical users to query data via chat.
*   **High Robustness:** Detect and auto-correct typos/grammatical mistakes in user queries.
*   **Clean Actionable Insights:** Return structured data, aggregates, sorted metrics, and charts.

---

## 2. User Personas
### 2.1 HR Specialist (Tabular Data User)
*   **Needs:** Quickly filter employee data, count departments, and analyze salary structures.
*   **Pain Point:** Cannot write SQL and finds Excel complex formula writing tedious.
*   **Goal:** Ask "average salary of managers in Mumbai" and get a direct answer.

### 2.2 Financial Analyst (Tabular Data User)
*   **Needs:** Summarize expenses, sort categories, and identify anomalies.
*   **Pain Point:** Exporting files to pivot tables takes too much time.
*   **Goal:** Ask "top 5 expenses last month" and instantly get a sorted list with a chart.

### 2.3 Operations & Inventory Manager (Tabular Data User)
*   **Needs:** Track stock, spot out-of-stock items, and check regional distribution.
*   **Pain Point:** Needs real-time reports but doesn't have technical database access.
*   **Goal:** Ask "count out of stock products" or "sales by region" and see a visualization.

### 2.4 Legal & Compliance Auditor (Unstructured Data User)
*   **Needs:** Find sections in multi-page PDFs regarding terms, clauses, and summaries.
*   **Pain Point:** Control+F is limited to exact matches and cannot summarize sections.
*   **Goal:** Ask "Summarize section 4 of the agreement" and receive a clear synthesis.

---

## 3. Functional Requirements

### 3.1 Document Ingestion & Storage
*   **Drag-and-Drop / File Picker UI:** Clean interface supporting PDF, CSV, XLSX, XLS.
*   **Automatic Metadata Extraction:**
    *   For PDFs: Page counts, raw size, parsed text chunks.
    *   For Tabular Data: Columns detected, row counts, categorical columns, numeric columns, missing values.
*   **Local Database Storage:** Spreadsheets must be parsed and stored in a lightweight SQLite database dynamically to enable fast, transactional querying.

### 3.2 Query Processing (NLP Pipeline)
*   **Typo & Spelling Correction:** Automatically correct common spelling mistakes (e.g., "Summrize this docment" -> "Summarize this document").
*   **Grammar Correction & Normalization:** Standardize formatting, verb tenses, and clean punctuation.
*   **Query Comparison Display:** Display both the **Original Query** and the **Corrected Query** to the user.

### 3.3 Intent Detection & Entity Recognition
*   **Intent Extraction:** Detect one of 7 standard intents with a confidence score:
    1.  **Summary:** Requesting a document summary.
    2.  **Search:** Keyword-matching or record lookup.
    3.  **Filter:** Filtering rows based on condition (e.g. "from Mumbai").
    4.  **Count:** Quantitative tally (e.g. "out of stock products").
    5.  **Aggregation:** Computing average, sum, min, max (e.g. "average salary").
    6.  **Sorting:** Ordered results (e.g. "top 5 highest expenses").
    7.  **Analytics:** Multi-dimensional grouping (e.g. "department-wise employee count").
*   **Confidence Thresholding:** If the intent classification confidence is less than **70%**, return a clear, user-friendly fallback error: *"Unable to confidently determine user intent. Please rephrase your query."*

### 3.4 Query Execution Engine
*   **Tabular Queries:** Translate the detected intent and entities (columns, operators, values) into SQL queries against the local SQLite database.
*   **PDF Queries:** Perform Full-Text Search (FTS5) or BM25 retrieval on document chunks, and run extractive summarization.

### 3.5 Output & Visualization
*   **Structured Cards:** Display metadata about query processing (File Type, Original Query, Corrected Query, Intent, Confidence, Processing Time).
*   **Interactive Tables:** Display results in paginated tables.
*   **Dynamic Visualizations:** Render charts (bar, line, pie) automatically for Aggregation, Sorting, and Analytics queries.

---

## 4. Non-Functional Requirements

### 4.1 Performance & Latency
*   **Document Upload & Parsing:** Under 3 seconds for PDFs < 50 pages and datasets < 10,000 rows.
*   **Query Engine Response:** Under 1.5 seconds from submit to display.

### 4.2 Security & Data Privacy
*   **100% Local Execution:** Absolutely no cloud APIs. No data should leave the user's browser or local backend server.
*   **SQL Injection Prevention:** Parameterized SQL queries or safe ORM compilation when translating natural language to SQLite commands.

### 4.3 Extensibility
*   **Adapter Pattern:** The document parser must use an interface that allows easily registering new formats (e.g., DOCX, JSON, TXT).

---

## 5. UI/UX Requirements
*   **Minimalist Design:** Modern, sleek interface utilizing a dark/light mode toggle.
*   **Glassmorphism styling:** Frosted glass panels, subtle border shadows, and modern typography (e.g. Inter/Geist).
*   **Color Palette:** Monochromatic base (slate/zinc) with professional accents (indigo or teal). **No bright purple "generic AI" gradients.**
*   **Layout:** Responsive grid system containing:
    1.  *Landing Page:* Features and quick upload.
    2.  *Dashboard:* Unified management of uploaded files.
    3.  *Upload Center:* File ingestion and schema preview.
    4.  *Query Workspace:* Split-pane workspace showing a persistent file preview on one side, and chat query input/output on the other.
    5.  *Results & Analytics View:* Tables, metrics, and charts.
