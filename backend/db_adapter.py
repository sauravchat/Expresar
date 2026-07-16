import os
import json
import logging
from abc import ABC, abstractmethod
from datetime import datetime
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger("expresar_db_adapter")

# Import models from database module
from database import Base, SystemPreferences, VoiceProfile

class BaseDatabaseAdapter(ABC):
    @abstractmethod
    def init_db(self):
        """Initialize database schema and seed default values if empty."""
        pass

    @abstractmethod
    def get_preferences(self):
        """Retrieve system preferences. Return a dictionary or model instance."""
        pass

    @abstractmethod
    def update_preferences(self, system_name: str, default_voice: str, ai_model: str, profile_retention: str, sample_retention: str):
        """Update system preferences."""
        pass

    @abstractmethod
    def get_profiles(self):
        """Retrieve all voice profiles."""
        pass

    @abstractmethod
    def get_profile_by_id(self, profile_id: int):
        """Retrieve a specific voice profile by ID."""
        pass

    @abstractmethod
    def create_profile(self, name: str, output_preference: str, language_preference: str, image_path: str = None, voice_sample_path: str = None, voice_status: str = 'Empty', voice_embedding: str = None):
        """Create a new voice profile."""
        pass

    @abstractmethod
    def update_profile(self, profile_id: int, name: str, output_preference: str, language_preference: str, image_path: str = None, voice_sample_path: str = None, voice_status: str = None, voice_embedding: str = None):
        """Update an existing voice profile."""
        pass

    @abstractmethod
    def delete_profile(self, profile_id: int):
        """Delete a voice profile by ID."""
        pass


class SQLAlchemyAdapter(BaseDatabaseAdapter):
    """Concrete Database Adapter utilizing SQLAlchemy ORM to manage SQLite/MySQL operations."""
    def __init__(self, db_url: str, connect_args: dict = None):
        self.db_url = db_url
        self.connect_args = connect_args or {}
        self.engine = create_engine(self.db_url, connect_args=self.connect_args)
        self.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)

    def init_db(self):
        Base.metadata.create_all(bind=self.engine)
        db = self.SessionLocal()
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

    def get_preferences(self):
        db = self.SessionLocal()
        try:
            prefs = db.query(SystemPreferences).first()
            if not prefs:
                # If seeded on the fly
                prefs = SystemPreferences(
                    system_name="Expresar AI Console",
                    default_voice="Emily",
                    ai_model="Deepgram",
                    profile_retention="90 Days",
                    sample_retention="90 Days"
                )
                db.add(prefs)
                db.commit()
                db.refresh(prefs)
            # Detach object from session so we can read it outside
            db.expunge(prefs)
            return prefs
        finally:
            db.close()

    def update_preferences(self, system_name: str, default_voice: str, ai_model: str, profile_retention: str, sample_retention: str):
        db = self.SessionLocal()
        try:
            prefs = db.query(SystemPreferences).first()
            if not prefs:
                prefs = SystemPreferences()
                db.add(prefs)
            
            prefs.system_name = system_name
            prefs.default_voice = default_voice
            prefs.ai_model = ai_model
            prefs.profile_retention = profile_retention
            prefs.sample_retention = sample_retention
            
            db.commit()
            db.refresh(prefs)
            db.expunge(prefs)
            return prefs
        finally:
            db.close()

    def get_profiles(self):
        db = self.SessionLocal()
        try:
            profiles = db.query(VoiceProfile).all()
            for p in profiles:
                db.expunge(p)
            return profiles
        finally:
            db.close()

    def get_profile_by_id(self, profile_id: int):
        db = self.SessionLocal()
        try:
            profile = db.query(VoiceProfile).filter(VoiceProfile.id == profile_id).first()
            if profile:
                db.expunge(profile)
            return profile
        finally:
            db.close()

    def create_profile(self, name: str, output_preference: str, language_preference: str, image_path: str = None, voice_sample_path: str = None, voice_status: str = 'Empty', voice_embedding: str = None):
        db = self.SessionLocal()
        try:
            profile = VoiceProfile(
                name=name,
                output_preference=output_preference,
                language_preference=language_preference,
                image_path=image_path,
                voice_sample_path=voice_sample_path,
                voice_status=voice_status,
                voice_embedding=voice_embedding
            )
            db.add(profile)
            db.commit()
            db.refresh(profile)
            db.expunge(profile)
            return profile
        finally:
            db.close()

    def update_profile(self, profile_id: int, name: str, output_preference: str, language_preference: str, image_path: str = None, voice_sample_path: str = None, voice_status: str = None, voice_embedding: str = None):
        db = self.SessionLocal()
        try:
            profile = db.query(VoiceProfile).filter(VoiceProfile.id == profile_id).first()
            if not profile:
                return None
            
            profile.name = name
            profile.output_preference = output_preference
            profile.language_preference = language_preference
            
            if image_path is not None:
                profile.image_path = image_path
            if voice_sample_path is not None:
                profile.voice_sample_path = voice_sample_path
            if voice_status is not None:
                profile.voice_status = voice_status
            if voice_embedding is not None:
                profile.voice_embedding = voice_embedding
                
            profile.last_updated = datetime.utcnow()
            
            db.commit()
            db.refresh(profile)
            db.expunge(profile)
            return profile
        finally:
            db.close()

    def delete_profile(self, profile_id: int):
        db = self.SessionLocal()
        try:
            profile = db.query(VoiceProfile).filter(VoiceProfile.id == profile_id).first()
            if not profile:
                return False
            db.delete(profile)
            db.commit()
            return True
        finally:
            db.close()


