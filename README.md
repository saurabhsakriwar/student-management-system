# Student Management System — Backend API

A REST API to manage student records, with user authentication (bcrypt + JWT)
and role-based access control (admin / student).

**Tech stack:** Node.js, Express, MongoDB (Mongoose), bcryptjs, jsonwebtoken

## Features

- **Authentication**
  - Register and log in with email + password
  - Passwords are hashed with **bcrypt** before saving (never stored in plain text)
  - A **JWT** is issued on register/login
  - `protect` middleware verifies the JWT on every protected route
- **Authorization (role-based)**
  - **Admin:** create, update and delete student records
  - **Student:** view student records only (create/update/delete return `403`)
- **Student management (CRUD)**
  - Add a student with name, email, age, marks, city and department
  - Get all students, get one student by ID, update, delete
- **Search, filtering and sorting** on `GET /api/students`
  - By city or department, marks greater than a value, age range,
    sort by marks ascending/descending (filters can be combined)

## Project structure

```
student-management-system/
├── server.js                  # entry point: connects DB, starts server
├── .env.example               # copy to .env and fill in values
├── public/                    # web interface (plain HTML/CSS/JS, no build step)
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── src/
│   ├── app.js                 # Express app: middleware + routes
│   ├── config/db.js           # MongoDB connection
│   ├── models/
│   │   ├── User.js            # user schema + bcrypt hashing
│   │   └── Student.js         # student schema
│   ├── middleware/
│   │   ├── auth.js            # protect (JWT check) + authorize (roles)
│   │   └── errorHandler.js    # central error responses
│   ├── controllers/
│   │   ├── authController.js
│   │   └── studentController.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   └── studentRoutes.js
│   └── utils/generateToken.js # JWT creation
└── test/api.test.js           # end-to-end test (in-memory MongoDB)
```

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file from the example and set your values:
   ```bash
   cp .env.example .env
   ```
   - `MONGO_URI` — your MongoDB connection string (local MongoDB or MongoDB Atlas)
   - `JWT_SECRET` — any long random string
3. Start the server:
   ```bash
   npm start        # or: npm run dev  (auto-restart with nodemon)
   ```
   The API runs at `http://localhost:5000`.

> No MongoDB handy? Run `npm test` — it spins up an in-memory MongoDB and
> exercises every endpoint (24 checks: auth, CRUD, roles, filters, sorting).

## Deployment (Render + MongoDB Atlas)

The API is deployed on Render's free tier with a free MongoDB Atlas (M0) cluster.

Environment variables set on Render:

| Variable        | Value                                              |
|-----------------|----------------------------------------------------|
| `MONGO_USERNAME`| database user name                                 |
| `MONGO_PASSWORD`| that user's password                               |
| `MONGO_HOST`    | Atlas cluster host, e.g. `cluster0.xxxxx.mongodb.net` |
| `MONGO_DB`      | `student_management`                               |
| `JWT_SECRET`    | a long random string                               |

`MONGO_URI` still works and takes priority if you prefer a single connection
string. On Render the build command is `npm install` and the start command is
`npm start`. The free instance sleeps after 15 minutes idle, so the first
request after a quiet spell can take up to a minute.

## Web interface

Open the root URL in a browser and you get a small page served by Express
(plain HTML, CSS and vanilla JavaScript, no framework and no build step):

- sign in with any account from the API (JWT is kept in the browser session)
- a searchable, sortable table of students with total, average marks and
  department count
- add, edit and delete for **admin** accounts; **student** accounts see the
  same table as read-only

The JSON API is unchanged under `/api`. `GET /api/status` returns the service
status and `GET /health` returns an uptime check.

## API endpoints

| Method | Endpoint           | Access        | Purpose                          |
|--------|--------------------|---------------|----------------------------------|
| POST   | /api/auth/register | Public        | Register a user                  |
| POST   | /api/auth/login    | Public        | Log in, receive JWT              |
| GET    | /api/auth/me       | Logged in     | Current user profile             |
| POST   | /api/students      | Admin         | Add a student                    |
| GET    | /api/students      | Admin/Student | Get all students (+ filters)     |
| GET    | /api/students/:id  | Admin/Student | Get a student by ID              |
| PUT    | /api/students/:id  | Admin         | Update a student                 |
| DELETE | /api/students/:id  | Admin         | Delete a student                 |

### Filtering and sorting (`GET /api/students`)

| Query                  | Meaning                              |
|------------------------|--------------------------------------|
| `?city=Delhi`          | Students from Delhi                  |
| `?department=Mechanical` | Students in a department           |
| `?minMarks=80`         | Marks **greater than** 80            |
| `?minAge=18&maxAge=22` | Age between 18 and 22                |
| `?sort=marks:desc`     | Highest marks first                  |
| `?sort=marks:asc`      | Lowest marks first                   |
| `?search=aarav`        | Name contains "aarav" (bonus)        |

Filters combine, e.g. `/api/students?city=Delhi&minMarks=75&sort=marks:desc`.

## Example requests

**Register an admin** (role defaults to `student` if omitted):

```http
POST /api/auth/register
Content-Type: application/json

{
  "name": "Admin User",
  "email": "admin@test.com",
  "password": "admin123",
  "role": "admin"
}
```

Response `201` includes a `token`. Send it on every protected request:

```http
Authorization: Bearer <token>
```

**Log in:**

```http
POST /api/auth/login

{ "email": "admin@test.com", "password": "admin123" }
```

**Add a student** (admin token required):

```http
POST /api/students
Authorization: Bearer <admin-token>

{
  "name": "Aarav Sharma",
  "email": "aarav@test.com",
  "age": 20,
  "marks": 92,
  "city": "Delhi",
  "department": "Computer Science"
}
```

**Update / delete:** `PUT /api/students/<id>` with the fields to change,
`DELETE /api/students/<id>` (admin token required for both).

## How authentication works

1. On register, the password is hashed with bcrypt (salt rounds = 10) in a
   Mongoose pre-save hook — the database only ever stores the hash.
2. On login, `bcrypt.compare` checks the entered password against the hash.
3. On success the server signs a JWT containing the user ID with
   `JWT_SECRET`. The client sends it as `Authorization: Bearer <token>`.
4. The `protect` middleware verifies the token signature and expiry, loads
   the user, and attaches it to `req.user`. No/invalid token → `401`.
5. The `authorize('admin')` middleware then checks `req.user.role`.
   A student trying to create/update/delete → `403`.

## Notes

- All responses use a consistent shape: `{ success, message?, data? }`
  (list responses also include `count`).
- Validation: required fields, email format, age 1–120, marks 0–100,
  unique emails for both users and students.
- Role can be chosen at registration so an admin and a student account can
  be created for demonstration. In production, admin creation would be
  restricted instead of self-assigned.
