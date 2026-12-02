"""Static checks of kost-ml across the two services (task 55; requirements
1.9, 1.11, 14.11, 15.11, 19.7). kost-web's side is in
web/tests/cross-service.test.ts.

Each check reads the real source through its syntax tree (ast), asserts
that what it reads is not empty and holds files known to be there, and is
tried against made-up examples. Names a check looks for are built from
pieces, so this file does not match its own scan. Each check also has a
negative trial in docs/testing/project-foundation.md, task 55: a violation
planted in a copy of a real source file makes it fail.
"""

from __future__ import annotations

import ast
from dataclasses import dataclass, field
from decimal import Decimal, ROUND_HALF_UP
import os
import re
import subprocess
from pathlib import Path

import pytest

from app.application import create_app
from tests.support.fakes import TEST_SETTINGS, FakeGemini
from tests.support.routes import all_route_paths
from tests.support.server import ML_ROOT

REPO_ROOT = ML_ROOT.parent
SOURCE_DIRS = ["app", "pipelines"]
SKIPPED_DIRS = {".venv", "__pycache__", ".pytest_cache"}


def source_files() -> list[Path]:
    found: list[Path] = []
    for directory in SOURCE_DIRS:
        found.extend(sorted((ML_ROOT / directory).rglob("*.py")))
    return [path for path in found if not SKIPPED_DIRS & set(path.parts)]


def relative(path: Path) -> str:
    return path.relative_to(ML_ROOT).as_posix()


def tree_of(source: str) -> ast.Module:
    return ast.parse(source)


def imported_modules(tree: ast.AST) -> list[str]:
    modules: list[str] = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            modules.extend(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom) and node.module and node.level == 0:
            modules.append(node.module)
            modules.extend(f"{node.module}.{alias.name}" for alias in node.names)
    return modules


def docstring_nodes(tree: ast.AST) -> set[int]:
    found: set[int] = set()
    for node in ast.walk(tree):
        if isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
            body = node.body
            if body and isinstance(body[0], ast.Expr) and isinstance(body[0].value, ast.Constant):
                found.add(id(body[0].value))
    return found


def string_constants(tree: ast.AST) -> list[str]:
    """Every string in the code, docstrings left out."""
    skip = docstring_nodes(tree)
    return [
        node.value
        for node in ast.walk(tree)
        if isinstance(node, ast.Constant) and isinstance(node.value, str) and id(node) not in skip
    ]


def matches_module(module: str, forbidden: list[str]) -> bool:
    return any(module == name or module.startswith(f"{name}.") for name in forbidden)


def test_reads_the_known_source_files() -> None:
    files = [relative(path) for path in source_files()]
    assert len(files) > 10
    for known in ["app/main.py", "app/application.py", "app/routers/health.py", "app/config.py"]:
        assert known in files
    assert not any(".venv" in name for name in files)


# 1.9: ml does not import from web.

def points_at_web(text: str) -> bool:
    return text == "web" or text.startswith(("web/", "web\\")) or re.search(r"(^|[/\\])\.\.[/\\]web([/\\]|$)", text) is not None


def test_recognises_references_to_web() -> None:
    assert points_at_web("web")
    assert points_at_web("web/package.json")
    assert points_at_web("../web/lib")
    assert not points_at_web("Versi layanan, sama dengan versi kost-web.")
    tree = tree_of('"""Same as web/package.json."""\nimport web.lib\nPATH = Path("..") / "web"\n')
    assert "web.lib" in imported_modules(tree)
    assert sorted(string_constants(tree)) == ["..", "web"]


def test_ml_does_not_import_or_read_web() -> None:
    found = []
    for path in source_files():
        tree = tree_of(path.read_text(encoding="utf-8"))
        if any(matches_module(module, ["web"]) for module in imported_modules(tree)):
            found.append(f"{relative(path)}: import")
        if any(points_at_web(text) for text in string_constants(tree)):
            found.append(f"{relative(path)}: path")
    assert found == []


# 1.11: ml has no code that reads or writes Firestore or Cloud Storage.

