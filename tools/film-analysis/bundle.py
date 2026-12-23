"""Build the local experiment in memory. Never write private data to public assets."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent


def sources(extension, names):
    return '\n'.join((HERE / (name + extension)).read_text() for name in names.split())


def javascript(film):
    data = json.dumps(film, separators=(',', ':'), allow_nan=False)
    body = sources('.js', 'stats player overlay full lab-ui')
    return "(()=>{\n'use strict'\nconst reviewData=" + data + '\n' + body + '\n})()\n'


def stylesheet():
    return sources('.css', 'stats lab full studio overlay')
