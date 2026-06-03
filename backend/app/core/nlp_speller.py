import re
import spacy
from textblob import TextBlob
from rapidfuzz import process, fuzz
from typing import List, Dict, Any, Tuple, Optional
from backend.app.db import sqlite_manager

# Load spaCy English model
try:
    nlp = spacy.load("en_core_web_sm")
except OSError:
    # Fallback if model not found (though listed in pip)
    import subprocess
    import sys
    subprocess.run([sys.executable, "-m", "spacy", "download", "en_core_web_sm"])
    nlp = spacy.load("en_core_web_sm")

class NLPSpeller:
    def __init__(self):
        pass

    def correct_spelling(self, query: str) -> str:
        """Corrects spelling errors in the query using TextBlob."""
        tb = TextBlob(query)
        # Ensure we keep the general query structure
        return str(tb.correct())

    def correct_spelling_protected(self, query: str, columns: List[str] = [], file_token: Optional[str] = None) -> str:
        """
        Corrects spelling errors in the query while protecting 
        column names, database values, and query keywords from corruption.
        """
        # 1. Gather all protected words and phrases
        protected_phrases = set()
        
        # Standard keywords
        keywords = {
            "ai", "ds", "gpa", "count", "average", "avg", "mean", "total", "sum", "max", "min", 
            "limit", "top", "bottom", "student", "students", "record", "records", "row", "rows", 
            "group", "by", "each", "per", "where", "is", "above", "below", "greater", "less", 
            "equal", "than", "and", "or", "not", "like", "contains", "starting", "ends", "with", 
            "summarize", "summary", "search", "filter", "find", "show", "list", "get", "retrieve", 
            "display", "plot", "chart", "graph", "xls", "xlsx", "csv", "pdf"
        }
        protected_phrases.update(keywords)
        
        # Column names
        for col in columns:
            protected_phrases.add(col.lower())
            # Also add split parts of column names (e.g. "student" and "id" for "student_id")
            for part in col.split("_"):
                if len(part) > 1:
                    protected_phrases.add(part.lower())
                    
        # Database values
        if file_token:
            try:
                with sqlite_manager.get_db_connection() as conn:
                    cursor = conn.cursor()
                    for col in columns:
                        cursor.execute(f"SELECT DISTINCT {col} FROM data_{file_token} WHERE {col} IS NOT NULL")
                        for r in cursor.fetchall():
                            val = r[0]
                            if val and isinstance(val, str):
                                # Add the full value
                                protected_phrases.add(val.lower().strip())
                                # Add individual words from the value
                                for word in val.split():
                                    clean_w = "".join([c for c in word if c.isalnum()]).lower()
                                    if len(clean_w) > 1:
                                        protected_phrases.add(clean_w)
            except Exception:
                pass
                
        # 2. Match and replace protected phrases with placeholders in the query
        # Sort protected phrases by length descending to match longer phrases first
        sorted_protected = sorted(list(protected_phrases), key=len, reverse=True)
        
        placeholders = {}
        temp_query = query
        
        placeholder_idx = 0
        for phrase in sorted_protected:
            if not phrase:
                continue
                
            placeholder = f"__PROTECTED_PHRASE_{placeholder_idx}__"
            
            # Match boundary
            match_found = False
            if phrase.isalnum():
                pattern = re.compile(rf"\b{re.escape(phrase)}\b", re.IGNORECASE)
                if pattern.search(temp_query):
                    for match in pattern.finditer(temp_query):
                        original_text = match.group(0)
                        placeholders[placeholder] = original_text
                        temp_query = pattern.sub(placeholder, temp_query, count=1)
                        placeholder_idx += 1
                        placeholder = f"__PROTECTED_PHRASE_{placeholder_idx}__"
            else:
                idx = temp_query.lower().find(phrase)
                if idx != -1:
                    original_text = temp_query[idx:idx+len(phrase)]
                    placeholders[placeholder] = original_text
                    temp_query = temp_query[:idx] + placeholder + temp_query[idx+len(phrase):]
                    placeholder_idx += 1
                    
        # 3. Run TextBlob spell correction
        tb = TextBlob(temp_query)
        corrected_temp = str(tb.correct())
        
        # 4. Restore the placeholders
        for ph, orig in placeholders.items():
            pattern = re.compile(re.escape(ph), re.IGNORECASE)
            corrected_temp = pattern.sub(orig, corrected_temp)
            
        return corrected_temp

    def get_lemmas(self, query: str) -> List[str]:
        """Tokenizes and lemmatizes the query using spaCy."""
        doc = nlp(query.lower())
        return [token.lemma_ for token in doc if not token.is_punct]

    def fuzzy_match_columns(self, query: str, columns: List[str]) -> Tuple[str, Dict[str, str]]:
        """
        Fuzzy matches words in the query to actual column names using RapidFuzz.
        Returns the updated query with column names replaced and a mapping dictionary.
        """
        if not columns:
            return query, {}

        reserved_keywords = {
            "average", "avg", "mean", "total", "sum", "count", "number", "how", "many", "max", 
            "maximum", "highest", "top", "min", "minimum", "lowest", "bottom", "records", "rows", 
            "group", "by", "each", "per", "where", "is", "above", "below", "greater", "less", 
            "equal", "than", "and", "or", "not", "like", "contains", "starting", "ends", "with", 
            "summarize", "summary", "search", "filter", "find", "show", "list", "get", "retrieve", 
            "display", "plot", "chart", "graph"
        }

        words = query.split()
        mapped_columns = {}
        updated_words = []

        for word in words:
            # Clean punctuation from word for matching
            clean_word = "".join([c for c in word if c.isalnum()]).lower()
            if not clean_word:
                updated_words.append(word)
                continue

            # If the word is a reserved SQL/query keyword, do not fuzzy match it to columns
            if clean_word in reserved_keywords:
                updated_words.append(word)
                continue

            # If the word is very short (3 chars or less), require exact match to prevent false positives like "ai" -> "fees_paid"
            if len(clean_word) <= 3:
                exact_match = [c for c in columns if c.lower() == clean_word]
                if exact_match:
                    matched_col = exact_match[0]
                    mapped_columns[clean_word] = matched_col
                    updated_words.append(matched_col)
                else:
                    updated_words.append(word)
                continue

            # Find best match in columns
            match_res = process.extractOne(
                clean_word, 
                columns, 
                scorer=fuzz.WRatio
            )
            
            if match_res and match_res[1] >= 85: # 85% match threshold
                matched_col = match_res[0]
                mapped_columns[clean_word] = matched_col
                updated_words.append(matched_col)
            else:
                updated_words.append(word)

        return " ".join(updated_words), mapped_columns

    def process_query(self, query: str, file_token: str, file_type: str) -> Tuple[str, str, Dict[str, Any]]:
        """
        Corrects spelling, lemmatizes, and aligns terms to schema columns if tabular.
        Returns (corrected_query, lemmatized_query, metadata).
        """
        # Fetch columns first if file is tabular (csv/excel)
        columns = []
        mapped_cols = {}
        
        if file_type in ["csv", "xlsx", "xls"]:
            try:
                # Retrieve columns of data_[file_token] table
                _, info_rows = sqlite_manager.execute_query(f"PRAGMA table_info(data_{file_token})")
                columns = [row["name"] for row in info_rows]
            except Exception as e:
                # Table might not exist or be loaded yet
                pass

        # Step 1: Spell Correction (Protected)
        corrected_query = self.correct_spelling_protected(query, columns, file_token)
        
        if file_type in ["csv", "xlsx", "xls"]:
            # Step 2: Fuzzy Column Mapping
            corrected_query, mapped_cols = self.fuzzy_match_columns(corrected_query, columns)
            
        # Step 3: Lemmatization
        lemmatized_words = self.get_lemmas(corrected_query)
        lemmatized_query = " ".join(lemmatized_words)
        
        metadata = {
            "mapped_columns": mapped_cols,
            "detected_columns": columns
        }
        
        return corrected_query, lemmatized_query, metadata