STORAGE_MODULES = [
    "google.cloud." + "firestore",
    "google.cloud." + "storage",
    "firebase" + "_admin",
    "gcs" + "fs",
]
STORAGE_HOSTS = re.compile("|".join(re.escape(host) for host in ["firestore" + ".googleapis.com", "storage" + ".googleapis.com"]), re.I)
STORAGE_PACKAGES = {"google-cloud-" + "firestore", "google-cloud-" + "storage", "firebase" + "-admin", "gcs" + "fs"}


def requirement_names(path: Path) -> set[str]:
    names = set()
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.split("#", 1)[0].strip()
        if line and not line.startswith("-"):
            names.add(re.split(r"[=<>!~;\[ ]", line, maxsplit=1)[0].lower().replace("_", "-"))
    return names


def test_recognises_storage_code() -> None:
    tree = tree_of(f"from {STORAGE_MODULES[0].rsplit('.', 1)[0]} import {STORAGE_MODULES[0].rsplit('.', 1)[1]}\n")
    assert any(matches_module(module, STORAGE_MODULES) for module in imported_modules(tree))
    assert STORAGE_HOSTS.search("https://" + "firestore" + ".googleapis.com/v1")
    assert not any(matches_module(module, STORAGE_MODULES) for module in ["google.cloud", "fastapi"])


def test_ml_has_no_firestore_or_storage_code() -> None:
    found = []
    for path in source_files():
        tree = tree_of(path.read_text(encoding="utf-8"))
        if any(matches_module(module, STORAGE_MODULES) for module in imported_modules(tree)):
            found.append(f"{relative(path)}: import")
        if any(STORAGE_HOSTS.search(text) for text in string_constants(tree)):
            found.append(f"{relative(path)}: host")
    assert found == []


def test_ml_requirements_have_no_firestore_or_storage_package() -> None:
    names = requirement_names(ML_ROOT / "requirements.txt")
    assert {"fastapi", "uvicorn", "pydantic"} <= names
    assert names & STORAGE_PACKAGES == set()


# 14.11: kost-ml checks no shared token and no service token header.

TOKEN_WORDS = re.compile("|".join(["author" + "ization", "bear" + "er", "x-api" + "-key", "tok" + "en"]), re.I)
SECRET_NAMES = re.compile("|".join(["TOK" + "EN", "SEC" + "RET", "API" + "_KEY", "PASS" + "WORD"]))


# The one request header kost-ml reads: the media type of the body, which
# decides between 400 and 422 (app/errors.py, T57).
ALLOWED_HEADER_READS = {"content-type"}


def header_reads(tree: ast.AST) -> list[str]:
    """Request headers the code reads, other than the allowed ones.

    A read is x.headers.get("name") or x.headers["name"]; any other use of
    .headers, or a name that is not a literal, counts as a read of an unknown
    header. Setting a response header (x.headers["name"] = ...) is not a read.
    """
    parents = {id(child): node for node in ast.walk(tree) for child in ast.iter_child_nodes(node)}
    found = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Attribute) and node.attr == "headers":
            parent = parents.get(id(node))
            name: object = None
            if isinstance(parent, ast.Attribute) and parent.attr == "get":
                call = parents.get(id(parent))
                if isinstance(call, ast.Call) and call.func is parent and call.args and isinstance(call.args[0], ast.Constant):
                    name = call.args[0].value
            elif isinstance(parent, ast.Subscript) and parent.value is node:
                if isinstance(parent.ctx, ast.Store):
                    continue
                if isinstance(parent.slice, ast.Constant):
                    name = parent.slice.value
            if not (isinstance(name, str) and name.lower() in ALLOWED_HEADER_READS):
                found.append(f"headers[{name if isinstance(name, str) else '?'}]")
        if isinstance(node, ast.Call):
            name = node.func.attr if isinstance(node.func, ast.Attribute) else getattr(node.func, "id", "")
            if name in {"Header", "APIKeyHeader", "HTTPBearer", "OAuth2PasswordBearer"}:
                found.append(name)
    for module in imported_modules(tree):
        if matches_module(module, ["fastapi.security"]):
            found.append(module)
    return found


