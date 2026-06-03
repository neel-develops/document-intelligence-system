# Technical Requirements Document (TRD)

## 1. System Architecture & Folder Structure

To ensure clean separation of concerns and maintainability, the project will follow this file structure:

```
document-intelligence-system/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                 # FastAPI Application Entry
│   │   ├── config.py               # Global Backend Configurations
│   │   ├── models/                 # Database & API Pydantic schemas
│   │   │   ├── __init__.py
│   │   │   └── schemas.py
│   │   ├── core/                   # NLP & Query Execution Modules
│   │   │   ├── __init__.py
│   │   │   ├── nlp_speller.py      # Spelling & Grammar Corrector
│   │   │   ├── nlp_classifier.py   # TF-IDF + LogisticRegression Intent Model
│   │   │   ├── entity_extractor.py # Column & Entity Recognition
│   │   │   └── query_executor.py   # SQL Generator & FTS Executor
│   │   ├── document_processors/    # Factory & Format Parsers
│   │   │   ├── __init__.py
│   │   │   ├── base.py
│   │   │   ├── csv_processor.py
│   │   │   ├── excel_processor.py
│   │   │   └── pdf_processor.py
│   │   └── db/                     # DB Initializer
│   │       ├── __init__.py
│   │       └── sqlite_manager.py
│   ├── requirements.txt
│   └── Dockerfile
└── frontend/
    ├── package.json
    ├── tailwind.config.js
    ├── tsconfig.json
    ├── src/
    │   ├── app/                    # Next.js App Router (layout, dashboard, upload, workspace)
    │   │   ├── page.tsx            # Landing Page
    │   │   ├── dashboard/page.tsx  # Uploads & Files list
    │   │   └── workspace/page.tsx  # Dynamic Query Interface
    │   ├── components/             # Reusable UI Elements (Shadcn customized)
    │   │   ├── ui/
    │   │   ├── file-preview.tsx
    │   │   ├── chat-pane.tsx
    │   │   ├── statistics-card.tsx
    │   │   └── charts-wrapper.tsx
    │   └── lib/                    # API wrappers and state definitions
    │       └── api.ts
```

---

## 2. Document Processing & Ingestion Layer

### 2.1 Interface Definition
All file processors must inherit from `BaseDocumentProcessor` to support unified ingestion.

```python
# backend/app/document_processors/base.py
from abc import ABC, abstractmethod
from typing import Dict, Any

class BaseDocumentProcessor(ABC):
    @abstractmethod
    def process(self, file_path: str, file_token: str) -> Dict[str, Any]:
        """
        Parses the document, extracts schemas or text chunks, 
        loads contents into the SQLite database, and returns metadata.
        """
        pass
```

### 2.2 Dynamic Tabular Storage (CSV / Excel)
1.  **Table Generation:** For an uploaded tabular file, the backend generates a table named `data_[file_token]`.
2.  **Schema Auto-Detection:** Pandas reads the data, and checks data types. SQLite types are mapped:
    *   `int64`, `float64` -> `REAL`
    *   `object` (strings/other) -> `TEXT`
    *   `datetime64` -> `TEXT`
3.  **Sanitization:** Column names are stripped of non-alphanumeric characters and replaced with underscores (e.g., `Salary ($)` -> `salary_`). This ensures SQL statement assembly remains safe from syntax errors.
4.  **Indexing:** A B-Tree index is added to all columns automatically to enable sub-millisecond filtering.

### 2.3 PDF Chunking & Full-Text Search
1.  **Text Extraction:** `pdfplumber` or `PyMuPDF` extracts text page-by-page.
2.  **Chunking:** Text is split into sliding window sections of 500 characters with 100 characters of overlap.
3.  **Storage:** Chunks are saved in a table named `pdf_[file_token]` containing: `chunk_id`, `page_number`, and `chunk_text`.
4.  **FTS Index:** An auxiliary FTS5 virtual table is initialized to index `chunk_text` for BM25/keyword ranking.

---

## 3. Local NLP Engine Implementation

### 3.1 Spelling and Grammar Correction (`TextBlob` + `spaCy`)
*   **TextBlob Spelling Corrector:** Corrects queries (e.g., "Summrize this docment" -> "Summarize this document").
*   **RapidFuzz String Matching:** Reconciles corrected words with document-specific schema. For example, if the query corrected to "employees in *mumbai*" and the actual database column value is "Mumbai", `RapidFuzz` matches them.
*   **spaCy lemmatizer:** Resolves verbs and plural nouns to their base dictionary forms (e.g. "employees" -> "employee", "expenses" -> "expense").

