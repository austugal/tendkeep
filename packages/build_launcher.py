"""Build the unpacked Chromium launcher ZIP; it is not a signed store package."""
from pathlib import Path
import sys
import zipfile

src=Path(__file__).parent/"chromium"
out=Path(sys.argv[1]) if len(sys.argv)>1 else Path("TendKeep-launcher.zip")
with zipfile.ZipFile(out,"w",compression=zipfile.ZIP_DEFLATED) as z:
    for name in ("manifest.json","popup.html","popup.css","popup.js","icon.png"):
        item=zipfile.ZipInfo(name,date_time=(2020,1,1,0,0,0))
        item.compress_type=zipfile.ZIP_DEFLATED
        z.writestr(item,(src/name).read_bytes())
print(out)
