import os
import fitz  # PyMuPDF
from typing import Dict, Any, List
from backend.app.document_processors.base import BaseDocumentProcessor
from backend.app.db import sqlite_manager

class PDFProcessor(BaseDocumentProcessor):
    def process(self, file_path: str, file_token: str) -> Dict[str, Any]:
        """
        Parses PDF page-by-page, splits text into sliding window chunks of ~500 characters
        with 100 characters overlap, indexes them with SQLite FTS5, and returns metadata.
        """
        filename = os.path.basename(file_path)
        
        # Open PDF
        doc = fitz.open(file_path)
        page_count = len(doc)
        
        chunks: List[Dict[str, Any]] = []
        chunk_size = 500
        chunk_overlap = 100
        
        for page_num in range(page_count):
            page = doc[page_num]
            text = page.get_text()
            if not text or not text.strip():
                continue
                
            text = text.strip()
            
            # If the text is small, add it as a single chunk
            if len(text) <= chunk_size:
                chunks.append({
                    "page_number": page_num + 1,
                    "chunk_text": text
                })
            else:
                # Sliding window chunking within the page
                start = 0
                while start < len(text):
                    end = start + chunk_size
                    chunk_text = text[start:end]
                    
                    chunks.append({
                        "page_number": page_num + 1,
                        "chunk_text": chunk_text
                    })
                    
                    start += (chunk_size - chunk_overlap)
                    
        # Initialize tables
        sqlite_manager.create_pdf_table(file_token)
        
        # Insert chunks
        if chunks:
            sqlite_manager.insert_pdf_chunks(file_token, chunks)
            
        # Preview data (first 5 chunks)
        preview_data = []
        for i, chunk in enumerate(chunks[:5]):
            preview_data.append({
                "chunk_id": i + 1,
                "page_number": chunk["page_number"],
                "chunk_text": chunk["chunk_text"][:150] + "..." if len(chunk["chunk_text"]) > 150 else chunk["chunk_text"]
            })
            
        return {
            "file_token": file_token,
            "filename": filename,
            "file_type": "pdf",
            "page_count": page_count,
            "preview_data": preview_data
        }
