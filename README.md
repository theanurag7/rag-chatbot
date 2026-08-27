# 📄 RAG-Based PDF Chatbot

A full-stack AI chatbot that answers questions grounded in a user-uploaded PDF, using Retrieval-Augmented Generation (RAG). Upload a document, and ask questions about it — the chatbot retrieves the most relevant content and generates an answer using the Gemini API, rather than relying on general knowledge alone.

## How it works

1. **Upload** — a PDF is uploaded through the React frontend and sent to the FastAPI backend.
2. **Extract & Chunk** — text is extracted from the PDF (`pypdf`) and split into overlapping chunks.
3. **Embed** — each chunk is converted into a vector embedding using a local `sentence-transformers` model (`all-MiniLM-L6-v2`).
4. **Store** — embeddings are stored in **Pinecone**, a managed vector database, under a namespace unique to that document (so multiple documents stay isolated).
5. **Retrieve** — when a question is asked, it's embedded the same way, and Pinecone returns the most semantically similar chunks.
6. **Generate** — those chunks are inserted into a prompt sent to the **Gemini API**, which generates an answer grounded only in the retrieved context.

## Tech stack

**Backend:** Python, FastAPI, Pinecone, Gemini API (`google-genai`), sentence-transformers, pypdf
**Frontend:** React (Vite), axios

## Project structure

```
rag-chatbot/
├── backend/
│   ├── main.py            # FastAPI app: /upload and /chat endpoints
│   ├── requirements.txt
│   └── .env.example       # template for required API keys
├── frontend/
│   ├── src/
│   │   ├── App.jsx        # upload + chat UI
│   │   └── App.css
│   └── package.json
└── README.md
```

## Setup & running locally

### Prerequisites
- Python 3.10+
- Node.js (LTS)
- A free [Gemini API key](https://ai.google.dev/)
- A free [Pinecone](https://www.pinecone.io/) account, with an index created:
  - Dimensions: `384`
  - Metric: `cosine`

### Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux

pip install -r requirements.txt
```

Create a `.env` file in `backend/` (see `.env.example`):
```
GEMINI_API_KEY=your_gemini_api_key
PINECONE_API_KEY=your_pinecone_api_key
```

Run the server:
```bash
uvicorn main:app --reload
```
Backend runs at `http://localhost:8000`.

### Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

## API endpoints

| Method | Endpoint  | Description                                   |
|--------|-----------|------------------------------------------------|
| GET    | `/health` | Health check                                  |
| POST   | `/upload` | Upload a PDF; returns a `document_id`         |
| POST   | `/chat`   | Ask a question; requires `message` + `document_id` |

## Known limitations

- No authentication — documents are namespaced by filename only, not by user.
- No rate limiting on API calls.
- Chunking uses a fixed word-count strategy rather than semantic/structural splitting.
- Not deployed — runs locally only.

## Possible improvements

- Add user authentication and per-user document namespacing
- Deploy backend (Render/Railway) and frontend (Vercel)
- Add streaming responses for a more real-time chat feel
- Add automated tests
