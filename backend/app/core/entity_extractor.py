import re
from typing import List, Dict, Any, Optional

class EntityExtractor:
    def __init__(self):
        # Operators mapping
        self.operator_map = {
            r"\bgreater\s+than\b": ">",
            r"\babove\b": ">",
            r"\bover\b": ">",
            r"\bmore\s+than\b": ">",
            r"\b>\b": ">",
            r"\bless\s+than\b": "<",
            r"\bunder\b": "<",
            r"\bbelow\b": "<",
            r"\b<\b": "<",
            r"\bequal\s+to\b": "=",
            r"\bis\b": "=",
            r"\b=\b": "=",
            r"\bcontains\b": "LIKE",
            r"\blike\b": "LIKE",
            r"\bstarting\s+with\b": "LIKE_START",
            r"\bends\s+with\b": "LIKE_END",
        }
        
        # Aggregators mapping
        self.aggregator_map = {
            "average": "AVG",
            "avg": "AVG",
            "mean": "AVG",
            "total": "SUM",
            "sum": "SUM",
            "count": "COUNT",
            "number of": "COUNT",
            "how many": "COUNT",
            "max": "MAX",
            "maximum": "MAX",
            "highest": "MAX",
            "top": "MAX",
            "min": "MIN",
            "minimum": "MIN",
            "lowest": "MIN",
            "bottom": "MIN",
        }

    def extract_entities(self, query: str, columns: List[str], file_token: Optional[str] = None) -> Dict[str, Any]:
        """
        Extracts structural components from a natural language query:
        - Target columns
        - Aggregators (AVG, SUM, COUNT, etc.)
        - Filters (operators, columns, values)
        - Group by columns
        - Order constraints (column, direction, limit)
        """
        query_lower = query.lower()
        
        entities = {
            "target_columns": [],
            "aggregator": None,
            "filters": [],
            "group_by": None,
            "sort_column": None,
            "sort_direction": "DESC", # Default to DESC for top/highest queries
            "limit": None
        }

        # 1. Extract Group By (e.g. "by department", "grouped by city", "region-wise")
        # Check for "-wise" suffix
        wise_match = re.search(r"\b([a-z0-9_]+)-wise\b", query_lower)
        if wise_match:
            col_candidate = wise_match.group(1)
            if col_candidate in columns:
                entities["group_by"] = col_candidate

        # Check for "by {column}" or "grouped by {column}"
        if not entities["group_by"]:
            by_match = re.search(r"\b(?:grouped\s+)?by\s+([a-z0-9_]+)\b", query_lower)
            if by_match:
                col_candidate = by_match.group(1)
                if col_candidate in columns:
                    entities["group_by"] = col_candidate
                    
        # Check for "per {column}" or "each {column}"
        if not entities["group_by"]:
            per_match = re.search(r"\b(?:per|each)\s+([a-z0-9_]+)\b", query_lower)
            if per_match:
                col_candidate = per_match.group(1)
                if col_candidate in columns:
                    entities["group_by"] = col_candidate

        # 2. Extract Aggregator
        for agg_keyword, agg_val in self.aggregator_map.items():
            if agg_keyword in query_lower:
                entities["aggregator"] = agg_val
                break

        # 3. Detect column targets mentioned in the query (using word boundaries to prevent substring matching like 'age' matching 'average')
        detected_cols = []
        for col in columns:
            if re.search(rf"\b{re.escape(col)}\b", query_lower):
                detected_cols.append(col)
        entities["target_columns"] = list(set(detected_cols))

        # 4. Extract Limits and Sorting (e.g., "top 5", "bottom 10", "lowest")
        limit_match = re.search(r"\b(?:top|bottom|first|last)\s+(\d+)\b", query_lower)
        if limit_match:
            entities["limit"] = int(limit_match.group(1))
            
        if "bottom" in query_lower or "lowest" in query_lower or "least" in query_lower or "ascending" in query_lower or "asc" in query_lower:
            entities["sort_direction"] = "ASC"
        elif "top" in query_lower or "highest" in query_lower or "most" in query_lower or "descending" in query_lower or "desc" in query_lower:
            entities["sort_direction"] = "DESC"

        # Determine order / sort column: first detected numeric column if not grouping, or the target column
        # E.g., "top 5 expenses" -> sort by "expenses"
        for col in detected_cols:
            if col != entities["group_by"]:
                entities["sort_column"] = col
                break

        # 5. Extract Filters: Columns, operators, and comparative values
        # Let's extract numeric and string values
        # Check operators in query
        for op_pattern, op_val in self.operator_map.items():
            matches = list(re.finditer(op_pattern, query_lower))
            if not matches:
                continue
                
            for m in matches:
                # Search for a column name before this operator, and a value after it
                operator_pos = m.start()
                operator_end = m.end()
                
                # Column name extraction (look back up to 30 characters)
                look_back = query_lower[max(0, operator_pos - 30):operator_pos]
                filter_col = None
                for col in columns:
                    if re.search(rf"\b{re.escape(col)}\b", look_back):
                        filter_col = col
                        break
                        
                if not filter_col:
                    # Look ahead briefly if not found in look back
                    look_ahead_col = query_lower[operator_end:min(len(query_lower), operator_end + 20)]
                    for col in columns:
                        if re.search(rf"\b{re.escape(col)}\b", look_ahead_col):
                            filter_col = col
                            break
                            
                if filter_col:
                    # Value extraction (look ahead up to 30 characters after the operator)
                    look_ahead = query_lower[operator_end:min(len(query_lower), operator_end + 30)].strip()
                    
                    # Try to extract numbers
                    num_match = re.search(r"^\s*(\d+(?:\.\d+)?)\b", look_ahead)
                    if num_match:
                        val = float(num_match.group(1)) if "." in num_match.group(1) else int(num_match.group(1))
                        entities["filters"].append({
                            "column": filter_col,
                            "operator": op_val,
                            "value": val
                        })
                    else:
                        # Try to extract quoted text or word
                        quoted_match = re.search(r"^['\"]([^'\"]+)['\"]", look_ahead)
                        if quoted_match:
                            val = quoted_match.group(1)
                        else:
                            # Extract first word
                            word_match = re.search(r"^([a-z0-9_]+)\b", look_ahead)
                            val = word_match.group(1) if word_match else None
                            
                        if val is not None:
                            op = op_val
                            if op == "LIKE_START":
                                op = "LIKE"
                                val = f"{val}%"
                            elif op == "LIKE_END":
                                op = "LIKE"
                                val = f"%{val}"
                            elif op == "LIKE":
                                val = f"%{val}%"
                                
                            entities["filters"].append({
                                "column": filter_col,
                                "operator": op,
                                "value": val
                            })

        # Fallback for simple exact match filters: "employees from mumbai" or "where department is sales"
        # If there are no filters yet, check if any column is matched and a noun is after it (without explicit operator)
        if not entities["filters"] and file_type_is_tabular(columns):
            for col in columns:
                # E.g., "department sales" or "city mumbai" or "from mumbai"
                # Check if query contains "from {value}" or "{col} {value}" or "{col} is {value}"
                # Let's search query for "from ([a-z0-9_]+)" or "in ([a-z0-9_]+)"
                loc_match = re.search(r"\b(?:from|in)\s+([a-z0-9_]+)\b", query_lower)
                if loc_match:
                    val = loc_match.group(1)
                    # Find if "city" or "region" is in columns
                    loc_col = None
                    for c in ["city", "region", "location", "country", "state"]:
                        if c in columns:
                            loc_col = c
                            break
                    if loc_col and val not in columns:
                        entities["filters"].append({
                            "column": loc_col,
                            "operator": "=",
                            "value": val.capitalize()  # capitalize to match standard records like "Mumbai"
                        })
                        break

                # Also search for "department is sales" => "department = sales" (capitalized "Sales")
                col_val_match = re.search(rf"\b{col}\s+(?:is|=)\s+([a-z0-9_]+)\b", query_lower)
                if col_val_match:
                    val = col_val_match.group(1)
                    if val not in columns:
                        entities["filters"].append({
                            "column": col,
                            "operator": "=",
                            "value": val.capitalize()
                        })

        # 6. Database-driven categorical value search (exact word/phrase matching)
        if file_token and file_type_is_tabular(columns):
            try:
                from backend.app.db import sqlite_manager
                with sqlite_manager.get_db_connection() as conn:
                    cursor = conn.cursor()
                    for col in columns:
                        cursor.execute(f"SELECT DISTINCT {col} FROM data_{file_token} WHERE {col} IS NOT NULL")
                        distinct_vals = [r[0] for r in cursor.fetchall()]
                        for val in distinct_vals:
                            if not val or not isinstance(val, str):
                                continue
                            
                            val_lower = val.lower().strip()
                            query_lower_clean = " ".join(query_lower.replace("&", " & ").split())
                            val_lower_clean = " ".join(val_lower.split())
                            
                            match_found = False
                            if val_lower_clean.isalnum():
                                pattern = rf"\b{re.escape(val_lower_clean)}\b"
                                match_found = bool(re.search(pattern, query_lower_clean))
                            else:
                                padded_query = f" {query_lower_clean} "
                                for char in [",", ".", "!", "?", "(", ")", "[", "]", "{", "}"]:
                                    padded_query = padded_query.replace(char, " ")
                                padded_query = " ".join(padded_query.split())
                                match_found = f" {val_lower_clean} " in f" {padded_query} "
                                
                            if match_found:
                                if not any(f["column"] == col and f["value"] == val for f in entities["filters"]):
                                    entities["filters"].append({
                                        "column": col,
                                        "operator": "=",
                                        "value": val
                                    })
            except Exception as e:
                pass

        return entities

def file_type_is_tabular(columns: List[str]) -> bool:
    return len(columns) > 0
