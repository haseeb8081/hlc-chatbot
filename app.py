import os
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

# Load from .env if present, otherwise use environment directly
load_dotenv()

from sentence_transformers import SentenceTransformer
from pinecone import Pinecone
from groq import Groq

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
PINECONE_API_KEY = os.getenv("PINECONE_API_KEY")
INDEX_NAME = "catalog-bot"

print("Initializing AI models and clients...")
groq_client = Groq(api_key=GROQ_API_KEY)
embedding_model = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")
pc = Pinecone(api_key=PINECONE_API_KEY)

# Assume the index is already populated by previous runs
index = pc.Index(INDEX_NAME)

class Retriever:
    def __init__(self, index):
        self.index = index

    def search(self, query, top_k=5):
        vec = embedding_model.encode(
            query,
            normalize_embeddings=True
        ).tolist()
        res = self.index.query(
            vector=vec,
            top_k=top_k,
            include_metadata=True
        )
        return res.matches

class AnswerEngine:
    def __init__(self, client):
        self.client = client

    def generate(self, query, matches):
        context = "\n\n".join([m.metadata["text"] for m in matches])
        prompt = f"""
You are HLC Lighting customer support agent.

RULES:
- Be human-like
- Do NOT hallucinate
- Only use catalog info
- Be short and helpful

CONTEXT:
{context}

USER:
{query}
"""
        res = self.client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": prompt}],
            temperature=0
        )
        return res.choices[0].message.content

class IntentClassifier:
    def __init__(self, client):
        self.client = client

    def classify(self, query):
        prompt = f"""
Classify into ONE:

greeting
product_query
price_query
category_query
support_query
smalltalk

Return only one word.

Message:
{query}
"""
        res = self.client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[{"role":"user","content":prompt}],
            temperature=0
        )
        return res.choices[0].message.content.strip().lower()

def greeting_msg():
    return (
        "👋 Hello! Welcome to HLC Lighting Support.\n\n"
        "I’m your AI assistant.\n"
        "I can help you with:\n"
        "• Products\n• Prices\n• Categories\n\n"
        "How can I help you today?"
    )

def smalltalk_msg():
    return "I’m here to help you with HLC Lighting products 😊"

retriever = Retriever(index)
engine = AnswerEngine(groq_client)
classifier = IntentClassifier(groq_client)

def ask_bot(query):
    try:
        intent = classifier.classify(query)
        if intent == "greeting":
            return greeting_msg()
        if intent == "smalltalk":
            return smalltalk_msg()
        if intent == "support_query":
            return "Sure 👍 please tell me your issue."
        if intent in ["product_query", "price_query", "category_query"]:
            matches = retriever.search(query)
            if not matches:
                return "Sorry, not found in catalog."
            return engine.generate(query, matches)
        return greeting_msg()
    except Exception as e:
        print(f"Error processing query: {e}")
        return "I'm having a little trouble right now. Please try again later."

class ChatRequest(BaseModel):
    message: str

class ChatResponse(BaseModel):
    reply: str

@app.post("/chat", response_model=ChatResponse)
def chat_endpoint(req: ChatRequest):
    if not req.message:
        raise HTTPException(status_code=400, detail="Message is required")
    reply = ask_bot(req.message)
    return ChatResponse(reply=reply)

# Mount the static directory so the index.html can be served
os.makedirs("static", exist_ok=True)
app.mount("/", StaticFiles(directory="static", html=True), name="static")

if __name__ == "__main__":
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)
