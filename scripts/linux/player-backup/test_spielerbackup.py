"""Exercise player archive validation and restore using synthetic in-memory data."""
import sqlite3
import unittest

from spielerbackup import COLUMNS, SCHEMA, verify


class PlayerBackupTest(unittest.TestCase):
    def test_confirmed_email_and_pre_verification_archives(self):
        for confirmed in (True, False):
            with self.subTest(confirmed=confirmed), sqlite3.connect(":memory:") as source:
                source.execute(f"PRAGMA user_version={SCHEMA}")
                for table, fields in COLUMNS.items():
                    if table == "account_verified_emails" and not confirmed:
                        continue
                    columns = fields.split()
                    columns[0] += " TEXT PRIMARY KEY"
                    source.execute(f"CREATE TABLE {table} ({','.join(columns)})")
                source.execute("INSERT INTO accounts(account_id,role,status) VALUES('a','admin','active')")
                source.execute("INSERT INTO account_password_credentials(account_id) VALUES('a')")
                if confirmed:
                    source.execute("INSERT INTO account_verified_emails VALUES('a','test@example.org','2026-01-01')")
                source.commit()
                counts = verify(source.serialize())
                self.assertEqual(counts["account_verified_emails"], int(confirmed))


if __name__ == "__main__":
    unittest.main()
