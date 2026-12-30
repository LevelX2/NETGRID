#!/usr/bin/env python3
"""Build a native Debian package from verified release and Node distribution archives."""
import argparse
import datetime
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import struct
import subprocess
import tarfile
import tempfile

HERE = Path(__file__).resolve().parent
DEB = HERE / "deb"
PRODUCT = "netgrid-server"
PREFIX = Path("usr/lib/netgrid-server")
SYSTEM_LIBS = {
    "libc.so.6": "libc6 (>= 2.35)",
    "libdl.so.2": "libc6 (>= 2.35)",
    "libm.so.6": "libc6 (>= 2.35)",
    "libpthread.so.0": "libc6 (>= 2.35)",
    "librt.so.1": "libc6 (>= 2.35)",
    "libresolv.so.2": "libc6 (>= 2.35)",
    "ld-linux-x86-64.so.2": "libc6 (>= 2.35)",
    "libstdc++.so.6": "libstdc++6 (>= 12)",
    "libgcc_s.so.1": "libgcc-s1",
    "libatomic.so.1": "libatomic1",
    "libz.so.1": "zlib1g",
}


def run(*args, **kwargs):
    return subprocess.run(args, check=True, text=True, **kwargs)


def checked_archive(file, expected, target):
    """Digest and extract the same open stream; reject escaping and mutable roots."""
    if not re.fullmatch(r"[a-fA-F0-9]{64}", expected):
        raise ValueError(f"{file.name}: vollständige SHA-256-Prüfsumme nötig")
    target.mkdir(mode=0o700)
    with file.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != expected.lower():
            raise ValueError(f"{file.name}: SHA-256 stimmt nicht")
        stream.seek(0)
        with tarfile.open(fileobj=stream, mode="r:*") as archive:
            names = set()
            roots = set()
            members = archive.getmembers()
            for member in members:
                name = PurePosixPath(member.name)
                if (name.is_absolute() or not name.parts or ".." in name.parts
                    or any(ord(char) < 32 or ord(char) == 127 for char in member.name)
                    or name.as_posix() in names
                    or not (member.isdir() or member.isfile() or member.issym() or member.islnk())):
                    raise ValueError(f"{file.name}: ungültiger Archiveintrag")
                names.add(name.as_posix())
                roots.add(name.parts[0])
                if len(roots) != 1 or (len(name.parts) == 1 and not member.isdir()):
                    raise ValueError(f"{file.name}: erwartet ein einziges Wurzelverzeichnis")

            def checked(member, dest):
                # Called again for directory fixups; only the filesystem-aware
                # filter and normalization belong here.
                filtered = tarfile.data_filter(member, dest)
                return filtered.replace(uid=None, gid=None, uname=None, gname=None)

            archive.extractall(target, members=members, filter=checked)
        stream.seek(0)
        if hashlib.file_digest(stream, "sha256").hexdigest() != expected.lower():
            raise ValueError(f"{file.name}: Eingabe hat sich beim Lesen verändert")
    if len(roots) != 1:
        raise ValueError(f"{file.name}: leeres Archiv")
    result = target / next(iter(roots))
    for entry in result.rglob("*"):
        if entry.is_symlink() and not entry.resolve(strict=True).is_relative_to(result):
            raise ValueError(f"{file.name}: Link außerhalb des Pakets")
    return result


def metadata(release):
    info = json.loads((release / "build.json").read_text())
    number, revision = info["buildNumber"], info["revision"]
    if (not isinstance(number, str) or not re.fullmatch(r"[1-9][0-9]*", number)
        or not isinstance(revision, str) or not re.fullmatch(r"[a-f0-9]{40}", revision)
        or info["commit"] != revision[:9] or info.get("dirty") is not False
        or info.get("updateProtocol") != 3
        or release.name != f"netgrid-linux-x64-{number}-{revision[:9]}"):
        raise ValueError("build.json und Release-Wurzel passen nicht zum Linux-Buildvertrag")
    date = datetime.datetime.fromisoformat(info["sourceDate"])
    if date.tzinfo is None:
        raise ValueError("build.json: keine Quellzeit mit Zeitzone")
    return info, int(date.timestamp())


