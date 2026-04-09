from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn
from ai_engine import HybridInterviewEngine

app = FastAPI(title="AI Mock Interview Engine")

# Allow frontend to access the API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize the engine (set use_bert=False if you don't have pytorch/sentence-transformers installed yet)
engine = HybridInterviewEngine(use_bert=False)

class InterviewRequest(BaseModel):
    role: str
    topic: str
    difficulty: str

class AnswerRequest(BaseModel):
    question: str
    user_answer: str
    ideal_answer: str
    current_difficulty: str

@app.post("/api/generate_question")
def generate_question(req: InterviewRequest):
    question, ideal_answer = engine.generate_question(req.role, req.topic, req.difficulty)
    return {"question": question, "ideal_answer": ideal_answer}

@app.post("/api/evaluate_answer")
def evaluate_answer(req: AnswerRequest):
    evaluation = engine.evaluate_answer_hybrid(req.question, req.user_answer, req.ideal_answer)
    next_diff = engine.get_next_difficulty(req.current_difficulty, evaluation["score"])
    
    return {
        "evaluation": evaluation,
        "next_difficulty": next_diff
    }

if __name__ == "__main__":
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)
