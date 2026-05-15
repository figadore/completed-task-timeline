# PocketBase storage backend

This app can store completed tasks in PocketBase instead of browser localStorage.

## Collection

Create a PocketBase collection named `tasks` with these fields:

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | Text | yes | Completed task title |
| `completed_at` | Date | yes | Date/time the task was completed |

For a single-user private deployment, collection API rules can be open only on your trusted LAN/reverse-proxy path, or locked down later with PocketBase auth. For a public deployment, configure PocketBase auth before exposing write APIs.

## Environment variables

Copy `.env.example` to `.env.local` for local development or set these at build time in CI:

```sh
VITE_POCKETBASE_URL=https://tasks.example.com
VITE_POCKETBASE_COLLECTION=tasks
```

If `VITE_POCKETBASE_URL` is unset, the app falls back to the original browser localStorage behavior so it still runs without a backend.

## Proxmox/LXC deployment sketch

Recommended layout in an unprivileged LXC:

```text
/opt/completed-task-timeline/
  pocketbase
  pb_public/     # Vite dist files

/var/lib/pocketbase/pb_data/  # SQLite database and PocketBase state
```

Run PocketBase as a systemd service:

```ini
[Unit]
Description=PocketBase Completed Tasks
After=network.target

[Service]
User=pocketbase
Group=pocketbase
WorkingDirectory=/opt/completed-task-timeline
ExecStart=/opt/completed-task-timeline/pocketbase serve --http=0.0.0.0:8090 --dir=/var/lib/pocketbase/pb_data
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Build and copy the app into `pb_public`:

```sh
VITE_POCKETBASE_URL=https://tasks.example.com npm run build
rsync -av dist/ root@completed-tasks:/opt/completed-task-timeline/pb_public/
```

Point OPNsense HAProxy at `http://<lxc-ip>:8090`.

Back up `/var/lib/pocketbase/pb_data`.
