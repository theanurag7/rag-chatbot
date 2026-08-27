import os
import numpy as np
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pypdf import PdfReader
from sentence_transformers import SentenceTransformer
from google import genai
from pinecone import Pinecone
from dotenv import load_dotenv

load_dotenv()

gemini_client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

pc = Pinecone(api_key=os.getenv("PINECONE_API_KEY"))
pinecone_index = pc.Index("rag-chatbot")  # must match the index name you created

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

embedder = SentenceTransformer("all-MiniLM-L6-v2")


def chunk_text(text: str, chunk_size: int = 500, overlap: int = 50) -> list[str]:
    words = text.split()
    chunks = []
    start = 0
    while start < len(words):
        end = start + chunk_size
        chunks.append(" ".join(words[start:end]))
        start = end - overlap
    return chunks


def embed_texts(texts: list[str]) -> np.ndarray:
    return np.array(embedder.encode(texts), dtype="float32")


def sanitize_id(filename: str) -> str:
    # Pinecone namespaces must be simple strings — strip spaces/special chars
    return "".join(c if c.isalnum() else "_" for c in filename)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):
    document_id = sanitize_id(file.filename)

    reader = PdfReader(file.file)
    full_text = ""
    for page in reader.pages:
        full_text += page.extract_text() or ""

    chunks = chunk_text(full_text)
    vectors = embed_texts(chunks)

    # Upsert into Pinecone, using document_id as the namespace
    # so each document's chunks stay isolated from others
    upsert_data = [
        {
            "id": f"{document_id}-{i}",
            "values": vectors[i].tolist(),
            "metadata": {"text": chunks[i]},
        }
        for i in range(len(chunks))
    ]

    pinecone_index.upsert(vectors=upsert_data, namespace=document_id)

    return {
        "message": f"Ingested {len(chunks)} chunks from {file.filename}",
        "document_id": document_id,
    }


class ChatRequest(BaseModel):
    message: str
    document_id: str


def retrieve_relevant_chunks(query: str, document_id: str, k: int = 4) -> list[str]:
    query_vector = embed_texts([query])[0].tolist()
    results = pinecone_index.query(
        namespace=document_id,
        vector=query_vector,
        top_k=k,
        include_metadata=True,
    )
    return [match["metadata"]["text"] for match in results["matches"]]


@app.post("/chat")
def chat(req: ChatRequest):
    context_chunks = retrieve_relevant_chunks(req.message, req.document_id)
    context = "\n\n".join(context_chunks)

    prompt = (
        "You are a helpful assistant. Answer the user's question using ONLY "
        "the context provided below. If the answer isn't in the context, "
        "say you don't know.\n\n"
        f"Context:\n{context}\n\n"
        f"Question: {req.message}"
    )

    response = gemini_client.models.generate_content(
        model="gemini-3.6-flash",
        contents=prompt,
    )
    return {"reply": response.text}
