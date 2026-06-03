"use client";

import React, { useState, useMemo } from "react";
import { DocumentInfo } from "@/lib/api";
import { FileSpreadsheet, FileText, Search, Database, FileDigit } from "lucide-react";

interface FilePreviewProps {
  document: DocumentInfo | null;
}

export default function FilePreview({ document }: FilePreviewProps) {
  const [searchTerm, setSearchTerm] = useState("");

  const isTabular = document?.file_type !== "pdf";

  // Filter preview data client side for quick lookup
  const filteredData = useMemo(() => {
    if (!document?.preview_data) return [];
    if (!searchTerm.trim()) return document.preview_data;

    const term = searchTerm.toLowerCase().trim();
    return document.preview_data.filter((row: any) => {
      // PDF chunk filtering
      if (!isTabular) {
        return row.chunk_text?.toLowerCase().includes(term);
      }
      // Tabular row filtering
      return Object.values(row).some(
        (val) => val !== null && String(val).toLowerCase().includes(term)
      );
    });
  }, [document, searchTerm, isTabular]);

  if (!document) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center p-8 border-2 border-dashed border-card-border rounded-3xl bg-card/20 backdrop-blur-sm">
        <Database className="w-12 h-12 text-muted mb-4 stroke-[1.5]" />
        <h3 className="text-base font-semibold text-foreground">No Document Selected</h3>
        <p className="text-sm text-muted mt-1 max-w-xs">
          Select a file from the dashboard or upload a new one to begin analysis.
        </p>
      </div>
    );
  }

  const formatColumnName = (name: string) => {
    return name
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  };

  return (
    <div className="h-full flex flex-col glass-panel rounded-3xl overflow-hidden shadow-sm border border-card-border">
      {/* Header Panel */}
      <div className="p-5 border-b border-card-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-card/40">
        <div className="flex items-center space-x-3.5">
          <div className="p-2.5 rounded-2xl bg-primary/10 text-primary">
            {isTabular ? (
              <FileSpreadsheet className="w-5 h-5" />
            ) : (
              <FileText className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground truncate max-w-[240px]">
              {document.filename}
            </h3>
            <p className="text-xs text-muted flex items-center space-x-1 mt-0.5">
              <span>{document.file_type.toUpperCase()}</span>
              <span>•</span>
              {isTabular ? (
                <span>{document.row_count} rows</span>
              ) : (
                <span>{document.page_count} pages</span>
              )}
            </p>
          </div>
        </div>

        {/* Client-side preview search */}
        <div className="relative w-full sm:w-48">
          <Search className="w-4 h-4 text-muted absolute left-3 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search preview..."
            className="w-full pl-9 pr-4 py-2 bg-accent/40 text-foreground border border-card-border rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
          />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-auto p-5">
        {isTabular ? (
          // Tabular Data Table
          <div className="overflow-x-auto border border-card-border rounded-2xl bg-card/30">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-accent/40 text-muted uppercase text-[10px] font-semibold border-b border-card-border">
                <tr>
                  <th className="px-4 py-3 border-r border-card-border w-12 text-center">#</th>
                  {document.columns?.map((col) => (
                    <th key={col} className="px-4 py-3 font-semibold border-r border-card-border last:border-r-0 whitespace-nowrap">
                      {formatColumnName(col)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border text-foreground/90">
                {filteredData.length > 0 ? (
                  filteredData.map((row: any, idx: number) => (
                    <tr key={idx} className="hover:bg-accent/20 transition-colors">
                      <td className="px-4 py-2.5 border-r border-card-border text-center text-muted font-mono">{idx + 1}</td>
                      {document.columns?.map((col) => (
                        <td key={col} className="px-4 py-2.5 border-r border-card-border last:border-r-0 whitespace-nowrap max-w-xs truncate">
                          {row[col] === null || row[col] === undefined ? (
                            <span className="text-muted-foreground/40 font-mono italic">NULL</span>
                          ) : (
                            String(row[col])
                          )}
                        </td>
                      ))}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={(document.columns?.length || 0) + 1} className="text-center py-8 text-muted italic">
                      No matching records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          // PDF Text Chunks Preview
          <div className="space-y-4">
            <div className="bg-primary/5 rounded-2xl p-4 border border-primary/10 flex items-center space-x-3 mb-2">
              <FileDigit className="w-5 h-5 text-primary" />
              <div>
                <h4 className="text-xs font-semibold text-primary">PDF Chunk Registry</h4>
                <p className="text-[10px] text-muted">
                  Indexed {document.preview_data?.length || 0} initial segments inSQLite FTS5 database.
                </p>
              </div>
            </div>
            {filteredData.length > 0 ? (
              filteredData.map((chunk: any) => (
                <div key={chunk.chunk_id} className="p-4 rounded-2xl border border-card-border bg-card/25 shadow-sm space-y-2">
                  <div className="flex items-center justify-between text-[10px] text-muted border-b border-card-border/50 pb-1.5">
                    <span className="font-mono">Chunk #{chunk.chunk_id}</span>
                    <span className="bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">
                      Page {chunk.page_number}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-foreground/80 font-mono whitespace-pre-line">
                    {chunk.chunk_text}
                  </p>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-muted italic">
                No matching chunks found.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="px-5 py-3.5 border-t border-card-border bg-card/20 flex justify-between items-center text-[10px] text-muted">
        <span>Showing preview database records</span>
        <span className="bg-accent px-2 py-0.5 rounded-lg border border-card-border">Local Host Only</span>
      </div>
    </div>
  );
}
