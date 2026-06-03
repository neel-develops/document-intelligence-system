import time
import secrets
import shutil
import os
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from typing import List, Dict, Any, Optional

from backend.app.config import UPLOAD_DIR, CONFIDENCE_THRESHOLD
from backend.app.models.schemas import QueryRequest, UploadResponse, QueryResponse
from backend.app.db import sqlite_manager
from backend.app.document_processors.csv_processor import CSVProcessor
from backend.app.document_processors.excel_processor import ExcelProcessor
from backend.app.document_processors.pdf_processor import PDFProcessor

# Core NLP Modules
from backend.app.core.nlp_speller import NLPSpeller
from backend.app.core.nlp_classifier import NLPIntentClassifier
from backend.app.core.entity_extractor import EntityExtractor
from backend.app.core.query_executor import QueryExecutor

app = FastAPI(title="AI Document Intelligence API")

# Setup CORS for frontend interactions
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows Next.js development server
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize NLP singletons
speller = NLPSpeller()
classifier = NLPIntentClassifier()
extractor = EntityExtractor()
executor = QueryExecutor()

@app.on_event("startup")
def startup_db_init():
    """Initializes the document registry table inside SQLite."""
    with sqlite_manager.get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS file_registry (
                file_token TEXT PRIMARY KEY,
                filename TEXT,
                file_type TEXT,
                file_path TEXT,
                row_count INTEGER,
                page_count INTEGER,
                columns TEXT
            )
        """)
        conn.commit()

@app.post("/api/upload", response_model=UploadResponse)
async def upload_document(file: UploadFile = File(...)):
    filename = file.filename
    if not filename:
        raise HTTPException(status_code=400, detail="Filename cannot be empty")
        
    ext = os.path.splitext(filename)[1].lower()
    
    if ext == ".csv":
        processor = CSVProcessor()
        file_type = "csv"
    elif ext in [".xlsx", ".xls"]:
        processor = ExcelProcessor()
        file_type = "xlsx"
    elif ext == ".pdf":
        processor = PDFProcessor()
        file_type = "pdf"
    else:
        raise HTTPException(
            status_code=400, 
            detail=f"Unsupported file format {ext}. Please upload CSV, Excel, or PDF."
        )
        
    # Generate unique token
    file_token = secrets.token_hex(5)
    
    # Save file to uploads folder
    saved_filename = f"{file_token}_{filename}"
    file_path = UPLOAD_DIR / saved_filename
    
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to write file locally: {str(e)}"
        )
        
    # Process file and insert records into database
    try:
        meta = processor.process(str(file_path), file_token)
    except Exception as e:
        # Cleanup file if processing fails
        if file_path.exists():
            os.remove(file_path)
        raise HTTPException(
            status_code=500,
            detail=f"Failed to process and index document: {str(e)}"
        )
        
    # Insert metadata into file registry
    row_count = meta.get("row_count")
    page_count = meta.get("page_count")
    columns_str = ",".join(meta.get("columns", [])) if meta.get("columns") else None
    
    with sqlite_manager.get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT OR REPLACE INTO file_registry (file_token, filename, file_type, file_path, row_count, page_count, columns)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (file_token, filename, file_type, str(file_path), row_count, page_count, columns_str)
        )
        conn.commit()
        
    return UploadResponse(
        file_token=file_token,
        filename=filename,
        file_type=file_type,
        columns=meta.get("columns"),
        row_count=row_count,
        page_count=page_count,
        preview_data=meta.get("preview_data")
    )

@app.post("/api/query", response_model=QueryResponse)
async def query_document(req: QueryRequest):
    start_time = time.time()
    
    # Look up file in registry
    with sqlite_manager.get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "SELECT filename, file_type, columns FROM file_registry WHERE file_token = ?", 
            (req.file_token,)
        )
        row = cursor.fetchone()
        
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found. Please upload it first."
        )
        
    filename, file_type, columns_str = row["filename"], row["file_type"], row["columns"]
    columns = columns_str.split(",") if columns_str else []
    
    # Run through spelling, lemmatization and fuzzy matching
    corrected_query, lemmatized_query, spell_meta = speller.process_query(
        req.query, req.file_token, file_type
    )
    
    # Intent classification
    intent, confidence = classifier.classify(corrected_query)
    
    # PDF fallback: if it's a PDF and not a summary, default to search
    if file_type == "pdf" and intent != "summary":
        intent = "search"
        confidence = 0.95
        
    # Check threshold validation
    if confidence < CONFIDENCE_THRESHOLD:
        elapsed = (time.time() - start_time) * 1000
        return QueryResponse(
            file_type=file_type,
            original_query=req.query,
            corrected_query=corrected_query,
            intent="unknown",
            confidence=confidence,
            execution_result={
                "columns": ["message"],
                "rows": [{"message": "Unable to confidently determine user intent. Please rephrase your query."}]
            },
            sql_query="-- Confidence score below 70%",
            processing_time_ms=round(elapsed, 2)
        )
        
    # Execute query depending on document type
    sql_query = None
    execution_result = {}
    
    if file_type in ["csv", "xlsx", "xls"]:
        # Extract SQL parameters and filters
        entities = extractor.extract_entities(corrected_query, columns, req.file_token)
        # Execute SQLite dynamic construction
        sql_query, execution_result = executor.execute_tabular(
            req.file_token, intent, entities, columns
        )
    else:
        # PDF document querying
        sql_query, execution_result = executor.execute_pdf(
            req.file_token, intent, corrected_query
        )
        
    elapsed = (time.time() - start_time) * 1000
    
    return QueryResponse(
        file_type=file_type,
        original_query=req.query,
        corrected_query=corrected_query,
        intent=intent,
        confidence=round(confidence, 2),
        execution_result=execution_result,
        sql_query=sql_query,
        processing_time_ms=round(elapsed, 2)
    )

@app.get("/api/documents")
def get_all_documents():
    """Lists all active uploaded documents with their preview data."""
    with sqlite_manager.get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT file_token, filename, file_type, row_count, page_count, columns FROM file_registry")
        rows = cursor.fetchall()
        
    docs = []
    for row in rows:
        columns_list = row["columns"].split(",") if row["columns"] else []
        file_token = row["file_token"]
        file_type = row["file_type"]
        
        # Dynamically fetch preview data from the respective table
        preview_data = []
        try:
            with sqlite_manager.get_db_connection() as conn:
                cursor = conn.cursor()
                if file_type != "pdf":
                    cursor.execute(f"SELECT * FROM data_{file_token} LIMIT 10")
                else:
                    cursor.execute(f"SELECT chunk_id, page_number, chunk_text FROM pdf_chunks_{file_token} LIMIT 10")
                preview_rows = cursor.fetchall()
                preview_data = [dict(r) for r in preview_rows]
        except Exception as e:
            # Fallback in case table doesn't exist or query fails
            print(f"Error fetching preview for {file_token}: {e}")
            
        docs.append({
            "file_token": file_token,
            "filename": row["filename"],
            "file_type": file_type,
            "row_count": row["row_count"],
            "page_count": row["page_count"],
            "columns": columns_list,
            "preview_data": preview_data
        })
    return docs

@app.delete("/api/documents/{file_token}")
def delete_document(file_token: str):
    """Deletes document registry record and physical file."""
    with sqlite_manager.get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT file_path, file_type FROM file_registry WHERE file_token = ?", (file_token,))
        row = cursor.fetchone()
        
        if not row:
            raise HTTPException(status_code=404, detail="File not found")
            
        file_path, file_type = row["file_path"], row["file_type"]
        
        # Delete from registry
        cursor.execute("DELETE FROM file_registry WHERE file_token = ?", (file_token,))
        
        # Clean tables
        cursor.execute(f"DROP TABLE IF EXISTS data_{file_token}")
        cursor.execute(f"DROP TABLE IF EXISTS pdf_chunks_{file_token}")
        cursor.execute(f"DROP TABLE IF EXISTS pdf_fts_{file_token}")
        conn.commit()
        
    # Delete physical file
    if file_path and os.path.exists(file_path):
        try:
            os.remove(file_path)
        except Exception:
            pass
            
    return {"message": f"Successfully deleted document {file_token}"}
