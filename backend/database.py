import os
import json
from datetime import datetime
from sqlalchemy import create_engine, Column, Integer, String, Text, DateTime
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

# Setup absolute DB path relative to workspace root
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_DIR = os.path.join(BASE_DIR, "db")
os.makedirs(DB_DIR, exist_ok=True)
DB_PATH = os.path.join(DB_DIR, "database.db")

DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

class SystemPreferences(Base):
    __tablename__ = "system_preferences"

    id = Column(Integer, primary_key=True, index=True)
    system_name = Column(String, default="Expresar AI Console")
    default_voice = Column(String, default="Emily")
    ai_model = Column(String, default="Deepgram")
    profile_retention = Column(String, default="90 Days")
    sample_retention = Column(String, default="90 Days")

class VoiceProfile(Base):
    __tablename__ = "voice_profiles"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    voice_status = Column(String, default="Empty")
    output_preference = Column(String, default="Text")
    language_preference = Column(String, default="English (US)")
    image_path = Column(String, nullable=True)
    voice_sample_path = Column(String, nullable=True)
    voice_embedding = Column(Text, nullable=True) # Stored as JSON string
    last_updated = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

def init_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # Seed default preferences if they don't exist
        prefs = db.query(SystemPreferences).first()
        if not prefs:
            prefs = SystemPreferences(
                system_name="Expresar AI Console",
                default_voice="Emily",
                ai_model="Deepgram",
                profile_retention="90 Days",
                sample_retention="90 Days"
            )
            db.add(prefs)
            db.commit()
    finally:
        db.close()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
