from datetime import datetime, timezone
from pathlib import Path
import sys

API_ROOT = Path(__file__).resolve().parents[2] / "api"
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from app.preseason import (  # noqa: E402
    attach_next_race_preseason,
    get_preseason_metadata,
    resolve_standings_season,
)


def test_f1_2027_preseason_confirmed_and_seven_day_switch():
    meta = get_preseason_metadata("f1", 2027)
    assert meta["status"] == "confirmed"
    assert meta["location"] == "Sakhir"
    assert meta["start_date"] == "2027-02-24"
    assert meta["end_date"] == "2027-02-27"
    assert meta["is_time_confirmed"] is False
    assert meta["time_status"] == "date_only"
    assert meta["switch_at_utc"] == "2027-02-17T00:00:00+00:00"


def test_f2_and_f3_2027_preseason_are_tbd():
    for series in ("f2", "f3"):
        meta = get_preseason_metadata(series, 2027)
        assert meta["status"] == "tbd"
        assert meta["start_utc"] is None
        assert meta["switch_at_utc"] is None
        assert meta["is_time_confirmed"] is False


def test_standings_season_preserves_previous_year_on_year_turn():
    payload = {
        "source": "formula1.com+openf1",
        "round": 1,
        "weekend_start": "2027-03-12",
        "race_start": "2027-03-14T15:00:00+00:00",
    }
    dec_2026 = datetime(2026, 12, 31, 23, 0, tzinfo=timezone.utc)
    jan_2027 = datetime(2027, 1, 5, 12, 0, tzinfo=timezone.utc)
    assert resolve_standings_season(payload, dec_2026) == 2026
    assert resolve_standings_season(payload, jan_2027) == 2026

    enriched = attach_next_race_preseason(payload, "f1", jan_2027)
    assert enriched is not None
    assert enriched["standings_season"] == 2026
    assert enriched["preseason"]["status"] == "confirmed"


def test_standings_season_preserves_previous_year_in_march_before_opening():
    payload = {
        "source": "formula1.com+openf1",
        "round": 1,
        "weekend_start": "2027-03-12",
        "race_start": "2027-03-14T15:00:00+00:00",
    }
    mar_before = datetime(2027, 3, 5, 12, 0, tzinfo=timezone.utc)
    mar_opening = datetime(2027, 3, 12, 12, 0, tzinfo=timezone.utc)
    assert resolve_standings_season(payload, mar_before) == 2026
    assert resolve_standings_season(payload, mar_opening) == 2027


def test_next_race_f2_f3_payload_avoids_hardcoded_2026_on_year_turn(monkeypatch):
    from app.api import races as races_api

    class FakeDateTime(datetime):
        @classmethod
        def now(cls, tz=None):
            return datetime(2027, 1, 15, 12, 0, tzinfo=timezone.utc)

    monkeypatch.setattr(races_api, "datetime", FakeDateTime)
    monkeypatch.setattr(races_api, "check_series_state", lambda _series: None)

    for series in ("f2", "f3"):
        payload = races_api._next_race_f2_f3_payload(series)
        assert payload is not None
        assert payload["offseason"] is True
        assert payload["season"] == 2026
        assert payload["standings_season"] == 2026
        assert payload["preseason"]["season"] == 2027
        assert payload["preseason"]["status"] == "tbd"
