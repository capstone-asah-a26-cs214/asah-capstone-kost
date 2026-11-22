# kost-ml image for Cloud Run, built by Cloud Build (Docker is not installed
# on the developer PC or laptop). design.md, "Dasar deploy"; requirements 20.1,
# 20.2, 20.4, 20.5; [turunan] T59.
#
# - Base image: python:3.12.16-slim-trixie, a tag listed in the official
#   images file (docker-library/official-images, library/python) and on
#   Docker Hub on 22 November 2026.
# - Only requirements.txt is installed. requirements-dev.txt (pytest, httpx)
#   is for the local venv and is left out of the build context.
# - Only app, artifacts, and requirements.txt are copied. No .env file, no key
#   file, and no tests (.dockerignore). Artifacts are read, never downloaded.
# - The process runs as an unprivileged user (uid 10001).
# - sh reads PORT when the container starts, then exec hands PID 1 to
#   uvicorn, so SIGTERM from Cloud Run reaches it. No --reload.
# - Logs go to stdout: app/uvicorn_log.json sends uvicorn's own lines there in
#   the same format as the kost_ml logger, and --no-access-log drops access
#   lines, which carry the client address and port.

FROM python:3.12.16-slim-trixie

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PORT=8080

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt && pip check

RUN groupadd --system --gid 10001 kostml \
    && useradd --system --uid 10001 --gid kostml --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin kostml

COPY app ./app
COPY artifacts ./artifacts

USER 10001:10001
EXPOSE 8080
CMD ["sh", "-c", "exec python -m uvicorn app.main:app --host 0.0.0.0 --port \"$PORT\" --log-config app/uvicorn_log.json --no-access-log"]
