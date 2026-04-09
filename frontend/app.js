// Mock API implementation for demonstration. Connects to backend if available.
const API_BASE_URL = 'http://localhost:8000/api';
let currentQuestion = "";
let currentIdealAnswer = "";
let currentDifficulty = "medium";
let currentTopic = "";
let currentRole = "";
let interviewHistory = [];

// DOM Elements
const setupPanel = document.getElementById('setupPanel');
const interviewPanel = document.getElementById('interviewPanel');
const analyticsPanel = document.querySelector('.analytics-panel');

const startBtn = document.getElementById('startBtn');
const roleInput = document.getElementById('roleInput');
const topicInput = document.getElementById('topicInput');
const diffBtns = document.querySelectorAll('.diff-btn');
const levelBadge = document.getElementById('levelBadge');

const chatbox = document.getElementById('chatbox');
const answerInput = document.getElementById('answerInput');
const submitBtn = document.getElementById('submitBtn');
const micBtn = document.getElementById('micBtn');
const recordingIndicator = document.getElementById('recordingIndicator');

const scorePath = document.getElementById('scorePath');
const scoreText = document.getElementById('scoreText');
const semanticBar = document.getElementById('semanticBar');
const semanticVal = document.getElementById('semanticVal');
const keywordBar = document.getElementById('keywordBar');
const keywordVal = document.getElementById('keywordVal');
const feedbackBox = document.getElementById('feedbackBox');

const endBtn = document.getElementById('endBtn');
const reportPanel = document.getElementById('reportPanel');
const restartBtn = document.getElementById('restartBtn');

if (endBtn) endBtn.addEventListener('click', generateReport);
if (restartBtn) restartBtn.addEventListener('click', () => location.reload());

// Event Listeners
diffBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        diffBtns.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        currentDifficulty = e.target.dataset.val;
    });
});

startBtn.addEventListener('click', async () => {
    currentRole = roleInput.value || "Software Engineer";
    currentTopic = topicInput.value || "Computer Networks";
    
    // Switch Views
    setupPanel.classList.remove('active');
    interviewPanel.classList.add('active');
    analyticsPanel.classList.add('active');
    
    updateBadge();
    await fetchNextQuestion();
});

submitBtn.addEventListener('click', async () => {
    const answer = answerInput.value.trim();
    if(!answer) return;
    
    // Add user message to UI
    appendMessage(answer, 'user');
    answerInput.value = '';
    
    // Show AI typing indicator
    const typingId = appendMessage('<i class="fa-solid fa-ellipsis fa-fade"></i> AI is evaluating using Hybrid NLP...', 'system');
    
    await submitAnswer(answer, typingId);
});

// Allow Enter to submit
answerInput.addEventListener('keypress', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        submitBtn.click();
    }
});

// Speech Recognition Logic
let isRecording = false;
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    
    recognition.onstart = function() {
        isRecording = true;
        recordingIndicator.style.display = 'block';
        micBtn.innerHTML = '<i class="fa-solid fa-stop" style="color: #ef4444;"></i>';
    };
    
    recognition.onresult = function(event) {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
                finalTranscript += event.results[i][0].transcript;
            }
        }
        if (finalTranscript) {
            answerInput.value += (answerInput.value ? ' ' : '') + finalTranscript;
        }
    };
    
    recognition.onerror = function(event) {
        console.error("Speech recognition error:", event.error);
        stopRecording();
    };
    
    recognition.onend = function() {
        stopRecording();
    };
} else {
    console.warn("Speech Recognition API not supported in this browser.");
}

function stopRecording() {
    isRecording = false;
    if (recordingIndicator) recordingIndicator.style.display = 'none';
    if (micBtn) micBtn.innerHTML = '<i class="fa-solid fa-microphone"></i>';
}

if (micBtn) {
    micBtn.addEventListener('click', () => {
        if (!SpeechRecognition) {
            alert("Speech Recognition is not supported in this browser (Try Chrome/Edge).");
            return;
        }
        if (isRecording) {
            recognition.stop();
        } else {
            recognition.start();
        }
    });
}

// Speech Synthesis Logic (Text-to-Speech)
const synth = window.speechSynthesis;

function speakText(text) {
    if (!synth) return;
    
    // Stop any currently speaking audio
    if (synth.speaking) {
        synth.cancel();
    }
    
    const utterance = new SpeechSynthesisUtterance(text);
    
    // Attempt to set a professional English voice
    const voices = synth.getVoices();
    const preferredVoice = voices.find(v => v.lang === 'en-US' && v.name.includes('Google')) || voices.find(v => v.lang.includes('en'));
    if (preferredVoice) {
        utterance.voice = preferredVoice;
    }
    
    utterance.rate = 0.95; // Professional, slightly slower pace
    utterance.pitch = 1.0; 
    
    synth.speak(utterance);
}

