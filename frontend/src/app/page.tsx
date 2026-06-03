"use client";

import React from "react";
import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import { 
  FileSpreadsheet, 
  FileText, 
  ShieldCheck, 
  Zap, 
  ArrowRight, 
  Database,
  Search,
  PieChart
} from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground transition-all duration-300">
      {/* Navigation Header */}
      <header className="px-6 py-4 flex items-center justify-between border-b border-card-border/60 bg-card/25 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 rounded-2xl bg-primary text-primary-foreground shadow-sm">
            <Database className="w-5 h-5" />
          </div>
          <span className="text-sm font-bold tracking-tight">DocIntelligence</span>
        </div>
        
        <div className="flex items-center space-x-4">
          <ThemeToggle />
          <Link
            href="/dashboard"
            className="px-4.5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary-hover shadow-sm transition-all text-xs hover-lift cursor-pointer"
            id="nav-get-started"
          >
            Open App
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-7xl mx-auto px-6 py-12 md:py-20 flex flex-col items-center justify-center text-center space-y-8">
        {/* Badge */}
        <div className="inline-flex items-center space-x-2 bg-primary/10 text-primary border border-primary/20 px-3.5 py-1.5 rounded-full text-xs font-semibold animate-pulse">
          <ShieldCheck className="w-4 h-4" />
          <span>100% Privacy-First & Offline</span>
        </div>

        {/* Hero Title */}
        <div className="space-y-4 max-w-3xl">
          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-tight">
            Chat with Your <span className="text-primary">Spreadsheets & PDFs</span> Securely
          </h1>
          <p className="text-base md:text-lg text-muted max-w-xl mx-auto leading-relaxed">
            Analyze, query, and visualize tabular datasets and documents using natural language. Run completely locally on your machine with zero data leakage.
          </p>
        </div>

        {/* Hero Actions */}
        <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-4">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center space-x-2 px-6 py-4.5 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-primary-hover shadow-md transition-all text-sm hover-lift group cursor-pointer"
            id="hero-dashboard-btn"
          >
            <span>Launch Workspace</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </Link>
          <a
            href="#features"
            className="inline-flex items-center justify-center px-6 py-4.5 rounded-2xl border border-card-border bg-card hover:bg-accent text-foreground font-semibold transition-all text-sm hover-lift cursor-pointer"
          >
            Learn More
          </a>
        </div>

        {/* Image mockup/visual demonstration placeholder grid */}
        <div className="w-full max-w-4xl pt-10">
          <div className="glass-panel rounded-3xl p-6 shadow-xl border border-card-border/80 bg-card/15 flex flex-col space-y-4">
            {/* Visual indicators */}
            <div className="flex items-center space-x-2 border-b border-card-border/40 pb-3">
              <span className="w-3 h-3 rounded-full bg-rose-500"></span>
              <span className="w-3 h-3 rounded-full bg-amber-500"></span>
              <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
              <span className="text-xs text-muted font-mono pl-2">doc_intelligence.db • sqlite3</span>
            </div>

            {/* Split interface demo */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
              {/* Left Column Preview */}
              <div className="p-4 rounded-2xl border border-card-border/60 bg-card/25 space-y-3">
                <span className="text-[10px] font-bold text-primary uppercase">Tabular Schema</span>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs py-1 border-b border-card-border/30">
                    <span className="font-semibold">employee_id</span>
                    <span className="text-muted font-mono">INTEGER</span>
                  </div>
                  <div className="flex justify-between text-xs py-1 border-b border-card-border/30">
                    <span className="font-semibold">department</span>
                    <span className="text-muted font-mono">TEXT</span>
                  </div>
                  <div className="flex justify-between text-xs py-1 border-b border-card-border/30">
                    <span className="font-semibold">salary</span>
                    <span className="text-muted font-mono">REAL</span>
                  </div>
                </div>
              </div>

              {/* Right Column Chat */}
              <div className="p-4 rounded-2xl border border-card-border/60 bg-card/25 space-y-3">
                <span className="text-[10px] font-bold text-primary uppercase">Natural Language Query</span>
                <div className="p-3.5 rounded-xl bg-primary/10 border border-primary/20 text-xs">
                  <p className="font-semibold">User: "average salary by department"</p>
                </div>
                <div className="p-3.5 rounded-xl bg-card border border-card-border text-[11px] font-mono leading-tight space-y-1">
                  <p className="text-emerald-500">INTENT: analytics (96% confidence)</p>
                  <p className="text-muted text-[10px]">SQL: SELECT department, AVG(salary) FROM table GROUP BY department</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Features Grid */}
      <section id="features" className="py-16 md:py-24 border-t border-card-border bg-card/10">
        <div className="max-w-7xl mx-auto px-6 space-y-12">
          <div className="text-center space-y-3">
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight">Key Capabilities</h2>
            <p className="text-sm text-muted max-w-lg mx-auto">
              Equipped with a locally-trained, high-performance NLP pipeline designed to solve data questions.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Feature 1 */}
            <div className="glass-panel p-6 rounded-2xl space-y-4 hover-lift">
              <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-500 w-fit">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-sm">Spreadsheet Ingestion</h3>
              <p className="text-xs text-muted leading-relaxed">
                Ingest CSV and Excel files instantly. Datasets are dynamically mapped to local SQLite tables for sub-millisecond querying.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="glass-panel p-6 rounded-2xl space-y-4 hover-lift">
              <div className="p-3 rounded-xl bg-teal-500/10 text-teal-500 w-fit">
                <FileText className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-sm">PDF Chunker & FTS5</h3>
              <p className="text-xs text-muted leading-relaxed">
                Parse multi-page PDFs page-by-page. Text is chunked with sliding window offsets and indexed via SQLite FTS5 matching.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="glass-panel p-6 rounded-2xl space-y-4 hover-lift">
              <div className="p-3 rounded-xl bg-blue-500/10 text-blue-500 w-fit">
                <Search className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-sm">Query Auto-Correction</h3>
              <p className="text-xs text-muted leading-relaxed">
                Typo correction, grammatical lemmatization, and fuzzy string mapping align queries with actual dataset headers and value parameters.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="glass-panel p-6 rounded-2xl space-y-4 hover-lift">
              <div className="p-3 rounded-xl bg-purple-500/10 text-purple-500 w-fit">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-sm">Deterministic NLP</h3>
              <p className="text-xs text-muted leading-relaxed">
                Predicts query intents across 7 distinct classes using a localized TF-IDF + LogisticRegression model with confidence metrics.
              </p>
            </div>

            {/* Feature 5 */}
            <div className="glass-panel p-6 rounded-2xl space-y-4 hover-lift">
              <div className="p-3 rounded-xl bg-amber-500/10 text-amber-500 w-fit">
                <Database className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-sm">Secure SQL Gen</h3>
              <p className="text-xs text-muted leading-relaxed">
                Compiles intents and entities into parameterized SQLite syntax to protect against SQL injections and ensure consistent executions.
              </p>
            </div>

            {/* Feature 6 */}
            <div className="glass-panel p-6 rounded-2xl space-y-4 hover-lift">
              <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500 w-fit">
                <PieChart className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-sm">Dynamic Charting</h3>
              <p className="text-xs text-muted leading-relaxed">
                Automatically identifies aggregate variables and generates Bar, Line, or Pie charts using Recharts for visual insights.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-6 border-t border-card-border text-center text-xs text-muted">
        <span>© {new Date().getFullYear()} AI Document Intelligence System. All data is run locally.</span>
      </footer>
    </div>
  );
}
