import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from typing import Dict, Any, Tuple

# Predefined training data for 7 intents
TRAINING_DATA = [
    # Summary
    ("summarize this document", "summary"),
    ("give me a summary of the file", "summary"),
    ("tell me what this is about", "summary"),
    ("explain this document", "summary"),
    ("brief overview of the document", "summary"),
    ("what is the main content of this file", "summary"),
    ("summarize the pdf", "summary"),
    ("show key points of the agreement", "summary"),
    ("document summary", "summary"),
    ("give me the summary", "summary"),
    
    # Search
    ("find records with sales", "search"),
    ("search for laptops", "search"),
    ("show all records containing HR", "search"),
    ("find employees named Aman", "search"),
    ("search for security compliance", "search"),
    ("find info on privacy clause", "search"),
    ("look up entries about Mumbai", "search"),
    ("search for keyword developer", "search"),
    ("where is developer mentioned", "search"),
    ("find keyword", "search"),
    
    # Filter
    ("show employees from Mumbai", "filter"),
    ("list products where price is over 500", "filter"),
    ("get details of engineers", "filter"),
    ("employees who work in sales", "filter"),
    ("people whose salary is greater than 80000", "filter"),
    ("products with category electronics", "filter"),
    ("list rows where state is pending", "filter"),
    ("find items with stock less than 10", "filter"),
    ("show engineers", "filter"),
    ("salary higher than 100000", "filter"),
    
    # Count
    ("count out of stock items", "count"),
    ("how many records are there", "count"),
    ("number of developers in the company", "count"),
    ("how many employees in HR", "count"),
    ("count total rows", "count"),
    ("how many products", "count"),
    ("total count of employees", "count"),
    ("number of entries from Pune", "count"),
    ("how many managers do we have", "count"),
    ("get total number of records", "count"),
    
    # Aggregation
    ("average salary of managers", "aggregation"),
    ("total cost of expenses", "aggregation"),
    ("minimum price in the catalog", "aggregation"),
    ("maximum revenue of the region", "aggregation"),
    ("sum of sales last month", "aggregation"),
    ("mean age of employees", "aggregation"),
    ("what is the highest salary", "aggregation"),
    ("lowest price of laptop", "aggregation"),
    ("total of amount column", "aggregation"),
    ("average of rating", "aggregation"),
    
    # Sorting
    ("top 5 highest expenses", "sorting"),
    ("sort products by price ascending", "sorting"),
    ("list top earners", "sorting"),
    ("show bottom 10 products", "sorting"),
    ("sort by date descending", "sorting"),
    ("arrange employees by salary", "sorting"),
    ("top 3 records", "sorting"),
    ("lowest expenses first", "sorting"),
    ("order by department name", "sorting"),
    ("sort records descending", "sorting"),
    
    # Analytics
    ("department-wise employee count", "analytics"),
    ("sales distribution by region", "analytics"),
    ("average salary grouped by job role", "analytics"),
    ("employee count grouped by city", "analytics"),
    ("total expenses per category", "analytics"),
    ("group by department and average salary", "analytics"),
    ("show count of products by status", "analytics"),
    ("category-wise average price", "analytics"),
    ("sales grouped by year", "analytics"),
    ("analytics of role vs salaries", "analytics")
]

class NLPIntentClassifier:
    def __init__(self):
        # Unpack training data
        texts, labels = zip(*TRAINING_DATA)
        
        # Build vectorizer + classifier pipeline
        self.pipeline = Pipeline([
            ('vectorizer', TfidfVectorizer(ngram_range=(1, 2))),
            ('classifier', LogisticRegression(C=1.0, class_weight='balanced', max_iter=1000))
        ])
        
        # Fit the model locally on startup
        self.pipeline.fit(texts, labels)

    def classify(self, query: str) -> Tuple[str, float]:
        """
        Classifies the input query into one of the 7 intents.
        Returns a tuple: (intent_label, confidence_score).
        """
        # Get probability distribution
        probs = self.pipeline.predict_proba([query.lower()])[0]
        classes = self.pipeline.classes_
        
        # Find max probability
        max_idx = np.argmax(probs)
        intent = classes[max_idx]
        confidence = float(probs[max_idx])
        
        # Rule-based fallback if ML model is uncertain (confidence < 0.70)
        if confidence < 0.70:
            query_lower = query.lower()
            
            # 1. Summary
            if any(k in query_lower for k in ["summary", "summarize", "overview", "key points"]):
                return "summary", 0.95
                
            # 2. Analytics (grouped aggregate calculations)
            has_group = any(k in query_lower for k in ["group by", "grouped by", "by ", "-wise", "per ", "each "])
            has_agg = any(k in query_lower for k in ["average", "avg", "mean", "sum", "total", "count", "number of", "how many", "max", "min"])
            if has_group and has_agg:
                return "analytics", 0.95
                
            # 3. Sorting
            if any(k in query_lower for k in ["top", "bottom", "sort", "arrange", "order by", "highest", "lowest", "least", "most", "asc", "desc"]):
                return "sorting", 0.95
                
            # 4. Aggregation (single metric calculations)
            if has_agg and not has_group:
                if any(k in query_lower for k in ["average", "avg", "mean", "sum", "total", "max", "min", "highest", "lowest"]):
                    return "aggregation", 0.95
                elif any(k in query_lower for k in ["count", "how many", "number of"]):
                    return "count", 0.95
                    
            # 5. Count
            if any(k in query_lower for k in ["count", "how many", "number of"]):
                return "count", 0.95
                
            # 6. Search
            if any(k in query_lower for k in ["find", "search", "lookup", "look up", "records matching"]):
                return "search", 0.95
                
            # 7. Filter
            if any(k in query_lower for k in ["where", "from", "in ", "show", "list", ">", "<", "=", "greater than", "less than", "equal to"]):
                return "filter", 0.95
                
        return intent, confidence