def test_recognises_token_checks() -> None:
    tree = tree_of('def f(request):\n    return request.headers.get("X-Service-' + 'Token") == "x"\n')
    assert header_reads(tree) == ["headers[X-Service-" + "Token]"]
    assert any(TOKEN_WORDS.search(text) for text in string_constants(tree))
    assert header_reads(tree_of('def f(r):\n    return r.headers["author' + 'ization"]\n')) == ["headers[author" + "ization]"]
    assert header_reads(tree_of("def f(r):\n    return dict(r.headers)\n")) == ["headers[?]"]
    tree = tree_of("from fastapi import Header\ndef f(x: str = Header()):\n    return x\n")
    assert header_reads(tree) == ["Header"]
    assert header_reads(tree_of('def f(r):\n    return r.headers.get("content-type", "")\n')) == []
    assert header_reads(tree_of('def f(response):\n    response.headers["Cache-Control"] = "no-store"\n')) == []


def test_ml_reads_no_header_and_names_no_token() -> None:
    found = []
    for path in source_files():
        tree = tree_of(path.read_text(encoding="utf-8"))
        found.extend(f"{relative(path)}: {item}" for item in header_reads(tree))
        found.extend(f"{relative(path)}: token word" for text in string_constants(tree) if TOKEN_WORDS.search(text))
    assert found == []


def env_names() -> list[str]:
    names = re.findall(r"^([A-Z][A-Z0-9_]*)=", (ML_ROOT / ".env.example").read_text(encoding="utf-8"), re.M)
    config = tree_of((ML_ROOT / "app" / "config.py").read_text(encoding="utf-8"))
    names += [text for text in string_constants(config) if re.fullmatch(r"[A-Z][A-Z0-9_]+", text)]
    return names


def test_kost_ml_configuration_has_no_secret_name() -> None:
    names = env_names()
    assert "GEMINI_MODEL" in names
    assert "GEMINI_TIMEOUT_SECONDS" in names
    assert [name for name in names if SECRET_NAMES.search(name)] == []


# 15.11: no endpoint sends a WhatsApp message.

MESSAGING_HOSTS = re.compile(
    "|".join(re.escape(host) for host in ["graph" + ".facebook.com", "graph" + ".whatsapp.com", "api" + ".whatsapp.com", "whatsapp" + ".net"]),
    re.I,
)


def test_ml_names_no_messaging_host() -> None:
    assert MESSAGING_HOSTS.search("https://" + "graph" + ".facebook.com/v20.0/1/messages")
    found = [
        relative(path)
        for path in source_files()
        if any(MESSAGING_HOSTS.search(text) for text in string_constants(tree_of(path.read_text(encoding="utf-8"))))
    ]
    assert found == []


def test_ml_registers_no_whatsapp_route() -> None:
    # The routes of the app itself, not of a file (lesson of trial (ck)).
    paths = all_route_paths(create_app(TEST_SETTINGS, FakeGemini()))
    assert "/health" in paths
    pattern = re.compile(r"whats" + r"app|(^|/)wa(/|$)", re.I)
    assert [path for path in paths if pattern.search(path)] == []


# 19.7: data and ml hold no data from the listing site the team does not use.

EXCLUDED_SOURCE = ("mami" + "kost").encode("ascii")


def scanned_files() -> list[Path]:
    found = []
    for top in [REPO_ROOT / "data", ML_ROOT]:
        for path in top.rglob("*"):
            if path.is_file() and not SKIPPED_DIRS & set(path.relative_to(REPO_ROOT).parts):
                found.append(path)
    return sorted(found)


def test_scans_the_known_data_files() -> None:
    names = [path.relative_to(REPO_ROOT).as_posix() for path in scanned_files()]
    assert "data/simulated/sample-room.json" in names
    assert "data/data-dictionary.md" in names
    assert "ml/app/main.py" in names
    assert not any("/.venv/" in name for name in names)


def test_data_and_ml_hold_nothing_from_the_excluded_source() -> None:
    found = [
        path.relative_to(REPO_ROOT).as_posix()
        for path in scanned_files()
        if EXCLUDED_SOURCE in path.name.lower().encode("utf-8") or EXCLUDED_SOURCE in path.read_bytes().lower()
    ]
    assert found == []