def elf_dependencies(root):
    elfs, bundled = [], set()
    for entry in root.rglob("*"):
        if not entry.is_file() or entry.is_symlink():
            continue
        with entry.open("rb") as stream:
            header = stream.read(20)
        if not header.startswith(b"\x7fELF"):
            if entry.suffix == ".node":
                raise ValueError(f"Native Bibliothek ohne ELF-Kopf: {entry.name}")
            continue
        if (len(header) != 20 or header[4:6] != b"\x02\x01"
            or struct.unpack_from("<H", header, 18)[0] != 62):
            raise ValueError(f"Keine AMD64-Binärdatei: {entry.name}")
        elfs.append(entry)
        bundled.add(entry.name)
    needed = {"libc6 (>= 2.35)"}
    for entry in elfs:
        dynamic = run("readelf", "-dW", entry, capture_output=True).stdout
        bundled.update(re.findall(r"\(SONAME\).*?\[([^]]+)\]", dynamic))
    for entry in elfs:
        details = run("readelf", "-dVW", entry, capture_output=True).stdout
        for version in re.findall(r"\bGLIBC_([0-9]+(?:\.[0-9]+)+)\b", details):
            if tuple(map(int, version.split("."))) > (2, 35):
                raise ValueError(f"{entry.name} benötigt glibc {version}; Paketbasis ist 2.35")
        for version in re.findall(r"\bGLIBCXX_([0-9]+(?:\.[0-9]+)+)\b", details):
            if tuple(map(int, version.split("."))) > (3, 4, 30):
                raise ValueError(f"{entry.name} benötigt GLIBCXX {version}; Paketbasis ist 3.4.30")
        for library in re.findall(r"\(NEEDED\).*?\[([^]]+)\]", details):
            if library in SYSTEM_LIBS:
                needed.add(SYSTEM_LIBS[library])
            elif library not in bundled:
                raise ValueError(f"{entry.name} benötigt unbekannte Systembibliothek {library}")
    return sorted(needed)


def install(source, target, mode=0o644):
    if mode == 0o755 and source.parent == DEB and b"\r" in source.read_bytes():
        raise ValueError(f"{source.name}: Linux-Skripte benötigen LF-Zeilenenden")
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, target)
    target.chmod(mode)


def install_localized_shell(name, destination):
    destination.parent.mkdir(parents=True, exist_ok=True)
    source = (DEB / name).read_text(encoding="utf-8")
    marker = "# NETGRID_PACKAGE_LOCALE"
    if source.count(marker) != 1:
        raise ValueError(f"{name}: package locale marker missing or duplicated")
    locale = (DEB / "package-locale.sh").read_text(encoding="utf-8")
    destination.write_text(source.replace(marker, locale.rstrip()), encoding="utf-8")
    destination.chmod(0o755)


