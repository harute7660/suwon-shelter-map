FROM python:3.12-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
# Resume interrupted package downloads; the build cache is not part of the final image.
RUN --mount=type=cache,target=/root/.cache/pip \
    python -m pip install --timeout 60 --retries 5 pip==26.3
COPY requirements.txt constraints.txt ./
RUN --mount=type=cache,target=/root/.cache/pip \
    python -m pip install --timeout 60 --retries 5 --resume-retries 5 -r requirements.txt \
    && useradd --create-home app
COPY --chown=app:app . .
USER app
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
