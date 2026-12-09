"""Craft Anything verification entrypoint for the Next.js website's synthetic preview.

Real accounts use the Next server, never this preview adapter.
"""
from pathlib import Path
import subprocess
import sys

if __name__ == '__main__':
    root = Path(__file__).resolve().parent
    raise SystemExit(subprocess.call(['node', str(root / 'scripts' / 'preview-runner.mjs'), *sys.argv[1:]], cwd=root))
