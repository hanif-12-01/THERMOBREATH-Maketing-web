"""Serve the static build on loopback with byte ranges for video seeking."""

import os
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


PROJECT = Path(__file__).resolve().parents[1]
BYTE_RANGE = re.compile(r"bytes=(\d*)-(\d*)", re.ASCII)


def resolve_byte_range(match, size):
    if match is None or size == 0:
        return None
    first, last = match.groups()
    if first:
        start = int(first)
        end = min(int(last) if last else size - 1, size - 1)
    elif last:
        start = max(0, size - int(last))
        end = size - 1
    else:
        return None
    return (start, end) if start <= end else None


class PreviewHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        self.range_length = None
        range_header = self.headers.get("Range", "")
        if self.command != "GET" or not range_header.startswith("bytes=") or "," in range_header:
            return super().send_head()

        directory = Path(self.directory).resolve()
        path = Path(self.translate_path(self.path)).resolve()
        if path.suffix.lower() not in {".mp4", ".webm"} or not path.is_file():
            return super().send_head()
        if not path.is_relative_to(directory):
            self.send_error(404)
            return None

        try:
            source = path.open("rb")
        except OSError:
            self.send_error(404)
            return None
        metadata = os.fstat(source.fileno())
        last_modified = self.date_time_string(metadata.st_mtime)
        if_range = self.headers.get("If-Range")
        if if_range and if_range != last_modified:
            source.close()
            return super().send_head()

        size = metadata.st_size
        match = BYTE_RANGE.fullmatch(range_header.strip())
        # Guard integer conversion against arbitrarily long digits.
        selection = resolve_byte_range(match, size) if len(range_header) <= 48 else None
        if selection is None:
            source.close()
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None

        start, end = selection
        self.range_length = end - start + 1
        source.seek(start)
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(str(path)))
        self.send_header("Content-Length", str(self.range_length))
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Last-Modified", last_modified)
        self.end_headers()
        return source

    def copyfile(self, source, outputfile):
        if self.range_length is None:
            super().copyfile(source, outputfile)
            return

        remaining = self.range_length
        try:
            while remaining:
                chunk = source.read(min(remaining, 64 * 1024))
                if not chunk:
                    break
                outputfile.write(chunk)
                remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError):
            # Browsers can abandon an active response when the user seeks.
            pass


if __name__ == "__main__":
    serve_directory = partial(PreviewHandler, directory=PROJECT / "dist")
    with ThreadingHTTPServer(("127.0.0.1", 4173), serve_directory) as server:
        print("Preview Aethera tersedia di http://127.0.0.1:4173/", flush=True)
        server.serve_forever()
