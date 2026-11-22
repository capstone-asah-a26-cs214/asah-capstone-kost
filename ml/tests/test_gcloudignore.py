"""Static checks of ml/.gcloudignore (owner's decision, 22 November 2026).

gcloud builds submit and gcloud run deploy --source upload the ml folder
minus what .gcloudignore names. The gcloud SDK (command_lib/util/
gcloudignore.py) says it "very closely mimics the semantics of Git's
gitignore file", so the patterns are matched here by git itself: the file is
copied as the .gitignore of an empty repository in a temporary folder, and
git check-ignore decides for each path.
"""

from __future__ import annotations

import os
import subprocess
from pathlib import Path

import pytest

from tests.support.server import ML_ROOT

GCLOUDIGNORE = ML_ROOT / ".gcloudignore"

LEFT_OUT = [
    ".venv/Scripts/python.exe",
    ".venv/Lib/site-packages/fastapi/__init__.py",
    ".env",
    ".env.local",
    ".env.production",
    "app/.env",
    "app/__pycache__/main.cpython-312.pyc",
    "app/stray.pyc",
    ".pytest_cache/v/cache/nodeids",
    "tests/test_health.py",
    "tests/support/server.py",
    "notebooks/eksplorasi.ipynb",
    "requirements-dev.txt",
    "pytest.ini",
    "kunci.pem",
    "app/kunci.key",
    "kost-ml-key.json",
    "service-account-kost-ml.json",
    "artifacts/credentials.json",
    "application_default_credentials.json",
]

KEPT = [
    "Dockerfile",
    ".dockerignore",
    ".env.example",
    "requirements.txt",
    "app/main.py",
    "app/uvicorn_log.json",
    "app/routers/health.py",
    "artifacts/.gitkeep",
    "artifacts/model.joblib",
]


def check_ignored(tmp_path: Path, paths: list[str]) -> dict[str, bool]:
    """Asks git which of the paths the .gcloudignore patterns leave out."""
    repo = tmp_path / "repo"
    repo.mkdir()
    empty = tmp_path / "empty-excludes"
    empty.write_text("", encoding="utf-8")
    env = {**os.environ, "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": str(empty)}
    subprocess.run(["git", "init", "--quiet", str(repo)], check=True, env=env)
    (repo / ".gitignore").write_bytes(GCLOUDIGNORE.read_bytes())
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
        cwd=repo,
        input="\0".join(paths) + "\0",
        capture_output=True,
        text=True,
        encoding="utf-8",
        env=env,
    )
    # Exit code 1 only means that no path was ignored.
    assert result.returncode in (0, 1), result.stderr
    # With -z, each answer is four NUL-terminated fields: source, line
    # number, pattern, path. The first three are empty for a path no pattern
    # matches.
    fields = result.stdout.split("\0")[:-1]
    assert len(fields) == 4 * len(paths)
    answers: dict[str, bool] = {}
    for index in range(0, len(fields), 4):
        pattern, path = fields[index + 2], fields[index + 3]
        # A negated pattern (!.env.example) that matches keeps the path.
        answers[path] = bool(pattern) and not pattern.startswith("!")
    assert sorted(answers) == sorted(paths)
    return answers


def test_the_file_exists_and_uses_lf() -> None:
    data = GCLOUDIGNORE.read_bytes()
    assert b"\r" not in data
    assert data.endswith(b"\n")


@pytest.mark.parametrize("path", LEFT_OUT)
def test_leaves_out(tmp_path: Path, path: str) -> None:
    assert check_ignored(tmp_path, [path]) == {path: True}


def test_keeps_what_cloud_build_needs(tmp_path: Path) -> None:
    answers = check_ignored(tmp_path, KEPT)
    assert [path for path in KEPT if answers[path]] == []


def real_files() -> list[str]:
    found = []
    for directory, _, names in os.walk(ML_ROOT):
        for name in names:
            relative = (Path(directory) / name).relative_to(ML_ROOT)
            found.append(relative.as_posix())
    return sorted(found)


def test_the_real_ml_tree(tmp_path: Path) -> None:
    files = real_files()
    answers = check_ignored(tmp_path, files)
    uploaded = [path for path in files if not answers[path]]

    # What the Dockerfile copies is uploaded.
    for needed in ["Dockerfile", ".dockerignore", "requirements.txt", "app/main.py", "app/uvicorn_log.json"]:
        assert needed in uploaded
    # Nothing else than the image sources, the build files, and the pipelines.
    allowed_top = {"app", "artifacts", "pipelines"}
    allowed_files = {"Dockerfile", ".dockerignore", "requirements.txt", ".env.example"}
    strays = [
        path
        for path in uploaded
        if path not in allowed_files and path.split("/", 1)[0] not in allowed_top
    ]
    assert strays == []
    assert not any("__pycache__" in path or path.endswith(".pyc") for path in uploaded)
    # The tree really has files that must stay behind, so the check above is
    # not passing on an empty list.
    assert any(path.startswith("tests/") for path in files)
    assert not any(path.startswith("tests/") for path in uploaded)
