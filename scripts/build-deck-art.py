"""Build the static artwork index with Python 3 and Pillow. Run from the repo root."""
import base64
import io
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen

from PIL import Image

CATALOG = "https://dillonzer.github.io/data/cards.json"
IMAGE_HOST = "https://pkmn-tcg-api-images.sfo2.cdn.digitaloceanspaces.com/"
OUTPUT = Path("public/deck-art.json")


def fingerprint(card):
    url = card["imageUrlHiRes"]
    if not url.startswith(IMAGE_HOST):
        return None
    for attempt in range(2):
        try:
            with urlopen(url, timeout=15) as response:
                image = Image.open(io.BytesIO(response.read())).convert("RGB")
            # Keep the artwork region in sync with sampleArt in deck-photo.ts.
            w, h = image.size
            sample = image.resize((10, 7), Image.Resampling.BOX,
                                  box=(w * .11, h * .12, w * .89, h * .46))
            return base64.b64encode(sample.tobytes()).decode("ascii")
        except (OSError, ValueError):
            if attempt:
                return None


def main():
    with urlopen(CATALOG, timeout=60) as response:
        cards = json.load(response)
    sets = {}
    for card in cards:
        code = card["set"].get("ptcgoCode")
        if code and card.get("imageUrlHiRes"):
            sets.setdefault(code, []).append(card)
    # Scarlet & Violet and Mega Evolution era (including basic Energy).
    selected = {key for key in sets if (sets[key][0]["set"].get("releaseDate") or "") >= "2023-03-31"}
    targets = [card for key in sorted(selected) for card in sets.get(key, [])]
    previous = json.loads(OUTPUT.read_text(encoding="utf8")) if OUTPUT.exists() else {}
    missing = [card for card in targets if card["id"] not in previous]
    with ThreadPoolExecutor(max_workers=8) as pool:
        results = pool.map(fingerprint, missing)
        previous.update({card["id"]: value for card, value in zip(missing, results) if value})
    index = {card["id"]: previous[card["id"]] for card in targets if card["id"] in previous}
    print(sorted(selected), len(index), "of", len(targets))
    if len(index) < max(100, len(targets) * .85):
        raise RuntimeError("Insufficient scan coverage")
    OUTPUT.write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    main()
