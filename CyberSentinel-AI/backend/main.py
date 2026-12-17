
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from detection.log_parser import parse_log_file
from detection.detector import detect_threats

from ai_agent import investigate_with_memory
from memory import retain_incident


# ==========================================================
# APPLICATION CONFIGURATION
# ==========================================================

app = FastAPI(
    title="CyberSentinel AI",
    description=(
        "Memory-Powered AI SOC Incident Response Agent "
        "with Multi-Source Security Log Analysis"
    ),
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Maximum upload size: 10 MB
MAX_FILE_SIZE = 10 * 1024 * 1024

SUPPORTED_EXTENSIONS = {
    ".csv",
    ".json",
    ".jsonl",
    ".ndjson",
    ".xml",
    ".log",
    ".txt"
}


# ==========================================================
# HOME AND HEALTH ENDPOINTS
# ==========================================================

@app.get("/")
def home():
    return {
        "message": "CyberSentinel AI is running!",
        "status": "active",
        "version": "2.0.0",
        "features": [
            "Multi-source log analysis",
            "Threat detection",
            "Groq AI investigation",
            "Hindsight incident memory",
            "Analyst verification"
        ]
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "application": "CyberSentinel AI"
    }


# ==========================================================
# MULTI-SOURCE LOG UPLOAD AND ANALYSIS
# ==========================================================

@app.post("/api/logs/upload")
async def upload_logs(file: UploadFile = File(...)):

    filename = file.filename or ""

    if not filename:
        raise HTTPException(
            status_code=400,
            detail="Please provide a valid filename"
        )

    extension = "." + filename.lower().rsplit(".", 1)[-1] \
        if "." in filename else ""

    if extension not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=(
                "Unsupported file format. "
                "Supported formats: CSV, JSON, JSONL, "
                "NDJSON, XML, LOG and TXT."
            )
        )

    try:
        # Read the file with a size limit.
        content = await file.read(MAX_FILE_SIZE + 1)

        if not content:
            raise HTTPException(
                status_code=400,
                detail="Uploaded file is empty"
            )

        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="File size exceeds the 10 MB limit"
            )

        # Decode the uploaded file.
        try:
            decoded_content = content.decode("utf-8-sig")

        except UnicodeDecodeError:
            raise HTTPException(
                status_code=400,
                detail="Please upload a UTF-8 encoded log file"
            )

        # Parse and normalize logs.
        records = parse_log_file(
            decoded_content,
            filename
        )

        if not records:
            raise HTTPException(
                status_code=400,
                detail="No valid log records found"
            )

        # Detect threats using the existing detection engine.
        alerts = detect_threats(records)

        # Count records by detected log source.
        source_counts = {}

        for record in records:
            source = record.get(
                "log_source",
                "unknown"
            )

            source_counts[source] = (
                source_counts.get(source, 0) + 1
            )

        return {
            "status": "success",
            "message": "Log analysis completed successfully",
            "filename": filename,
            "log_sources": source_counts,
            "total_logs": len(records),
            "total_alerts": len(alerts),
            "logs": records,
            "alerts": alerts
        }

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="An unexpected error occurred during log analysis"
        )

    finally:
        await file.close()


# ==========================================================
# AI INVESTIGATION REQUEST
# ==========================================================

class InvestigationRequest(BaseModel):

    threat_type: str

    source_ip: str = "Unknown"

    failed_attempts: int = 0

    severity: str = "MEDIUM"

    description: str

    # Additional context for different threat types.
    destination_ip: str | None = None

    time_window_minutes: int | None = None

    first_seen: str | None = None

    last_seen: str | None = None

    log_source: str | None = None

    evidence: str | None = None


# ==========================================================
# ANALYST VERIFICATION REQUEST
# ==========================================================

class AnalystFeedback(BaseModel):

    incident_id: str

    root_cause: str = Field(min_length=5)

    resolution: str = Field(min_length=5)

    analyst_confirmed: bool


# ==========================================================
# GROQ AI INVESTIGATION
# ==========================================================

@app.post("/api/ai/investigate")
def investigate(request: InvestigationRequest):

    try:

        result = investigate_with_memory(
            request.model_dump()
        )

        return {
            "status": "success",
            **result
        }

    except Exception:
        raise HTTPException(
            status_code=502,
            detail="AI investigation service is currently unavailable"
        )


# ==========================================================
# ANALYST-CONFIRMED INCIDENT RETENTION
# ==========================================================

@app.post("/api/incidents/feedback")
def save_feedback(feedback: AnalystFeedback):

    if not feedback.analyst_confirmed:
        raise HTTPException(
            status_code=400,
            detail=(
                "Only analyst-confirmed incidents "
                "can be retained in Hindsight"
            )
        )

    content = (
        f"Incident ID: {feedback.incident_id}. "
        f"Analyst-confirmed root cause: "
        f"{feedback.root_cause}. "
        f"Verified resolution: {feedback.resolution}."
    )

    try:

        retain_incident(content)

        return {
            "status": "success",
            "message": (
                "Confirmed incident saved to Hindsight"
            ),
            "incident_id": feedback.incident_id
        }

    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Hindsight memory storage failed"
        )
