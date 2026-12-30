"""Generování opakovacích kvízů z textu PDF přes Groq (free) se zálohou OpenRouter (free)."""

import json
import logging
import math
import re
import time
from io import BytesIO

import httpx
from pypdf import PdfReader

from app.config import Settings

logger = logging.getLogger(__name__)

POCET_KLIKACICH = 14
POCET_OTEVRENYCH = 6
POCET_CELKEM = POCET_KLIKACICH + POCET_OTEVRENYCH
MAX_TEXT_ZNAKU = 6000
MAX_TOKENU = 3500

SYSTEM_PROMPT = (
    "Jsi zkušený učitel a maturitní komisař. Vytváříš opakovací kvízy v češtině "
    "z maturitních poznámek. Drž se výhradně obsahu, který dostaneš."
)

# Strict structured output pro Groq: hlídá přesně 14 klikacích (4 možnosti) a 6 otevřených otázek.
KVIZ_SCHEMA = {
    "name": "opakovaci_kviz",
    "strict": True,
    "schema": {
        "type": "object",
        "properties": {
            "klikaci": {
                "type": "array",
                # Počty hlídá až normalize_questions (přebytek uřízne, málo pošle na retry).
                # S minItems/maxItems tady Groq občas vracel 400 místo výstupu.
                "items": {
                    "type": "object",
                    "properties": {
                        "text": {"type": "string"},
                        "moznosti": {
                            "type": "array",
                            "minItems": 4,
                            "maxItems": 4,
                            "items": {"type": "string"},
                        },
                        "spravna": {"type": "integer", "enum": [0, 1, 2, 3]},
                        "vysvetleni": {"type": "string"},
                        "zdroj": {"type": "string"},
                    },
                    "required": ["text", "moznosti", "spravna", "vysvetleni", "zdroj"],
                    "additionalProperties": False,
                },
            },
            "otevrene": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "text": {"type": "string"},
                        "vzorova_odpoved": {"type": "string"},
                        "vysvetleni": {"type": "string"},
                        "zdroj": {"type": "string"},
                    },
                    "required": ["text", "vzorova_odpoved", "vysvetleni", "zdroj"],
                    "additionalProperties": False,
                },
            },
        },
        "required": ["klikaci", "otevrene"],
        "additionalProperties": False,
    },
}


def create_prompt(text: str) -> str:
    return f"""Z následujícího textu maturitních poznámek vytvoř opakovací kvíz.

Vrať POUZE JSON objekt v tomto tvaru (bez komentářů a bez markdownu):
{{
  "klikaci": [
    {{"text": "otázka", "moznosti": ["A", "B", "C", "D"], "spravna": 0, "vysvetleni": "krátké vysvětlení", "zdroj": "přesná citace z textu"}}
  ],
  "otevrene": [
    {{"text": "otázka", "vzorova_odpoved": "vzorová odpověď", "vysvetleni": "krátké vysvětlení", "zdroj": "přesná citace z textu"}}
  ]
}}

Požadavky:
- "klikaci" obsahuje PŘESNĚ {POCET_KLIKACICH} otázek (ne 13, ne 15), každá má 4 možnosti a "spravna" je index správné možnosti 0-3.
- "otevrene" obsahuje PŘESNĚ {POCET_OTEVRENYCH} otevřených otázek (ne 5, ne 7). Před vrácením si počet položek v obou polích zkontroluj.
- Otázky pokrývají hlavní myšlenky textu a jsou v češtině.
- "vysvetleni" je stručné, maximálně 2 věty.
- "zdroj" je PŘESNÁ DOSLOVNÁ citace souvislého úryvku z TEXTU (2–15 slov), která podporuje správnou odpověď (u otevřené otázky vzorovou odpověď). Zkopíruj ji znak po znaku, bez uvozovek, bez parafrází a bez „…“. Musí se v TEXTU skutečně vyskytovat.
- Nic nevymýšlej mimo text a nepoužívej obecné znalosti mimo TEXT. Když v TEXTU informace chybí, otázku o ní nevytvářej a vyber si jinou část textu.
- Každá otázka se musí ptát na učivo (pojmy, definice, principy, příklady), ne na samotný text.
  Nikdy se neptej na to, co v textu chybí nebo není zmíněno (např. „Která struktura není v textu zmíněna?“).
  Nepoužívej formulace „v textu“, „podle textu“, „v ukázce“, „uvedený v textu“.
  Otázka musí dávat smysl i bez přiloženého textu.
- V možnostech nepoužívej „všechny uvedené“, „žádná z možností“ ani podobné.

TEXT:
\"\"\"
{text}
\"\"\""""


