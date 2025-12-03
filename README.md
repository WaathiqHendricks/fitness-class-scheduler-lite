# fitness-class-scheduler-lite

A lightweight Vue 3 app that demonstrates a simple, interactive fitness class scheduler for FlexZone Fitness. The app allows staff to add, view, and delete scheduled classes locally in the browser.

Features:
- Add class form with validation (name, coach, date, time, capacity)
- Real-time list updates and delete action
- Computed total count and next upcoming class
- Local storage persistence (optional stretch goal)
 - Search and filter by class name or coach
 - Sort and group sessions by date, name, coach, or capacity
 - Import/Export sessions as CSV
 - Smooth add/remove animations using transitions
 - Debounced save to localStorage
- Recurring classes (daily/weekly occurrences) and bulk edit controls
- Role-based UI with simple local auth (admin/instructor/member) and permission checks
 - Undo delete (temporary toast with Undo)
 - Booking system (per-user booking/cancel) with capacity tracking
 - Extended recurrence: every X days and 'until date' option for recurring sessions

This is a prototype used to explore the UI and logic for a future booking system.

## About

This repository contains a simple, browser-based scheduler prototype for FlexZone Fitness. The app focuses on creating, managing, and viewing group workout sessions — allowing staff to add sessions, filter and sort them, export/import schedules, and delete sessions. There is no backend: data is stored locally in the browser.

## Project Setup

Install dependencies:

```powershell
npm install
```

### Run the dev server

Start the app locally:

```powershell
npm run dev
```

Build for production (optional):

```powershell
npm run build
```

## Usage

1. Open the app at the dev server (usually http://localhost:5173).
2. Use the form to add classes. All fields must be filled in.
3. Delete an item with the "Delete" button in the list.
4. The total count updates automatically. The app stores sessions in localStorage.
7. Use the recurrence dropdown to create daily or weekly repeating sessions with a specified number of occurrences.
8. Select multiple sessions (checkboxes) to bulk-edit coach, time, or capacity. Use "Delete Selected" to remove selected sessions (permission checks apply). Note: some bulk actions (like import) may be restricted to administrators.
9. Use the auth bar to switch roles: admin (full access), instructor (can create and edit their own sessions), member (read-only by default).
10. Booking: set your display name (auth bar) and click "Book" to reserve a spot for a session. Capacity reflects total seats and listed "Available" is total minus booked reservations. Click "Cancel Booking" to release your spot.

### Role details and permissions
- Admin: full access — can add, edit, delete any session, bulk edit and import/export.
- Instructor: can add sessions and bulk-edit or delete sessions that are assigned to their name (coach); when you switch to instructor, the coach input is pre-filled to your display name.
- Member: read-only by default — can view sessions and use search/filter, but can't modify or delete.
5. Use the search box to filter by class name or coach. Use the `Sort by` selector to change sorting order.
6. Export a CSV file for backup or import a CSV to bulk-add sessions (CSV should have headers: id,name,coach,date,time,capacity,bookedBy).

## Screenshot

_Add a screenshot of the interface here. Example:_

![Screenshot placeholder](./public/screenshot.png)

---

If you use this template, please replace the placeholder screenshot and update the README with your own details.
