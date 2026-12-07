FROM python:3.12-slim-bookworm@sha256:44cf1793efa7c7a476bb0f2cff81443f4a072c90c1cb127e2924933daa3e8c64
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYTHONPATH=/app/team
WORKDIR /app
COPY team/requirements.txt /tmp/team-requirements.txt
COPY deployment/requirements.txt /tmp/serving-requirements.txt
RUN pip install --no-cache-dir -r /tmp/team-requirements.txt -r /tmp/serving-requirements.txt \
    && install -d -o 10001 -g 10001 -m 0700 /var/lib/tendkeep \
    && install -o 10001 -g 10001 -m 0600 /dev/null /var/lib/tendkeep/.tendkeep-volume
COPY prep_ocr_assets.py ./
RUN python prep_ocr_assets.py .
COPY index.html app.js camera.js catalog.js reports.js locale.js sectors.js style.css tendkeep-overview*.svg sw.js manifest.webmanifest icon-*.png privacy.html ./
COPY team/server.py team/index.html team/board.js team/board.css ./team/
COPY deployment/prune_worker.py ./deployment/
USER 10001:10001
EXPOSE 8080
CMD ["gunicorn","--preload","--bind","0.0.0.0:8080","--workers","2","--timeout","30","--worker-tmp-dir","/tmp","server:from_env()"]
