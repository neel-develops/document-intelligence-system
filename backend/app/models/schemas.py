from pydantic import BaseModel
from typing import List, Dict, Any, Optional

class QueryRequest(BaseModel):
    file_token: str
    query: str

class UploadResponse(BaseModel):
    file_token: str
    filename: str
    file_type: str
    columns: Optional[List[str]] = None
    row_count: Optional[int] = None
    page_count: Optional[int] = None
    preview_data: Optional[List[Dict[str, Any]]] = None

class QueryResponse(BaseModel):
    file_type: str
    original_query: str
    corrected_query: str
    intent: str
    confidence: float
    execution_result: Dict[str, Any]
    sql_query: Optional[str] = None
    processing_time_ms: float
