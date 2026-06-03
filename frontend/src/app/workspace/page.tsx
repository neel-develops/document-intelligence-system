"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import FilePreview from "@/components/file-preview";
import ChatPane from "@/components/chat-pane";
import { getAllDocuments, DocumentInfo } from "@/lib/api";
import { 
  ArrowLeft, 
  Database, 
  Sparkles, 
  Layers, 
  MessageSquareCode, 
  ListRestart
} from "lucide-react";

function WorkspaceContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const token = searchParams.get("token");
  
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const [activeDocument, setActiveDocument] = useState<DocumentInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileTab, setMobileTab] = useState<"preview" | "chat">("chat");

  useEffect(() => {
    const fetchDocs = async () => {
      try {
        const docs = await getAllDocuments();
        setDocuments(docs);
        
        if (token) {
          const active = docs.find((d) => d.file_token === token);
          if (active) {
            setActiveDocument(active);
          }
        } else if (docs.length > 0) {
          // If no token, default to first document
          setActiveDocument(docs[0]);
          router.replace(`/workspace?token=${docs[0].file_token}`);
        }
      } catch (err) {
        console.error("Failed to load documents for workspace:", err);
      } finally {
        setLoading(false);
      }
    };
    
    fetchDocs();
  }, [token, router]);

  const handleDocumentChange = (fileToken: string) => {
    const doc = documents.find((d) => d.file_token === fileToken);
    if (doc) {
      setActiveDocument(doc);
      router.push(`/workspace?token=${fileToken}`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background text-foreground">
        <div className="relative flex flex-col items-center space-y-4">
          <Sparkles className="w-10 h-10 text-primary animate-spin" />
          <h3 className="text-sm font-semibold">Loading Workspace Environment</h3>
          <p className="text-xs text-muted">Reading local databases & models...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen max-h-screen flex flex-col bg-background text-foreground overflow-hidden transition-all duration-300">
      {/* Workspace Header */}
      <header className="px-6 py-3.5 border-b border-card-border/60 bg-card/25 backdrop-blur-md flex items-center justify-between z-10 flex-shrink-0">
        <div className="flex items-center space-x-3.5 min-w-0">
          <Link
            href="/dashboard"
            className="p-2 rounded-xl border border-card-border hover:bg-accent text-muted hover:text-foreground transition-all hover-lift flex-shrink-0 cursor-pointer"
            id="back-dashboard-nav"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-primary text-primary-foreground shadow-sm flex-shrink-0">
              <Database className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0 pr-1">
              <h2 className="text-xs font-bold truncate leading-none">Query Workspace</h2>
              <span className="text-[10px] text-muted truncate block mt-0.5">
                {activeDocument ? activeDocument.filename : "Select Document"}
              </span>
            </div>
          </div>
        </div>

        {/* File Switcher & Controls */}
        <div className="flex items-center space-x-3">
          {documents.length > 0 && (
            <div className="relative">
              <select
                value={activeDocument?.file_token || ""}
                onChange={(e) => handleDocumentChange(e.target.value)}
                className="bg-card/80 border border-card-border rounded-xl text-xs py-2 pl-3.5 pr-8 text-foreground font-semibold focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary appearance-none cursor-pointer hover:bg-accent transition-all"
                id="workspace-file-switcher"
              >
                {documents.map((doc) => (
                  <option key={doc.file_token} value={doc.file_token}>
                    {doc.filename} ({doc.file_type.toUpperCase()})
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-muted">
                <ListRestart className="w-3.5 h-3.5" />
              </div>
            </div>
          )}

          <ThemeToggle />
        </div>
      </header>

      {/* Main Workspace Split-Pane */}
      <div className="flex-1 overflow-hidden relative flex flex-col md:flex-row p-4 md:p-6 gap-6 min-h-0">
        
        {/* Mobile Tab Selector */}
        <div className="flex md:hidden bg-accent/60 p-1 rounded-2xl border border-card-border mb-2 flex-shrink-0">
          <button
            onClick={() => setMobileTab("preview")}
            className={`flex-1 flex items-center justify-center space-x-1.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              mobileTab === "preview" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted hover:text-foreground"
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>File Preview</span>
          </button>
          <button
            onClick={() => setMobileTab("chat")}
            className={`flex-1 flex items-center justify-center space-x-1.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              mobileTab === "chat" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted hover:text-foreground"
            }`}
          >
            <MessageSquareCode className="w-4 h-4" />
            <span>AI Chat</span>
          </button>
        </div>

        {/* Left Pane: Previewer (Hidden on mobile if chat active) */}
        <div className={`flex-1 md:flex-1 h-full min-h-0 ${mobileTab === "preview" ? "block" : "hidden md:block"}`}>
          <FilePreview document={activeDocument} />
        </div>

        {/* Right Pane: Chat Workspace (Hidden on mobile if preview active) */}
        <div className={`flex-1 md:flex-1 h-full min-h-0 ${mobileTab === "chat" ? "block" : "hidden md:block"}`}>
          <ChatPane activeDocument={activeDocument} />
        </div>
      </div>
    </div>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground font-mono text-xs">
        Initializing Suspense Context...
      </div>
    }>
      <WorkspaceContent />
    </Suspense>
  );
}