// Functions
function updateBadge() {
    levelBadge.innerHTML = `Lvl: ${currentDifficulty.charAt(0).toUpperCase() + currentDifficulty.slice(1)}`;
}

function appendMessage(text, sender) {
    const div = document.createElement('div');
    const id = 'msg-' + Date.now();
    div.id = id;
    div.classList.add('message');
    if(sender === 'ai') div.classList.add('ai-msg');
    else if(sender === 'user') div.classList.add('user-msg');
    else div.classList.add('system-msg');
    
    div.innerHTML = `<div class="msg-content">${text}</div>`;
    chatbox.appendChild(div);
    chatbox.scrollTop = chatbox.scrollHeight;
    return id;
}

function updateMessage(id, newText) {
    const el = document.getElementById(id);
    if(el) {
        el.querySelector('.msg-content').innerHTML = newText;
        el.className = 'message ai-msg'; // Change to AI msg style
    }
}

async function fetchNextQuestion() {
    try {
        // Fallback simulated response if backend isn't running
        let questionData = {
            question: `Explain the core concepts of ${currentTopic} relevant to a ${currentRole} at a ${currentDifficulty} level.`,
            ideal_answer: "Detailed comprehensive answer covering all technical keywords and semantic context."
        };

        try {
            const res = await fetch(`${API_BASE_URL}/generate_question`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    role: currentRole,
                    topic: currentTopic,
                    difficulty: currentDifficulty
                })
            });
            if(res.ok) {
                questionData = await res.json();
            }
        } catch (e) {
            console.warn("Backend not detected. Using frontend simulation logic.");
            if(currentTopic.toLowerCase().includes("network")) {
                questionData.question = "Explain the differences between TCP and UDP, highlighting their strict usage scenarios.";
                questionData.ideal_answer = "TCP is connection-oriented, reliable, and uses error checking. UDP is connectionless, faster, with no delivery guarantee.";
            }
        }
        
        currentQuestion = questionData.question;
        currentIdealAnswer = questionData.ideal_answer;
        
        appendMessage(currentQuestion, 'ai');
        
        // Vocalize the question out loud
        speakText(currentQuestion);
        
    } catch(err) {
        console.error(err);
        appendMessage("System Error: Could not generate question.", 'system');
    }
}

async function submitAnswer(userAnswer, typingId) {
    try {
        let evalData = null;
        let nextDiff = currentDifficulty;

        try {
            const res = await fetch(`${API_BASE_URL}/evaluate_answer`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    question: currentQuestion,
                    user_answer: userAnswer,
                    ideal_answer: currentIdealAnswer,
                    current_difficulty: currentDifficulty
                })
            });
            if(res.ok) {
                const data = await res.json();
                evalData = data.evaluation;
                nextDiff = data.next_difficulty;
            }
        } catch (e) {
            // Frontend Simulation of Hybrid NLP logic
            const lengthScore = Math.min(userAnswer.split(' ').length / 20 * 10, 10);
            const includesKeywords = userAnswer.toLowerCase().includes('connection') ? 0.3 : 0;
            const finalScore = Math.min(lengthScore + (includesKeywords * 10), 9.5).toFixed(1);
            
            evalData = {
                score: finalScore,
                semantic_match: (finalScore / 10).toFixed(2),
                tfidf_match: ((finalScore - 1) / 10).toFixed(2),
                feedback: `Question: ${currentQuestion}\n\nUser Answer: ${userAnswer}\n\nEvaluation:\n* Relevance: High\n* Keywords: Partial\n* Grammar: Acceptable\n* Depth: Surface-level\n\nFeedback:\n* Strengths: Demonstrated basic understanding.\n* Weaknesses: Lacks backend processing.\n* Explanation: Evaluated using frontend semantic simulation.\n* Improvements: Start the Python FastAPI backend for full Hybrid NLP experience.\n\nScore: ${finalScore}/10`
            };
            nextDiff = finalScore > 7 ? 'hard' : (finalScore < 4 ? 'easy' : 'medium');
        }

        // Update UI
        updateMessage(typingId, "Evaluation Complete. Review analytics panel for details.");
        
        // Update Chart
        animateScore(evalData.score);
        
        // Update Bars
        const semanticPct = evalData.semantic_match * 100;
        const keywordPct = evalData.tfidf_match * 100;
        
        semanticBar.style.width = `${semanticPct}%`;
        semanticVal.innerText = `${semanticPct.toFixed(0)}%`;
        
        keywordBar.style.width = `${keywordPct}%`;
        keywordVal.innerText = `${keywordPct.toFixed(0)}%`;
        
        // Update Feedback box
        feedbackBox.classList.remove('empty');
        const formattedFeedback = evalData.feedback.replace(/\n/g, '<br>');
        feedbackBox.innerHTML = `<strong>GenAI Feedback:</strong><br><br>${formattedFeedback}
        <br><br><strong><i class="fa-solid fa-lightbulb" style="color: #f59e0b;"></i> Ideal Blueprint:</strong><br>
        <span style="color: #94a3b8;">${currentIdealAnswer}</span>`;

        // Save History
        interviewHistory.push({
            question: currentQuestion,
            userAnswer: userAnswer,
            score: parseFloat(evalData.score),
            difficulty: currentDifficulty
        });

        // Adaptive Difficulty Change
        if(currentDifficulty !== nextDiff) {
            currentDifficulty = nextDiff;
            updateBadge();
            appendMessage(`<i>System adapted difficulty to: ${nextDiff.toUpperCase()}</i>`, 'system');
        }

        // Next question delay
        setTimeout(() => {
            appendMessage('<i class="fa-solid fa-spinner fa-spin"></i> Preparing next question based on your performance...', 'system');
            setTimeout(() => {
                chatbox.lastChild.remove(); // remove spinner msg
                fetchNextQuestion();
            }, 1500);
        }, 2000);
        
    } catch(err) {
        console.error(err);
        updateMessage(typingId, "Evaluation failed due to network error.");
    }
}

