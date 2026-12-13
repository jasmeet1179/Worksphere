# WorkSphere

A multi-tenant project and team collaboration app built with the MERN stack. Each company gets its own organization. People work in projects, move tasks across a kanban board, comment, chat, get live notifications and see progress in analytics. One organization can never see another organization's data.

## Live app

- Frontend: _add the Vercel link here_
- Backend API: _add the Render link here_

## Features

- Sign up, log in, JWT access token plus rotating refresh token (httpOnly cookie)
- Forgot password: a reset link is sent by email, works for 15 minutes and only once
- Log out of all devices, change password, edit profile, rename the organization
- Three roles per organization: **Admin**, **Manager**, **Member**
- Admins and managers create accounts for their team; admins can remove people
- Projects with their own member list and a progress percentage
- Tasks with status, priority, due date and assignee; kanban board with drag and drop
- Task comments, project chat (only that project's members), live notifications (Socket.IO)
- Global search, calendar, analytics charts, my tasks, dashboard
- Light and dark mode, loading skeletons, mobile menu
- Automated tests for authentication, tenant isolation and roles

## Roles

| Action | Admin | Manager | Member |
|---|---|---|---|
| See projects | All projects in the organization | Only projects they belong to | Only projects they belong to |
| Create a project | Yes | Yes | No |
| Add or remove project members | Yes | Their own projects | No |
| Create, edit, assign, delete tasks | Yes | Projects they belong to | No |
| Change the status of a task | Yes | Projects they belong to | Only tasks assigned to them |
| Comment and chat | Yes | Yes | Yes (their projects) |
| Create an account for a new Manager or Member | Yes | Yes (can only add them to projects the manager belongs to) | No |
| Remove a person from the organization | Yes | No | No |
| Rename the organization | Yes | No | No |

Rules that follow from the design:

- Every admin is added to every project automatically. An admin cannot be removed from a project, and nobody can add an admin by hand.
- Tasks cannot be assigned to an admin.
- One email address belongs to one organization.

## Tech stack

- **Backend:** Node.js, Express 5, MongoDB with Mongoose, Socket.IO, bcryptjs, jsonwebtoken, helmet, express-rate-limit, nodemailer
- **Frontend:** React, Vite, React Router, Tailwind CSS, Recharts, socket.io-client
- **Tests:** Vitest, Supertest, mongodb-memory-server

## Project structure

```
worksphere/
├── backend/
│   ├── server.js              start: connect to MongoDB, HTTP server, Socket.IO
│   ├── scripts/               small helper scripts (socket test client, backfill)
│   ├── tests/                 auth, tenant isolation and role tests
│   └── src/
│       ├── app.js             Express app, routes, error handling
│       ├── models/            Mongoose models
│       ├── controllers/       request logic
│       ├── routes/            URL to controller mapping
│       ├── middlewares/       authenticate, orgGuard, projectGuard, role checks
│       ├── seeders/seed.js    demo data
│       ├── socket/            Socket.IO setup and helpers
│       └── utils/             notifications and email helpers
└── frontend/
    └── src/
        ├── features/          one folder per feature (auth, tasks, projects, chat, ...)
        ├── pages/             one file per screen
        ├── components/layout/ app shell, global search
        └── shared/            api client, socket, modal, toast, theme, logo
```

## How access is checked

Every request to a protected route passes through these gates, in order:

1. `authenticate` checks the access token and that the account is active.
2. `orgGuard` checks the user belongs to the organization in the URL and loads their role.
3. `projectGuard` loads the project by id **and** organization id. Admins can open every project; everyone else needs to be on the project's member list. A project from another organization, or one you are not on, answers `404`, so its existence is not revealed.
4. `requireRole` / `requireManage` check the role for the action.

Every record carries an `organizationId` and every query is filtered by it, so one company can never read another company's data. `backend/tests/tenant.test.js` covers this.

## Getting started

### 1. Requirements

- Node.js 20 or newer
- A MongoDB database (a free MongoDB Atlas cluster works)
- A Gmail address with an app password if you want the password reset emails to be sent (without it, the email text is printed in the backend terminal instead)

### 2. Backend

```bash
cd backend
npm install
```

Create `backend/.env` (use `backend/.env.example` as a template):

```
PORT=5000
MONGO_URI=<your MongoDB connection string>
JWT_ACCESS_SECRET=<long random string>
JWT_REFRESH_SECRET=<a different long random string>
CLIENT_URL=http://localhost:5173
SEED_PASSWORD=<password for the demo accounts>
SMTP_USER=<gmail address that sends the reset emails>
SMTP_PASS=<gmail app password>
```

Start it:

```bash
npm run dev      # development, restarts on change
npm start        # production
```

### 3. Demo data

```bash
npm run seed
```

The seeder is safe to run more than once and refuses to run when `NODE_ENV=production`. It creates two organizations and these accounts. The password is the value of `SEED_PASSWORD`.

| Email | Organization | Role |
|---|---|---|
| admin@acme.test | Acme Corp | Admin |
| manager@acme.test | Acme Corp | Manager |
| member@acme.test | Acme Corp | Member |
| user@acme.test | Acme Corp | Member |
| admin@globex.test | Globex Inc | Admin |

`admin@globex.test` belongs to a different organization. Log in with it to check that tenants are separated: it sees nothing from Acme Corp.

### 4. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. In development Vite sends `/api` calls to the backend on port 5000.

For a production build set `VITE_SOCKET_URL` to the address of the backend (used by the live Socket.IO connection).

## Tests

```bash
cd backend
npm test
```

Tests use an in-memory MongoDB, so they never touch your real database.

## API overview

All routes start with `/api`. Routes inside an organization need a Bearer access token.

| Area | Routes |
|---|---|
| Auth | `POST /auth/signup`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/logout-all`, `/auth/change-password`, `/auth/forgot-password`, `/auth/reset-password`; `GET`/`PATCH /auth/me` |
| Organization | `PATCH /organizations/:orgId`; `GET`/`POST /organizations/:orgId/members`; `DELETE /organizations/:orgId/members/:userId` |
| Projects | `/organizations/:orgId/projects` and `/:projectId` (including `/members` and `/messages`) |
| Tasks | `/organizations/:orgId/projects/:projectId/tasks`, `/:taskId`, `/:taskId/status`, `/:taskId/comments` |
| My work | `/organizations/:orgId/my-tasks` |
| Insights | `/organizations/:orgId/analytics`, `/calendar`, `/search` |
| Notifications | `/organizations/:orgId/notifications` |
| Health | `GET /health` |

## Security notes

- Passwords are hashed with bcrypt (cost 12) and never returned by the API.
- The access token is short lived and kept in memory only. The refresh token is an httpOnly cookie that rotates on every use. Reusing an old refresh token revokes that whole login.
- Password reset links are random, stored only as a hash, valid for 15 minutes, work once, and log out every device when used.
- Login, change password, forgot password and reset password are rate limited.
- `helmet` sets security headers; controllers validate every input before it reaches the database.
- Every database query is scoped to the organization; ids from another organization answer `404`.
- Socket connections are verified with the same token, and a chat room is joined only after a membership check.
- Removing a person revokes their sessions and closes their live connections.
- `.env` is never committed; `.env.example` lists the variable names only.