# ApplyTrack

ApplyTrack is a MERN (MongoDB, Express, React, Node.js) application for tracking job and internship applications. Each signed-in user manages their own list of applications: the company and role applied to, the type of position, where and when they applied, salary, notes, and a pipeline status from wishlist through applied, interview, and offer to rejected or ghosted. Status changes are recorded in a per-application history, and the API can report aggregate counts per status, a response rate, and overdue follow-ups. The web client provides registration, login, and a searchable, filterable, paginated applications table with per-row status changes; creating and editing applications is currently done through the API only.

## Features

- **JWT authentication**: register and log in to receive a JSON Web Token, stored by the client in `localStorage` and sent as an `Authorization: Bearer <token>` header on protected requests. Passwords are hashed with bcryptjs (10 rounds) in a Mongoose pre-save hook and are never returned by the API (`select: false` on the password field). The client clears the token and redirects to the login page on any 401 response.
- **Applications CRUD**: full create, read, update, and delete endpoints for applications under `/api/applications`, including a dedicated `PATCH /api/applications/:id/status` endpoint for status changes. Every query is scoped to the authenticated user; requesting another user's application returns 404.
- **Filters and search**: the list endpoint accepts `status` and `type` filters, a `q` parameter for case-insensitive search on company and role (regex characters in the input are escaped), and a `sort` parameter restricted to a whitelist of fields (`company`, `role`, `status`, `type`, `appliedDate`, `followUpDate`, `salary`, `createdAt`, `updatedAt`), with a leading `-` for descending order. Invalid filter values are ignored rather than causing an error.
- **Pagination**: the list endpoint accepts `page` and `limit` parameters (`limit` is clamped to a maximum of 50, default 20) and returns `items`, `total`, `page`, and `pages`. The client requests 20 per page and shows Previous/Next controls.
- **Stats endpoint**: `GET /api/applications/stats` runs a single MongoDB `$facet` aggregation that returns the count per status, the total number of applications, a response rate (applications in `oa`, `interview`, `offer`, or `rejected` divided by all non-wishlist applications; 0 when there are none), and the number of overdue follow-ups (`followUpDate` in the past while the status is not `offer`, `rejected`, or `ghosted`). All seven statuses are present in the response, defaulting to 0. The endpoint exists server-side; the client does not currently call it.
- **Status history**: each application keeps a `statusHistory` array of `{status, changedAt}` entries. A Mongoose pre-save hook appends an entry when the document is created and whenever the status actually changes; saving with an unchanged status does not add a duplicate entry.
- **Status badges in the UI**: each row of the applications table shows a colored badge for the current status (blue for `applied`, amber for `interview`, green for `offer`, red for `rejected`, gray for `ghosted`, with colors also defined for `wishlist` and `oa`) next to the status dropdown that updates the application.

## Tech stack

Server (`server/package.json`):

- Node.js (ES modules, `"type": "module"`)
- Express 5
- Mongoose 9 / MongoDB
- JSON Web Tokens (`jsonwebtoken`)
- bcryptjs (password hashing)
- Zod 4 (`zod/v4` imports) for request validation
- helmet (security headers), cors, morgan (request logging), dotenv
- `express-rate-limit` is listed as a dependency but is not imported anywhere in the current code

Client (`client/package.json`):

- React 18 and React DOM 18
- React Router DOM 7
- Axios 1 (single configured instance in `src/api/axios.js`)
- Vite 6 with `@vitejs/plugin-react`
- Plain CSS in a single `src/index.css` using CSS variables; no CSS framework and no other styling dependencies

## Architecture

### Folder structure

Server:

```
server/
  server.js                  Entry point: loads env, connects to MongoDB, starts listening
  app.js                     Express app: middleware, route mounting, 404 and error handlers
  controllers/
    authController.js        register, login, getMe
    applicationController.js list, create, get, update, status update, delete, stats
  middleware/
    protect.js               Bearer-token verification; attaches req.user
    errorHandler.js          Central error mapping to HTTP responses
  models/
    User.js                  User schema, password hashing, comparePassword
    Application.js           Application schema, status history hook, indexes
  routes/
    auth.js                  /api/auth routes
    applications.js          /api/applications routes (all protected)
  validators/
    auth.js                  Zod schemas for register/login, validate() middleware
    application.js           Zod schemas for create/update/status
```

Client:

