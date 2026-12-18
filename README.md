# My Signs

## Setup
1. Create a Supabase project. In the SQL editor run `backend/migrations/001_schema.sql`, then `002_storage.sql`.
2. Copy `.env.example` to `.env` in both `backend/` and `frontend/` and fill them in. The service-role key belongs only in the backend.
3. Backend (Python 3.10+):
       cd backend
       python -m venv .venv && source .venv/bin/activate    # Windows: .venv\Scripts\activate
       pip install -r requirements.txt
       uvicorn app.main:app --reload --env-file .env
4. Frontend (Node 22+):
       cd frontend
       npm install
       npm run dev

## Test
Use an empty, UTF-8, throwaway database (never your Supabase one):
    TEST_DATABASE_URL=postgresql://... python -m pytest
