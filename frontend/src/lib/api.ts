export const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:8000";

export interface DocumentInfo {
  file_token: string;
  filename: string;
  file_type: string;
  row_count?: number;
  page_count?: number;
  columns?: string[];
  preview_data?: any[];
}

export interface QueryRequest {
  file_token: string;
  query: string;
}

export interface ExecutionResult {
  columns: string[];
  rows: any[];
  error?: string;
  notice?: string;
}

export interface QueryResponse {
  file_type: string;
  original_query: string;
  corrected_query: string;
  intent: string;
  confidence: number;
  execution_result: ExecutionResult;
  sql_query?: string;
  processing_time_ms: number;
}

export async function uploadDocument(file: File): Promise<DocumentInfo> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${BACKEND_URL}/api/upload`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || "Failed to upload document");
  }

  return response.json();
}

export async function queryDocument(fileToken: string, query: string): Promise<QueryResponse> {
  const response = await fetch(`${BACKEND_URL}/api/query`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ file_token: fileToken, query }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || "Failed to execute query");
  }

  return response.json();
}

export async function getAllDocuments(): Promise<DocumentInfo[]> {
  const response = await fetch(`${BACKEND_URL}/api/documents`);
  if (!response.ok) {
    throw new Error("Failed to fetch documents");
  }
  return response.json();
}

export async function deleteDocument(fileToken: string): Promise<void> {
  const response = await fetch(`${BACKEND_URL}/api/documents/${fileToken}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error("Failed to delete document");
  }
}
