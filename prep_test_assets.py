"""Download the public image and exact model files used by the browser fixture."""
import concurrent.futures
import json
from pathlib import Path
import subprocess
import sys
dest=Path(sys.argv[1])
dest.mkdir(parents=True,exist_ok=True)
model="https://storage.googleapis.com/tfjs-models/savedmodel/ssdlite_mobilenet_v2/"
urls=[
 "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js",
 "https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js",
 "https://raw.githubusercontent.com/scikit-image/scikit-image/v0.24.0/skimage/data/coffee.png",
 model+"model.json",
]
def download(u):
 filename=u.rsplit("/",1)[1]
 subprocess.run(["curl","-LfsS","--retry","2","--max-time","30","-o",str(dest/filename),u],check=True)
with concurrent.futures.ThreadPoolExecutor(5) as pool:
 list(pool.map(download,urls))
 names=[x for g in json.loads((dest/"model.json").read_text())["weightsManifest"] for x in g["paths"]]
 assert all(Path(n).name==n for n in names)
 list(pool.map(download,(model+n for n in names)))
