# Private board studio

The admin server listens only on `127.0.0.1:5174` and serves `/admin/`. It checks credentials before passing any page, asset, or data request to Vite. Without a valid local credential file, all `/admin/` requests return 503.

Create `.admin.local.json` at the repository root with a username and a password of at least 12 characters. The file is ignored by Git. The following setup prompts for the password without echoing it:

```sh
cd /path/to/beat-the-detour
python3 - <<'PY'
import getpass, json, os
username = input('Admin username: ').strip()
password = getpass.getpass('Admin password (12+ characters): ')
if not username or len(password) < 12:
    raise SystemExit('Username and a password of at least 12 characters are required.')
fd = os.open('.admin.local.json', os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
with os.fdopen(fd, 'w') as file:
    json.dump({'username': username, 'password': password}, file)
PY
cd web
npm run dashboard
```

Open http://127.0.0.1:5174/admin/. Restart the server after changing credentials. To keep the credential file elsewhere, set `BTD_ADMIN_CONFIG` to its absolute path. The server does not print the password.

The dashboard reads Campaign and Daily boards from `app/src/`. Drafts stay in memory until exported as JSON. Importing a draft does not change shipped boards. The solver distinguishes an unsolvable board from a three-second timeout.

For remote private use, run `npm run dashboard` separately on the server with `BTD_ADMIN_CONFIG` pointing to a protected file outside the public site. Keep its listener on localhost and put an HTTPS reverse proxy in front of `/admin/`. Only expose the proxy's HTTPS address; never publish the dashboard on GitHub Pages or route traffic directly to port 5174.

Run `npm run test:admin` from `web/` to check the gate, and `npm run build:dashboard` to typecheck and build the dashboard separately.
