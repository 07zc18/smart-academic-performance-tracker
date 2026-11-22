# Smart Academic Performance Tracker (SAPT)

A full-stack student academic tracker starter project with:
- React web application
- React Native / Expo mobile application
- Node.js + Express REST API
- MySQL database
- JWT authentication and bcrypt password hashing
- Custom grading scales
- Semester and subject management
- GPA / CGPA calculations
- What-if GPA simulator (web)
- Target CGPA calculator (web and mobile)
- Academic performance charts (web)
- PDF academic report export (web)

## Project structure

```text
sapt/
├── backend/   Express API and MySQL schema
├── web/       React + Vite web app
├── mobile/    React Native + Expo app
└── README.md
```

## Requirements

Install:
- Node.js 20 LTS or later
- MySQL 8.x
- Git (recommended)
- Expo Go on an Android phone, or Android Studio emulator (for mobile testing)

## 1. Set up the MySQL database

1. Start MySQL.
2. Open MySQL Workbench or a MySQL terminal.
3. Run `backend/database/schema.sql`.
4. This creates the `sapt_db` database and required tables.

Example command:

```bash
mysql -u root -p < backend/database/schema.sql
```

## 2. Start the backend

Open a terminal:

```bash
cd backend
npm install
```

Copy `.env.example` to `.env` and enter your local MySQL password. Replace `JWT_SECRET` with a long random secret.

```bash
# Windows PowerShell
Copy-Item .env.example .env

# macOS / Linux
cp .env.example .env
```

Then start the API:

```bash
npm run dev
```

The API runs at `http://localhost:5000`. Check `http://localhost:5000/api/health` to verify the API and database connection.

## 3. Start the web application

Open another terminal:

```bash
cd web
npm install
```

Optionally copy `.env.example` to `.env` if your API is not at `http://localhost:5000/api`.

```bash
npm run dev
```

Open the Vite URL shown in the terminal, normally `http://localhost:5173`.

## 4. Start the mobile application

Open another terminal:

```bash
cd mobile
npm install
npx expo start
```

- Android emulator: the app is configured to use `http://10.0.2.2:5000/api`, which routes to the host computer.
- Physical Android phone: edit `API` near the top of `mobile/App.js` to use your computer's local network IP, for example `http://192.168.1.20:5000/api`. The phone and computer must be on the same Wi-Fi network. Allow Node.js through the computer firewall if prompted.
- iOS simulator: use `http://localhost:5000/api`.

Scan the Expo QR code using Expo Go, or press `a` for an Android emulator.

## 5. First use

1. Register an account in the web or mobile app.
2. Registration automatically creates a default example 4.0 grading scale.
3. Create a semester and select its grading scale.
4. Add subjects, credit hours and grades.
5. Review GPA and CGPA on the dashboard.
6. Use GPA Tools for simulations and target planning.
7. Use Analytics and Reports on the web app for charts and PDF export.

## API overview

All routes are prefixed with `/api`.

| Method | Route | Purpose |
|---|---|---|
| POST | `/auth/register` | Register a student |
| POST | `/auth/login` | Login |
| GET | `/auth/me` | Current user |
| GET / PUT | `/profile` | Read/update profile |
| GET / POST | `/grading-scales` | List/create grading scales |
| GET / POST | `/semesters` | List/create semesters |
| DELETE | `/semesters/:id` | Delete a semester |
| POST | `/semesters/:id/subjects` | Add subject |
| PUT / DELETE | `/subjects/:id` | Update/delete subject |
| POST | `/simulator/gpa` | Simulate semester GPA |
| POST | `/simulator/target-cgpa` | Calculate required future GPA |
| GET | `/analytics` | Academic analytics data |

## Important implementation notes

- GPA is calculated as total (grade point × credit hours) divided by graded credit hours.
- CGPA is calculated from total weighted grade points across all recorded semesters divided by total graded credit hours. It is not the simple average of semester GPAs.
- The target CGPA calculator assumes the student's remaining credits can be represented by one average future GPA. University repeat-course, pass/fail and excluded-credit policies may differ and should be configured before using this for official decisions.
- The mobile app currently includes login/registration, dashboard, semester and subject entry, target CGPA calculation and basic semester analytics. The web app has the fuller feature set, including the what-if simulator, charts, grading-scale creation and PDF export.
- This is a development starter, not a production deployment. Before public hosting, add HTTPS, rate limiting, stricter validation, secure secret management, backups, password reset, and deployment-specific CORS configuration.
