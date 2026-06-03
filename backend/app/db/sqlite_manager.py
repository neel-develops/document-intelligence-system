import sqlite3
import pandas as pd
from typing import List, Dict, Any, Tuple
from backend.app.config import DATABASE_PATH

def get_db_connection() -> sqlite3.Connection:
    """Returns a connection to the SQLite database."""
    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def sanitize_column_name(name: str) -> str:
    """Sanitizes column names to be alphanumeric lowercase and safe from injection."""
    clean = "".join([c if c.isalnum() else "_" for c in str(name).strip().lower()])
    # Ensure it doesn't start with a number
    if clean and clean[0].isdigit():
        clean = "col_" + clean
    # Ensure not empty
    if not clean:
        clean = "column"
    # Remove duplicate underscores
    while "__" in clean:
        clean = clean.replace("__", "_")
    return clean.strip("_")

def create_tabular_table(file_token: str, df: pd.DataFrame) -> List[str]:
    """
    Creates a dynamic SQLite table for the dataframe and loads the rows.
    Returns the list of sanitized column names.
    """
    table_name = f"data_{file_token}"
    sanitized_cols = [sanitize_column_name(col) for col in df.columns]
    
    # Handle duplicate columns by appending index
    final_cols = []
    seen = {}
    for col in sanitized_cols:
        if col in seen:
            seen[col] += 1
            final_cols.append(f"{col}_{seen[col]}")
        else:
            seen[col] = 0
            final_cols.append(col)
            
    df_db = df.copy()
    df_db.columns = final_cols

    with get_db_connection() as conn:
        # Write to SQLite
        df_db.to_sql(table_name, conn, if_exists="replace", index=False)
        
        # Add index to each column to speed up queries
        cursor = conn.cursor()
        for col in final_cols:
            cursor.execute(f"CREATE INDEX IF NOT EXISTS idx_{table_name}_{col} ON {table_name}({col})")
        conn.commit()
        
    return final_cols

def create_pdf_table(file_token: str):
    """Creates the standard and FTS5 tables for PDF text chunks."""
    table_name = f"pdf_chunks_{file_token}"
    fts_table_name = f"pdf_fts_{file_token}"
    
    with get_db_connection() as conn:
        cursor = conn.cursor()
        # Drop if exists
        cursor.execute(f"DROP TABLE IF EXISTS {table_name}")
        cursor.execute(f"DROP TABLE IF EXISTS {fts_table_name}")
        
        # Create standard table
        cursor.execute(f"""
            CREATE TABLE {table_name} (
                chunk_id INTEGER PRIMARY KEY AUTOINCREMENT,
                page_number INTEGER,
                chunk_text TEXT
            )
        """)
        # Create FTS5 virtual table
        cursor.execute(f"""
            CREATE VIRTUAL TABLE {fts_table_name} USING fts5(
                chunk_text,
                content='{table_name}',
                content_rowid='chunk_id'
            )
        """)
        conn.commit()

def insert_pdf_chunks(file_token: str, chunks: List[Dict[str, Any]]):
    """Inserts text chunks into standard and FTS5 tables."""
    table_name = f"pdf_chunks_{file_token}"
    fts_table_name = f"pdf_fts_{file_token}"
    
    with get_db_connection() as conn:
        cursor = conn.cursor()
        for chunk in chunks:
            cursor.execute(
                f"INSERT INTO {table_name} (page_number, chunk_text) VALUES (?, ?)",
                (chunk["page_number"], chunk["chunk_text"])
            )
            rowid = cursor.lastrowid
            cursor.execute(
                f"INSERT INTO {fts_table_name} (rowid, chunk_text) VALUES (?, ?)",
                (rowid, chunk["chunk_text"])
            )
        conn.commit()

def execute_query(sql_query: str, params: Tuple = ()) -> Tuple[List[str], List[Dict[str, Any]]]:
    """Executes a SQL query and returns (columns list, rows as list of dicts)."""
    with get_db_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(sql_query, params)
        rows = cursor.fetchall()
        columns = [description[0] for description in cursor.description] if cursor.description else []
        result_rows = [dict(row) for row in rows]
        return columns, result_rows
