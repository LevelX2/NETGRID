"""Private NETGRID player backups. No plaintext database file is written."""
import argparse
import base64
import datetime as dt
import getpass
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

HEADER = b"NETGRID-PLAYERS-1\n"
SCHEMA = 13
COLUMNS = {
    "accounts": "account_id login_name login_name_normalized display_name status role credential_version created_at updated_at deleted_at",
    "account_password_credentials": "account_id algorithm parameters_version salt password_hash key_length cost block_size parallelization max_memory changed_at must_change",
    "account_decks": "cloud_deck_id owner_account_id deck_version name side identity_card_id card_pool_snapshot_id card_pool_version format_profile_id format_profile_version validation_status deck_json created_at updated_at deleted_at",
    "account_match_start_preferences": "account_id preferences_json updated_at",
    "account_ui_preferences": "account_id preferences_json updated_at",
    "account_verified_emails": "account_id email verified_at",
}

# Build a new SQLite image from a coherent read transaction. No database pages
# from the game, debug or token tables enter this image, even as free space.
EXPORT = """
import sqlite3, sys
source = sqlite3.connect("file:/var/lib/netgrid/runtime/multiplayer/netgrid.sqlite?mode=ro", uri=True, timeout=20)
source.execute("PRAGMA query_only=ON")
source.execute("BEGIN")
if source.execute("SELECT value FROM storage_meta WHERE key='schema_version'").fetchone() != (str(SCHEMA),):
    raise ValueError("schema")
out = sqlite3.connect(":memory:")
out.execute("PRAGMA foreign_keys=ON")
out.execute("PRAGMA user_version="+str(SCHEMA))
for table, fields in COLUMNS.items():
    columns = fields.split()
    if [r[1] for r in source.execute("PRAGMA table_info("+table+")")] != columns:
        raise ValueError("columns")
    ddl = source.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name=?", (table,)).fetchone()[0]
    out.execute(ddl)
    owner = "owner_account_id" if table == "account_decks" else "account_id"
    sql = "SELECT "+",".join(columns)+" FROM "+table+" WHERE "+owner+" IN (SELECT a.account_id FROM accounts a JOIN account_password_credentials p USING(account_id) WHERE a.deleted_at IS NULL AND a.status IN ('active','disabled'))"
    if table == "account_decks":
        sql += " AND deleted_at IS NULL"
    out.executemany("INSERT INTO "+table+" VALUES ("+",".join("?" for _ in columns)+")", source.execute(sql))
if source.execute("SELECT COUNT(*) FROM accounts WHERE status='active' AND deleted_at IS NULL").fetchone() != out.execute("SELECT COUNT(*) FROM accounts WHERE status='active'").fetchone():
    raise ValueError("incomplete credentials")
out.commit()
source.close()
sys.stdout.buffer.write(out.serialize())
"""

def fetch(ssh):
    payload = f"SCHEMA={SCHEMA}\nCOLUMNS={COLUMNS!r}\n"+EXPORT
    return subprocess.run([*ssh,"sudo -n -u netgrid python3 -"], input=payload.encode(),
                          check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=120).stdout

def validate(data):
    db = sqlite3.connect(":memory:")
    db.deserialize(data)
    db.execute("PRAGMA trusted_schema=OFF")
    # Earlier schema-13 player archives predate email confirmation. Add an
    # empty table in memory only for that exact set of exported tables.
    tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type!='index'")}
    if tables == set(COLUMNS) - {"account_verified_emails"}:
        db.execute("CREATE TABLE account_verified_emails(account_id TEXT PRIMARY KEY REFERENCES accounts(account_id) ON DELETE CASCADE, email TEXT NOT NULL UNIQUE, verified_at TEXT NOT NULL)")
    db.execute("PRAGMA query_only=ON")
    if db.execute("PRAGMA user_version").fetchone() != (SCHEMA,):
        raise ValueError("schema")
    if {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type!='index'")} != set(COLUMNS):
        raise ValueError("tables")
    if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)] or db.execute("PRAGMA foreign_key_check").fetchone():
        raise ValueError("integrity")
    counts = {}
    for table, fields in COLUMNS.items():
        if [r[1] for r in db.execute("PRAGMA table_info("+table+")")] != fields.split():
            raise ValueError("columns")
        counts[table]=db.execute("SELECT count(*) FROM "+table).fetchone()[0]
    if not counts["accounts"] or counts["accounts"] != counts["account_password_credentials"]:
        raise ValueError("incomplete")
    if not db.execute("SELECT 1 FROM accounts WHERE role='admin' AND status='active'").fetchone():
        raise ValueError("no admin")
    return db, counts

