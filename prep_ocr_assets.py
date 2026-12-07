"""Install immutable, verified OCR assets into a TendKeep static site directory."""
import argparse
import base64
import hashlib
import hmac
from io import BytesIO
from pathlib import Path
import tarfile
from urllib.request import urlopen

PACKAGES = (
    ("base", "tesseract.js/-/tesseract.js-6.0.1.tgz",
     "/sPvMvrCtgxnNRCjbTYbr7BRu0yfWDsMZQ2a/T5aN/L1t8wUQN6tTWv6p6FwzpoEBA0jrN2UD2SX4QQFRdoDbA==", {
        "dist/tesseract.min.js": "tesseract.min.js",
        "dist/worker.min.js": "worker.min.js",
        "dist/tesseract.min.js.LICENSE.txt": "tesseract.min.js.LICENSE.txt",
        "dist/worker.min.js.LICENSE.txt": "worker.min.js.LICENSE.txt",
        "LICENSE.md": "tesseract-LICENSE.md",
     }),
    ("core", "tesseract.js-core/-/tesseract.js-core-6.0.0.tgz",
     "1Qncm/9oKM7xgrQXZXNB+NRh19qiXGhxlrR8EwFbK5SaUbPZnS5OMtP/ghtqfd23hsr1ZvZbZjeuAGcMxd/ooA==", {
        "tesseract-core-lstm.wasm.js": "tesseract-core-lstm.wasm.js",
        "LICENSE": "tesseract-core-LICENSE.txt",
     }),
    ("lang", "@tesseract.js-data/eng/-/eng-1.0.0.tgz",
     "mbTumm6KQPUHyzTPQaF3ObXYnx0SqqfV2nabqFVQBwD6Kl7PhGSLSzOlfFTWy0P3BjghaSKA2W9GB19Jk+ZcTg==", {
        "4.0.0_best_int/eng.traineddata.gz": "eng.traineddata.gz",
        "README.md": "eng-package-README.md",
     }),
)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path)
    parser.add_argument("--package-dir", type=Path, help="Pre-fetched base.tgz, core.tgz, lang.tgz (same integrity pin)")
    args = parser.parse_args()
    out = args.site / "vendor" / "ocr"
    out.mkdir(parents=True, exist_ok=True)
    for name, path, integrity, members in PACKAGES:
        if args.package_dir:
            blob=(args.package_dir / (name+".tgz")).read_bytes()
        else:
            with urlopen("https://registry.npmjs.org/" + path, timeout=60) as response:
                blob = response.read(32*1024*1024 + 1)
        if len(blob)>32*1024*1024 or not hmac.compare_digest(hashlib.sha512(blob).digest(),base64.b64decode(integrity)):
            raise ValueError(f"OCR package integrity mismatch: {name}")
        with tarfile.open(fileobj=BytesIO(blob), mode="r:gz") as archive:
            for src, dst in members.items():
                member=archive.getmember("package/"+src)
                if not member.isfile() or member.size > 12*1024*1024:
                    raise ValueError(f"Unexpected OCR asset: {src}")
                with archive.extractfile(member) as f:
                    (out / dst).write_bytes(f.read())
    (out / "NOTICE.txt").write_text(
        "Tesseract.js 6.0.1 and Tesseract.js-core 6.0.0: Apache-2.0; see accompanying licenses.\n"
        "English language data distributed by @tesseract.js-data/eng 1.0.0; see package README.\n"
        "Upstream Tesseract training data: https://github.com/tesseract-ocr/tessdata_best (Apache-2.0).\n"
    )
if __name__=="__main__":
    main()
