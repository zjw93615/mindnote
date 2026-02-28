import logging
import sys
from typing import Any

from app.core.config import settings

# Configure logging format
class EndpointFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        return record.getMessage().find("GET /health") == -1

def setup_logging():
    """Configure logging for the application."""
    
    # Define logging configuration
    log_level = logging.INFO
    
    # Create logger
    logger = logging.getLogger("mindnote")
    logger.setLevel(log_level)
    
    # Create console handler
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setLevel(log_level)
    
    # Create formatter
    formatter = logging.Formatter(
        '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )
    console_handler.setFormatter(formatter)
    
    # Add handler to logger
    if not logger.handlers:
        logger.addHandler(console_handler)
        
    # Configure uvicorn logging
    logging.getLogger("uvicorn.access").addFilter(EndpointFilter())
    
    return logger

logger = setup_logging()
