import json

from pipelines.owner_action_demo import LABEL, TARGET, generate, write_demo


def test_simulated_month_is_reproducible_and_stays_separate(tmp_path):
    target = tmp_path / "demo.json"
    write_demo(target)
    first = target.read_bytes()
    write_demo(target)
    assert first == target.read_bytes()
    demo = json.loads(first)
    assert demo == generate() == json.loads(TARGET.read_text(encoding="utf-8"))
    assert demo["is_simulated"] is True and demo["seed"] == 42 and demo["label"] == LABEL
    assert set(demo) == {"seed", "is_simulated", "label", "start", "end", "pending", "available", "unanswered"}
    assert demo["start"] < demo["end"]
    assert all(demo[k] > 0 for k in ("pending", "available", "unanswered"))
