# Kerala Multiplayer Roleplay — Whitelist Portal

A responsive black-and-neon-purple GTA-inspired whitelist portal with the supplied KMRP artwork, PostgreSQL storage, and a password-protected admin dashboard.

## Features
- Mobile-friendly dark emerald design
- Player application form
- PostgreSQL storage (applications remain available after server restarts)
- Admin dashboard at `/admin`
- Admin can mark applications Approved, Rejected, or Pending

## Deploy on Render
1. Create a GitHub account if you do not already have one.
2. Create a new GitHub repository and upload all files in this folder.
3. In Render, choose **New + → Blueprint** and connect that repository.
4. Render reads `render.yaml` and asks you to create the web service and database.
5. When prompted, set:
   - `ADMIN_USER`: choose an admin username
   - `ADMIN_PASSWORD`: choose a long, unique password
6. Deploy. Open the web service URL to see the application form.
7. Open `https://YOUR-RENDER-URL/admin` and enter your admin username/password when prompted.

## Important
- Do not share your admin password with players.
- Keep `ADMIN_PASSWORD` private; do not put it in frontend files or GitHub.
- The database plan and pricing/availability are controlled by Render and may change. Review the current plan before deploying.
- This starter project does not send Discord notifications yet. Applications are visible in the admin dashboard.
- Update the RP questions and rules in `public/index.html` to match your server.
