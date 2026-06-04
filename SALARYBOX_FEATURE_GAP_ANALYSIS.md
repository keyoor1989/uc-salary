# SalaryBox Feature Gap Analysis

This project already covers the basic SalaryBox-style flow, but a few important HRMS/payroll workflows are still missing or partial.

## Already Covered

- Employee management
- Mobile punch in/out
- Selfie/GPS/QR/Face attendance base
- Branch and geofence base
- Shifts with start time, end time, and grace period
- Late coming and early out display
- Leave requests
- Payroll generation
- Advances and expenses base (advances only — expenses backend missing)
- Attendance reports CSV
- Admin dashboard

## Missing Or Partial Functionality

### 1. Attendance Modes Per Employee

SalaryBox supports attendance mode configuration such as selfie, QR, GPS, biometric, office-only, and flexible attendance.

Current status:
- Attendance methods exist in backend/mobile.
- Admin cannot control allowed attendance mode per employee yet.

Needed:
- Add employee-level attendance mode settings.
- Add admin UI to enable/disable GPS, selfie, QR, face, manual attendance per employee or department.

Reference:
- https://salarybox.in/resources/help-center/setting-up-attendance-modes/

### 2. Break Management

SalaryBox supports paid and unpaid breaks.

Current status:
- No break model/API/UI found.

Needed:
- Break start/end from mobile.
- Paid/unpaid break rules.
- Break duration shown in attendance.
- Unpaid break deduction in payroll.

Reference:
- https://salarybox.in/resources/help-center/manage-employee-breaks/

### 3. Punch Correction / Attendance Regularisation

Admins need to correct missing or wrong punch-in/punch-out times before payroll.

Current status:
- Attendance records are readable.
- No admin edit/correction flow.

Needed:
- Manual punch add/edit API.
- Admin correction screen.
- Employee request regularisation flow.
- Approval history/audit log.

Reference:
- https://salarybox.in/resources/help-center/correcting-punch-times/

### 4. Company Roster / Monthly Shift Calendar

SalaryBox has roster-style attendance planning.

Current status:
- Shift creation and employee assignment exist.
- Monthly roster calendar and rotating/week-off logic are missing.

Needed:
- Monthly roster calendar.
- Assign shift by date.
- Week-off assignment.
- Roster import/export.
- Roster report.

Reference:
- https://salarybox.in/resources/help-center/attendance/

### 5. Overtime Automation

SalaryBox reports and payroll include overtime.

Current status:
- Work hours are calculated.
- Overtime rule and payroll overtime pay are missing.

Needed:
- Overtime rule after shift end.
- Overtime approval.
- Overtime report.
- Overtime pay calculation in payroll.

Reference:
- https://salarybox.in/resources/help-center/accessing-attendance-reports/

### 6. Half-Day And Late Rule Automation

SalaryBox-style workflows often need rules like late fine, early leaving fine, and half-day deduction.

Current status:
- Late coming is detected from shift grace period.
- `HALF_DAY` and `LATE` enums exist; payroll counts half-days as 0.5 paid days.
- **Automatic** conversion rules (late → half-day, fine/deduction) are missing.

Needed:
- Late by X minutes = half day.
- Early out by X minutes = half day.
- 3 late marks = salary deduction.
- Configurable fine rules.

Reference:
- https://salarybox.in/resources/help-center/

### 7. Advanced Reports

SalaryBox provides multiple report types.

Current status:
- Basic attendance/payroll CSV exists.
- Dedicated report types and PDF reports are partial/missing.

Needed report types:
- Daily Attendance Report
- Company Attendance Detailed Report
- Attendance Summary Report
- Late Arrival Report
- Early Leaving Report
- Overtime Report
- Leave Report
- Roster Report
- Salary Sheet
- Payslip batch download

Reference:
- https://salarybox.in/resources/help-center/accessing-attendance-reports/

### 8. Payroll Compliance Depth

SalaryBox payroll has deeper statutory and deduction workflows.

Current status:
- Basic PF/ESI/PT logic exists.
- LWF, TDS, fines, finalise payroll, and payment history are missing/partial.

Needed:
- PF/ESI/PT/LWF/TDS configuration.
- Late coming fine.
- Early leaving fine.
- Loan/advance deduction schedule.
- Reimbursement processing.
- Finalise/unfinalise payroll (lock after approval).
- Payment history / payroll ledger (audit trail of who marked paid, when, and how).
- Bank account verification.

Reference:
- https://salarybox.in/resources/help-center/accessing-payroll-reports/

### 9. Employee Documents / Verification / Onboarding

SalaryBox mentions verification and HR management features.

Current status:
- Employee CRUD exists.
- Document/KYC/onboarding/offboarding workflows are missing.

Needed:
- Employee document upload.
- Aadhaar/PAN/bank details fields.
- Background verification status.
- Joining date and exit date workflows.
- Offboarding checklist.

Reference:
- https://salarybox.in/

## Hidden or Stub Features

These features appear in the codebase but are not fully functional:

| Feature | Status | Detail |
|---------|--------|--------|
| **Face Recognition** | Stub | `faceController.js` has enrollment/verification endpoints but performs no real biometric comparison |
| **Biometric Attendance** | Schema only | `BIOMETRIC` exists in `AttendanceMethod` enum with no actual hardware integration |
| **Expense Model** | Schema only | Prisma `Expense` model exists but has zero API endpoints or UI wiring |
| **Multi-Branch Filtering** | UI placeholder | Dashboard and attendance screens show "Select Branch" dropdowns with no actual filter logic wired |
| **Push Notifications** | ✅ Works | Expo push notifications for leave approvals already implemented |

## Suggested Implementation Priority

1. Attendance modes per employee
2. Punch correction/manual attendance
3. Break management
4. Monthly roster and week-off calendar
5. Overtime and late/early payroll rules
6. Advanced reports
7. Payroll compliance and finalisation
8. Employee documents and verification

## Practical MVP Next Step

The next best engineering step is to implement:

- `AttendancePolicy` settings per organization/employee
- `Break` model and break APIs
- admin attendance correction API/UI
- roster model for date-wise shift assignment
- payroll rules for late, early out, half-day, and overtime

These five changes will make the product much closer to the daily SalaryBox workflow.
