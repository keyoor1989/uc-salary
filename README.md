# SalaryBox - In-House Attendance & Payroll App

A custom-built staff attendance and payroll management system for your organization.

## Tech Stack

- **Mobile App:** React Native (Expo)
- **Backend API:** Node.js + Express
- **Database:** PostgreSQL + Prisma ORM
- **Admin Dashboard:** React.js (Phase 4)

## Project Structure

```
salarybox/
├── apps/
│   └── mobile/          # React Native mobile app
├── server/              # Node.js Express API
│   ├── prisma/          # Database schema
│   └── src/
│       ├── routes/      # API routes
│       ├── controllers/ # Business logic
│       ├── middleware/  # Auth, error handling
│       └── utils/       # Helpers
├── database/
│   └── prisma/          # Shared schema definition
└── docker-compose.yml   # Postgres + API containers
```

## Quick Start

### 1. Start PostgreSQL

Option A: Docker (recommended)
```bash
docker-compose up -d postgres
```

Option B: Local PostgreSQL
- Install PostgreSQL locally
- Create database `salarybox`
- Update `server/.env` with your credentials

### 2. Setup Backend

```bash
cd server
npm install
npx prisma migrate dev --name init
npx prisma generate
npm run dev
```

API will run at `http://localhost:3000`

### 3. Setup Mobile App

```bash
cd apps/mobile
npm install
npx expo start
```

Scan QR code with Expo Go app on your phone.

**Important:** Update `src/api/client.js` with your computer's local IP address so the phone can reach the backend.

## Features Implemented

### Phase 1 (MVP Core)
- [x] User registration & login with JWT
- [x] Role-based access (Admin, Manager, Employee)
- [x] GPS-based attendance with selfie proof
- [x] Clock in / Clock out
- [x] Today's attendance status
- [x] Personal attendance history
- [x] Team attendance view (Manager/Admin)
- [x] Offline queue (AsyncStorage)

### Phase 2 (Coming)
- [ ] Geofencing
- [ ] Shift management
- [ ] Leave management
- [ ] Push notifications

### Phase 3 (Coming)
- [ ] Payroll calculation
- [ ] Payslip generation
- [ ] Statutory compliance

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | /api/auth/register | Public | Register company & admin |
| POST | /api/auth/login | Public | Login |
| GET | /api/auth/me | Yes | Get current user |
| POST | /api/attendance/clock-in | Yes | Mark clock in + selfie |
| POST | /api/attendance/clock-out | Yes | Mark clock out + selfie |
| GET | /api/attendance/today | Yes | Today's attendance |
| GET | /api/attendance/my | Yes | My history |
| GET | /api/attendance/org | Admin/Manager | Team attendance |
| POST | /api/users | Admin/Manager | Create employee |
| GET | /api/users | Admin/Manager | List employees |

## Environment Variables

### Server (.env)
```
DATABASE_URL=postgresql://salarybox:salarybox123@localhost:5432/salarybox?schema=public
JWT_SECRET=your-super-secret-jwt-key-change-in-production
PORT=3000
NODE_ENV=development
```

### Mobile
Update `src/api/client.js` with your server IP address.