# Price-prediction governance guard (owner decision, 2 December 2026):
# External Mamikos Surabaya CSV dataset must stay outside the repo and never be tracked by git.

MAMIKOS_CSV_PATTERNS = (
    re.compile(r"(^|/)data/external/.+\.csv$", re.I),
    re.compile(r"(^|/)kos_surabaya[^/]*\.csv$", re.I),
    re.compile(r"(^|/)surabaya_kos[^/]*\.csv$", re.I),
    re.compile(r"mami" + r"kos[^/]*\.csv$", re.I),
    re.compile(r"(^|/)[^/]*mami" + r"kos[^/]*/.+\.csv$", re.I),
)


def is_forbidden_tracked_price_csv(rel_path: str) -> bool:
    normalized = rel_path.replace("\\", "/")
    return any(pattern.search(normalized) for pattern in MAMIKOS_CSV_PATTERNS)


def test_recognises_forbidden_price_csv_paths() -> None:
    assert is_forbidden_tracked_price_csv("data/external/kos_surabaya_clean.csv")
    assert is_forbidden_tracked_price_csv("data/external/raw/prices.csv")
    assert is_forbidden_tracked_price_csv("kos_surabaya_clean.csv")
    assert is_forbidden_tracked_price_csv("ml/surabaya_kos_2026.csv")
    assert is_forbidden_tracked_price_csv("data/mamikos/sample.csv")
    assert not is_forbidden_tracked_price_csv("data/simulated/chatbot-questions/questions.csv")
    assert not is_forbidden_tracked_price_csv("data/data-dictionary.md")


