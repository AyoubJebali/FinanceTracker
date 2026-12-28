# Deployment — VPS Self-Hosting

This guide covers deploying FinanceTracker as a static SPA on a Linux VPS using **nginx**, with **Supabase** as the backend (hosted on supabase.com or self-hosted via Docker).

---

## Prerequisites

On the VPS (Ubuntu 22.04 / Debian 12 recommended):

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx certbot python3-certbot-nginx curl

# Install Node.js 20 via nvm (recommended)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
source ~/.bashrc
nvm install 20
node -v  # should print v20.x.x
```

---

## Step 1 — Build the App

On your **local machine**:

```bash
cd FinanceTracker

# Production env file — Vite bakes VITE_* variables at build time
# Either set them in your CI environment, or create the file locally:
cat > .env.production << 'EOF'
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-public-key>
EOF

npm install
npm run build   # outputs to dist/
```

---

## Step 2 — Copy Build to the Server

```bash
# Replace user@your-server and domain with your actual values
rsync -avz --delete dist/ user@your-server:/var/www/financetracker/
```

Or use `scp`:

```bash
scp -r dist/* user@your-server:/var/www/financetracker/
```

On the server, make sure the directory exists and nginx can read it:

```bash
sudo mkdir -p /var/www/financetracker
sudo chown -R www-data:www-data /var/www/financetracker
```

---

## Step 3 — Configure nginx

Create a new nginx server block:

```bash
sudo nano /etc/nginx/sites-available/financetracker
```

Paste the following (replace `yourdomain.com`):

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    root /var/www/financetracker;
    index index.html;

    # Critical: serve index.html for all routes (React Router history mode)
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Cache hashed static assets aggressively
    location ~* \.(js|css|woff2?|ttf|svg|png|jpg|ico)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Gzip compression
    gzip on;
    gzip_types text/plain text/css application/javascript application/json image/svg+xml;
    gzip_min_length 1024;
}
```

Enable the site:

```bash
sudo ln -s /etc/nginx/sites-available/financetracker /etc/nginx/sites-enabled/
sudo nginx -t          # check for config errors
sudo systemctl reload nginx
```

---

## Step 4 — SSL with Let's Encrypt

```bash
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

Certbot will automatically update the nginx config to redirect HTTP → HTTPS and set up certificate renewal. Verify auto-renewal:

```bash
sudo systemctl status certbot.timer
```

---

## Step 5 — Environment Variables

Vite bakes `VITE_` variables into the JavaScript bundle at build time. There are **no runtime env vars** for the frontend — the right values must be in `.env.production` before you run `npm run build`.

Required variables:

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL (e.g. `https://abc.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon/public key (safe to expose in frontend) |

Never commit `.env.production` to version control. Add it to `.gitignore`.

---

## Step 6 — Supabase

**Option A — Supabase Cloud (recommended):** Create a project at [supabase.com](https://supabase.com). No VPS configuration needed — Supabase is external. Your nginx only serves the React app; all DB/auth calls go directly from the browser to Supabase.

**Option B — Self-host Supabase on the same VPS:** Follow the [official Supabase self-hosting guide](https://supabase.com/docs/guides/self-hosting/docker). This requires Docker and significantly more server resources (2+ GB RAM). Run Supabase on a separate subdomain (e.g. `db.yourdomain.com`) and point `VITE_SUPABASE_URL` there.

**Password reset:** in Supabase go to **Authentication → URL Configuration**, set **Site URL** to your live address and add `https://yourdomain.com/reset-password` under **Redirect URLs**.

---

## Step 7 — Deploying Updates

Each time you push changes:

```bash
# Local machine
npm run build
rsync -avz --delete dist/ user@your-server:/var/www/financetracker/

# No nginx restart needed — static files are served directly
```

If nginx config changed:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

---

## Optional — GitHub Actions CI/CD

Automate build + deploy on every push to `main`.

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - run: npm ci

      - name: Build
        env:
          VITE_SUPABASE_URL: ${{ secrets.VITE_SUPABASE_URL }}
          VITE_SUPABASE_ANON_KEY: ${{ secrets.VITE_SUPABASE_ANON_KEY }}
        run: npm run build

      - name: Deploy to VPS
        uses: appleboy/scp-action@v0.1.7
        with:
          host: ${{ secrets.VPS_HOST }}
          username: ${{ secrets.VPS_USER }}
          key: ${{ secrets.VPS_SSH_KEY }}
          source: dist/
          target: /var/www/financetracker/
          strip_components: 1
          rm: true
```

Add secrets in **GitHub → Settings → Secrets and variables → Actions**:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VPS_HOST` — server IP or hostname
- `VPS_USER` — SSH username
- `VPS_SSH_KEY` — private key (corresponding public key must be in `~/.ssh/authorized_keys` on the VPS)

---

## Health Check

After deploying, verify everything works:

```bash
# Check the site loads
curl -I https://yourdomain.com

# Check React Router: a deep route should still return 200 with HTML
curl -I https://yourdomain.com/transactions

# Check SSL certificate
curl -vI https://yourdomain.com 2>&1 | grep "SSL certificate"
```

Expected: all three return HTTP 200 with `Content-Type: text/html`.
