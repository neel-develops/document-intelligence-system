import os
import pandas as pd
from typing import Dict, Any
from backend.app.document_processors.base import BaseDocumentProcessor
from backend.app.db import sqlite_manager

class ExcelProcessor(BaseDocumentProcessor):
    def process(self, file_path: str, file_token: str) -> Dict[str, Any]:
        """
        Reads Excel file (xlsx or xls), parses the primary sheet, 
        inserts records into a dynamic SQLite table, and returns metadata.
        """
        # Read the first sheet of the Excel file
        df = pd.read_excel(file_path, sheet_name=0)
        
        # Replace NaN values with None for JSON compliance
        df = df.where(pd.notnull(df), None)
        
        # Create SQLite table and get sanitized column names
        sanitized_columns = sqlite_manager.create_tabular_table(file_token, df)
        
        # Extract metadata
        filename = os.path.basename(file_path)
        row_count = len(df)
        file_ext = os.path.splitext(filename)[1].lower().strip(".")
        
        # Generate data preview (first 10 rows)
        preview_df = df.head(10)
        preview_data = []
        for _, row in preview_df.iterrows():
            record = {}
            for original_col, sanitized_col in zip(df.columns, sanitized_columns):
                val = row[original_col]
                if isinstance(val, (int, float)) and pd.isna(val):
                    val = None
                record[sanitized_col] = val
            preview_data.append(record)
            
        return {
            "file_token": file_token,
            "filename": filename,
            "file_type": file_ext if file_ext in ["xlsx", "xls"] else "xlsx",
            "columns": sanitized_columns,
            "row_count": row_count,
            "preview_data": preview_data
        }
