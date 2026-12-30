import pytest

from app import ai
from app.config import Settings

SOURCE = (
    "Toto je zdrojovy text pro test. Syntaxe je pravidla zapisu programovaciho jazyka. "
    "Semantika je vyznam konstrukci."
)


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


def quiz_data(
    question: str = "Co je to syntaxe?",
    choice_count: int = 14,
    open_count: int = 6,
    zdroj: str = "Syntaxe je pravidla zapisu programovaciho jazyka",
):
    items = []
    for i in range(choice_count):
        items.append(
            {
                "typ": "choice",
                "text": question if i == 0 else f"Otázka {i}",
                "moznosti": ["A", "B", "C", "D"],
                "spravna": 1,
                "vysvetleni": "Vysvětlení",
                "zdroj": zdroj,
            }
        )
    for i in range(open_count):
        items.append(
            {
                "typ": "open",
                "text": f"Otevřená {i}",
                "vzorova_odpoved": "Odpověď",
                "vysvetleni": "Vysvětlení",
                "zdroj": zdroj,
            }
        )
    return {"otazky": items}


def new_shape_data(zdroj: str = "Syntaxe je pravidla zapisu"):
    return {
        "klikaci": [
            {
                "text": f"Otázka {i}",
                "moznosti": ["A", "B", "C", "D"],
                "spravna": 0,
                "vysvetleni": "Vysvětlení",
                "zdroj": zdroj,
            }
            for i in range(14)
        ],
        "otevrene": [
            {
                "text": f"Otevřená {i}",
                "vzorova_odpoved": "Odpověď",
                "vysvetleni": "Vysvětlení",
                "zdroj": zdroj,
            }
            for i in range(6)
        ],
    }


def test_banned_meta_question_rejected():
    data = quiz_data("Která řídicí struktura není v textu zmíněna?")
    with pytest.raises(ai.AiFormatError):
        ai.normalize_questions(data, SOURCE)


def test_banned_option_rejected():
    data = quiz_data()
    data["otazky"][0]["moznosti"] = ["A", "B", "C", "žádná z možností"]
    with pytest.raises(ai.AiFormatError):
        ai.normalize_questions(data, SOURCE)


def test_valid_quiz_accepted():
    questions = ai.normalize_questions(quiz_data(), SOURCE)
    assert len(questions) == 20
    assert sum(q["typ"] == "choice" for q in questions) == 14
    assert sum(q["typ"] == "open" for q in questions) == 6
    assert questions[0]["zdroj"] == "Syntaxe je pravidla zapisu programovaciho jazyka"


def test_new_shape_with_citation_accepted():
    questions = ai.normalize_questions(new_shape_data(), SOURCE)
    assert len(questions) == 20
    assert all(q["zdroj"] for q in questions)


def test_fabricated_citation_rejected():
    with pytest.raises(ai.AiFormatError):
        ai.normalize_questions(new_shape_data("Toto v PDF vůbec není a je to vymyšlené"), SOURCE)


def test_missing_citation_rejected():
    data = new_shape_data()
    del data["klikaci"][0]["zdroj"]
    with pytest.raises(ai.AiFormatError):
        ai.normalize_questions(data, SOURCE)


def test_retries_groq_after_bad_question(monkeypatch):
    calls = []

    def fake_call(url, api_key, model, prompt, *, json_mode, source_text, timeout=90.0, reasoning_effort=None):
        calls.append((url, "DŮLEŽITÉ" in prompt))
        if len(calls) == 1:
            raise ai.AiFormatError("o textu")
        return ai.normalize_questions(quiz_data(), SOURCE)

    monkeypatch.setattr(ai, "_call_openai_compatible", fake_call)
    questions, model = ai.generate_questions("text", make_settings())
    assert len(questions) == 20
    assert len(calls) == 2
    assert calls[0][0].startswith("https://api.groq.com")
    assert calls[1][1] is True


def test_falls_back_to_openrouter(monkeypatch):
    calls = []

    def fake_call(url, api_key, model, prompt, *, json_mode, source_text, timeout=90.0, reasoning_effort=None):
        calls.append(url)
        if "groq.com" in url:
            raise ai.AiError("HTTP 429")
        return ai.normalize_questions(quiz_data(), SOURCE)

    monkeypatch.setattr(ai, "_call_openai_compatible", fake_call)
    questions, model = ai.generate_questions("text", make_settings())
    assert len(questions) == 20
    assert calls == [
        "https://api.groq.com/openai/v1/chat/completions",
        "https://openrouter.ai/api/v1/chat/completions",
    ]


def test_overshoot_is_trimmed_to_14_and_6():
    data = new_shape_data()
    data["klikaci"].append(dict(data["klikaci"][0]))
    data["klikaci"].append(dict(data["klikaci"][1]))
    data["otevrene"].append(dict(data["otevrene"][0]))
    questions = ai.normalize_questions(data, SOURCE)
    assert len(questions) == 20
    assert sum(q["typ"] == "choice" for q in questions) == 14
    assert sum(q["typ"] == "open" for q in questions) == 6


def test_undershoot_is_rejected():
    data = new_shape_data()
    data["klikaci"].pop()
    with pytest.raises(ai.AiFormatError):
        ai.normalize_questions(data, SOURCE)