def test_no_mamikos_csv_data_is_tracked_by_git() -> None:
    result = subprocess.run(
        ["git", "ls-files"],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    tracked = [line.strip() for line in result.stdout.splitlines() if line.strip()]
    assert "CLAUDE.md" in tracked
    assert "data/data-dictionary.md" in tracked
    offending = [path for path in tracked if is_forbidden_tracked_price_csv(path)]
    assert offending == [], f"Berkas data harga Mamikos tidak boleh ter-track git: {offending}"


def test_gitignore_blocks_mamikos_csv_patterns(tmp_path: Path) -> None:
    sample_paths = [
        "data/external/sample.csv",
        "data/external/mamikos/kos_surabaya_clean.csv",
        "kos_surabaya_clean.csv",
        "surabaya_kos_2026.csv",
        "ml/kos_surabaya_test.csv",
    ]
    empty = tmp_path / "empty-excludes"
    empty.write_text("", encoding="utf-8")
    env = {**os.environ, "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": str(empty)}
    result = subprocess.run(
        [
            "git",
            "-c",
            f"core.excludesFile={empty}",
            "check-ignore",
            "--no-index",
            "--verbose",
            "--non-matching",
            "--stdin",
            "-z",
        ],
        cwd=REPO_ROOT,
        input="\0".join(sample_paths) + "\0",
        capture_output=True,
        text=True,
        encoding="utf-8",
        env=env,
    )
    assert result.returncode in (0, 1), result.stderr
    fields = result.stdout.split("\0")[:-1]
    assert len(fields) == 4 * len(sample_paths)
    not_ignored = [
        fields[idx + 3]
        for idx in range(0, len(fields), 4)
        if not fields[idx + 2] or fields[idx + 2].startswith("!")
    ]
    assert not_ignored == [], f"Pola .gitignore tidak memblokir: {not_ignored}"


# Kost coordinate privacy guard:
# When the local scratchpad deploy env exists, no git-tracked file may contain
# the pair (KOST_MAP_LAT, KOST_MAP_LNG) from that file up to 3 decimal places.

LOCAL_KOST_ENV_PATH = Path(r"F:\kost-scratch\gcp-deploy\web-env-stage-b.yaml")
DECIMAL_3DP_TOKEN = re.compile(r"(?<![A-Za-z0-9_])(-?\d+\.\d{3,})")


def _coordinate_forms_3dp(num_str: str) -> set[str]:
    sign = "-" if num_str.startswith("-") else ""
    whole, frac = num_str.lstrip("-").split(".", 1)
    truncated = f"{sign}{whole}.{frac[:3].ljust(3, '0')}"
    rounded = str(Decimal(num_str).quantize(Decimal("0.001"), rounding=ROUND_HALF_UP))
    return {truncated, rounded}


def _read_kost_coord_forms_from_env(env_path: Path) -> tuple[set[str], set[str]] | None:
    raw = env_path.read_text(encoding="utf-8")
    m_lat = re.search(r'^KOST_MAP_LAT\s*:\s*["\']?(-?\d+\.\d+)', raw, re.M)
    m_lng = re.search(r'^KOST_MAP_LNG\s*:\s*["\']?(-?\d+\.\d+)', raw, re.M)
    if not m_lat or not m_lng:
        return None
    return _coordinate_forms_3dp(m_lat.group(1)), _coordinate_forms_3dp(m_lng.group(1))


def find_kost_coordinate_pair_in_text(
    rel_path: str,
    text: str,
    lat_forms: set[str],
    lng_forms: set[str],
) -> str | None:
    lat_lines: list[int] = []
    lng_lines: list[int] = []
    for lineno, line in enumerate(text.splitlines(), start=1):
        for match in DECIMAL_3DP_TOKEN.finditer(line):
            forms = _coordinate_forms_3dp(match.group(1))
            if forms & lat_forms:
                lat_lines.append(lineno)
            if forms & lng_forms:
                lng_lines.append(lineno)
    if lat_lines and lng_lines:
        lines = sorted(set(lat_lines + lng_lines))
        return f"{rel_path}: baris {lines}"
    return None


def test_recognises_kost_coordinate_pair_to_three_decimals() -> None:
    lat_forms = _coordinate_forms_3dp("-6.1238")
    lng_forms = _coordinate_forms_3dp("106.9872")

    hit = find_kost_coordinate_pair_in_text(
        "contoh.py",
        "lat = -6.12391\nother = 1\nlng = 106.98744\n",
        lat_forms,
        lng_forms,
    )
    assert hit == "contoh.py: baris [1, 3]"
    assert "-6.123" not in hit and "106.987" not in hit

    hit_rounded = find_kost_coordinate_pair_in_text(
        "contoh_bulat.py",
        "coords = (-6.124, 106.987)\n",
        lat_forms,
        lng_forms,
    )
    assert hit_rounded == "contoh_bulat.py: baris [1]"

    assert (
        find_kost_coordinate_pair_in_text("satu_sisi.py", "lat = -6.1238\nlng = 106.9999\n", lat_forms, lng_forms)
        is None
    )
    assert (
        find_kost_coordinate_pair_in_text("berbeda.py", "lat = -6.1288\nlng = 106.9812\n", lat_forms, lng_forms)
        is None
    )


def test_no_tracked_file_contains_kost_coordinates_to_three_decimals() -> None:
    if not LOCAL_KOST_ENV_PATH.is_file():
        pytest.skip("Berkas env lokal scratchpad tidak ada; penjaga koordinat kost dilewati.")

    coord_forms = _read_kost_coord_forms_from_env(LOCAL_KOST_ENV_PATH)
    if coord_forms is None:
        pytest.skip("Berkas env lokal scratchpad tidak memuat KOST_MAP_LAT dan KOST_MAP_LNG.")
    lat_forms, lng_forms = coord_forms

    result = subprocess.run(
        ["git", "ls-files"],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    tracked = [line.strip() for line in result.stdout.splitlines() if line.strip()]
    assert "ml/tests/test_market_analysis.py" in tracked
    assert "ml/tests/test_predict_price_endpoint.py" in tracked

    offending: list[str] = []
    for rel in tracked:
        file_path = REPO_ROOT / rel
        if not file_path.is_file():
            continue
        try:
            text = file_path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        finding = find_kost_coordinate_pair_in_text(rel, text, lat_forms, lng_forms)
        if finding is not None:
            offending.append(finding)

    assert offending == [], f"Pasangan koordinat kost (3 desimal) terdeteksi pada berkas git: {offending}"


# Kost contact and place privacy guard (3 December 2026), same pattern as the
# coordinate guard above: when the local scratchpad deploy env exists, no
# git-tracked file may contain
# - WHATSAPP_NUMBER, also without the country code and without spaces,
#   hyphens, dots, or brackets between the digits;
# - the street name with its number from KOST_ADDRESS (the part before the
#   first comma), compared after lower-casing and collapsing whitespace and
#   punctuation;
# - KOST_MAPS_URL or KOST_MAPS_EMBED_URL (with or without the scheme).
# A finding names the file and the line numbers only, never a value. The
# values live in an object whose repr hides them, and the real-value test
# turns any unexpected error into a message without a traceback, so no value
# reaches the test output.

PRIVATE_ENV_KEYS = ("WHATSAPP_NUMBER", "KOST_ADDRESS", "KOST_MAPS_URL", "KOST_MAPS_EMBED_URL")
DIGIT_RUN = re.compile(r"\d(?:[\s\-.()]*\d)+")
URL_SCHEME = re.compile(r"^[a-z][a-z0-9+.-]*://", re.I)
MIN_PHONE_DIGITS = 8


@dataclass(frozen=True)
class KostPrivateValues:
    phone_national: str | None = field(default=None, repr=False)
    street: str | None = field(default=None, repr=False)
    url_patterns: tuple[re.Pattern[str], ...] = field(default=(), repr=False)

    def checks_something(self) -> bool:
        return bool(self.phone_national or self.street or self.url_patterns)


def _normalize_words(text: str) -> str:
    """Lower case, every run of spaces or punctuation becomes one space."""
    return " ".join(re.sub(r"[\W_]+", " ", text.lower()).split())


def _phone_national_digits(value: str) -> str | None:
    digits = re.sub(r"\D", "", value)
    if digits.startswith("62"):
        digits = digits[2:]
    elif digits.startswith("0"):
        digits = digits[1:]
    return digits if len(digits) >= MIN_PHONE_DIGITS else None


def _street_with_number(address: str) -> str | None:
    first_part = _normalize_words(address.split(",", 1)[0])
    if first_part and any(char.isdigit() for char in first_part):
        return first_part
    whole = _normalize_words(address)
    return whole or None


def _url_pattern(url: str) -> re.Pattern[str] | None:
    without_scheme = URL_SCHEME.sub("", url.strip())
    if not without_scheme:
        return None
    return re.compile(re.escape(without_scheme) + r"(?![A-Za-z0-9_\-])")


def build_kost_private_values(values: dict[str, str]) -> KostPrivateValues:
    phone = values.get("WHATSAPP_NUMBER")
    address = values.get("KOST_ADDRESS")
    patterns = [
        pattern
        for key in ("KOST_MAPS_URL", "KOST_MAPS_EMBED_URL")
        if values.get(key) and (pattern := _url_pattern(values[key])) is not None
    ]
    return KostPrivateValues(
        phone_national=_phone_national_digits(phone) if phone else None,
        street=_street_with_number(address) if address else None,
        url_patterns=tuple(patterns),
    )


def _read_kost_private_values_from_env(env_path: Path) -> tuple[KostPrivateValues, list[str]]:
    """The values found, and the names of the keys that were missing."""
    raw = env_path.read_text(encoding="utf-8")
    found: dict[str, str] = {}
    for key in PRIVATE_ENV_KEYS:
        match = re.search(rf"^{key}\s*:\s*(.*?)\s*$", raw, re.M)
        if not match:
            continue
        value = match.group(1)
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        if value:
            found[key] = value
    missing = [key for key in PRIVATE_ENV_KEYS if key not in found]
    return build_kost_private_values(found), missing


def _line_holds_private_value(line: str, values: KostPrivateValues) -> bool:
    if values.phone_national:
        for run in DIGIT_RUN.finditer(line):
            if values.phone_national in re.sub(r"\D", "", run.group(0)):
                return True
    if values.street and f" {values.street} " in f" {_normalize_words(line)} ":
        return True
    return any(pattern.search(line) for pattern in values.url_patterns)


def find_kost_private_values_in_text(rel_path: str, text: str, values: KostPrivateValues) -> str | None:
    lines = [
        lineno
        for lineno, line in enumerate(text.splitlines(), start=1)
        if _line_holds_private_value(line, values)
    ]
    return f"{rel_path}: baris {lines}" if lines else None


def test_recognises_kost_contact_and_place_values() -> None:
    made_up = build_kost_private_values(
        {
            "WHATSAPP_NUMBER": "6281234567890",
            "KOST_ADDRESS": "Jalan Contoh Fiksi Raya Blok Z No. 10–12, Kotafiksi",
            "KOST_MAPS_URL": "https://peta.contoh.test/AbC123xYz",
            "KOST_MAPS_EMBED_URL": "https://peta.contoh.test/embed?pb=!1m18!1d123.45",
        }
    )
    assert repr(made_up) == "KostPrivateValues()"
    assert made_up.checks_something()

    text = "\n".join(
        [
            "Hubungi wa.me/6281234567890",  # 1: full number
            "+62 812-3456-7890",  # 2: spaced and hyphenated
            "telepon 0812 3456 7890",  # 3: leading zero
            "nomor 812.3456.7890",  # 4: no country code
            "nomor lain 6281234567891",  # 5: different number
            "alamat: jalan   contoh fiksi raya blok z no 10-12",  # 6: street with number
            "Jalan Contoh Fiksi Raya saja",  # 7: street without number
            "JALAN CONTOH FIKSI RAYA BLOK Z NO. 10–120",  # 8: other number
            '<a href="http://peta.contoh.test/AbC123xYz">peta</a>',  # 9: maps URL
            "peta.contoh.test/AbC123xYz9",  # 10: longer id
            "src=https://peta.contoh.test/embed?pb=!1m18!1d123.45",  # 11: embed URL
            "biasa saja",  # 12
        ]
    )
    hit = find_kost_private_values_in_text("contoh.md", text, made_up)
    assert hit == "contoh.md: baris [1, 2, 3, 4, 6, 9, 11]"
    for value in ["6281234567890", "81234567890", "contoh fiksi", "AbC123xYz", "pb="]:
        assert value not in hit

    assert find_kost_private_values_in_text("kosong.md", "", made_up) is None
    assert not KostPrivateValues().checks_something()
    assert find_kost_private_values_in_text("tanpa-nilai.md", text, KostPrivateValues()) is None


def test_no_tracked_file_contains_kost_contact_or_place_values() -> None:
    if not LOCAL_KOST_ENV_PATH.is_file():
        pytest.skip("Berkas env lokal scratchpad tidak ada; penjaga nomor WhatsApp, alamat, dan tautan Maps dilewati.")

    try:
        values, missing = _read_kost_private_values_from_env(LOCAL_KOST_ENV_PATH)
    except Exception as exc:  # noqa: BLE001 - never let a traceback show the env
        pytest.fail(f"Berkas env lokal tidak terbaca ({type(exc).__name__}).", pytrace=False)
    if not values.checks_something():
        pytest.skip(f"Berkas env lokal scratchpad tidak memuat {', '.join(PRIVATE_ENV_KEYS)}.")

    result = subprocess.run(
        ["git", "ls-files"],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    tracked = [line.strip() for line in result.stdout.splitlines() if line.strip()]
    assert "CLAUDE.md" in tracked
    assert "docs/STATUS.md" in tracked

    offending: list[str] = []
    try:
        for rel in tracked:
            file_path = REPO_ROOT / rel
            if not file_path.is_file():
                continue
            try:
                text = file_path.read_text(encoding="utf-8")
            except UnicodeDecodeError:
                continue
            finding = find_kost_private_values_in_text(rel, text, values)
            if finding is not None:
                offending.append(finding)
    except Exception as exc:  # noqa: BLE001 - never let a traceback show the env
        pytest.fail(f"Pemindaian berkas git gagal ({type(exc).__name__}).", pytrace=False)

    assert offending == [], (
        "Nomor WhatsApp, alamat (nama jalan dan nomor), atau tautan Maps kost "
        f"terdeteksi pada berkas git: {offending}"
        + (f" (kunci env tidak ada: {missing})" if missing else "")
    )
