"""Install the MIT-licensed UPerNet ONNX export after validating its digest."""
from pathlib import Path
import hashlib
import os
import shutil

target = Path(".local/upernet.onnx")
target.parent.mkdir(exist_ok=True)
os.environ.setdefault("HF_HOME", str(target.parent.resolve() / "hf"))
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
from huggingface_hub import hf_hub_download

digest = "fea729ab6c5d338bc79ad3d986b073e6faa12c97255eafd78a1f7145326e534e"


def verify(path):
    with open(path, "rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest() == digest


if not target.exists() or not verify(target):
    path = hf_hub_download(
        repo_id="JElvis/upernet-convnext-tiny-ade-onnx",
        filename="model.onnx",
        revision="a8e2807c3479bc617b37d8ed53e68660b3fa1ebb",
    )
    if not verify(path):
        raise ValueError("Unexpected model checksum")
    staging = target.with_suffix(".partial")
    shutil.copyfile(path, staging)
    staging.replace(target)

print("Verified", target)
