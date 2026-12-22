import base64
import re
from pathlib import Path

svg = Path(r"c:\Users\felly\OneDrive\Desktop\elevaris.io\jrlogo.svg").read_text(encoding="utf-8")
matches = list(re.finditer(r'xlink:href="data:image/(png|jpeg|jpg|webp);base64,([^"]+)"', svg))
print("images", len(matches))
out_dir = Path(r"c:\Users\felly\OneDrive\Desktop\elevaris.io\public\brands")
out_dir.mkdir(parents=True, exist_ok=True)
for index, match in enumerate(matches):
    data = base64.b64decode(match.group(2))
    path = out_dir / f"jr-diesel-embed-{index}.png"
    path.write_bytes(data)
    print(index, match.group(1), len(data), path)