function animateScore(score) {
    // Score is 0-10, chart is 0-100 dasharray
    const percentage = (score / 10) * 100;
    setTimeout(() => {
        scorePath.setAttribute('stroke-dasharray', `${percentage}, 100`);
        
        // Color gradient based on score
        if(score >= 8) scorePath.setAttribute('stroke', '#10b981'); // Green
        else if(score >= 5) scorePath.setAttribute('stroke', '#f59e0b'); // Yellow
        else scorePath.setAttribute('stroke', '#ef4444'); // Red
        
        // Counter animation
        let start = 0;
        const end = parseFloat(score);
        const duration = 1000;
        const step = end / (duration / 16);
        
        const counter = setInterval(() => {
            start += step;
            if(start >= end) {
                start = end;
                clearInterval(counter);
            }
            scoreText.innerText = start.toFixed(1);
        }, 16);
    }, 100);
}

function generateReport() {
    // Stop talking if ending early
    if (synth && synth.speaking) {
        synth.cancel();
    }

    // Hide active panels
    interviewPanel.style.display = 'none';
    analyticsPanel.style.display = 'none';
    document.querySelector('.workspace').style.gridTemplateColumns = '1fr';
    
    // Show report
    if (reportPanel) reportPanel.style.display = 'flex';

    if (interviewHistory.length === 0) {
        document.getElementById('roadmapText').innerText = "You ended the interview before answering any questions.";
        return;
    }

    let totalScore = 0;
    interviewHistory.forEach(item => totalScore += item.score);
    const avgScore = (totalScore / interviewHistory.length).toFixed(1);
    
    document.getElementById('finalScoreBadge').innerText = `Final Score: ${avgScore}/10`;
    
    const strongList = document.getElementById('strongAreasList');
    const weakList = document.getElementById('weakAreasList');
    
    strongList.innerHTML = '';
    weakList.innerHTML = '';
    
    if (avgScore >= 7) {
        strongList.innerHTML += `<li>Excellent grasp of <strong>${currentTopic}</strong> concepts.</li>`;
        strongList.innerHTML += `<li>Handled <strong>${currentDifficulty}</strong> level technical questions well.</li>`;
        weakList.innerHTML += `<li>Minor semantic gaps in deeper architectural analogies.</li>`;
        document.getElementById('roadmapText').innerText = `Stellar performance for the ${currentRole} role! Continue studying advanced ${currentTopic} implementation details.`;
    } else if (avgScore >= 4) {
        strongList.innerHTML += `<li>Basic functional understanding of <strong>${currentTopic}</strong>.</li>`;
        weakList.innerHTML += `<li>Lacks confident detail in technical definitions.</li>`;
        weakList.innerHTML += `<li>Struggled slightly with strict terminology limits.</li>`;
        document.getElementById('roadmapText').innerText = `Good effort, but you need to strengthen your core fundamentals in ${currentTopic}. Focus on reading standard documentation and practicing your delivery out loud.`;
    } else {
        strongList.innerHTML += `<li>Attempted fundamental <strong>${currentTopic}</strong> questions.</li>`;
        weakList.innerHTML += `<li>Significant technical gaps in the requested domain.</li>`;
        weakList.innerHTML += `<li>Scores dropped consistently indicating lack of preparation.</li>`;
        document.getElementById('roadmapText').innerText = `Consider revisiting the foundational courses for ${currentTopic}. Before scheduling another interview, rigorously study the core definitions and logic.`;
    }
}