STRICT_SUFFIX = """

DŮLEŽITÉ: Předchozí pokus nevyhověl. Vytvoř znovu všech 20 otázek, ale:
- každá otázka musí mít "zdroj" = přesnou doslovnou citaci z TEXTU (2–15 slov), která podporuje správnou odpověď; citace musí být v TEXTU opravdu obsažená, bez uvozovek a bez parafrází,
- žádná otázka se nesmí ptát na samotný text ani na to, co v textu není nebo není zmíněno,
- nepoužívej formulace „v textu“, „podle textu“, „uvedený v textu“,
- nepoužívej možnosti „všechny uvedené“ / „žádná z možností“,
- nic nedoplňuj z obecných znalostí; když informace v TEXTU není, otázku o ní nevytvářej.
Otázky musí být použitelné i bez přiloženého textu.
"""

# Otázky a možnosti, které se ptají na text nebo používají negaci místo učiva.
BANNED_PATTERNS = [
    r"\bv textu\b",
    r"\bpodle textu\b",
    r"\bz textu\b",
    r"\bdo textu\b",
    r"\bu textu\b",
    r"\bv uk[áa]zce\b",
    r"\bv odstavci\b",
    r"\btext (ne)?(obsahuje|zmi[ňn]uje|uv[áa]d[íi]|popisuje)",
    r"\b(ne)?(obsahuje|zmi[ňn]uje|uv[áa]d[íi]) text\b",
    r"nen[íi] (v|uveden|zm[íi]n[ěe]n|obsa[žz]en|pops[áa]n)",
    r"\bneobsahuje\b",
    r"\bnevyskytuje\b",
    r"nen[íi] pravda",
    r"nen[íi] spr[áa]vn",
    r"kter[áaý] z n[áa]sleduj[íi]c[íi]ch .* nen[íi]",
    r"co z n[áa]sleduj[íi]c[íi]ho nen[íi]",
    r"\bkrom[ěe]\b",
    r"\bvyjma\b",
    r"v[šs]echny (uveden|tyto|jsou)",
    r"[žz][áa]dn[áa] z (mo[žz]nost[íi]|uveden)",
]
BANNED_RE = re.compile("|".join(BANNED_PATTERNS), re.IGNORECASE)


class AiError(Exception):
    """Chyba generování s českou zprávou pro uživatele."""


class AiFormatError(AiError):
    """AI vrátila obsah, který nemá požadovaný tvar nebo obsahuje zakázané otázky."""

    retry_after: float = 0.0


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
        raise AiFormatError("AI vrátila odpověď, která není platný JSON. Zkus to prosím znovu.")


def _short(value: object, limit: int) -> str:
    return str(value or "").strip()[:limit]


def _check_content(text: str, options: list[str] | None) -> None:
    parts = [text] + (options or [])
    for part in parts:
        if BANNED_RE.search(part):
            raise AiFormatError(
                "AI vytvořila otázku o textu místo o učivu. Zkus to prosím znovu."
            )


WORD_RE = re.compile(r"[0-9a-zá-ž]+")


def _words(text: str) -> list[str]:
    text = text.replace("\u00ad", "").replace("\u00a0", " ").lower()
    return WORD_RE.findall(text)


def _validate_zdroj(value: object, source_words: list[str]) -> str:
    if not isinstance(value, str):
        raise AiFormatError("AI neuvedla zdrojovou citaci z PDF. Zkus to prosím znovu.")
    quote = value.strip().strip('„“”"\'«»').strip().strip(" .…")
    quote_words = _words(quote)
    if len(quote_words) < 2 or max(len(w) for w in quote_words) < 4:
        raise AiFormatError("AI uvedla příliš krátkou zdrojovou citaci. Zkus to prosím znovu.")

    source_set = set(source_words)
    coverage = sum(1 for w in quote_words if w in source_set) / len(quote_words)
    if coverage < 0.9:
        raise AiFormatError("AI uvedla citaci, která v PDF není. Zkus to prosím znovu.")

    # Tabulky se při přepisu mohou míchat (pořadí buněk), proto kontrolujeme
    # slovní pokrytí a aspoň dostatečně dlouhou souvislou frázi z citace.
    source_joined = " " + " ".join(source_words) + " "
    needed = min(len(quote_words), max(2, math.ceil(len(quote_words) * 0.4)))
    found = any(
        " " + " ".join(quote_words[i : i + needed]) + " " in source_joined
        for i in range(len(quote_words) - needed + 1)
    )
    if not found:
        raise AiFormatError("AI uvedla citaci, která v PDF není. Zkus to prosím znovu.")
    return quote[:1000]


