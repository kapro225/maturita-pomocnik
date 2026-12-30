"""Generování opakovacích kvízů z textu PDF přes Groq (free) se zálohou OpenRouter (free)."""

import json
from io import BytesIO

import httpx
from pypdf import PdfReader

from app.config import Settings

POCET_KLIKACICH = 14
POCET_OTEVRENYCH = 6
POCET_CELKEM = POCET_KLIKACICH + POCET_OTEVRENYCH
MAX_TEXT_ZNAKU = 6000
MAX_TOKENU = 3500

SYSTEM_PROMPT = (
    "Jsi zkušený učitel a maturitní komisař. Vytváříš opakovací kvízy v češtině "
    "z maturitních poznámek. Drž se výhradně obsahu, který dostaneš."
)


def create_prompt(text: str) -> str:
    return f"""Z následujícího textu maturitních poznámek vytvoř opakovací kvíz.

Vrať POUZE JSON objekt v tomto tvaru (bez komentářů a bez markdownu):
{{
  "otazky": [
    {{"typ": "choice", "text": "otázka", "moznosti": ["A", "B", "C", "D"], "spravna": 0, "vysvetleni": "krátké vysvětlení"}},
    {{"typ": "open", "text": "otázka", "vzorova_odpoved": "vzorová odpověď", "vysvetleni": "krátké vysvětlení"}}
  ]
}}

Požadavky:
- Přesně {POCET_CELKEM} otázek: {POCET_KLIKACICH} typu "choice" a {POCET_OTEVRENYCH} typu "open".
- U "choice" jsou vždy 4 možnosti, právě jedna správná a "spravna" je její index 0-3.
- Otázky pokrývají hlavní myšlenky textu a jsou v češtině.
- "vysvetleni" je stručné, maximálně 2 věty.
- Nic nevymýšlej mimo text. Když text něco neobsahuje, neptej se na to.

TEXT:
\"\"\"
{text}
\"\"\""""


class AiError(Exception):
    """Chyba generování s českou zprávou pro uživatele."""


def extract_pdf_text(data: bytes) -> str:
    try:
        reader = PdfReader(BytesIO(data))
        pages = [page.extract_text() or "" for page in reader.pages]
    except Exception as exc:  # poškozené PDF
        raise AiError("PDF se nepodařilo přečíst.") from exc

    text = "\n".join(pages)
    lines = [" ".join(line.split()) for line in text.splitlines()]
    text = "\n".join(line for line in lines if line)
    if len(text) < 200:
        raise AiError(
            "Z tohoto PDF se nepodařilo vytáhnout text. Kvíz lze vytvořit jen z textového PDF, ne ze skenu."
        )
    if len(text) > MAX_TEXT_ZNAKU:
        cut = text[:MAX_TEXT_ZNAKU]
        text = cut[: cut.rfind(" ")] if " " in cut else cut
    return text


def _parse_json(content: str) -> dict:
    content = content.strip()
    if content.startswith("```"):
        content = content.strip("`")
        if content.lower().startswith("json"):
            content = content[4:]
        content = content.strip()
    try:
        return json.loads(content)
    except json.JSONDecodeError:
        start, end = content.find("{"), content.rfind("}")
        if start != -1 and end > start:
            try:
                return json.loads(content[start : end + 1])
            except json.JSONDecodeError:
                pass
        raise AiError("AI vrátila odpověď, která není platný JSON. Zkus to prosím znovu.")


def _short(value: object, limit: int) -> str:
    return str(value or "").strip()[:limit]


