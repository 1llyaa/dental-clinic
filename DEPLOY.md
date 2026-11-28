# Deploy — static hosting over FTPS

The site is pure static files (`npm run build` → `dist/`). Every push to `main` deploys automatically via GitHub
Actions once the build passes. Other branches and PRs only build, they never deploy.

## How it works

`.github/workflows/ci.yml`:

1. **build** — `npm ci`, `npm run build`, checks key files exist in `dist/`, uploads `dist/` as an artifact
   (including `.htaccess` files).
2. **deploy** (only on `main`) — mirrors `dist/` into the web root over FTPS:
   `lftp mirror --reverse --delete`. Remote files that are no longer in `dist/` are deleted (old hashed assets etc.).
   Excluded from upload and delete: `.well-known/` (certificate validation) and the Wedos-owned folders
   `domains/` and `subdom/` that live next to the site in `www/`.

`--delete` means **everything in `www/` that isn't in `dist/` and isn't excluded gets removed**. If something new
ever has to live in `www/` next to the site, add it to the `--exclude-glob` list in `ci.yml` first.

## Apache config (in `public/`, shipped with the build)

- `public/.htaccess` — HTTPS redirect, `www` → apex (`dentiyak.com`, matches `site` in `astro.config.mjs`),
  `ErrorDocument 404 /404.html`, security headers, long cache for `/_astro/*`, no-cache for HTML, gzip.
- `public/{en,de,it}/.htaccess` — localized 404 page per language.

Non-Apache hosts ignore these files.

## One-time setup

The domain `dentiyak.com` stays registered at Squarespace; only its DNS points to Wedos.

1. **Wedos LowCost**: `dentiyak.com` is the hosting's main domain; its web root is `www/` itself (not
   `www/domains/…`). Internal test address: `http://408476.w76.wedos.ws/` (no HTTPS redirect there).
2. **GitHub → Settings → Environments → New environment `production`**, add secrets:
   - `FTP_HOST` — `408476.w76.wedos.net`
   - `FTP_USER` — `w408476`, `FTP_PASSWORD` — its password
   - `FTP_REMOTE_DIR` — `/www/`
3. **GitHub → Settings → Branches**: protect `main`, require the `build` check.
4. **Dry run**: Actions → CI → Run workflow on `main` with **dry run** checked. Read the log: only paths under the
   web root, no unexpected deletes. Then run it again unchecked (or push to `main`) for the real deploy.
   The site is now on Wedos, but visitors still reach the old host until DNS changes.
5. **Squarespace DNS** (a few hours earlier, lower TTL to ~300 s):
   - `A` `@` → `46.28.105.160`, `AAAA` `@` → `2a02:2b88:1:4::146`
   - `www` → `CNAME dentiyak.com` (or `A` to the same IP)
   - **Leave `MX` / `TXT` records alone** — they carry email.
6. **Once DNS resolves to Wedos**: enable Let's Encrypt for `dentiyak.com` + `www.dentiyak.com` in Wedos admin.
   `.htaccess` redirects all traffic to HTTPS, so do this right after the DNS switch.

Actions → CI → Run workflow (dry run unchecked) redeploys the current `main` without a new commit.

## Manual fallback

```sh
npm ci && npm run build
lftp -u USER ftp://HOST -e "set ftp:ssl-force true; mirror --reverse --delete --verbose \
  --exclude-glob .well-known/ --exclude-glob domains/ --exclude-glob subdom/ dist/ /www/; quit"
```

FileZilla / WinSCP: upload the **contents** of `dist/` including hidden `.htaccess` files. Use plain upload
(overwrite), not synchronise-with-delete.
