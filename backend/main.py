import os
import shutil
import json
import logging
import time
from datetime import datetime
import xml.etree.ElementTree as ET
from typing import Optional

from fastapi import FastAPI, Depends, HTTPException, status, File, UploadFile, Form, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv

# Load Environment Variables
load_dotenv()

from database import init_db
from db_adapter import get_db_adapter
from voice_matching import extract_voice_embedding, compute_similarity

# Configure Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("expresar_backend")

# Initialize Database Adapter
db_adapter = get_db_adapter()

# Initialize FastAPI App
app = FastAPI(title="Expresar Voice Assistant API")

# Enable CORS for React Frontend (running on port 5173 by default)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Setup directories
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOADS_DIR = os.path.join(BASE_DIR, "uploads")
IMAGES_DIR = os.path.join(UPLOADS_DIR, "images")
VOICES_DIR = os.path.join(UPLOADS_DIR, "voice_samples")
TTS_DIR = os.path.join(UPLOADS_DIR, "tts")
TEMP_DIR = os.path.join(UPLOADS_DIR, "temp")

for d in [IMAGES_DIR, VOICES_DIR, TTS_DIR, TEMP_DIR]:
    os.makedirs(d, exist_ok=True)

# Mount uploads directory as static files
app.mount("/uploads", StaticFiles(directory=UPLOADS_DIR), name="uploads")

# Initialize Database on startup
@app.on_event("startup")
def on_startup():
    db_adapter.init_db()
    logger.info("Database initialized successfully via Adapter.")

# Helper to retrieve admin username from XML file
def get_admin_username_from_xml() -> str:
    xml_path = os.path.join(BASE_DIR, "admin_credentials.xml")
    if not os.path.exists(xml_path):
        logger.warning(f"Admin credentials file not found at {xml_path}. Falling back to default 'krakatoa'.")
        return "krakatoa"
    try:
        tree = ET.parse(xml_path)
        root = tree.getroot()
        username = root.find("username").text
        return username
    except Exception as e:
        logger.error(f"Error parsing admin XML: {e}")
        return "krakatoa"

# Helper to verify credentials from XML file
def verify_admin_xml(username_input: str, password_input: str) -> bool:
    xml_path = os.path.join(BASE_DIR, "admin_credentials.xml")
    if not os.path.exists(xml_path):
        logger.warning(f"Admin credentials file not found at {xml_path}. Falling back to default.")
        return username_input == "krakatoa" and password_input == "krakatoa"
    try:
        tree = ET.parse(xml_path)
        root = tree.getroot()
        username = root.find("username").text
        password = root.find("password").text
        return username_input == username and password_input == password
    except Exception as e:
        logger.error(f"Error parsing XML file: {e}")
        return username_input == "krakatoa" and password_input == "krakatoa"

# --- API ENDPOINTS ---

# 1. AUTHENTICATION
@app.post("/api/auth/login")
def login(username: str = Form(...), password: str = Form(...)):
    if verify_admin_xml(username, password):
        return {"success": True, "token": "mock-jwt-token-krakatoa", "username": username}
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid username or password"
    )

@app.get("/api/auth/admin-info")
def get_admin_info():
    username = get_admin_username_from_xml()
    return {"username": username}

# 2. SYSTEM PREFERENCES
@app.get("/api/preferences")
def get_preferences():
    return db_adapter.get_preferences()

@app.put("/api/preferences")
def update_preferences(
    system_name: str = Form(...),
    default_voice: str = Form(...),
    ai_model: str = Form(...),
    profile_retention: str = Form(...),
    sample_retention: str = Form(...)
):
    return db_adapter.update_preferences(
        system_name=system_name,
        default_voice=default_voice,
        ai_model=ai_model,
        profile_retention=profile_retention,
        sample_retention=sample_retention
    )

@app.get("/api/preferences/timezone")
def get_system_timezone():
    try:
        # Dynamically fetch timezone abbreviation & local name
        local_tz = datetime.now().astimezone().tzname()
        return {"timezone": local_tz}
    except Exception as e:
        logger.error(f"Error fetching timezone: {e}")
        return {"timezone": "UTC"}

