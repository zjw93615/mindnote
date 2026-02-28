# MindNote API

Backend for MindNote application.

## Setup

1. Create a virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate
   ```

2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

3. Configure environment variables:
   Copy `.env.example` to `.env` (or just use the provided `.env`) and update the values.

4. Run the application:
   ```bash
   uvicorn app.main:app --reload
   ```

## Project Structure

- `app/api`: API endpoints
- `app/core`: Core configuration and utilities (config, logging, etc.)
- `app/models`: SQLModel database models
- `app/schemas`: Pydantic schemas for request/response
- `app/utils`: Utility functions
