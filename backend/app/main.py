from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.api.routes import auth, gmail
from app.core.config import get_settings
from app.db.database import init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    # Initialize database tables on startup
    import threading
    threading.Thread(target=init_db, daemon=True).start()
    yield


app = FastAPI(title="MailOrchestra API", version="0.1.0", lifespan=lifespan)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    print(f"[MIDDLEWARE] {request.method} {request.url.path}")
    if request.method not in ("GET", "HEAD", "OPTIONS") and request.headers.get("origin") != get_settings().app_origin:
        print(f"[MIDDLEWARE] CORS check failed: origin={request.headers.get('origin')}, expected={get_settings().app_origin}")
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