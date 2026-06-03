import re
from typing import Dict, Any, List, Tuple
from backend.app.db import sqlite_manager

class QueryExecutor:
    def __init__(self):
        pass

    def build_tabular_sql(self, file_token: str, intent: str, entities: Dict[str, Any], columns: List[str]) -> Tuple[str, List[Any]]:
        """
        Translates intent and entities into a parameterized SQLite statement.
        Returns (sql_query, params).
        """
        table_name = f"data_{file_token}"
        
        # Determine Select fields
        select_cols = "*"
        agg_alias = None
        
        if intent == "aggregation" and entities["aggregator"]:
            agg = entities["aggregator"]
            target_col = entities["target_columns"][0] if entities["target_columns"] else "*"
            
            # Ensure target_col is a valid column
            if target_col != "*" and target_col not in columns:
                target_col = "*"
                
            if target_col == "*" and agg != "COUNT":
                # Find first numerical column or default to *
                numerical_cols = [c for c in columns if "salary" in c or "price" in c or "cost" in c or "amount" in c or "expense" in c]
                target_col = numerical_cols[0] if numerical_cols else columns[0]
                
            agg_alias = f"{agg.lower()}_{target_col}"
            select_cols = f"{agg}({target_col}) AS {agg_alias}"
            
        elif intent == "analytics" and entities["group_by"]:
            group_by = entities["group_by"]
            agg = entities["aggregator"] or "COUNT"
            
            # Find a target column that is not the group_by column
            target_cols = [c for c in entities["target_columns"] if c != group_by]
            target_col = target_cols[0] if target_cols else "*"
            
            if target_col == "*" and agg != "COUNT":
                numerical_cols = [c for c in columns if c != group_by and ("salary" in c or "price" in c or "cost" in c or "amount" in c or "expense" in c)]
                target_col = numerical_cols[0] if numerical_cols else (columns[0] if columns[0] != group_by else columns[-1])
                
            agg_alias = f"{agg.lower()}_{target_col}"
            select_cols = f"{group_by}, {agg}({target_col}) AS {agg_alias}"
            
        elif intent == "count":
            select_cols = "COUNT(*) AS count"

        # Start SQL construction
        sql = f"SELECT {select_cols} FROM {table_name}"
        params = []
        
        # Build WHERE clauses (filters)
        where_clauses = []
        for filter_item in entities["filters"]:
            col = filter_item["column"]
            op = filter_item["operator"]
            val = filter_item["value"]
            
            if col in columns:
                # Handle case-insensitive checks for text columns
                if isinstance(val, str) and op == "=":
                    where_clauses.append(f"LOWER({col}) = LOWER(?)")
                else:
                    where_clauses.append(f"{col} {op} ?")
                params.append(val)
                
        if where_clauses:
            sql += " WHERE " + " AND ".join(where_clauses)
            
        # Build GROUP BY
        if intent == "analytics" and entities["group_by"]:
            sql += f" GROUP BY {entities["group_by"]}"
            
        # Build ORDER BY
        if entities["sort_column"] and entities["sort_column"] in columns:
            sql += f" ORDER BY {entities["sort_column"]} {entities["sort_direction"]}"
        elif intent == "analytics" and agg_alias:
            sql += f" ORDER BY {agg_alias} DESC"
            
        # Build LIMIT
        if entities["limit"]:
            sql += f" LIMIT {entities["limit"]}"
        elif intent in ["filter", "search"] and not entities["limit"]:
            # Standard limit to avoid sending millions of rows to client
            sql += " LIMIT 100"
            
        return sql, params

    def execute_tabular(self, file_token: str, intent: str, entities: Dict[str, Any], columns: List[str]) -> Tuple[str, Dict[str, Any]]:
        """Builds and executes the SQL query against SQLite."""
        sql_query, params = self.build_tabular_sql(file_token, intent, entities, columns)
        
        try:
            res_columns, res_rows = sqlite_manager.execute_query(sql_query, tuple(params))
            execution_result = {
                "columns": res_columns,
                "rows": res_rows
            }
        except Exception as e:
            # Fallback to simple select if query building fails
            fallback_sql = f"SELECT * FROM data_{file_token} LIMIT 20"
            res_columns, res_rows = sqlite_manager.execute_query(fallback_sql)
            execution_result = {
                "columns": res_columns,
                "rows": res_rows,
                "error": str(e)
            }
            sql_query = f"{fallback_sql} (Fallback due to: {str(e)})"
            
        return sql_query, execution_result

    def extract_extractive_summary(self, file_token: str) -> str:
        """Generates an extractive summarization of the PDF contents in SQLite."""
        try:
            # Fetch all text chunks
            _, rows = sqlite_manager.execute_query(
                f"SELECT chunk_text FROM pdf_chunks_{file_token} ORDER BY chunk_id"
            )
            
            if not rows:
                return "The document contains no indexable text."
                
            full_text = " ".join([r["chunk_text"] for r in rows])
            
            # Perform sentence-level extractive summarization
            # Simple sentence tokenizer
            sentences = re.split(r'(?<!\w\.\w.)(?<![A-Z][a-z]\.)(?<=\.|\?)\s', full_text)
            sentences = [s.strip() for s in sentences if len(s.strip()) > 15]
            
            if not sentences:
                return "The document does not have enough structural sentences for summarization."
                
            # Count word frequency (excluding standard stopwords)
            stopwords = {
                "the", "a", "an", "and", "or", "but", "if", "then", "else", "to", "in", "on", "at", 
                "for", "with", "by", "of", "is", "are", "was", "were", "be", "been", "being", "this", 
                "that", "these", "those", "it", "its", "they", "them", "their", "we", "us", "our", 
                "you", "your", "i", "me", "my", "he", "him", "his", "she", "her", "has", "have", "had", 
                "do", "does", "did", "as", "from", "into", "off", "onto", "out", "over", "up", "about", 
                "who", "which", "what", "where", "when", "how", "why"
            }
            
            words = re.findall(r'\b\w+\b', full_text.lower())
            freq = {}
            for w in words:
                if w not in stopwords and len(w) > 2:
                    freq[w] = freq.get(w, 0) + 1
                    
            if not freq:
                return full_text[:400] + "..."
                
            max_freq = max(freq.values())
            for w in freq:
                freq[w] /= max_freq
                
            # Score each sentence
            sentence_scores = {}
            for i, sent in enumerate(sentences):
                sent_words = re.findall(r'\b\w+\b', sent.lower())
                score = sum(freq.get(w, 0) for w in sent_words)
                
                # Length normalization to prevent bias towards long sentences
                if len(sent_words) > 0:
                    sentence_scores[i] = score / len(sent_words)
                    
            # Sort sentences by score and pick top 5
            top_indices = sorted(sentence_scores, key=sentence_scores.get, reverse=True)[:5]
            top_indices.sort() # Keep original chronological order
            
            summary_sentences = [sentences[idx] for idx in top_indices]
            return " ".join(summary_sentences)
            
        except Exception as e:
            return f"Failed to generate summary: {str(e)}"

    def execute_pdf(self, file_token: str, intent: str, query: str) -> Tuple[str, Dict[str, Any]]:
        """Handles PDF retrieval: Extractive summary or Full-Text search."""
        if intent == "summary":
            summary = self.extract_extractive_summary(file_token)
            sql_query = f"-- Extractive Summarization from pdf_chunks_{file_token}"
            execution_result = {
                "columns": ["summary"],
                "rows": [{"summary": summary}]
            }
            return sql_query, execution_result
            
        # For Search/Filter intents, perform FTS5 Match query
        # Clean query for FTS MATCH parameter
        clean_words = [re.sub(r'[^\w\s]', '', w) for w in query.split()]
        clean_words = [w for w in clean_words if w]
        
        # Build query match expression: term1 OR term2 ...
        match_expr = " OR ".join(clean_words) if clean_words else query
        
        sql_query = f"""
            SELECT page_number, chunk_text 
            FROM pdf_chunks_{file_token} 
            WHERE chunk_id IN (
                SELECT rowid 
                FROM pdf_fts_{file_token} 
                WHERE pdf_fts_{file_token} MATCH ?
            )
            LIMIT 10
        """
        params = [match_expr]
        
        try:
            res_columns, res_rows = sqlite_manager.execute_query(sql_query, tuple(params))
            execution_result = {
                "columns": res_columns,
                "rows": res_rows
            }
            
            # If no matches found, do fuzzy standard LIKE fallback
            if not res_rows and clean_words:
                fallback_likes = []
                fallback_params = []
                for word in clean_words[:3]: # Max 3 words to avoid query explosion
                    fallback_likes.append("chunk_text LIKE ?")
                    fallback_params.append(f"%{word}%")
                    
                fallback_sql = f"""
                    SELECT page_number, chunk_text 
                    FROM pdf_chunks_{file_token} 
                    WHERE {" OR ".join(fallback_likes)}
                    LIMIT 5
                """
                res_columns, res_rows = sqlite_manager.execute_query(fallback_sql, tuple(fallback_params))
                execution_result = {
                    "columns": res_columns,
                    "rows": res_rows,
                    "notice": "Fuzzy text search fallback executed"
                }
                sql_query = fallback_sql
                
        except Exception as e:
            # Table error fallback
            sql_query = f"-- Query error: {str(e)}"
            execution_result = {
                "columns": ["error"],
                "rows": [{"error": str(e)}]
            }
            
        return sql_query, execution_result
