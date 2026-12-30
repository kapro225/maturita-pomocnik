import pytest

from app import ai
from app.config import Settings


def make_settings():
    return Settings(
        database_url="sqlite://",
        secret_key="x",
        r2_bucket=None,
        r2_endpoint=None,
        r2_access_key_id=None,
        r2_secret_access_key=None,
        local_pdf_dir="x",
        frontend_dir=None,
        groq_api_key="groq-key",
        openrouter_api_key="or-key",
    )


def quiz_data(question: str = "Co je to syntaxe?", choice_count: int = 14, open_count: int = 6, n: int = 20):
    items = []
    for i in range(choice_count):
        items.append(
            {
                "typ": "choice",
                "text": question if i == 0 else f"Otázka {i}",
                "moznosti": ["A", "B", "C", "D"],
                "spravna": 1,
                "vysvetleni": "Vysvětlení",
            }
        )
    for i in range(open_count):
        items.append(
            {
                "typ": "open",
                "text": f"Otevřená {i}",
                "vzorova_odpoved": "Odpověď",
                "vysvetleni": "Vysvětlení",
            }
        )
    return {"otazky": items}


def test_banned_meta_question_rejected():
    data = quiz_data("Která řídicí struktura není v textu zmíněna?")
    with pytest.raises(ai.AiFormatError):
        ai.normalize_questions(data)


def test_banned_option_rejected():
    data = quiz_data()
    data["otazky"][0]["moznosti"] = ["A", "B", "C", "žádná z možností"]
    with pytest.raises(ai.AiFormatError):
        ai.normalize_questions(data)


def test_valid_quiz_accepted():
    questions = ai.normalize_questions(quiz_data())
    assert len(questions) == 20
    assert sum(q["typ"] == "choice" for q in questions) == 14
    assert sum(q["typ"] == "open" for q in questions) == 6


def test_retries_groq_after_bad_question(monkeypatch):
    calls = []

    def fake_call(url, api_key, model, prompt, *, json_mode, timeout=90.0, reasoning_effort=None):
        calls.append((url, "DŮLEŽITÉ" in prompt))
        if len(calls) == 1:
            raise ai.AiFormatError("o textu")
        return ai.normalize_questions(quiz_data())

    monkeypatch.setattr(ai, "_call_openai_compatible", fake_call)
    questions, model = ai.generate_questions("text", make_settings())
    assert len(questions) == 20
    assert len(calls) == 2
    assert calls[0][0].startswith("https://api.groq.com")
    assert calls[1][1] is True


def test_falls_back_to_openrouter(monkeypatch):
    calls = []

    def fake_call(url, api_key, model, prompt, *, json_mode, timeout=90.0, reasoning_effort=None):
        calls.append(url)
        if "groq.com" in url:
            raise ai.AiError("HTTP 429")
        return ai.normalize_questions(quiz_data())

    monkeypatch.setattr(ai, "_call_openai_compatible", fake_call)
    questions, model = ai.generate_questions("text", make_settings())
    assert len(questions) == 20
    assert calls == [
        "https://api.groq.com/openai/v1/chat/completions",
        "https://openrouter.ai/api/v1/chat/completions",
    ]
