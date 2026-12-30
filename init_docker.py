from pathlib import Path
from secrets import token_urlsafe

env = Path(__file__).with_name(".env")
if not env.exists():
    env.touch(mode=0o600, exist_ok=False)
    env.write_text(f"TASKFLOW_SECRET={token_urlsafe(64)}\nTASKFLOW_DB_PASSWORD={token_urlsafe(32)}\n")