def build(args):
    with tempfile.TemporaryDirectory(prefix="netgrid-deb-") as directory:
        work = Path(directory)
        release = checked_archive(args.release, args.release_sha256, work / "release")
        info, epoch = metadata(release)
        expected_entries = {
            "account-auth.mjs", "apps", "build.json", "deck-export.mjs", "node_modules",
            "package.json", "private-access", "release", "runtime.mjs", "server.mjs",
            "storage-admin.mjs", "updater", "data", "scripts", "game-assets",
            "update-game-assets.mjs",
        }
        if {entry.name for entry in release.iterdir()} != expected_entries:
            raise ValueError("Unerwartete Dateien in der Release-Wurzel")
        login = (release / "private-access/_netgrid_login.html").read_text()
        proxy = (DEB / "proxy-template.conf").read_text()
        assets = set(re.findall(r'(?:src|content)="(/(?:brand|backgrounds)/[^"]+)"', login))
        if (len(assets) != 4 or any(
            not (release / "apps/web/public" / asset[1:]).is_file()
            or f"location = {asset} {{" not in proxy for asset in assets
        )):
            raise ValueError("Anmeldegrafiken, Release und Proxyvorlage sind nicht derselbe Stand")
        node = checked_archive(args.node, args.node_sha256, work / "node")
        match = re.fullmatch(r"node-v(24\.[0-9]+\.[0-9]+)-linux-x64", node.name)
        if not match:
            raise ValueError("Offizielles Node-24-Linux-x64-Archiv erwartet")
        root = work / "package"
        prefix = root / PREFIX
        prefix.mkdir(parents=True)
        install(node / "bin/node", prefix / "node", 0o755)
        version = match[1]
        if run(prefix / "node", "--version", capture_output=True).stdout.strip() != f"v{version}":
            raise ValueError("Node-Version stimmt nicht mit dem Archiv überein")
        release.rename(prefix / "release")
        run(prefix / "node", prefix / "release/runtime.mjs", "check")
        needs = elf_dependencies(prefix)
        native = prefix / "release/node_modules/@img/sharp-linux-x64/lib"
        if not any(file.is_file() for file in native.glob("sharp-linux-x64*.node")):
            raise ValueError("Native AMD64-Bildbibliothek fehlt")
        # Debian revision 1 distinguishes the localized package from the original release.
        package_version = f"{info['buildNumber']}+git{info['commit']}+node{version}-1"
        for name in ("setup.mjs", "setup-locale.mjs", "proxy-template.conf", "service-control"):
            install(DEB / name, prefix / name, 0o755 if name == "service-control" else 0o644)
        for name in ("_netgrid_login.html", "access.css", "access.js"):
            install(prefix / "release/private-access" / name, prefix / "private-access" / name)
        install_localized_shell("netgrid", root / "usr/bin/netgrid")
        for unit in ("netgrid-package-server.service", "netgrid-package-web.service"):
            install(DEB / unit, root / "usr/lib/systemd/system" / unit)
        docs = root / "usr/share/doc" / PRODUCT
        install(node / "LICENSE", docs / "nodejs-LICENSE")
        install(HERE.parent.parent / "LICENSE", docs / "copyright")
        (docs / "build-origin.json").write_text(json.dumps({
            "netgrid": info,
            "releaseSha256": args.release_sha256.lower(),
            "node": {"version": version, "sha256": args.node_sha256.lower()},
        }, indent=2) + "\n")
        control = root / "DEBIAN"
        control.mkdir()
        (control / "control").write_text(
            f"Package: {PRODUCT}\nVersion: {package_version}\n"
            "Architecture: amd64\nSection: games\nPriority: optional\n"
            "Maintainer: NETGRID Packaging <packaging@localhost>\n"
            f"Depends: {', '.join(sorted(set(needs) | {'adduser', 'util-linux', 'systemd', 'openssl'}))}\n"
            "Suggests: nginx, certbot\n"
            "Description: NETGRID private game server and setup wizard\n"
            " Installs offline without activating the services or changing the proxy.\n"
        )
        for name in ("preinst", "postinst", "prerm", "postrm"):
            if name == "postrm":
                install(DEB / name, control / name, 0o755)
            else:
                install_localized_shell(name, control / name)
        # Clear archive owners and unsafe mode bits. Timestamp both the data and
        # control trees; dpkg-deb normalizes archive ownership without root.
        for entry in [root, *root.rglob("*")]:
            if not entry.is_symlink():
                mode = entry.stat().st_mode
                entry.chmod(0o755 if entry.is_dir() or mode & stat.S_IXUSR else 0o644)
            os.utime(entry, (epoch, epoch), follow_symlinks=False)
        out = args.output.resolve()
        out.mkdir(parents=True, exist_ok=True)
        target = out / f"{PRODUCT}_{package_version}_amd64.deb"
        if target.exists():
            raise ValueError(f"{target.name} existiert bereits")
        with tempfile.TemporaryDirectory(prefix=".netgrid-deb-", dir=out) as bundle:
            temp = Path(bundle) / target.name
            run("dpkg-deb", "--root-owner-group", "-Zxz", "--threads-max=2", "--build", root, temp,
                env={**os.environ, "SOURCE_DATE_EPOCH": str(epoch), "TZ": "UTC", "LC_ALL": "C"})
            # Publish only a complete file and do not overwrite a concurrent build.
            os.link(temp, target)
        print(target)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--release", type=Path, required=True)
    cli.add_argument("--release-sha256", required=True)
    cli.add_argument("--node", type=Path, required=True)
    cli.add_argument("--node-sha256", required=True)
    cli.add_argument("--output", type=Path, required=True)
    try:
        build(cli.parse_args())
    except (OSError, ValueError, tarfile.TarError, subprocess.CalledProcessError) as error:
        cli.exit(1, f"NETGRID-Paketbau abgebrochen: {error}\n")
