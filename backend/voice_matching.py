import json
import logging
import numpy as np
import librosa
import soundfile as sf

logger = logging.getLogger("voice_matching")

def extract_voice_embedding(audio_path: str) -> list[float]:
    """
    Load an audio file, extract MFCC features, average them across time,
    and return a normalized 20-dimensional voice embedding vector.
    """
    try:
        # Load audio using librosa
        # We resample to 16000 Hz for standard consistency
        y, sr = librosa.load(audio_path, sr=16000)
        
        if len(y) == 0:
            raise ValueError("Audio file is empty")
            
        # Extract 20 MFCC features
        mfccs = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=20)
        
        # Average across all time frames (columns) to get a 20-dimensional centroid
        embedding = np.mean(mfccs, axis=1)
        
        # Calculate L2 norm and normalize the vector
        norm = np.linalg.norm(embedding)
        if norm == 0:
            return [0.0] * 20
        embedding = embedding / norm
        
        return [float(x) for x in embedding]
    except Exception as e:
        logger.error(f"Error extracting voice embedding from {audio_path}: {e}")
        # Return a zero vector or raise exception
        raise

def compute_similarity(embedding1: list[float], embedding2: list[float]) -> float:
    """
    Compute the cosine similarity between two 20-dimensional normalized embeddings.
    Since embeddings are normalized, this is simply the dot product.
    """
    if not embedding1 or not embedding2 or len(embedding1) != 20 or len(embedding2) != 20:
        return 0.0
    
    vec1 = np.array(embedding1)
    vec2 = np.array(embedding2)
    
    # Cosine similarity (dot product of L2 normalized vectors)
    dot_product = np.dot(vec1, vec2)
    return float(dot_product)
