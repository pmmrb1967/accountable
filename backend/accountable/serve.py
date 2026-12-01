"""Start the API server: python -m accountable.serve"""

import uvicorn

from accountable import config

if __name__ == "__main__":
    uvicorn.run(
        "accountable.main:create_app",
        factory=True,
        host="127.0.0.1",
        port=config.api_port(),
    )
