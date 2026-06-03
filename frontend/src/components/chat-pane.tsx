"use client";

import React, { useState, useRef, useEffect } from "react";
import { queryDocument, QueryResponse, DocumentInfo } from "@/lib/api";
import ChartsWrapper from "./charts-wrapper";
import { Send, Terminal, Sparkles, AlertCircle, Clock, ChevronDown, ChevronUp, Bot, User } from "lucide-react";

interface Message {
  id: string;
  sender: "user" | "assistant";
  text: string;
  queryResponse?: QueryResponse;
  error?: string;
}

interface ChatPaneProps {
  activeDocument: DocumentInfo | null;
}

export default function ChatPane({ activeDocument }: ChatPaneProps) {
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedLogs, setExpandedLogs] = useState<Record<string, boolean>>({});

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Set default greeting and query suggestions when active document changes
  useEffect(() => {
    if (activeDocument) {
      const docType = activeDocument.file_type.toUpperCase();
      setMessages([
        {
          id: "welcome",
          sender: "assistant",
          text: `Hi there! I've loaded and indexed your ${docType} document, "${activeDocument.filename}". Ask me questions in natural language, and I will analyze the contents locally!`,
        },
      ]);
    } else {
      setMessages([
        {
          id: "welcome",
          sender: "assistant",
          text: "Welcome to AI Document Intelligence. Please upload or select a document to get started.",
        },
      ]);
    }
  }, [activeDocument]);

  const handleQuerySubmit = async (e?: React.FormEvent, predefinedQuery?: string) => {
    if (e) e.preventDefault();
    
    const queryText = predefinedQuery || query;
    if (!queryText.trim() || !activeDocument || loading) return;

    const userMsgId = `user-${Date.now()}`;
    const assistantMsgId = `assistant-${Date.now()}`;

    // Add user message
    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        sender: "user",
        text: queryText,
      },
    ]);
    
    setQuery("");
    setLoading(true);

    try {
      const response = await queryDocument(activeDocument.file_token, queryText);
      
      let botText = "";
      // Construct natural language text reply based on intent
      if (response.intent === "summary") {
        botText = response.execution_result?.rows?.[0]?.summary || "Here is the summary of the document.";
      } else if (response.intent === "count") {
        const countVal = response.execution_result?.rows?.[0]?.count ?? response.execution_result?.rows?.[0]?.count_val ?? 0;
        botText = `I found a total of **${countVal}** matching records.`;
      } else if (response.intent === "aggregation") {
        const row = response.execution_result?.rows?.[0];
        if (row) {
          const key = Object.keys(row)[0];
          const val = row[key];
          const formatKey = key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
          botText = `Calculated **${formatKey}**: **${typeof val === "number" ? val.toLocaleString(undefined, { maximumFractionDigits: 2 }) : val}**`;
        } else {
          botText = "Calculated the requested aggregation.";
        }
      } else {
        const rowCount = response.execution_result?.rows?.length || 0;
        botText = `I executed a query and returned **${rowCount}** records:`;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: assistantMsgId,
          sender: "assistant",
          text: botText,
          queryResponse: response,
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: assistantMsgId,
          sender: "assistant",
          text: "Sorry, I encountered an error executing that query locally.",
          error: err.message || "Unknown error",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleLog = (msgId: string) => {
    setExpandedLogs((prev) => ({
      ...prev,
      [msgId]: !prev[msgId],
    }));
  };

  // Predefined suggestion chips based on active file structure
  const suggestions = React.useMemo(() => {
    if (!activeDocument) return [];
    
    if (activeDocument.file_type === "pdf") {
      return ["Summarize this document", "Search security compliance", "What is the privacy clause"];
    }

    const cols = activeDocument.columns || [];
    const suggestionsList = [];
    
    // Check if we have salary or amount column
    const salCol = cols.find((c) => c.includes("salary") || c.includes("cost") || c.includes("expense"));
    const catCol = cols.find((c) => c.includes("dept") || c.includes("category") || c.includes("role") || c.includes("region"));

    if (salCol) {
      suggestionsList.push(`Average ${salCol}`);
      if (catCol) {
        suggestionsList.push(`Average ${salCol} by ${catCol}`);
      }
    }
    
    if (catCol) {
      suggestionsList.push(`How many entries in each ${catCol}`);
    }

    if (cols.length > 0) {
      suggestionsList.push(`Show all items`);
    }

    return suggestionsList.slice(0, 3);
  }, [activeDocument]);

  return (
    <div className="h-full flex flex-col glass-panel rounded-3xl overflow-hidden shadow-sm border border-card-border">
      {/* Header */}
      <div className="px-5 py-4 border-b border-card-border flex items-center justify-between bg-card/40">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 rounded-xl bg-primary/10 text-primary">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Local AI Query Workspace</h3>
            <p className="text-[10px] text-muted flex items-center space-x-1 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>100% Offline Mode</span>
            </p>
          </div>
        </div>
      </div>

      {/* Messages Thread */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {messages.map((msg) => {
          const isUser = msg.sender === "user";
          const res = msg.queryResponse;
          const showCharts =
            res &&
            res.execution_result?.rows &&
            res.execution_result.rows.length > 0 &&
            (res.intent === "analytics" || res.intent === "sorting" || (res.intent === "aggregation" && res.execution_result.rows.length > 1));

          return (
            <div key={msg.id} className={`flex space-x-3.5 ${isUser ? "justify-end" : "justify-start"}`}>
              {/* Avatar for bot */}
              {!isUser && (
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary self-start mt-1">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div className={`flex flex-col space-y-1.5 max-w-[85%] ${isUser ? "items-end" : "items-start"}`}>
                {/* Username */}
                <span className="text-[10px] text-muted font-medium px-1">
                  {isUser ? "You" : "Document Assistant"}
                </span>

                {/* Message Bubble */}
                <div
                  className={`rounded-2xl p-4 text-xs leading-relaxed ${
                    isUser
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-accent/40 border border-card-border/60 text-foreground"
                  }`}
                >
                  <p className="whitespace-pre-line font-medium">{msg.text}</p>

                  {/* Render Tabular Data Results directly inside bubble if applicable */}
                  {res && res.intent !== "summary" && res.execution_result?.rows && res.execution_result.rows.length > 0 && (
                    <div className="mt-3 overflow-x-auto border border-card-border rounded-xl bg-card/40 max-w-full">
                      <table className="w-full border-collapse text-left text-[11px] text-foreground">
                        <thead className="bg-accent/70 border-b border-card-border text-[9px] uppercase font-semibold text-muted">
                          <tr>
                            {res.execution_result.columns.map((col) => (
                              <th key={col} className="px-3 py-2 border-r border-card-border/50 last:border-r-0 whitespace-nowrap">
                                {col.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-card-border/40">
                          {res.execution_result.rows.slice(0, 10).map((row, idx) => (
                            <tr key={idx} className="hover:bg-accent/30 transition-colors">
                              {res.execution_result.columns.map((col) => (
                                <td key={col} className="px-3 py-2 border-r border-card-border/50 last:border-r-0 truncate max-w-[150px]">
                                  {row[col] === null || row[col] === undefined ? (
                                    <span className="text-muted/40 italic">NULL</span>
                                  ) : (
                                    String(row[col])
                                  )}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {res.execution_result.rows.length > 10 && (
                        <div className="text-[10px] text-muted text-center py-1.5 border-t border-card-border/40 bg-accent/25">
                          Showing first 10 of {res.execution_result.rows.length} rows.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Error Notification */}
                  {msg.error && (
                    <div className="mt-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-start space-x-2 text-rose-500">
                      <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                      <div className="text-[11px]">
                        <span className="font-semibold block">Execution Error</span>
                        <p>{msg.error}</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Interactive Recharts visual wrapper */}
                {showCharts && res && (
                  <div className="w-full mt-2 self-stretch">
                    <ChartsWrapper
                      columns={res.execution_result.columns}
                      rows={res.execution_result.rows}
                    />
                  </div>
                )}

                {/* Intelligence Logs Expandable Panel */}
                {res && (
                  <div className="w-full border border-card-border/50 rounded-xl overflow-hidden bg-card/20 shadow-sm mt-1 self-stretch">
                    <button
                      onClick={() => toggleLog(msg.id)}
                      className="w-full px-3 py-2 flex items-center justify-between text-[10px] font-semibold text-muted hover:bg-accent/30 transition-all focus:outline-none cursor-pointer"
                    >
                      <span className="flex items-center space-x-1.5">
                        <Terminal className="w-3.5 h-3.5 text-primary" />
                        <span>Intelligence Logs</span>
                      </span>
                      {expandedLogs[msg.id] ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {expandedLogs[msg.id] && (
                      <div className="p-3 border-t border-card-border/40 bg-accent/10 space-y-2 text-[10px] font-mono leading-relaxed text-foreground/80">
                        <div>
                          <span className="text-muted block font-semibold text-[9px] uppercase">Spell check & normalization:</span>
                          <span className="text-primary">{res.corrected_query}</span>
                        </div>
                        <div className="flex gap-4">
                          <div>
                            <span className="text-muted block font-semibold text-[9px] uppercase">Detected intent:</span>
                            <span className="text-emerald-500 font-semibold">{res.intent}</span>
                          </div>
                          <div>
                            <span className="text-muted block font-semibold text-[9px] uppercase">Confidence:</span>
                            <span>{Math.round(res.confidence * 100)}%</span>
                          </div>
                          <div>
                            <span className="text-muted block font-semibold text-[9px] uppercase">Latency:</span>
                            <span className="flex items-center space-x-0.5">
                              <Clock className="w-3 h-3 text-muted" />
                              <span>{res.processing_time_ms} ms</span>
                            </span>
                          </div>
                        </div>
                        {res.sql_query && (
                          <div className="pt-1.5 border-t border-card-border/20">
                            <span className="text-muted block font-semibold text-[9px] uppercase">Compiled sqlite query:</span>
                            <pre className="bg-card/65 p-2 rounded-lg border border-card-border overflow-x-auto text-[9px] leading-tight select-all">
                              {res.sql_query}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Avatar for user */}
              {isUser && (
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground self-start mt-1 shadow-sm">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          );
        })}

        {/* Loading Indicator */}
        {loading && (
          <div className="flex space-x-3.5 justify-start">
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary self-start animate-bounce">
              <Sparkles className="w-4 h-4 animate-spin" />
            </div>
            <div className="flex flex-col space-y-1.5 max-w-[85%] items-start">
              <span className="text-[10px] text-muted font-medium">Document Assistant</span>
              <div className="rounded-2xl p-4 bg-accent/40 border border-card-border text-foreground flex items-center space-x-2">
                <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce delay-75"></span>
                <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce delay-150"></span>
                <span className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce delay-300"></span>
                <span className="text-[10px] text-muted pl-1">Processing locally...</span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggestion Chips */}
      {suggestions.length > 0 && !loading && (
        <div className="px-5 py-2.5 border-t border-card-border bg-card/10 flex flex-wrap gap-2 items-center">
          <span className="text-[9px] font-semibold uppercase text-muted tracking-wider mr-1">Suggestions:</span>
          {suggestions.map((sug) => (
            <button
              key={sug}
              onClick={() => handleQuerySubmit(undefined, sug)}
              className="text-[10px] px-2.5 py-1 bg-card hover:bg-accent border border-card-border rounded-lg text-foreground hover:text-primary transition-all duration-200 hover-lift shadow-sm cursor-pointer"
            >
              {sug}
            </button>
          ))}
        </div>
      )}

      {/* Input query form */}
      <div className="p-4 border-t border-card-border bg-card/40">
        <form onSubmit={handleQuerySubmit} className="flex items-center space-x-2.5">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={!activeDocument || loading}
            placeholder={
              activeDocument
                ? "Ask details, aggregations, counts, groups, summaries..."
                : "Please select or upload a document to chat"
            }
            className="flex-1 px-4.5 py-3.5 bg-card/65 text-foreground border border-card-border rounded-2xl text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary disabled:opacity-50"
            id="query-input"
          />
          <button
            type="submit"
            disabled={!activeDocument || !query.trim() || loading}
            className="p-3.5 rounded-2xl bg-primary text-primary-foreground hover:bg-primary-hover shadow-md hover-lift transition-all disabled:opacity-50 disabled:transform-none disabled:hover:bg-primary cursor-pointer"
            id="query-submit"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