# 3. VOICE PROFILES CRUD
@app.get("/api/profiles")
def get_profiles():
    return db_adapter.get_profiles()

@app.post("/api/profiles")
async def create_profile(
    name: str = Form(...),
    output_preference: str = Form("Text"),
    language_preference: str = Form("English (US)"),
    image: Optional[UploadFile] = File(None),
    voice_sample: Optional[UploadFile] = File(None)
):
    # Save the basic voice profile first to generate ID
    profile = db_adapter.create_profile(
        name=name,
        output_preference=output_preference,
        language_preference=language_preference,
        voice_status="Empty"
    )

    image_path = None
    voice_sample_path = None
    voice_status = None
    voice_embedding = None

    # Handle image upload
    if image:
        ext = os.path.splitext(image.filename)[1]
        filename = f"profile_{profile.id}{ext}"
        filepath = os.path.join(IMAGES_DIR, filename)
        with open(filepath, "wb") as buffer:
            shutil.copyfileobj(image.file, buffer)
        image_path = f"/uploads/images/{filename}"

    # Handle voice sample upload
    if voice_sample:
        filename = f"voice_{profile.id}.wav"
        filepath = os.path.join(VOICES_DIR, filename)
        with open(filepath, "wb") as buffer:
            shutil.copyfileobj(voice_sample.file, buffer)
        voice_sample_path = f"/uploads/voice_samples/{filename}"
        voice_status = "Recorded"
        
        # Extract MFCC embedding
        try:
            embedding = extract_voice_embedding(filepath)
            voice_embedding = json.dumps(embedding)
        except Exception as e:
            logger.error(f"Failed to generate embedding for profile {profile.id}: {e}")

    # Update database profile with files and status
    profile = db_adapter.update_profile(
        profile_id=profile.id,
        name=name,
        output_preference=output_preference,
        language_preference=language_preference,
        image_path=image_path,
        voice_sample_path=voice_sample_path,
        voice_status=voice_status,
        voice_embedding=voice_embedding
    )
    return profile