class SQLiteAdapter(SQLAlchemyAdapter):
    """SQLite Concrete Database Adapter."""
    def __init__(self, db_path: str):
        db_url = f"sqlite:///{db_path}"
        # SQLite needs check_same_thread=False for FastAPI concurrency
        super().__init__(db_url, connect_args={"check_same_thread": False})
        logger.info(f"Initialized SQLite database adapter using path: {db_path}")


class MySQLAdapter(SQLAlchemyAdapter):
    """MySQL Concrete Database Adapter."""
    def __init__(self, host, port, user, password, database):
        import urllib.parse
        # We first connect to MySQL server root/default to make sure DB exists
        self.host = host
        self.port = int(port)
        self.user = user
        self.password = password
        self.database = database
        
        self.create_db_if_not_exists()
        
        # Connect to MySQL using pymysql driver
        password_escaped = urllib.parse.quote_plus(self.password)
        db_url = f"mysql+pymysql://{self.user}:{password_escaped}@{self.host}:{self.port}/{self.database}"
        super().__init__(db_url)
        logger.info(f"Initialized MySQL database adapter at {self.host}:{self.port} for db '{self.database}'")

    def create_db_if_not_exists(self):
        import urllib.parse
        password_escaped = urllib.parse.quote_plus(self.password)
        # Establish connection to MySQL server directly to ensure DB exists
        temp_url = f"mysql+pymysql://{self.user}:{password_escaped}@{self.host}:{self.port}/"
        engine = create_engine(temp_url)
        try:
            with engine.connect() as conn:
                conn.execute(text(f"CREATE DATABASE IF NOT EXISTS {self.database}"))
                conn.commit()
            logger.info(f"Verified MySQL database '{self.database}' exists.")
        except Exception as e:
            logger.error(f"Error creating MySQL database: {e}")
            raise
        finally:
            engine.dispose()



def get_db_adapter() -> BaseDatabaseAdapter:
    """Factory function returning the configured Database Adapter based on environment variables."""
    db_type = os.getenv("DB_TYPE", "sqlite").lower()
    
    if db_type == "mysql":
        host = os.getenv("MYSQL_HOST", "localhost")
        port = os.getenv("MYSQL_PORT", "3306")
        user = os.getenv("MYSQL_USER", "root")
        password = os.getenv("MYSQL_PASSWORD", "")
        database = os.getenv("MYSQL_DATABASE", "expresar")
        try:
            return MySQLAdapter(host, port, user, password, database)
        except Exception as e:
            logger.error(f"Failed to initialize MySQL. Falling back to SQLite. Error: {e}")
            # Fall back to SQLite
            
    # Default to SQLite
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    db_dir = os.path.join(base_dir, "db")
    os.makedirs(db_dir, exist_ok=True)
    db_path = os.path.join(db_dir, "database.db")
    return SQLiteAdapter(db_path)