```
client/
  index.html
  vite.config.js
  .env.example
  src/
    main.jsx                 React root, BrowserRouter
    App.jsx                  Route definitions
    index.css                All styles (CSS variables, plain CSS)
    api/
      axios.js               Axios instance, token interceptors, error helper
    components/
      Header.jsx             App name, user name, Log out button
      ProtectedRoute.jsx     Redirects to /login when no token is stored
      ApplicationRow.jsx     One table row, status badge and dropdown
      Pagination.jsx         Previous/Next controls
    pages/
      Login.jsx
      Register.jsx
      Applications.jsx       Protected applications list page
```

### Request flow

1. The client calls the API through the axios instance in `client/src/api/axios.js`. A request interceptor attaches `Authorization: Bearer <token>` from `localStorage` when a token is present. A response interceptor clears the stored token and user and redirects to `/login` on any 401.
2. On the server, `app.js` applies helmet, morgan, cors (restricted to `CLIENT_URL` when set), and JSON/urlencoded body parsing, then mounts the auth router at `/api/auth` and the applications router at `/api/applications`, followed by the 404 handler and the central error handler.
3. Application routes are wrapped in the `protect` middleware, which verifies the Bearer token with `JWT_SECRET`, loads the user without the password field, and attaches it as `req.user`. Invalid, expired, or malformed tokens are passed to the error handler and returned as 401.
4. Mutating routes run Zod validation (`validate(schema)` middleware) before the controller. Controllers scope every application query to `req.user._id`; a document that does not belong to the caller returns 404 so its existence is not disclosed.
5. `server.js` connects to MongoDB first and only then calls `app.listen`. It is responsible only for the database connection and starting the HTTP server.

Successful responses use `{ success: true, data: ... }`. Error responses use:

```json
{ "success": false, "error": { "message": "..." } }
```

Zod validation errors also include the issues array at `error.issues`. The health endpoint is the exception: `GET /api/health` returns `{ server, timestamp, mongoConnection }` directly.

### Error handling

All errors funnel into `server/middleware/errorHandler.js`, which maps error types to status codes:

| Error | Status | Source |
| --- | --- | --- |
| Zod validation failure | 400 | `ZodError`; message joins `error.issues` |
| Mongoose `CastError` (e.g. malformed ObjectId) | 400 | Invalid `:id` in a path |
| Mongoose `ValidationError` | 400 | Schema validation messages joined |
| Mongo duplicate key (code 11000) | 409 | Duplicate email on register |
| JWT invalid, expired, or not yet valid | 401 | `JsonWebTokenError`, `TokenExpiredError`, `NotBeforeError` |
| Anything else | 500 | `err.statusCode` is honored when present |

Unknown routes return 404 with the standard error shape.

### Authentication

- `POST /api/auth/register` and `POST /api/auth/login` return `{ user, token }` in `data`. The token payload is `{ id }` (the user id) signed with `JWT_SECRET`, expiring after `JWT_EXPIRES_IN` (default `7d`).
- Login looks the user up with `.select("+password")` because the password field is `select: false`, then compares with bcrypt via `comparePassword`. A wrong email or password returns 401 with a generic message.
- `protect` rejects requests without a Bearer token with 401 ("Not authorized, no token") and requests whose token user no longer exists with 401. There is no token refresh or revocation: a token stays valid until it expires or the user is deleted.
- On the client, `ProtectedRoute` only checks that a token exists in `localStorage`; a stale token is cleared by the axios 401 handler on the next API call.

### Data model

**User** (`server/models/User.js`, timestamps enabled):

| Field | Type | Notes |
| --- | --- | --- |
| `name` | String | Required, trimmed, 2–50 characters |
| `email` | String | Required, unique, lowercased, trimmed, must match a simple email pattern |
| `password` | String | Required, minimum 6 characters in the schema (the API requires 8), `select: false` |

Passwords are hashed with bcryptjs (10 rounds) in an async pre-save hook that runs only when the password is modified. `toSafeObject` strips the password before a user is serialized into a response.

**Application** (`server/models/Application.js`, timestamps enabled):

