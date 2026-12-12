"""Fetch the CC0 VSCO 2 CE session players used by the Containment score."""

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[3]
SESSION = ROOT / "artifacts/audio-score"
SAMPLES = SESSION / "vsco"
SOURCE = "https://raw.githubusercontent.com/sgossner/VSCO-2-CE/440300901dfe9275fd84e0b7763af1f8443ae62e/"

# VSCO uses different octave naming conventions between instruments.
BANKS = {
    "felt": ("Keys/Upright Nr1/UR1_{}_pp_RR1", "C2 G2 C3 G3 C4 G4 C5 G5"),
    "bow": ("Strings/Cello Section/susvib/susvib_{}_v1_1", "C1 E1 G1 B1 D2 F2 A2 C3 E3 G3"),
    "short": ("Strings/Cello Section/spic/spic_{}_v2_RR1", "C1 E1 G1 B1 D2 F2 A2 C3 E3"),
    "short2": ("Strings/Cello Section/spic/spic_{}_v2_RR2", "C1 E1 G1 B1 D2 F2 A2 C3 E3"),
    "viola": ("Strings/Viola Section/susvib/ViolaEns_susvib_{}_v1_1", "G2 B2 D3 F3 A3 C4 E4 G4"),
    "high": ("Strings/Violin Section/susVib/VlnEns_susVib_{}_v1", "G2 B2 D3 F#3 A3 C4 E4 G4"),
    "horn": ("Brass/F Horn/sus/MOHorn_sus_{}_v2_1", "C1 G1 A#1 D2 F2 A2 C3"),
    "brass": ("Brass/Tenor Trombone/sus/tenortbn_sus_{}_v2_1", "A#0 D#1 F1 A#1 D2 F2 C3"),
}
DRUMS = {
    "boom": "drums/bass/bdrum_fff_1",
    "floor": "drums/bass/bdrum3_fff_1",
    "snare": "drums/snare/drum1/snare1_f_2",
    "rim": "drums/snare/drum1/snare1_click2",
    "hide": "drums/snare/drum1/snare1_nosnare_fff_2",
    "tom": "drums/tenor/tenor_higher/tenorH_ff_2",
    "skin": "drums/other/ethnic/congo/muted/ethnicLow_hit_f_1",
    "gong": "varMetal/Gong/gong_hit_mf",
    "air": "varMetal/Cymbals/susp/susp_hit_softmall_f",
    "scrape": "varMetal/Cymbals/susp/susp_FX_scrape_1",
}


def download(entry):
    name, src = entry
    file = SAMPLES / (name + ".wav")
    if not file.exists():
        temp = file.with_suffix(".part")
        subprocess.run(
            ["curl", "-fsSL", "--retry", "3", SOURCE + quote(src + ".wav"), "-o", temp], check=True
        )
        temp.replace(file)


if __name__ == "__main__":
    SAMPLES.mkdir(parents=True, exist_ok=True)
    jobs = [(key + n, fmt.format(n)) for key, (fmt, notes) in BANKS.items() for n in notes.split()]
    jobs.extend((key, "VSCO 1 Percussion/" + src) for key, src in DRUMS.items())
    with ThreadPoolExecutor(5) as pool:
        list(pool.map(download, jobs))
