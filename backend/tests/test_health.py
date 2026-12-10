def test_health_reports_ok_to_anyone(anon):
    assert anon.get("/api/health").json() == {"status": "ok"}
