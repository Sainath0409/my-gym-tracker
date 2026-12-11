# IronLog — Personal Gym & Weight Tracker

A mobile-friendly personal gym attendance, muscle-split planner, and daily weight tracking web app built with **Next.js (App Router)**, **React**, **Tailwind CSS**, **Shadcn UI**, **Recharts**, and **MongoDB (Mongoose)**.

## Features

- **Dashboard (`/`)**:
  - **Today's Smart Workout Suggestion**: Recommends what muscle group(s) to train today based on what you missed/covered this week and what you trained yesterday.
  - **Weekly Report**: View Monday–Sunday attendance (`Attended`, `Missed`, `Rest Day`, `Not Logged`), navigate previous weeks, see days attended vs days missed/lost, and weekly weight metrics.
  - **Gym Weight & Results Graph**: Track everyday weigh-ins with a 7-day moving trend line across `7D`, `30D`, `90D`, and `All` timeframes, with `kg` / `lbs` unit conversion.
  - **8-Week Attendance Bar Chart**: Compare attended vs missed/unlogged vs rest days across recent weeks.
  - **Workout History**: Search by workout, muscle group, or exercises; edit or delete logs.

- **Split & Workout Planner (`/planner`)**:
  - **Week-wise View**: Weekly muscle coverage checklist (`Chest`, `Back`, `Biceps`, `Triceps`, `Shoulders`, `Legs`, `Abs & Core`, `Cardio`) showing which muscles were hit vs still pending, plus day-by-day cards.
  - **Month-wise View**: Full monthly calendar grid with colored muscle badges/dots, monthly frequency counts per muscle group, and tap-to-inspect day details on phones.
  - **Smart Coach Suggestion**: Tells you what to do next (e.g., *"Today you can go for Back + Biceps"*) and pre-fills the log form in one tap.

- **Phone-First Daily Log Form (`/log`)**:
  - Fixed thumb-friendly mobile bottom navigation bar.
  - Large tap targets for attendance (`Attended Gym`, `Missed / Skipped`, `Rest Day`), quick split combos (`Chest + Triceps`, `Back + Biceps`, `Legs Day`, etc.), and individual muscle toggles.
  - Mobile numeric keyboards (`decimal` / `numeric`) for weight and duration.

## Local Development

1. Configure `.env.local` (see `.env.example`):

   ```env
   MONGODB_URI=mongodb://127.0.0.1:27017/gym-tracker
   ```

2. Run the app:

   ```bash
   npm install
   npm run dev
   ```

## Deploying to Vercel (Access on Your Phone Anywhere)

1. **Create a free MongoDB Atlas database**:
   - Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas), create a free M0 cluster, and create a database user.
   - Under **Network Access**, allow access from anywhere (`0.0.0.0/0`) so Vercel serverless functions can connect.
   - Copy your connection string (`mongodb+srv://<user>:<password>@<cluster>.mongodb.net/gym-tracker?retryWrites=true&w=majority`).
2. **Push this project to GitHub** and import the repository in [Vercel](https://vercel.com/new).
3. In Vercel **Project Settings → Environment Variables**, add:
   - `MONGODB_URI` = your MongoDB Atlas connection string.
4. Click **Deploy** — open the generated `https://your-app.vercel.app` link on your phone and add it to your Home Screen!