def normalize_questions(data: dict, source_text: str) -> list[dict]:
    if not isinstance(data, dict):
        raise AiFormatError("AI vrátila neočekávaný formát. Zkus to prosím znovu.")
    source_words = _words(source_text)

    questions: list[dict] = []

    if "klikaci" in data or "otevrene" in data:
        klikaci = data.get("klikaci")
        otevrene = data.get("otevrene")
        if not isinstance(klikaci, list) or not isinstance(otevrene, list):
            raise AiFormatError("AI vrátila neočekávaný formát. Zkus to prosím znovu.")
        for item in klikaci:
            if not isinstance(item, dict):
                raise AiFormatError("AI vrátila neočekávaný formát. Zkus to prosím znovu.")
            text = _short(item.get("text"), 1000)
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
                raise AiFormatError("AI vygenerovala neplatnou otázku. Zkus to prosím znovu.")
            options_clean = [_short(o, 500) for o in options]
            _check_content(text, options_clean)
            zdroj = _validate_zdroj(item.get("zdroj"), source_words)
            questions.append(
                {
                    "typ": "choice",
                    "text": text,
                    "moznosti": options_clean,
                    "spravna": correct,
                    "vzorova_odpoved": None,
                    "vysvetleni": _short(item.get("vysvetleni"), 2000),
                    "zdroj": zdroj,
                }
            )
        for item in otevrene:
            if not isinstance(item, dict):
                raise AiFormatError("AI vrátila neočekávaný formát. Zkus to prosím znovu.")
            text = _short(item.get("text"), 1000)
            answer = _short(item.get("vzorova_odpoved"), 2000)
            if not text or not answer:
                raise AiFormatError("AI vygenerovala neplatnou otevřenou otázku. Zkus to prosím znovu.")
            _check_content(text, None)
            zdroj = _validate_zdroj(item.get("zdroj"), source_words)
            questions.append(
                {
                    "typ": "open",
                    "text": text,
                    "moznosti": None,
                    "spravna": None,
                    "vzorova_odpoved": answer,
                    "vysvetleni": _short(item.get("vysvetleni"), 2000),
                    "zdroj": zdroj,
                }
            )
    else:
        # starší tvar {"otazky": [...]} – používá se v testech a jako rezerva
        if not isinstance(data.get("otazky"), list):
            raise AiFormatError("AI vrátila neočekávaný formát. Zkus to prosím znovu.")
        for item in data["otazky"]:
            if not isinstance(item, dict):
                raise AiFormatError("AI vrátila neočekávaný formát. Zkus to prosím znovu.")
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
                    raise AiFormatError("AI vygenerovala neplatnou otázku. Zkus to prosím znovu.")
                options_clean = [_short(o, 500) for o in options]
                _check_content(text, options_clean)
                zdroj = _validate_zdroj(item.get("zdroj"), source_words)
                questions.append(
                    {
                        "typ": "choice",
                        "text": text,
                        "moznosti": options_clean,
                        "spravna": correct,
                        "vzorova_odpoved": None,
                        "vysvetleni": _short(item.get("vysvetleni"), 2000),
                        "zdroj": zdroj,
                    }
                )
            elif typ == "open":
                answer = _short(item.get("vzorova_odpoved"), 2000)
                if not text or not answer:
                    raise AiFormatError(
                        "AI vygenerovala neplatnou otevřenou otázku. Zkus to prosím znovu."
                    )
                _check_content(text, None)
                zdroj = _validate_zdroj(item.get("zdroj"), source_words)
                questions.append(
                    {
                        "typ": "open",
                        "text": text,
                        "moznosti": None,
                        "spravna": None,
                        "vzorova_odpoved": answer,
                        "vysvetleni": _short(item.get("vysvetleni"), 2000),
                        "zdroj": zdroj,
                    }
                )
            else:
                raise AiFormatError("AI vygenerovala neznámý typ otázky. Zkus to prosím znovu.")

    choice_qs = [q for q in questions if q["typ"] == "choice"]
    open_qs = [q for q in questions if q["typ"] == "open"]
    if len(choice_qs) < POCET_KLIKACICH or len(open_qs) < POCET_OTEVRENYCH:
        raise AiFormatError(
            f"AI nevrátila požadovaný počet otázek ({POCET_KLIKACICH} klikacích a {POCET_OTEVRENYCH} otevřených). Zkus to prosím znovu."
        )
    # Přebytek (model občas dá 15 místo 14) tiše uřízneme, ať kvíz nemusíme generovat znovu.
    return choice_qs[:POCET_KLIKACICH] + open_qs[:POCET_OTEVRENYCH]