| Field | Type | Notes |
| --- | --- | --- |
| `user` | ObjectId (ref `User`) | Required, indexed |
| `company` | String | Required, trimmed, max 100 characters |
| `role` | String | Required, trimmed, max 100 characters |
| `type` | String enum | `internship`, `full-time`, `contract`; default `internship` |
| `location` | String | Optional, trimmed |
| `source` | String | Optional, trimmed |
| `jobUrl` | String | Optional; must parse as an http/https URL |
| `salary` | Number | Optional, minimum 0 |
| `status` | String enum | `wishlist`, `applied`, `oa`, `interview`, `offer`, `rejected`, `ghosted`; default `applied` |
| `appliedDate` | Date | Optional |
| `followUpDate` | Date | Optional |
| `notes` | String | Optional, trimmed, max 2000 characters |
| `statusHistory` | Array of `{status, changedAt}` | Managed by the pre-save hook; entries have no `_id` |

A compound index on `{ user: 1, status: 1 }` supports per-user status queries. Request bodies are validated with Zod 4 before reaching controllers: create requires `company` and `role` (all other fields optional), update is partial, and the status endpoint requires a valid `status`. Zod coerces dates and salary from strings and treats empty strings on optional fields as absent. Only `company` and `role` are required by the API; `type`, `location`, `source`, and the dates are optional.

## Setup

Prerequisites:

- Node.js and npm
- A MongoDB connection string (local MongoDB or a hosted cluster such as MongoDB Atlas)

Install dependencies in both folders:

```bash
cd server && npm install
cd ../client && npm install
```

Copy the example environment files and fill in values:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Note: the server currently has no `.env.example` file in the repository. Create `server/.env` by hand with the variables below. The client example file (`client/.env.example`) contains `VITE_API_URL=http://localhost:5001/api`.

Environment variables:

| Variable | Used by | Required | Description |
| --- | --- | --- | --- |
| `MONGO_URI` | server | Yes | MongoDB connection string. The server exits immediately if it is not set. |
| `JWT_SECRET` | server | Yes | Secret used to sign and verify tokens. |
| `PORT` | server | No | HTTP port. Defaults to 5000 in `server/server.js`; set it to 5001 for local development (see Running the app). |
| `CLIENT_URL` | server | No | Allowed CORS origin. When unset, CORS allows all origins. |
| `JWT_EXPIRES_IN` | server | No | Token lifetime passed to `jsonwebtoken`. Defaults to `7d`. |
| `VITE_API_URL` | client | No | Base URL of the API including the `/api` suffix. Defaults to `http://localhost:5001/api` in `client/src/api/axios.js` when unset. |

Example `server/.env`:

```ini
MONGO_URI=mongodb://localhost:27017/applytrack
JWT_SECRET=change-me-to-a-long-random-string
PORT=5001
CLIENT_URL=http://localhost:5173
JWT_EXPIRES_IN=7d
```

## Running the app

Start the server (port 5001 locally):

```bash
cd server
npm run dev    # node --watch server.js (restarts on change)
# or
npm start      # node server.js
```

The server listens on `PORT` from `server/.env`, defaulting to 5000 when unset. Set `PORT=5001` for local development: on macOS, port 5000 is used by the AirPlay Receiver service, which conflicts with a Node server bound to 5000. The client is configured for `http://localhost:5001/api` by default.

Start the client (port 5173):

```bash
cd client
npm run dev
```

Vite serves the app at `http://localhost:5173`. Sign in or register, then the protected applications page at `/` loads the list. `GET /api/health` on the server returns server status, a timestamp, and whether Mongoose reports an active connection (`mongoConnection: true` when `readyState === 1`).

For production, `npm run build` in `client/` produces a static build in `client/dist/` (`npm run preview` serves it locally).

## API reference

