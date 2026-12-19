# MongoDB Atlas Integration

## Backend variable

Set `MONGODB_URI` in the backend environment:

```text
mongodb+srv://<database-user>:<reset-password>@<cluster-host>/pulsewatch
```

`MONGO_URI` remains supported as a backward-compatible fallback. `MONGODB_URI` takes precedence.

## Local setup

```bash
cd backend
cp .env.example .env
```

Fill `.env` with:

```text
MONGODB_URI=<your-new-atlas-uri>
JWT_SECRET=<32-plus-character-random-secret>
CLIENT_URL=http://localhost:5173
ALLOW_PRIVATE_URLS=false
NODE_ENV=development
PORT=5000
```

Test the database and start the server:

```bash
npm install
npm run test:mongo
npm run dev
```

## Render setup

Add these environment variables to the backend service:

```text
MONGODB_URI=<your-new-atlas-uri>
JWT_SECRET=<32-plus-character-random-secret>
CLIENT_URL=<your-vercel-url>
ALLOW_PRIVATE_URLS=false
NODE_ENV=production
PORT=10000
```

In MongoDB Atlas:

1. Reset the database password before deployment.
2. Add Render network access if IP allowlisting is enabled.
3. Allow the database user access only to the required database and collections.
4. Use the Atlas SRV URI from the cluster connection dialog.

The backend waits for a successful Mongoose connection before listening. It uses a 10-second server-selection timeout and does not log connection credentials.

## Verified status

- Mongoose and database startup code use `MONGODB_URI`.
- `MONGO_URI` remains available as a backward-compatible fallback.
- `npm run test:mongo` was executed and returned:

```json
{"success":false,"error":"Invalid environment configuration: MONGODB_URI or MONGO_URI is required"}
```

- A live Atlas connection could not be completed because no valid new URI was supplied.
