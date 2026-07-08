import json
import time
import uuid
import os
import io
import PIL.Image
from fastapi import FastAPI, File, UploadFile
from pydantic import BaseModel, ValidationError
from typing import List, Optional
import google.genai as genai
from google.genai import types
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables explicitly from .env in the same directory
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

app = FastAPI(
    title="Plastic Waste Detection API (PoC Phase 4.5)",
    description="AI inference service using Gemini Vision as a temporary PoC. Custom YOLO integration is deferred to Phase 5. The API contract remains identical.",
    version="1.0.0"
)

# Configure Gemini
api_key = os.getenv("GEMINI_API_KEY")

if api_key:
    print("Gemini API Key loaded: YES")
    client = genai.Client(api_key=api_key)
else:
    print("Gemini API Key loaded: NO")
    raise ValueError("GEMINI_API_KEY is missing from environment variables. Refusing to start FastAPI.")

# Pydantic Models for API Contract
class MaterialAnalysis(BaseModel):
    polymerType: str
    materialClass: str
    recyclability: str
    estimationConfidence: float
    estimationConfidenceLevel: str
    reasonCode: str
    mappingSource: str

class DetectedObject(BaseModel):
    objectId: str
    boundingBox: List[int]
    objectClass: str
    displayName: str
    detectionConfidence: float
    detectionConfidenceLevel: str
    materialAnalysis: MaterialAnalysis

class PredictionResponse(BaseModel):
    predictionId: str
    predictionStatus: str
    modelVersion: str
    mappingVersion: str
    processingTimeMs: int
    containsPlastic: bool
    plasticObjectsDetected: int
    highestConfidence: float
    objects: List[DetectedObject]

# Gemini Prompt Template
GEMINI_PROMPT = """
You are an expert AI waste classifier analyzing an image to detect plastic waste.
Output ONLY a valid JSON object matching the requested schema exactly.

Schema to follow:
{
  "containsPlastic": boolean,
  "plasticObjectsDetected": integer,
  "highestConfidence": float,
  "objects": [
    {
      "objectId": "generate_a_random_id",
      "boundingBox": [0, 0, 0, 0],
      "objectClass": "string (e.g. plastic_bottle, detergent_container)",
      "displayName": "string",
      "detectionConfidence": float (0.0 to 1.0),
      "detectionConfidenceLevel": "HIGH or MEDIUM or LOW",
      "materialAnalysis": {
          "polymerType": "PET or HDPE or PP or LDPE or PS or PVC or UNKNOWN",
          "materialClass": "Thermoplastic or Thermosetting or Unknown",
          "recyclability": "CURBSIDE or DROP_OFF or SPECIALIZED or UNKNOWN",
          "estimationConfidence": float (0.0 to 1.0),
          "estimationConfidenceLevel": "HIGH or MEDIUM or LOW",
          "reasonCode": "string (e.g. R_PET_BOTTLE)",
          "mappingSource": "Gemini_PoC"
      }
    }
  ]
}

Important Rules:
1. Ensure polymerType is UNKNOWN if you cannot reasonably estimate it.
2. Return boundingBox as exactly 4 integers [x_min, y_min, x_max, y_max]. If you don't know them, return [0, 0, 0, 0].
3. For objects array, if containsPlastic is false, return an empty array [].
"""

def create_error_response(start_time: float, status: str) -> PredictionResponse:
    return PredictionResponse(
        predictionId=str(uuid.uuid4()),
        predictionStatus=status,
        modelVersion="gemini-2.5-flash-poc",
        mappingVersion="v2.1.0-poc",
        processingTimeMs=int((time.time() - start_time) * 1000),
        containsPlastic=False,
        plasticObjectsDetected=0,
        highestConfidence=0.0,
        objects=[]
    )

@app.post("/predict", response_model=PredictionResponse)
async def predict_image(file: UploadFile = File(...)):
    start_time = time.time()
    
    if client is None:
        return create_error_response(start_time, "ERROR_API_KEY_MISSING")

    try:
        # Read image
        file_bytes = await file.read()
        image = PIL.Image.open(io.BytesIO(file_bytes))
        
        # Convert to RGB just in case
        if image.mode != 'RGB':
            image = image.convert('RGB')
            
        # Call Gemini
        response = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=[GEMINI_PROMPT, image],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
            )
        )
        
        raw_text = response.text
        print(f"--- DEVELOPMENT LOG: Raw Gemini Response ---\n{raw_text}\n--------------------------------------------")
        
        # Parse JSON
        parsed_json = json.loads(raw_text)
        print(f"--- DEVELOPMENT LOG: Parsed JSON ---\n{json.dumps(parsed_json, indent=2)}\n------------------------------------")
        
        # Inject standard metadata fields missing from Gemini prompt
        parsed_json["predictionId"] = str(uuid.uuid4())
        parsed_json["predictionStatus"] = "SUCCESS"
        parsed_json["modelVersion"] = "gemini-2.5-flash-poc"
        parsed_json["mappingVersion"] = "v2.1.0-poc"
        parsed_json["processingTimeMs"] = int((time.time() - start_time) * 1000)
        
        # Validate against Pydantic schema
        final_response = PredictionResponse(**parsed_json)
        print(f"--- DEVELOPMENT LOG: Validated Response ---\n{final_response.model_dump_json(indent=2)}\n-------------------------------------------")
        
        return final_response
        
    except json.JSONDecodeError as e:
        print(f"Error parsing Gemini JSON: {e}")
        return create_error_response(start_time, "ERROR_MALFORMED_JSON")
    except ValidationError as e:
        print(f"Pydantic validation error: {e}")
        return create_error_response(start_time, "ERROR_VALIDATION_FAILURE")
    except Exception as e:
        print(f"Unexpected error calling Gemini: {e}")
        return create_error_response(start_time, "ERROR_AI_SERVICE_FAILURE")

@app.get("/health")
async def health_check():
    """Health check endpoint to ensure the service is running."""
    return {"status": "healthy"}
