"""Notifiche Telegram (solo invio). Token e chat id si leggono da variabili d'ambiente, mai dal YAML."""
from __future__ import annotations

import logging
import os

import requests

log = logging.getLogger(__name__)


class Notifier:
    def __init__(self, cfg_tg, session=None):
        self.token = os.environ.get(cfg_tg.token_env, "")
        self.chat_id = os.environ.get(cfg_tg.chat_id_env, "")
        self.enabled = cfg_tg.enabled and bool(self.token and self.chat_id)
        self.s = session or requests
        self.sent: list[str] = []

    def send(self, text: str) -> None:
        self.sent.append(text)
        if not self.enabled:
            print(text)
            return
        try:
            self.s.post(f"https://api.telegram.org/bot{self.token}/sendMessage",
                        json={"chat_id": self.chat_id, "text": text}, timeout=10)
        except requests.RequestException as e:
            log.warning("Invio Telegram fallito: %s", e)
            print(text)
