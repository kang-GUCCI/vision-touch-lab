from pathlib import Path

import streamlit as st

ASSETS = Path(__file__).parent / "static"

st.set_page_config(page_title="VISION → TOUCH LAB", page_icon="🤖", layout="wide")

st.html("""
<style>
  .stApp {background: #101218}
  [data-testid="stHeader"] {display: none}
  .stMainBlockContainer {max-width: 1456px; padding: 0 2.8rem 2rem}
  @media(max-width: 650px) {
    .stMainBlockContainer {padding: 0 1rem 1rem}
  }
</style>
""")

workbench = st.components.v2.component(
    "vision_touch_workbench",
    html=(ASSETS / "lab.html").read_text(encoding="utf-8"),
    css=(ASSETS / "lab.css").read_text(encoding="utf-8"),
    js="\n".join(
        (ASSETS / name).read_text(encoding="utf-8")
        for name in ("model.js", "graphics.js", "lab.js")
    ),
)
workbench(key="vision_touch_lab")