All application endpoints require the `Authorization: Bearer <token>` header. Application paths below are relative to the API base URL (`VITE_API_URL`, e.g. `http://localhost:5001/api`).

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | No | Register a user. Body: `name`, `email`, `password` (min 8 characters). Returns 201 with `{ user, token }`; duplicate email returns 409. |
| POST | `/auth/login` | No | Log in with `email` and `password`. Returns 200 with `{ user, token }`; invalid credentials return 401. |
| GET | `/auth/me` | Yes | Return the current user from the token. |
| GET | `/applications` | Yes | List the caller's applications. Query: `status`, `type`, `q` (search company/role), `sort` (whitelisted field, `-` prefix for descending), `page`, `limit` (max 50, default 20). Returns `data: { items, total, page, pages }`. |
| POST | `/applications` | Yes | Create an application. Required: `company`, `role`. Optional: `type`, `location`, `source`, `jobUrl`, `salary`, `status`, `appliedDate`, `followUpDate`, `notes`. Returns 201. |
| GET | `/applications/stats` | Yes | Aggregate stats in one `$facet` query: count per status, `total`, `responseRate`, and `overdueFollowUps`. |
| GET | `/applications/:id` | Yes | Return one of the caller's applications. 404 if missing or owned by another user. |
| PATCH | `/applications/:id` | Yes | Partially update an application (updatable fields only; `user` cannot be changed). Returns the updated document. |
| PATCH | `/applications/:id/status` | Yes | Set the status. Body: `{ status }` with a valid enum value. Records a `statusHistory` entry when the status changes. |
| DELETE | `/applications/:id` | Yes | Delete one of the caller's applications. Returns the deleted `id`. 404 if missing or owned by another user. |
| GET | `/health` | No | Returns `{ server: "OK", timestamp, mongoConnection }`. |

A malformed `:id` (not a valid ObjectId) returns 400 via the central error handler, while a well-formed id that is missing or belongs to another user returns 404.

## Screenshots

![Login page](./docs/screenshots/login.png)

![Register page](./docs/screenshots/register.png)

![Applications list](./docs/screenshots/applications.png)

## Testing

There are no automated tests in this repository yet. The server `package.json` defines the placeholder test script (`echo "Error: no test specified" && exit 1`), and no test files or test runner configuration exist in either `server/` or `client/`. Verification so far has been manual: `node --check` on server files and `npm run build` on the client.

## Known limitations

- **No create/edit form in the UI**: the client can register, log in, list/search/filter/page applications, and change a row's status. Creating, editing, and deleting applications is only possible through the API. There is also no application detail page and no UI for the stats endpoint, although both exist server-side.
- **No refresh tokens**: tokens are valid until they expire (`JWT_EXPIRES_IN`, default 7 days) or the user is deleted; there is no refresh or revocation mechanism, and the client treats any stored token as a session.
- **Limited tests**: there is no automated test suite (see Testing). Behaviour is verified by building the client and by manual requests against a running server and database.
- **Free-tier database**: development and any free-tier hosting (for example a free MongoDB Atlas cluster) can pause or disconnect under inactivity, which surfaces as delayed connections or 500 errors until the cluster wakes. The health endpoint reports the Mongoose connection state but does not reconnect.
- **Supporting details**: `express-rate-limit` is installed on the server but not wired up. CORS allows all origins when `CLIENT_URL` is unset. The client polls nothing and refetches the list after status changes from the server response. There is no password reset, email verification, or role-based access — every account owns its own applications.

## AI development experience

I built ApplyTrack with Code0 in VS Code, using an OpenRouter free model. My workflow was to write a task prompt, read the plan Code0 produced, approve it, run the tasks, review the diff, and test with curl or the browser.

1. **Scaffold**: I asked Code0 to scaffold the project, and it treated `server/` and `client/` as repositories to clone. I pointed it at the folder I already had open instead. Port 5000 returned 403 because of macOS AirPlay, so I moved the server to 5001.
2. **Server package setup**: `package.json` was missing `"type": "module"` and scripts, which I caught when the server would not start. I had Code0 fix it.
3. **Health endpoint placement**: `/api/health` returned `{"error": "Not found"}` because the route sat below the 404 handler. I had Code0 move it into `app.js` above the handler. It now returns `mongoConnection: true`.
4. **Registration 500**: register returned 500. I traced it to the Mongoose 9 pre-save hook in `User.js` using a `next` callback. The fix was an async hook without `next`. Register then returned a token with no password in the response.
5. **UI polish**: I asked for a design system and page styling. I checked that the diff touched only client styling, that no new dependencies were added, and that status changes still saved.
6. **README generation**: I asked Code0 to generate the README, checked it against the code, and added the missing `server/.env.example`.
7. **New application form**: Code0 added `NewApplicationForm.jsx` and a button on the Applications page. I checked that the server was untouched and tested the error path (bad URL) and the success path (new row appears) in the browser.

Code0 needed supervision when its assumptions did not match the environment, such as the repository layout, the missing module type, and the health route sitting below the 404 handler. The Mongoose 9 hook issue also needed my own diagnosis before the fix worked. Writing the prompt, reading the plan, and testing each result kept those problems visible instead of letting them accumulate.