def seal(key,data):
    nonce=os.urandom(12)
    return HEADER+nonce+AESGCM(key).encrypt(nonce,data,HEADER)

def unseal(key,blob):
    if not blob.startswith(HEADER):
        raise ValueError("format")
    data=blob[len(HEADER):]
    return AESGCM(key).decrypt(data[:12],data[12:],HEADER)

def restore(source,target):
    # Only an explicitly initialized, empty, offline NETGRID database.
    with target:
        target.execute("PRAGMA foreign_keys=ON")
        target.execute("BEGIN IMMEDIATE")
        if target.execute("SELECT value FROM storage_meta WHERE key='schema_version'").fetchone() != (str(SCHEMA),):
            raise ValueError("target schema")
        for table in [*COLUMNS,'matches','account_sessions','account_invites','account_reset_tokens','account_credentials']:
            if target.execute("SELECT 1 FROM "+table+" LIMIT 1").fetchone():
                raise ValueError("target not empty")
        for table, fields in COLUMNS.items():
            cols=fields.split()
            target.executemany("INSERT INTO "+table+" ("+",".join(cols)+") VALUES ("+",".join("?" for _ in cols)+")",source.execute("SELECT "+",".join(cols)+" FROM "+table))
        if target.execute("PRAGMA foreign_key_check").fetchone() or target.execute("PRAGMA integrity_check").fetchall()!=[("ok",)]:
            raise ValueError("restore failed")

def verify(plaintext):
    source,counts=validate(plaintext)
    target=sqlite3.connect(":memory:")
    target.execute("CREATE TABLE storage_meta(key TEXT PRIMARY KEY, value TEXT)")
    target.execute("INSERT INTO storage_meta VALUES('schema_version',?)",(str(SCHEMA),))
    for name in ['matches','account_sessions','account_invites','account_reset_tokens','account_credentials']:
        target.execute("CREATE TABLE "+name+"(id TEXT)")
    for name in COLUMNS:
        target.execute(source.execute("SELECT sql FROM sqlite_master WHERE name=?",(name,)).fetchone()[0])
    target.commit()
    restore(source,target)
    for name in COLUMNS:
        if target.execute("SELECT * FROM "+name+" ORDER BY 1").fetchall()!=source.execute("SELECT * FROM "+name+" ORDER BY 1").fetchall():
            raise ValueError("restore comparison")
    source.close()
    target.close()
    return counts

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("mode",choices=["backup","verify","restore"])
    parser.add_argument("path",type=Path)
    parser.add_argument("--extra",action="store_true")
    parser.add_argument("--target",type=Path)
    parser.add_argument("--ssh",nargs=argparse.REMAINDER)
    args=parser.parse_args()
    secret=sys.stdin.readline().strip() if args.mode=="backup" else getpass.getpass("Wiederherstellungsschlüssel: ").strip()
    key=base64.b64decode(secret,validate=True)
    if len(key)!=32:
        raise ValueError("key")
    if args.mode=="backup":
        stamp=dt.datetime.now().strftime("%Y-%m-%d-%H%M%S" if args.extra else "%Y-%m-%d")
        dest=args.path/("Spieler-"+stamp+".ngbak")
        if not args.extra and dest.exists():
            same_day=list(args.path.glob("Spieler-"+stamp+"-??????.ngbak"))
            dest=max([dest,*same_day], key=lambda p:p.stat().st_mtime_ns)
        if not dest.exists():
            data=fetch(args.ssh)
            payload=seal(key,data)
            verify(unseal(key,payload))
            partial=dest.with_suffix("."+os.urandom(6).hex()+".partial")
            with partial.open("xb") as stream:
                stream.write(payload)
                stream.flush()
                os.fsync(stream.fileno())
            if partial.read_bytes()!=payload:
                raise ValueError("write mismatch")
            partial.rename(dest)
    else:
        dest=args.path
    decoded=unseal(key,dest.read_bytes())
    counts=verify(decoded)
    if args.mode=="restore":
        if not args.target or not args.target.is_file():
            raise ValueError("target missing")
        source,_=validate(decoded)
        target=sqlite3.connect(args.target.resolve().as_uri()+"?mode=rw",uri=True)
        restore(source,target)
        target.close()
        source.close()
    print(json.dumps({"status":"ok","file":dest.name,"mode":args.mode,"counts":counts,"date":dt.datetime.now().astimezone().isoformat(timespec="seconds")}))

if __name__=="__main__":
    try:
        main()
    except Exception as exc:
        print("NETGRID_BACKUP_FAILED "+type(exc).__name__,file=sys.stderr)
        sys.exit(1)
