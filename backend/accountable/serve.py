"""Start the server: python -m accountable.serve

Local mode (npm run dev) answers on 127.0.0.1 at ACCOUNTABLE_API_PORT; Supabase mode
(npm start, Render) on 0.0.0.0 at PORT, serving the built frontend too.
"""

import uvicorn

from accountable import config

if __name__ == "__main__":
    try:
        settings = config.load()
    except config.SettingsError as error:
        raise SystemExit(str(error)) from None
    uvicorn.run(
        "accountable.main:create_app",
        factory=True,
        host=settings.host,
        port=settings.port,
    )