def normalize_questions(data: dict) -> list[dict]:
    if not isinstance(data, dict) or not isinstance(data.get("otazky"), list):
        raise AiError("AI vrátila neočekávaný formát. Zkus to prosím znovu.")

    questions: list[dict] = []
    for item in data["otazky"]:
        if not isinstance(item, dict):
            raise AiError("AI vrátila neočekávaný formát. Zkus to prosím znovu.")
        typ = item.get("typ")
        text = _short(item.get("text"), 1000)
        if typ == "choice":
            options = item.get("moznosti")
            correct = item.get("spravna")
            if (
                not text
                or not isinstance(options, list)
                or len(options) != 4
                or not all(_short(o, 500) for o in options)
                or not isinstance(correct, int)
                or isinstance(correct, bool)
                or not 0 <= correct <= 3
            ):
                raise AiError("AI vygenerovala neplatnou otázku. Zkus to prosím znovu.")
            questions.append(
                {
                    "typ": "choice",
                    "text": text,
                    "moznosti": [_short(o, 500) for o in options],
                    "spravna": correct,
                    "vzorova_odpoved": None,
                    "vysvetleni": _short(item.get("vysvetleni"), 2000),
                }
            )
        elif typ == "open":
            answer = _short(item.get("vzorova_odpoved"), 2000)
            if not text or not answer:
                raise AiError("AI vygenerovala neplatnou otevřenou otázku. Zkus to prosím znovu.")
            questions.append(
                {
                    "typ": "open",
                    "text": text,
                    "moznosti": None,
                    "spravna": None,
                    "vzorova_odpoved": answer,
                    "vysvetleni": _short(item.get("vysvetleni"), 2000),
                }
            )
        else:
            raise AiError("AI vygenerovala neznámý typ otázky. Zkus to prosím znovu.")

    choice = sum(1 for q in questions if q["typ"] == "choice")
    opened = sum(1 for q in questions if q["typ"] == "open")
    if (choice, opened) != (POCET_KLIKACICH, POCET_OTEVRENYCH):
        raise AiError(
            f"AI nevrátila požadovaný počet otázek ({POCET_KLIKACICH} klikacích a {POCET_OTEVRENYCH} otevřených). Zkus to prosím znovu."
        )
    return questions


def _call_openai_compatible(
    url: str,
    api_key: str,
    model: str,
    prompt: str,
    *,
    json_mode: bool,
    timeout: float = 90.0,
) -> list[dict]:
    payload: dict = {
        "model": model,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.4,
        "max_tokens": MAX_TOKENU,
    }
    if json_mode:
        payload["response_format"] = {"type": "json_object"}
    response = httpx.post(
        url,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "maturita-pomocnik/1.0",
        },
        json=payload,
        timeout=timeout,
    )
    if response.status_code != 200:
        raise AiError(f"AI služba vrátila chybu (HTTP {response.status_code}).")
    body = response.json()
    try:
        content = body["choices"][0]["message"]["content"] or ""
    except (KeyError, IndexError, TypeError) as exc:
        raise AiError("AI služba vrátila neočekávanou odpověď.") from exc
    return normalize_questions(_parse_json(content))


def generate_questions(text: str, settings: Settings) -> tuple[list[dict], str]:
    """Zkusí Groq, při chybě OpenRouter free. Vrací (otázky, použitý model)."""
    prompt = create_prompt(text)
    errors: list[str] = []

    if settings.groq_api_key:
        try:
            questions = _call_openai_compatible(
                "https://api.groq.com/openai/v1/chat/completions",
                settings.groq_api_key,
                settings.groq_model,
                prompt,
                json_mode=True,
                timeout=90.0,
            )
            return questions, settings.groq_model
        except Exception as exc:
            errors.append(f"groq: {exc}")

    if settings.openrouter_api_key:
        try:
            questions = _call_openai_compatible(
                "https://openrouter.ai/api/v1/chat/completions",
                settings.openrouter_api_key,
                settings.openrouter_model,
                prompt,
                json_mode=False,
                timeout=90.0,
            )
            return questions, settings.openrouter_model
        except Exception as exc:
            errors.append(f"openrouter: {exc}")

    if not errors:
        raise AiError("AI není nastavená. Chybí klíč pro Groq i OpenRouter.")
    raise AiError(
        "Generování kvízu se nepodařilo (AI je zřejmě na dnešním limitu). Zkus to prosím později."
    )
