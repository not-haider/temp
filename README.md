# SURGQUEST
Gamified study rooms for the surgery rotation. Each group has its own admin, challenges and leaderboard. Blueprint: Comprehensive Exam Blueprint 2024-2025.
Static site (HTML/CSS/JS) + Supabase for accounts and data. Open source under MIT.

## Setup (about 10 minutes)
1. Create a free project at supabase.com.
2. SQL Editor > paste `supabase.sql` > Run.
3. Authentication > Providers > Email: turn off "Confirm email" so friends can log in right after signing up.
4. Project Settings > API: copy the Project URL and the anon public key into `config.js`. The anon key is safe to publish; security comes from the row-level policies in the SQL. Never publish the service_role key.
5. Upload all files to a GitHub repository (Add file > Upload files).
6. Repository Settings > Pages > Deploy from branch `main`, folder `/ (root)`.
7. Authentication > URL Configuration: set Site URL to your `https://USERNAME.github.io/REPO/` link.
8. Share the link. The first person to create a group becomes its admin; friends join with the 6-letter group code.

## Rules enforced in the database
Students see only their own progress. Challenges can be created, edited and deleted only by the group admin. XP is granted by the `complete_challenge` function, once per student per challenge. Leaderboards are visible only to group members.
