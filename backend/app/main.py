from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.api.routes import auth, gmail, classify
from app.core.config import get_settings
from app.db.database import init_db


def _warm_up_rag() -> None:
    # The first embedding loads the local ONNX model (~3s); do it now instead of on the first request.
    from app.agents.agent1_email_analysis.classifier import _get_corpus_manager

    try:
        _get_corpus_manager().search("warm up")
    except Exception as e:
        print(f"Warning: RAG warm-up failed: {e}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    # Initialize database tables on startup
    import threading
    threading.Thread(target=init_db, daemon=True).start()
    threading.Thread(target=_warm_up_rag, daemon=True).start()
    yield


app = FastAPI(title="MailOrchestra API", version="0.1.0", lifespan=lifespan)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    print(f"[MIDDLEWARE] {request.method} {request.url.path}")
    print(f"[MIDDLEWARE] Origin header: {request.headers.get('origin')}")
    print(f"[MIDDLEWARE] Expected origin: {get_settings().app_origin}")
    if request.method not in ("GET", "HEAD", "OPTIONS"):
        origin = request.headers.get("origin")
        expected = get_settings().app_origin
        # Allow if origin matches, or if no origin header (for some client types)
        if origin and origin != expected:
            print(f"[MIDDLEWARE] CORS check failed: origin={origin}, expected={expected}")
            return JSONResponse(status_code=403, content={"detail": "Invalid request origin"})
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


@app.get("/api/health")
def health():
    return {"status": "ok"}


app.include_router(auth.router)
app.include_router(gmail.router)
app.include_router(classify.router)