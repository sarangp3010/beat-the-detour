# Private board studio

The combined server listens only on `127.0.0.1:5173`. It serves the public game at `/` and checks credentials before passing any `/admin/` page, asset, or data request to the dashboard. Without a valid local credential file, all `/admin/` requests return 503.

Create `.admin.local.json` at the repository root with a username and a password of at least 12 characters. The file is ignored by Git. The following setup prompts for the password without echoing it:

```sh
cd /path/to/beat-the-detour/web
python3 -c '
import getpass, json, os
username = input("Admin username: ").strip()
password = getpass.getpass("Admin password (12+ characters): ")
if not username or len(password) < 12:
    raise SystemExit("A username and a password of at least 12 characters are required.")
fd = os.open("../.admin.local.json", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
with os.fdopen(fd, "w") as file:
    json.dump({"username": username, "password": password}, file)
'
npm run dev
```

Open http://127.0.0.1:5173/admin/ to use the themed sign-in page. Enter the username and password from your local file. The dashboard has a **Log out** button; its session expires after eight hours. Restart the server after changing credentials. To keep the credential file elsewhere, set `BTD_ADMIN_CONFIG` to its absolute path. The server does not print the password.

The dashboard reads Campaign and Daily boards from `app/src/`. Drafts stay in memory until exported as JSON. Importing a draft does not change shipped boards. The solver distinguishes an unsolvable board from a three-second timeout.

For remote private use, build the public game and dashboard with `npm run build` and `npm run build:dashboard`, then run `npm run serve:private` with `BTD_ADMIN_CONFIG` pointing to a protected file outside the site. Keep the Node listener on localhost and put an HTTPS reverse proxy in front of it. Forward `/`, `/levels/`, and `/admin/` unchanged so both public and private routes share one HTTPS origin. Only expose the proxy's HTTPS address; never publish the dashboard on GitHub Pages or route traffic directly to port 5173.

The [web server guide](../README.md#hosting-both-routes-over-https) includes a one-domain Caddy example.

Run `npm run test:admin` from `web/` to check the gate, and `npm run build:dashboard` to typecheck and build the dashboard separately.
