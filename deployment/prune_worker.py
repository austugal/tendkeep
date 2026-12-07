"""Run an hourly expiry purge, retry a failed run, and expose failures in service logs."""
import logging
import os
import time
from server import prune

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
if __name__ == "__main__":
    path = os.environ["TENDKEEP_DB"]
    while True:
        try:
            logging.info("Retention pass completed; expired records removed: %d", prune(path))
        except Exception:
            logging.error("Retention pass failed; retrying in 60 seconds.", exc_info=True)
            time.sleep(60)
        else:
            time.sleep(3600)
