import pytest

from accountable import db


@pytest.fixture
def board(api):
    """Column 'proposal' top to bottom: a, b, c. Column 'new': n."""
    c = api.deal(name="c", stage="proposal")
    b = api.deal(name="b", stage="proposal")
    a = api.deal(name="a", stage="proposal")
    n = api.deal(name="n", stage="new")
    return {x["name"]: x["id"] for x in (a, b, c, n)}


def test_move_to_empty_column(api, board):
    moved = api.move(board["n"], "won")
    assert moved["stage"] == "won"
    assert moved["probability"] == 100
    assert api.column("won") == [board["n"]]


def test_move_to_top_of_another_column(api, board):
    api.move(board["n"], "proposal", before_id=None, after_id=board["a"])
    assert api.column("proposal") == [board["n"], board["a"], board["b"], board["c"]]


def test_move_to_middle_of_another_column(api, board):
    api.move(board["n"], "proposal", before_id=board["a"], after_id=board["b"])
    assert api.column("proposal") == [board["a"], board["n"], board["b"], board["c"]]


def test_move_to_bottom_of_another_column(api, board):
    api.move(board["n"], "proposal", before_id=board["c"], after_id=None)
    assert api.column("proposal") == [board["a"], board["b"], board["c"], board["n"]]


def test_move_down_within_column(api, board):
    api.move(board["a"], "proposal", before_id=board["b"], after_id=board["c"])
    assert api.column("proposal") == [board["b"], board["a"], board["c"]]


def test_move_up_within_column(api, board):
    api.move(board["c"], "proposal", before_id=None, after_id=board["a"])
    assert api.column("proposal") == [board["c"], board["a"], board["b"]]


def test_reorder_within_column_logs_no_stage_change(api, board):
    api.move(board["a"], "proposal", before_id=board["c"])
    assert api.get(f"/api/deals/{board['a']}")["timeline"] == []


def test_move_across_columns_logs_one_stage_change(api, board):
    api.move(board["n"], "qualified")
    [entry] = api.get(f"/api/deals/{board['n']}")["timeline"]
    assert entry["description"] == "Moved from New to Qualified"


def add_new_deals(app, count):
    """Deals in the New column, written straight to the database: only the moves
    below go through the API, which keeps the test under a second (R82)."""
    with app.state.engine.begin() as conn:
        return [
            db.insert_row(
                conn,
                db.deals,
                name=f"x{i}",
                value=1000,
                stage="new",
                probability=10,
                position=float(i),
            )
            for i in range(count)
        ]


def test_many_moves_into_the_same_gap_keep_order(app, api, board):
    # Repeated halving shrinks the gap below the renumber threshold (2**-20 < 1e-6),
    # so the column is renumbered on the way, and the order must survive it.
    extra = add_new_deals(app, 24)
    below = board["b"]
    for x in extra:
        api.move(x, "proposal", before_id=board["a"], after_id=below)
        below = x
    col = api.column("proposal")
    assert col[0] == board["a"]
    assert col[-2:] == [board["b"], board["c"]]
    assert col[1:-2] == list(reversed(extra))


def test_move_unknown_neighbour_is_422(board, client):
    body = {"stage": "proposal", "before_id": 999}
    assert client.post(f"/api/deals/{board['a']}/move", json=body).status_code == 422
