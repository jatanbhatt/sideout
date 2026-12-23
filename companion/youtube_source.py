"""Fetch a single authorized recording for the offline Mac workflow."""
import hashlib
import re
import shutil
import subprocess
import tempfile
from pathlib import Path


def source_key(video_id):
    if not isinstance(video_id, str) or not re.fullmatch(r'[a-zA-Z0-9_-]{11}', video_id):
        raise ValueError('Invalid YouTube video ID')
    return hashlib.sha256(('youtube:' + video_id).encode()).hexdigest()[:16]


def available():
    return bool(shutil.which('yt-dlp') and shutil.which('ffmpeg'))


def stage(video_id, destination):
    source_key(video_id)
    if not available():
        raise RuntimeError('Install yt-dlp and ffmpeg on the Mac, then retry.')
    with tempfile.TemporaryDirectory(dir=destination.parent) as tmp:
        output = Path(tmp) / 'recording.%(ext)s'
        command = [
            'yt-dlp', '--ignore-config', '--no-playlist', '--no-progress',
            '--no-cache-dir', '--no-warnings', '--quiet', '--no-simulate',
            '--match-filter', '!is_live & !is_upcoming & duration < 86400',
            '--max-filesize', '25G', '--socket-timeout', '20', '--retries', '2',
            '-f', 'bv[height=720][fps=30][vcodec^=avc1]+ba/bv[height<=720]+ba/b[height<=720]',
            '--merge-output-format', 'mkv', '-o', str(output),
            '--', 'https://www.youtube.com/watch?v=' + video_id,
        ]
        try:
            subprocess.run(command, check=True, timeout=3600, stdin=subprocess.DEVNULL,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except (subprocess.SubprocessError, OSError):
            raise RuntimeError('YouTube import failed. Check access or use your exported video file.') from None
        files = [p for p in Path(tmp).glob('recording.*') if p.suffix in ('.mp4', '.webm', '.mkv')]
        if len(files) != 1 or not 100 < files[0].stat().st_size < 25 * 1024**3:
            raise RuntimeError('No complete recording available. Try the original file.')
        files[0].replace(destination)
