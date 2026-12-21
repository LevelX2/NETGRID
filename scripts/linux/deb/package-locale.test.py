"""Check the self-contained scripts actually written into the Debian package."""

import importlib.util
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

SOURCE = Path(__file__).resolve().parents[1] / "build-deb.py"
SPEC = importlib.util.spec_from_file_location("netgrid_deb", SOURCE)
DEB = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(DEB)


class PackageLocaleTest(unittest.TestCase):
    def test_self_contained_shell_and_usage(self):
        with tempfile.TemporaryDirectory() as directory:
            for name in ("netgrid", "preinst", "postinst", "prerm"):
                command = Path(directory) / name
                DEB.install_localized_shell(name, command)
                subprocess.run(["sh", "-n", command], check=True)
                self.assertEqual(command.stat().st_mode & 0o777, 0o755)
            for env, expected in [
                ({"LANG": "de_AT.UTF-8"}, "Aufruf: sudo netgrid setup"),
                ({"LANG": "fr_CA.UTF-8"}, "Utilisation : sudo netgrid setup"),
                ({"LANG": "en_GB.UTF-8"}, "Usage: sudo netgrid setup"),
                ({"LANG": "fr", "LC_ALL": "C.UTF-8"}, "Aufruf: sudo netgrid setup"),
                ({"LANG": "fr", "LC_MESSAGES": "en_US"}, "Usage: sudo netgrid setup"),
                ({"LANG": "de", "LANGUAGE": "es:fr-BE:en"}, "Utilisation : sudo netgrid setup"),
                ({"LANG": "unknown"}, "Aufruf: sudo netgrid setup"),
            ]:
                result = subprocess.run(
                    [command.parent / "netgrid"], check=False, capture_output=True,
                    env={"PATH": os.defpath, **env}, encoding="utf-8",
                )
                self.assertEqual(result.returncode, 2)
                self.assertEqual(result.stderr.strip(), expected)


if __name__ == "__main__":
    unittest.main()