def _parse_duration(value: str | None) -> float:
    """Převede hlavičku Groqu typu '29.565s' nebo '1m2.5s' na sekundy."""
    if not value:
        return 0.0
    total = 0.0
    for number, unit in re.findall(r"(\d+(?:\.\d+)?)(ms|s|m|h)", value):
        factor = {"ms": 0.001, "s": 1.0, "m": 60.0, "h": 3600.0}[unit]
        total += float(number) * factor
    return total


def _call_openai_compatible(
    url: str,
    api_key: str,
    model: str,
    prompt: str,
    *,
    json_mode: bool,
    source_text: str,
    timeout: float = 90.0,
    reasoning_effort: str | None = None,
) -> list[dict]:
    payload: dict = {
        "model": model,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.15,
        "max_tokens": MAX_TOKENU,
    }
    if json_mode:
        # Groq: strict structured output (hlídá tvar i počty otázek)
        payload["response_format"] = {"type": "json_schema", "json_schema": KVIZ_SCHEMA}
    if reasoning_effort:
        payload["reasoning_effort"] = reasoning_effort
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
        if response.status_code == 400:
            try:
                error = response.json().get("error", {})
            except Exception:
                error = {}
            if error.get("code") == "json_validate_failed":
                exc = AiFormatError(
                    "AI vygenerovala neplatný počet nebo tvar otázek. Zkus to prosím znovu."
                )
                exc.retry_after = _parse_duration(
                    response.headers.get("x-ratelimit-reset-tokens")
                )
                raise exc
        raise AiError(f"AI služba vrátila chybu (HTTP {response.status_code}).")
    body = response.json()
    try:
        content = body["choices"][0]["message"]["content"] or ""
    except (KeyError, IndexError, TypeError) as exc:
        raise AiError("AI služba vrátila neočekávanou odpověď.") from exc
    try:
        return normalize_questions(_parse_json(content), source_text)
    except AiFormatError as exc:
        # Po minutovém limitu tokenů (TPM) se musí chvíli počkat, než jde poslat další požadavek.
        exc.retry_after = _parse_duration(response.headers.get("x-ratelimit-reset-tokens"))
        raise


def _attempt(
    url: str,
    api_key: str,
    model: str,
    prompt: str,
    *,
    json_mode: bool,
    source_text: str,
    reasoning_effort: str | None = None,
) -> list[dict]:
    try:
        return _call_openai_compatible(
            url,
            api_key,
            model,
            prompt,
            json_mode=json_mode,
            source_text=source_text,
            reasoning_effort=reasoning_effort,
        )
    except AiFormatError as exc:
        # Krátce počkej, pokud by další volání narazilo na minutový limit tokenů.
        wait = getattr(exc, "retry_after", 0.0)
        if wait > 0:
            time.sleep(min(wait, 65.0) + 1.0)
        # Jednou zkusíme znovu s přísnějším pokynem.
        return _call_openai_compatible(
            url,
            api_key,
            model,
            prompt + STRICT_SUFFIX,
            json_mode=json_mode,
            source_text=source_text,
            reasoning_effort=reasoning_effort,
        )


def generate_questions(text: str, settings: Settings) -> tuple[list[dict], str]:
    """Zkusí Groq, při chybě OpenRouter free. Vrací (otázky, použitý model)."""
    prompt = create_prompt(text)
    errors: list[str] = []

    if settings.groq_api_key:
        try:
            return (
                _attempt(
                    "https://api.groq.com/openai/v1/chat/completions",
                    settings.groq_api_key,
                    settings.groq_model,
                    prompt,
                    json_mode=True,
                    source_text=text,
                    reasoning_effort="low",
                ),
                settings.groq_model,
            )
        except Exception as exc:
            logger.warning("Groq selhal: %s", exc)
            errors.append(f"groq: {exc}")

    if settings.openrouter_api_key:
        try:
            return (
                _attempt(
                    "https://openrouter.ai/api/v1/chat/completions",
                    settings.openrouter_api_key,
                    settings.openrouter_model,
                    prompt,
                    json_mode=False,
                    source_text=text,
                ),
                settings.openrouter_model,
            )
        except Exception as exc:
            logger.warning("OpenRouter selhal: %s", exc)
            errors.append(f"openrouter: {exc}")

    if not errors:
        raise AiError("AI není nastavená. Chybí klíč pro Groq i OpenRouter.")
    raise AiError("Generování kvízu se nepodařilo. Zkus to prosím znovu.")
