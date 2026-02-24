# TradeStack Backend (Supabase proxy)

This lightweight Express backend acts as a secure proxy and API layer for the TradeStack frontend and integrates with Supabase using the `service_role` key.

Features
- Verifies Supabase JWTs
- Creates and lists stores, products, orders, invitations
- Uses Supabase Admin (service role) key to perform server-side actions

## Quick start

### 1. Configure Supabase credentials

Copy `.env.example` to `.env` in the project root and fill in your real values:

**Unix/macOS/Linux:**
```bash
cp .env.example .env
```

**Windows (PowerShell / CMD):**
```powershell
copy .env.example .env
```

Then open `.env` and replace the placeholder values:

| Variable | Where to find it |
|---|---|
| `SUPABASE_URL` | Supabase dashboard → Project Settings → API → **Project URL** |
| `SUPABASE_SERVICE_KEY` | Supabase dashboard → Project Settings → API → **service_role** key |

> ⚠️ Never expose `SUPABASE_SERVICE_KEY` in client-side code. It has full database access.

### 2. Install dependencies

```bash
npm install
```

### 3. Run the server

```bash
npm run dev
```

The server listens on `http://localhost:4000` by default. API base: `http://localhost:4000/api`

### 4. Verify the connection

```bash
curl http://localhost:4000/api/status
```

Expected output when configured correctly:

```json
{"ok":true,"supabase":"connected","mode":"live"}
```

If you see `"supabase":"not configured"` the `.env` file is missing or still contains placeholder values.

## Production deployment

1. Ensure `.env` is configured with your production Supabase credentials (same steps as Quick start above).

2. Install dependencies:

	```bash
	npm install
	```

3. Start the server:

	```bash
	npm start
	```

4. Point your frontend or API clients at your deployed server URL, for example: `https://your-domain.com/api`.

## Notes

- The `supabase/schema.sql` file contains recommended table definitions. Run it in your Supabase SQL editor.
- The backend uses `supabase.auth.getUser(token)` to verify incoming Bearer tokens and attach `req.user`.

