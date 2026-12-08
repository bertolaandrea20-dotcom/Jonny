FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
# config.yaml e state/ vanno montati come volumi; token Telegram via variabili d'ambiente
CMD ["python", "-m", "pac.run", "daemon", "--config", "config.yaml"]