### 3.2 NLP Intent Classifier (`scikit-learn`)
We use a lightweight scikit-learn classifier pipeline trained on a predefined collection of intent samples.

```python
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

# Seed Training Sentences
training_data = [
    # Summary
    ("summarize this document", "summary"),
    ("give me a summary of the file", "summary"),
    ("tell me what this is about", "summary"),
    # Search
    ("find records with sales", "search"),
    ("search for laptops", "search"),
    ("show all records containing HR", "search"),
    # Filter
    ("show employees from Mumbai", "filter"),
    ("list products where price is over 500", "filter"),
    ("get details of engineers", "filter"),
    # Count
    ("count out of stock items", "count"),
    ("how many records are there", "count"),
    ("number of developers in the company", "count"),
    # Aggregation
    ("average salary of managers", "aggregation"),
    ("total cost of expenses", "aggregation"),
    ("minimum price in the catalog", "aggregation"),
    # Sorting
    ("top 5 highest expenses", "sorting"),
    ("sort products by price ascending", "sorting"),
    ("list top earners", "sorting"),
    # Analytics
    ("department-wise employee count", "analytics"),
    ("sales distribution by region", "analytics"),
    ("average salary grouped by job role", "analytics"),
]

# Pipeline Model
intent_pipeline = Pipeline([
    ('vectorizer', TfidfVectorizer(ngram_range=(1, 2))),
    ('classifier', LogisticRegression(C=1.0, class_weight='balanced'))
])
```

The classifier computes confidence scores using `.predict_proba()`. If the probability is below **0.70**, it defaults to a low-confidence handling block.

### 3.3 Rule-Based Semantic Parsing & SQL Generator
1.  **Match Columns:** Compare words in the query with table columns.
    *   Example: "average salary by department" -> Columns: `['salary', 'department']`.
2.  **Match Operators:** Search for comparative expressions:
    *   "greater than", "above", "over", ">" -> `>`
    *   "less than", "under", "below", "<" -> `<`
    *   "equal to", "is", "=" -> `=`
3.  **Match Aggregators:**
    *   "average", "avg", "mean" -> `AVG`
    *   "total", "sum", "add up" -> `SUM`
    *   "count", "how many", "number of" -> `COUNT`
    *   "max", "maximum", "highest", "top" -> `MAX`
    *   "min", "minimum", "lowest", "bottom" -> `MIN`
4.  **Assemble SQL:** Combine matches programmatically:
    *   *Intent: Aggregation:* `SELECT {aggregator}({col}) FROM table`
    *   *Intent: Analytics:* `SELECT {groupby_col}, {aggregator}({target_col}) FROM table GROUP BY {groupby_col}`
    *   *Intent: Filter:* `SELECT * FROM table WHERE {col} {operator} {value}`

---

## 4. API Endpoints Contract

### 4.1 Ingest File
*   **Endpoint:** `POST /api/upload`
*   **Request:** Multipart Form (`file: UploadFile`)
*   **Response:**
```json
{
  "file_token": "a8f3b2e9c1",
  "filename": "employees.xlsx",
  "file_type": "xlsx",
  "columns": ["employee_id", "name", "role", "department", "salary", "city"],
  "row_count": 250,
  "preview_data": [
    {"employee_id": 1, "name": "Aman", "role": "Manager", "department": "Sales", "salary": 95000, "city": "Mumbai"}
  ]
}
```

### 4.2 Query Document
*   **Endpoint:** `POST /api/query`
*   **Request Body:**
```json
{
  "file_token": "a8f3b2e9c1",
  "query": "average salary by department"
}
```
*   **Response:**
```json
{
  "file_type": "xlsx",
  "original_query": "average salary by department",
  "corrected_query": "average salary by department",
  "intent": "analytics",
  "confidence": 0.96,
  "execution_result": {
    "columns": ["department", "avg_salary"],
    "rows": [
      {"department": "Sales", "avg_salary": 85000},
      {"department": "Engineering", "avg_salary": 115000},
      {"department": "HR", "avg_salary": 65000}
    ]
  },
  "sql_query": "SELECT department, AVG(salary) AS avg_salary FROM data_a8f3b2e9c1 GROUP BY department",
  "processing_time_ms": 120.5
}
```
