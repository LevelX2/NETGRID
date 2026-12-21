"""Isolated verifier/extractor for a private, already digest-checked gzip tar.

No tar metadata writes to the filesystem. Only ordinary directories, files,
hard links to ordinary archive files, and validated internal symlinks are
created. Links go last, after all byte writes have finished.
"""

from collections import deque
import errno
import gzip
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tarfile


MAX_ENTRIES = 200_000
MAX_EXPANDED = 12 * 1024**3
MAX_FILE = 2 * 1024**3
MAX_READ = 1024**2
BLOCK = 512
RESERVE = 16 * 1024**2
ROOT_NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,254}\Z")
PAX_KEYS = frozenset(
    {"path", "linkpath", "size", "mtime", "atime", "ctime", "uid", "gid", "uname", "gname", "charset"}
)


class Rejected(Exception):
    pass


def require(condition, reason):
    if not condition:
        raise Rejected("update_archive_" + reason)


class LimitedTarInput:
    """Bound logical offsets and individual tar metadata reads before parsing."""

    def __init__(self, source):
        self.source = source

    def tell(self):
        return self.source.tell()

    def read(self, length):
        require(0 <= length <= MAX_READ, "metadata_limit")
        # A read at the bound is allowed to see EOF, not another byte.
        remaining = MAX_EXPANDED - self.tell()
        data = self.source.read(min(length, remaining + 1))
        require(len(data) <= remaining, "expanded_limit")
        return data

    def seek(self, offset, whence=os.SEEK_SET):
        if whence == os.SEEK_CUR:
            offset += self.tell()
        else:
            require(whence == os.SEEK_SET, "invalid_archive")
        require(0 <= offset <= MAX_EXPANDED, "expanded_limit")
        return self.source.seek(offset)


def components(name, *, link=False):
    require(
        isinstance(name, str)
        and name
        and not name.startswith("/")
        and "\\" not in name
        and all(32 <= ord(ch) != 127 for ch in name)
        and len(name.encode("utf-8")) <= 4095,
        "unsafe_link" if link else "unsafe_path",
    )
    parts = tuple(name.split("/"))
    require(
        all(part and len(part.encode("utf-8")) <= 255 for part in parts)
        and (link or all(part not in {".", ".."} for part in parts)),
        "unsafe_link" if link else "unsafe_path",
    )
    return parts


def member_type(member):
    require(
        member.sparse is None and PAX_KEYS.issuperset(member.pax_headers),
        "unsupported_metadata",
    )
    if member.type in {tarfile.REGTYPE, tarfile.AREGTYPE}:
        require(0 <= member.size <= MAX_FILE, "file_limit")
        return "file"
    require(member.size == 0, "invalid_archive")
    if member.isdir():
        return "directory"
    if member.issym():
        return "symlink"
    if member.islnk():
        return "hardlink"
    raise Rejected("update_archive_unsupported_entry")


def resolve_links(start, target, tree):
    pending = deque(components(target, link=True))
    current = list(start)
    hops = 0
    while pending:
        part = pending.popleft()
        if part == ".":
            continue
        if part == "..":
            require(len(current) > 1, "unsafe_link")
            current.pop()
            continue
        current.append(part)
        entry = tree.get(tuple(current))
        require(entry is not None, "unsafe_link")
        member, kind = entry
        if kind == "symlink":
            hops += 1
            require(hops <= 40, "unsafe_link")
            current.pop()
            pending.extendleft(reversed(components(member.linkname, link=True)))
        elif pending:
            require(kind == "directory", "unsafe_link")


def inspect(archive, stream):
    entries = {}
    root = None
    bytes_needed = 0
    expanded_bytes = 0
    for member in archive:
        path = components(member.name)
        if root is None:
            root = path[0]
            require(ROOT_NAME.fullmatch(root), "unsafe_path")
        require(root == path[0], "multiple_roots")
        require(path not in entries, "duplicate_path")
        require(len(entries) < MAX_ENTRIES, "entry_limit")
        kind = member_type(member)
        entries[path] = (member, kind)
        if kind == "file":
            expanded_bytes += member.size
        bytes_needed += ((member.size + 4095) // 4096 + 1) * 4096
    require(entries.get((root,), (None, None))[1] == "directory", "missing_root")
    require(expanded_bytes <= MAX_EXPANDED, "expanded_limit")

    # tarfile stops at the first zero header. Consume the gzip trailer, require
    # the complete tar terminator and reject any non-zero trailing archive data.
    stream.seek(archive.offset)
    padding = 0
    while chunk := stream.read(MAX_READ):
        require(chunk.count(0) == len(chunk), "invalid_archive")
        padding += len(chunk)
    require(padding >= 2 * BLOCK, "invalid_archive")

    for path, (member, kind) in entries.items():
        if len(path) > 1:
            require(entries.get(path[:-1], (None, None))[1] == "directory", "unsafe_parent")
        if kind == "hardlink":
            target = components(member.linkname)
            require(entries.get(target, (None, None))[1] == "file", "unsafe_link")
        elif kind == "symlink":
            resolve_links(path[:-1], member.linkname, entries)
    return entries, root, bytes_needed, expanded_bytes


def extract(archive, entries, destination):
    for path in sorted(entries, key=len):
        if entries[path][1] == "directory":
            out = destination.joinpath(*path)
            out.mkdir(mode=0o700)
            out.chmod(0o755)
    for path, (member, kind) in entries.items():
        if kind != "file":
            continue
        out = destination.joinpath(*path)
        with archive.extractfile(member) as source, out.open("xb") as target:
            shutil.copyfileobj(source, target, length=MAX_READ)
            require(target.tell() == member.size, "invalid_archive")
        out.chmod(0o755 if member.mode & 0o111 else 0o644)
    for path, (member, kind) in entries.items():
        if kind == "hardlink":
            target = destination.joinpath(*components(member.linkname))
            os.link(target, destination.joinpath(*path), follow_symlinks=False)
        elif kind == "symlink":
            destination.joinpath(*path).symlink_to(member.linkname)


def main(source, target):
    destination = Path(target)
    os.umask(0o077)
    with gzip.open(source, "rb") as binary:
        stream = LimitedTarInput(binary)
        with tarfile.open(fileobj=stream, mode="r:") as archive:
            entries, root, bytes_needed, expanded_bytes = inspect(archive, stream)
            space = os.statvfs(destination)
            require(space.f_frsize * space.f_bavail >= bytes_needed + RESERVE, "insufficient_space")
            require(space.f_files == 0 or space.f_favail >= len(entries), "insufficient_space")
            extract(archive, entries, destination)
    print(json.dumps({"rootName": root, "expandedBytes": expanded_bytes, "entryCount": len(entries)}))


if __name__ == "__main__":
    try:
        require(len(sys.argv) == 3, "invalid_arguments")
        main(*sys.argv[1:])
    except Rejected as exc:
        print(exc, file=sys.stderr)
        sys.exit(1)
    except OSError as exc:
        print(
            "update_archive_insufficient_space"
            if exc.errno in {errno.ENOSPC, errno.EDQUOT}
            else "update_archive_invalid_archive",
            file=sys.stderr,
        )
        sys.exit(1)
    except (tarfile.TarError, EOFError, ValueError, RecursionError):
        print("update_archive_invalid_archive", file=sys.stderr)
        sys.exit(1)
