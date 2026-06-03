from abc import ABC, abstractmethod
from typing import Dict, Any

class BaseDocumentProcessor(ABC):
    @abstractmethod
    def process(self, file_path: str, file_token: str) -> Dict[str, Any]:
        """
        Parses the document, extracts schemas or chunks, 
        saves contents into SQLite database, and returns metadata.
        """
        pass