@app.put("/api/profiles/{profile_id}")
async def update_profile(
    profile_id: int,
    name: str = Form(...),
    output_preference: str = Form(...),
    language_preference: str = Form(...),
    image: Optional[UploadFile] = File(None),
    voice_sample: Optional[UploadFile] = File(None)
):
    profile = db_adapter.get_profile_by_id(profile_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    image_path = None
    voice_sample_path = None
    voice_status = None
    voice_embedding = None

    # Handle image update
    if image:
        # Delete old image if it exists
        if profile.image_path:
            old_path = os.path.join(BASE_DIR, profile.image_path.lstrip("/"))
            if os.path.exists(old_path):
                try: os.remove(old_path)
                except Exception: pass
        
        ext = os.path.splitext(image.filename)[1]
        filename = f"profile_{profile.id}{ext}"
        filepath = os.path.join(IMAGES_DIR, filename)
        with open(filepath, "wb") as buffer:
            shutil.copyfileobj(image.file, buffer)
        image_path = f"/uploads/images/{filename}"

    # Handle voice sample update
    if voice_sample:
        # Delete old voice sample if it exists
        if profile.voice_sample_path:
            old_path = os.path.join(BASE_DIR, profile.voice_sample_path.lstrip("/"))
            if os.path.exists(old_path):
                try: os.remove(old_path)
                except Exception: pass
                    
        filename = f"voice_{profile.id}.wav"
        filepath = os.path.join(VOICES_DIR, filename)
        with open(filepath, "wb") as buffer:
            shutil.copyfileobj(voice_sample.file, buffer)
        voice_sample_path = f"/uploads/voice_samples/{filename}"
        voice_status = "Recorded"
        
        # Extract MFCC embedding
        try:
            embedding = extract_voice_embedding(filepath)
            voice_embedding = json.dumps(embedding)
        except Exception as e:
            logger.error(f"Failed to generate embedding for profile {profile.id}: {e}")

    profile = db_adapter.update_profile(
        profile_id=profile_id,
        name=name,
        output_preference=output_preference,
        language_preference=language_preference,
        image_path=image_path,
        voice_sample_path=voice_sample_path,
        voice_status=voice_status,
        voice_embedding=voice_embedding
    )
    return profile

@app.delete("/api/profiles/{profile_id}")
def delete_profile(profile_id: int):
    profile = db_adapter.get_profile_by_id(profile_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    # Delete physical files
    if profile.image_path:
        filepath = os.path.join(BASE_DIR, profile.image_path.lstrip("/"))
        if os.path.exists(filepath):
            try: os.remove(filepath)
            except Exception: pass

    if profile.voice_sample_path:
        filepath = os.path.join(BASE_DIR, profile.voice_sample_path.lstrip("/"))
        if os.path.exists(filepath):
            try: os.remove(filepath)
            except Exception: pass

    db_adapter.delete_profile(profile_id)
    return {"success": True, "message": "Profile deleted successfully"}

# 4. WEBSOCKET FOR REAL-TIME STREAMING TRANSCRIPTION
@app.websocket("/api/ws/transcribe")
async def websocket_transcribe(websocket: WebSocket):
    await websocket.accept()
    logger.info("Client connected to transcription WebSocket")
    
    deepgram_key = os.getenv("DEEPGRAM_API_KEY")
    if not deepgram_key:
        logger.error("No DEEPGRAM_API_KEY found for streaming")
        await websocket.close()
        return

    # Check query params for language preference
    lang_code = websocket.query_params.get("language", "en-US")
    if "Bengali" in lang_code:
        lang_code = "bn"
    else:
        lang_code = "en-US"
        
    # Build streaming URL with required parameters:
    # model=nova-2, smart_format=true, filler_words=false, utterance_end_ms=3000
    dg_url = (
        f"wss://api.deepgram.com/v1/listen?model=nova-2"
        f"&smart_format=true&filler_words=false&utterance_end_ms=3000"
        f"&language={lang_code}&interim_results=true"
    )
    
    headers = {
        "Authorization": f"Token {deepgram_key}"
    }

    try:
        import websockets
        async with websockets.connect(dg_url, extra_headers=headers) as dg_ws:
            async def receive_from_client():
                try:
                    while True:
                        data = await websocket.receive_bytes()
                        await dg_ws.send(data)
                except WebSocketDisconnect:
                    logger.info("WebSocket client disconnected")
                    try:
                        await dg_ws.send(json.dumps({"type": "CloseStream"}))
                    except Exception:
                        pass
                except Exception as e:
                    logger.error(f"Error in receive_from_client: {e}")

            async def send_to_client():
                try:
                    async for message in dg_ws:
                        await websocket.send_text(message)
                except Exception as e:
                    logger.error(f"Error in send_to_client: {e}")

            await asyncio.gather(receive_from_client(), send_to_client())
    except Exception as e:
        logger.error(f"WebSocket transcription session error: {e}")
    finally:
        try:
            await websocket.close()
        except Exception:
            pass

# 5. CUSTOMER CHAT & VOICE ASSISTANT PIPELINE (Batch Recognition)
@app.post("/api/customer/chat")
async def customer_chat(
    voice: UploadFile = File(...)
):
    # Save the incoming customer voice sample to a temp file
    temp_filename = f"customer_temp_{int(time.time())}.wav"
    temp_filepath = os.path.join(TEMP_DIR, temp_filename)
    
    with open(temp_filepath, "wb") as buffer:
        shutil.copyfileobj(voice.file, buffer)

    # 1. SPEAKER IDENTIFICATION (Voice Recognition)
    profiles = [p for p in db_adapter.get_profiles() if p.voice_status == "Recorded"]
    
    if not profiles:
        logger.info("No recorded voice profiles exist.")
        if os.path.exists(temp_filepath): os.remove(temp_filepath)
        return {
            "recognized": False,
            "user_name": None,
            "transcript": None,
            "response": "Sorry, voice not recognized.",
            "audio_url": None,
            "speak": True
        }

    # Extract embedding for incoming audio
    try:
        incoming_embedding = extract_voice_embedding(temp_filepath)
    except Exception as e:
        logger.error(f"Failed to extract embedding from customer speech: {e}")
        if os.path.exists(temp_filepath): os.remove(temp_filepath)
        return {
            "recognized": False,
            "user_name": None,
            "transcript": None,
            "response": "Sorry, voice not recognized.",
            "audio_url": None,
            "speak": True
        }

    best_match_profile = None
    highest_similarity = -1.0
    similarity_threshold = 0.75  # Adjustable threshold

    for profile in profiles:
        if not profile.voice_embedding:
            continue
        try:
            profile_embedding = json.loads(profile.voice_embedding)
            similarity = compute_similarity(incoming_embedding, profile_embedding)
            logger.info(f"Similarity with profile '{profile.name}': {similarity:.4f}")
            if similarity > highest_similarity:
                highest_similarity = similarity
                best_match_profile = profile
        except Exception as e:
            logger.error(f"Error parsing embedding for profile {profile.name}: {e}")

    logger.info(f"Best match: {best_match_profile.name if best_match_profile else 'None'} (similarity: {highest_similarity:.4f})")

    # If the match similarity is below threshold, reject user
    if highest_similarity < similarity_threshold or best_match_profile is None:
        if os.path.exists(temp_filepath): os.remove(temp_filepath)
        return {
            "recognized": False,
            "user_name": None,
            "transcript": None,
            "response": "Sorry, voice not recognized.",
            "audio_url": None,
            "speak": True
        }

    # 2. RUN SPEECH TO TEXT (STT)
    # Read Preferences
    prefs = db_adapter.get_preferences()
    ai_model = prefs.ai_model if prefs else "Deepgram"
    
    # Check for keys in environment
    openai_key = os.getenv("OPENAI_API_KEY")
    deepgram_key = os.getenv("DEEPGRAM_API_KEY")
    
    transcript = ""
    low_confidence_clarification = False
    
    # Determine model to use
    if ai_model == "Deepgram" and deepgram_key:
        logger.info("Using Deepgram for STT")
        # Map profile language preference to Deepgram language code
        lang_code = "en-US"
        if "Bengali" in best_match_profile.language_preference:
            lang_code = "bn"
            
        try:
            import httpx
            with open(temp_filepath, "rb") as audio_file:
                audio_data = audio_file.read()
            
            headers = {
                "Authorization": f"Token {deepgram_key}",
                "Content-Type": "audio/wav"
            }
            # Append smart_format=true, filler_words=false, utterance_end_ms=3000
            url = f"https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true&filler_words=false&utterance_end_ms=3000&language={lang_code}"
            
            # Call Deepgram
            response = httpx.post(url, headers=headers, content=audio_data, timeout=30.0)
            if response.status_code == 200:
                res_data = response.json()
                alt_data = res_data.get("results", {}).get("channels", [{}])[0].get("alternatives", [{}])[0]
                transcript = alt_data.get("transcript", "")
                confidence = alt_data.get("confidence", 1.0)
                logger.info(f"Deepgram STT transcript: {transcript} (confidence: {confidence:.4f})")
                
                # Check confidence threshold: 80% (0.80)
                if confidence < 0.80:
                    logger.warning(f"Confidence score {confidence:.4f} is less than 0.80. Requesting clarification.")
                    low_confidence_clarification = True
            else:
                logger.error(f"Deepgram STT failed with status {response.status_code}: {response.text}")
                transcript = "[Voice Recognized, but speech-to-text failed]"
        except Exception as e:
            logger.error(f"Error calling Deepgram STT: {e}")
            transcript = "[Voice Recognized, but speech-to-text error]"
            
    elif ai_model == "Whisper" and openai_key:
        logger.info("Using Whisper for STT")
        try:
            from openai import OpenAI
            client = OpenAI(api_key=openai_key)
            with open(temp_filepath, "rb") as audio_file:
                response = client.audio.transcriptions.create(
                    model="whisper-1",
                    file=audio_file
                )
            transcript = response.text
            logger.info(f"Whisper STT transcript: {transcript}")
        except Exception as e:
            logger.error(f"Error calling Whisper STT: {e}")
            transcript = "[Voice Recognized, but speech-to-text error]"
    else:
        logger.warning("No API Keys configured. Running in Mock Mode for STT.")
        transcript = "hello computer how are you today" # Default mock input

    # Clean up temp file
    if os.path.exists(temp_filepath):
        try: os.remove(temp_filepath)
        except Exception: pass

    # 3. CALL LLM (gpt-4o-mini) OR GENERATE CLARIFICATION
    llm_response = ""
    if low_confidence_clarification:
        if "Bengali" in best_match_profile.language_preference:
            llm_response = "দুঃখিত, আমি ঠিক বুঝতে পারিনি। আপনি কি আবার বলবেন?"
        else:
            llm_response = "Sorry, I didn't quite catch that. Could you please repeat?"
    else:
        if openai_key:
            logger.info("Using gpt-4o-mini for LLM chat completion")
            try:
                from openai import OpenAI
                client = OpenAI(api_key=openai_key)
                
                # System message to customize personality
                system_prompt = (
                    f"You are a helpful, extremely polite, and concise voice assistant named Expresar. "
                    f"The person speaking is {best_match_profile.name}. "
                    f"Respond to their query in the language they spoke (either English or Bengali). "
                    f"Keep your response short (1-2 sentences maximum) and suitable for a voice response."
                )
                
                response = client.chat.completions.create(
                    model="gpt-4o-mini",
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": transcript}
                    ],
                    max_tokens=150,
                    temperature=0.7
                )
                llm_response = response.choices[0].message.content
                logger.info(f"LLM response: {llm_response}")
            except Exception as e:
                logger.error(f"Error calling OpenAI LLM: {e}")
                llm_response = f"Hello {best_match_profile.name}, I encountered an issue communicating with my AI brain."
        else:
            logger.warning("No OpenAI key. Running in Mock Mode for LLM.")
            if "Bengali" in best_match_profile.language_preference:
                llm_response = f"হ্যালো {best_match_profile.name}, আমি একটি মক উত্তর দিচ্ছি কারণ এপিআই কী নেই।"
            else:
                llm_response = f"Hello {best_match_profile.name}! This is a mock response because the OpenAI API Key is missing. How can I help you?"

    # 4. TEXT TO SPEECH (TTS) - if output preference is "Voice"
    audio_url = None
    speak = False
    
    if best_match_profile.output_preference == "Voice":
        speak = True
        if deepgram_key:
            logger.info("Synthesizing voice response using Deepgram TTS")
            # Select Aura voice
            voice_pref = prefs.default_voice if prefs else "Emily"
            voice_model = "aura-asteria-en"
            
            if voice_pref == "Steve":
                voice_model = "aura-orion-en"
            elif voice_pref == "Puja":
                voice_model = "aura-asteria-en"
            elif voice_pref == "Rony":
                voice_model = "aura-orion-en"

            try:
                import httpx
                tts_filename = f"tts_{int(time.time())}.mp3"
                tts_filepath = os.path.join(TTS_DIR, tts_filename)
                
                headers = {
                    "Authorization": f"Token {deepgram_key}",
                    "Content-Type": "application/json"
                }
                
                # Deepgram Aura TTS endpoint
                url = f"https://api.deepgram.com/v1/speak?model={voice_model}"
                
                response = httpx.post(url, headers=headers, json={"text": llm_response}, timeout=30.0)
                if response.status_code == 200:
                    with open(tts_filepath, "wb") as f:
                        f.write(response.content)
                    audio_url = f"/uploads/tts/{tts_filename}"
                    logger.info(f"TTS Audio file generated: {audio_url}")
                else:
                    logger.error(f"Deepgram TTS failed with status {response.status_code}: {response.text}")
            except Exception as e:
                logger.error(f"Error during Deepgram TTS: {e}")
        else:
            logger.warning("No Deepgram key. TTS will fallback to browser SpeechSynthesis.")

    return {
        "recognized": True,
        "user_id": best_match_profile.id,
        "user_name": best_match_profile.name,
        "user_image": best_match_profile.image_path,
        "transcript": transcript if not low_confidence_clarification else "[Unclear speech]",
        "response": llm_response,
        "audio_url": audio_url,
        "speak": speak,
        "language_preference": best_match_profile.language_preference
    }

if __name__ == "__main__":
    import uvicorn
    import asyncio
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
