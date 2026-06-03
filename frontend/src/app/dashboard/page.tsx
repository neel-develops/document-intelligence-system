"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import { uploadDocument, getAllDocuments, deleteDocument, DocumentInfo } from "@/lib/api";
import { 
  Upload, 
  FileSpreadsheet, 
  FileText, 
  Trash2, 
  ExternalLink, 
  Sparkles, 
  ArrowLeft,
  AlertCircle,
  Database,
  CheckCircle2
} from "lucide-react";

export default function DashboardPage() {
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchDocuments = async () => {
    try {
      const docs = await getAllDocuments();
      setDocuments(docs);
    } catch (err) {
      console.error("Failed to load documents:", err);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    setError(null);
    setSuccess(null);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      await handleFileProcess(file);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setSuccess(null);
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      await handleFileProcess(file);
    }
  };

  const handleFileProcess = async (file: File) => {
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!ext || !["csv", "xlsx", "xls", "pdf"].includes(ext)) {
      setError("Unsupported file format. Please upload CSV, Excel, or PDF.");
      return;
    }

    setUploading(true);
    try {
      const uploadedDoc = await uploadDocument(file);
      setSuccess(`Successfully uploaded and indexed "${file.name}"!`);
      // Update list
      setDocuments((prev) => [uploadedDoc, ...prev]);
    } catch (err: any) {
      setError(err.message || "Failed to parse document");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (token: string, name: string) => {
    if (!confirm(`Are you sure you want to delete document "${name}"?`)) return;
    
    try {
      await deleteDocument(token);
      setDocuments((prev) => prev.filter((doc) => doc.file_token !== token));
      setSuccess(`Successfully deleted "${name}"`);
    } catch (err: any) {
      setError(`Failed to delete document: ${err.message}`);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground transition-all duration-300">
      {/* Header */}
      <header className="px-6 py-4 flex items-center justify-between border-b border-card-border/60 bg-card/25 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center space-x-3.5">
          <Link
            href="/"
            className="p-2 rounded-xl border border-card-border hover:bg-accent text-muted hover:text-foreground transition-all hover-lift cursor-pointer"
            id="back-home-nav"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="flex items-center space-x-2.5">
            <div className="p-2.5 rounded-2xl bg-primary text-primary-foreground shadow-sm">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight leading-none">Document Center</h2>
              <span className="text-[10px] text-muted">Offline Database Registry</span>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <ThemeToggle />
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        
        {/* Left Side: Upload zone */}
        <div className="md:col-span-5 space-y-6">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-foreground">Upload Registry</h3>
            <p className="text-xs text-muted leading-relaxed">
              Add spreadsheets (CSV, Excel) or PDFs. All parsing, database schema generation, and indexing run 100% locally.
            </p>
          </div>

          {/* Upload Drop Zone */}
          <form
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`glass-panel border-2 border-dashed rounded-3xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 min-h-[220px] hover-lift ${
              dragActive ? "border-primary bg-primary/5" : "border-card-border hover:border-primary/50"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileChange}
              accept=".csv, .xlsx, .xls, .pdf"
              className="hidden"
            />
            
            {uploading ? (
              <div className="space-y-3.5">
                <div className="relative w-12 h-12 mx-auto flex items-center justify-center bg-primary/10 rounded-2xl">
                  <Sparkles className="w-5 h-5 text-primary animate-spin" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-foreground">Processing File</h4>
                  <p className="text-[10px] text-muted mt-0.5">Parsing schema & indexing in SQLite...</p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="w-12 h-12 mx-auto flex items-center justify-center bg-primary/10 rounded-2xl text-primary border border-primary/20">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-foreground">Drag & Drop file here</h4>
                  <p className="text-[10px] text-muted mt-0.5">or click to browse from computer</p>
                </div>
                <div className="flex justify-center space-x-1.5 text-[9px] text-muted">
                  <span className="bg-accent px-1.5 py-0.5 rounded border border-card-border">CSV</span>
                  <span className="bg-accent px-1.5 py-0.5 rounded border border-card-border">EXCEL</span>
                  <span className="bg-accent px-1.5 py-0.5 rounded border border-card-border">PDF</span>
                </div>
              </div>
            )}
          </form>

          {/* Feedback banners */}
          {error && (
            <div className="p-4.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-start space-x-3 text-rose-500">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <div className="text-xs">
                <span className="font-semibold block mb-0.5">Upload Failed</span>
                <p className="text-rose-500/80">{error}</p>
              </div>
            </div>
          )}

          {success && (
            <div className="p-4.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-start space-x-3 text-emerald-500">
              <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <div className="text-xs">
                <span className="font-semibold block mb-0.5">Success</span>
                <p className="text-emerald-500/80">{success}</p>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Active Documents */}
        <div className="md:col-span-7 space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <h3 className="text-base font-bold text-foreground">Registered Files</h3>
              <p className="text-xs text-muted">Active indexes loaded in memory</p>
            </div>
            <span className="bg-accent border border-card-border px-2.5 py-1 rounded-xl text-[10px] font-semibold text-foreground">
              Total: {documents.length}
            </span>
          </div>

          {/* Document list */}
          <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
            {documents.length > 0 ? (
              documents.map((doc) => {
                const isTabular = doc.file_type !== "pdf";
                return (
                  <div
                    key={doc.file_token}
                    className="glass-panel p-4.5 rounded-2xl border border-card-border hover:border-primary/30 flex items-center justify-between gap-4 transition-all duration-200 hover-lift group"
                  >
                    <div className="flex items-center space-x-4 min-w-0">
                      <div className="p-3 rounded-2xl bg-primary/5 text-primary border border-primary/10 flex-shrink-0">
                        {isTabular ? (
                          <FileSpreadsheet className="w-5 h-5" />
                        ) : (
                          <FileText className="w-5 h-5" />
                        )}
                      </div>
                      
                      <div className="min-w-0">
                        <h4 className="text-xs font-semibold text-foreground truncate max-w-[200px]">
                          {doc.filename}
                        </h4>
                        <div className="flex items-center space-x-2 text-[10px] text-muted mt-1 font-medium">
                          <span className="uppercase">{doc.file_type}</span>
                          <span>•</span>
                          {isTabular ? (
                            <span>{doc.row_count} rows</span>
                          ) : (
                            <span>{doc.page_count} pages</span>
                          )}
                          <span>•</span>
                          <span className="font-mono text-[9px] bg-accent px-1.5 py-0.5 rounded border border-card-border">
                            {doc.file_token}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2 flex-shrink-0">
                      <Link
                        href={`/workspace?token=${doc.file_token}`}
                        className="p-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary-hover shadow-sm transition-all hover-lift flex items-center space-x-1 text-[10px] font-semibold cursor-pointer"
                        id={`open-workspace-${doc.file_token}`}
                      >
                        <span>Analyze</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                      
                      <button
                        onClick={() => handleDelete(doc.file_token, doc.filename)}
                        className="p-2.5 rounded-xl border border-card-border hover:bg-rose-500/10 text-muted hover:text-rose-500 hover:border-rose-500/20 transition-all hover-lift cursor-pointer"
                        title="Delete Document"
                        id={`delete-doc-${doc.file_token}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="h-48 border-2 border-dashed border-card-border rounded-3xl flex flex-col items-center justify-center text-center p-6 bg-card/10">
                <Database className="w-8 h-8 text-muted mb-2 stroke-[1.5]" />
                <h4 className="text-xs font-semibold text-foreground">No Indexed Files</h4>
                <p className="text-[10px] text-muted max-w-xs mt-1">
                  Upload a spreadsheet or PDF on the left to start indexing documents.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
