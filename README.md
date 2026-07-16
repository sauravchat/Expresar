# Expresar - Multilingual Voice Assistant Platform

Expresar is a voice-controlled assistant application with speaker footprint recognition. It allows administrators to register distinct user voice profiles, customize system preferences, configure speech and language models, and interact with a voice-activated customer interface.

The project is built on **React** (frontend) and **FastAPI / SQLAlchemy** (backend).

---

## Project Structure

```text
Expresar/
├── backend/                  # FastAPI Application
│   ├── uploads/              # Uploaded user images, voice samples, and generated TTS
│   ├── .env                  # API keys and local configuration
│   ├── admin_credentials.xml # XML-based admin credentials
│   ├── database.py           # SQLite connection & ORM model definitions
│   ├── main.py               # Main FastAPI routes and backend pipeline
│   ├── voice_matching.py     # MFCC extraction & speaker validation logic
│   └── requirements.txt      # Python dependencies
├── db/                       # SQL schemas & database artifacts
│   └── schema.sql            # Table definitions
├── frontend/                 # Vite + React Client
│   ├── src/                  # React source files
│   │   ├── components/       # Interface panels (Login, Dashboard, Preferences, Chat)
│   │   ├── App.jsx           # Routing & App entry
│   │   └── index.css         # Shared custom styling sheet
│   └── vite.config.js        # Vite configs & local dev API proxy
└── img/                      # Original mock layout assets
```

---

## Getting Started & Replication Guide

To replicate and run this application on a new machine, follow these steps:

### Prerequisites

Make sure you have the following installed on your target machine:
- **Python 3.10+**
- **Node.js 18+** & **npm**

---

### 1. Backend Setup (FastAPI)

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Create a virtual environment:
   - On Windows:
     ```bash
     python -m venv venv
     ```
   - On macOS/Linux:
     ```bash
     python3 -m venv venv
     ```

3. Activate the virtual environment:
   - On Windows (PowerShell):
     ```bash
     .\venv\Scripts\Activate.ps1
     ```
   - On Windows (Command Prompt):
     ```cmd
     .\venv\Scripts\activate.bat
     ```
   - On macOS/Linux:
     ```bash
     source venv/bin/activate
     ```

4. Install the required dependencies:
   ```bash
   pip install -r requirements.txt
   ```

5. Configure your API Keys:
   - Copy `.env.template` and rename it to `.env`:
     ```bash
     cp .env.template .env
     ```
   - Open `.env` and fill in your keys:
     ```env
     OPENAI_API_KEY=your_openai_api_key
     DEEPGRAM_API_KEY=your_deepgram_api_key
     ```
   *(Note: If no API keys are provided, the server will auto-warn on startup and run in **Mock Mode**, using predefined responses for speech transcription, LLM processing, and speech synthesis fallback).*

6. Run the backend server:
   ```bash
   python main.py
   ```
   The backend server will start on `http://127.0.0.1:8000`.

---

### 2. Frontend Setup (React + Vite)

1. Open a new terminal window and navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install Node dependencies:
   ```bash
   npm install
   ```

3. Start the local development server:
   ```bash
   npm run dev
   ```
   The Vite dev server will start on `http://localhost:5173/`.

---

## How to Test the Application

1. **Customer Chat Interface**:
   - Open `http://localhost:5173/` in your browser.
   - Click the microphone button and record/speak a message.
   - Since no voice profiles are registered in a fresh database, the assistant will reply: **"Sorry, voice not recognized."**

2. **Admin Console & Profile Registration**:
   - Go to `http://localhost:5173/admin` or click **Admin Console** in the top-right of the Customer UI.
   - Enter the hardcoded credentials stored in `backend/admin_credentials.xml`:
     - **Username**: `krakatoa`
     - **Password**: `krakatoa`
   - In the **Voice Profile Management Dashboard**, click **Add New Voice Profile**.
   - Input a name (e.g., "John Doe"), upload a profile picture, and record or upload a voice sample (at least 3 seconds, up to 2 minutes).
   - Toggle **Response Preference** to decide if the assistant replies with **Text** or **Voice**.
   - Click **Save Changes**.

3. **Updating System Settings**:
   - In the Admin Console, go to the **System Preferences** tab.
   - Edit the system name, default voice model, profile data retention periods, or speech recognition engines.
   - Click **Save All Preferences**.

4. **Speech-to-Text & Recognition Testing**:
   - Go back to the Customer UI (`http://localhost:5173/`).
   - Click the microphone button, record your voice query, and stop.
   - The backend will extract your MFCC voice footprint and compare it to registered profiles.
   - Once recognized, it will show your profile name, transcribe your question using Deepgram/Whisper, generate an answer using `gpt-4o-mini`, and play back the audio (if your profile is set to **Voice** response).
