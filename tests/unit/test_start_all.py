import sys
from pathlib import Path
from unittest.mock import patch

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from start_all import (
    get_lan_ip,
    get_python_exe,
    is_server_ready,
    is_web_bundle_stale,
    kill_process_on_port,
)


def test_get_lan_ip():
    ip = get_lan_ip()
    assert isinstance(ip, str)
    assert len(ip.split(".")) == 4


def test_get_python_exe():
    exe = get_python_exe()
    assert isinstance(exe, str)
    assert Path(exe).exists()


def test_is_server_ready_when_closed():
    assert is_server_ready(port=59999) is False


def test_is_web_bundle_stale_when_missing(tmp_path):
    with patch("start_all.DIST_INDEX", tmp_path / "missing" / "index.html"):
        assert is_web_bundle_stale() is True


def test_kill_process_on_port_safely():
    kill_process_on_port(port=59998)
