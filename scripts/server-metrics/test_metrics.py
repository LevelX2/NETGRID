"""Exercise the SQLite sampler with synthetic rows and no live game file."""
import sqlite3
import unittest

import metrics as m


class MetricsTest(unittest.TestCase):
    def test_activity(self):
        with sqlite3.connect(":memory:") as db:
            db.executescript("""
              CREATE TABLE matches(match_id,status,mode);
              CREATE TABLE sessions(match_id,connected,side);
              CREATE TABLE account_match_participants(match_id,account_id);
              INSERT INTO matches VALUES (1,'active','human_vs_human'),
                 (2,'active','human_runner_vs_corp_ai'),(3,'pending','human_vs_human'),
                 (4,'finished','human_vs_human'),(5,'active','ai_vs_ai');
              INSERT INTO sessions VALUES (1,1,'corp'),(1,1,'runner'),(2,1,'runner'),
                 (2,1,'corp'),(3,1,'runner'),(4,1,'corp'),(5,1,'corp');
              INSERT INTO account_match_participants VALUES (1,1),(1,2),(2,1),(3,3),(4,4);
            """)
            self.assertEqual(db.execute(m.MATCH_SQL).fetchone(), (3, 2, 1, 1, 3, 2))
            db.execute("UPDATE sessions SET connected=0")
            self.assertEqual(db.execute(m.MATCH_SQL).fetchone(), (3, 2, 1, 1, 0, 2))

    def test_bounded_history(self):
        db = m.history(":memory:")
        self.addCleanup(db.close)
        per_day = 86400 // m.STEP
        slots = m.KEEP // m.STEP
        values = [99999999.99] * len(m.COLUMNS)
        sql = "INSERT INTO samples VALUES (" + ",".join("?" for _ in range(len(values)+1)) + ")"
        db.executemany(sql, ((i*m.STEP,*values) for i in range(slots)))
        db.commit()
        for i in range(slots,slots+per_day):
            m.save(db,i*m.STEP,values)
        m.save(db,(slots+per_day-1)*m.STEP+1,values)
        self.assertEqual(db.execute("SELECT count(*),min(at) FROM samples").fetchone(),
                         (slots,86400))
        self.assertLessEqual(db.execute("PRAGMA page_count").fetchone()[0] *
                             db.execute("PRAGMA page_size").fetchone()[0],m.CAP)
        m.save(db,3*m.KEEP,values)
        self.assertEqual(db.execute("SELECT count(*) FROM samples").fetchone()[0],1)

    def test_rate_reset_or_gap(self):
        self.assertEqual(m.rates([1024, 3072], [2048, 1024], 2), [None, 1])
        self.assertEqual(m.rates([1], None, 30), [None])
        self.assertEqual(m.rates([1], [0], 300), [None])


if __name__ == "__main__":
    unittest.main()
