# Year13-simple-notes-app

## Initial setup and email configuration

The app uses PostgreSQL. Configure these environment variables before starting
it:

- `DATABASE_URL`: PostgreSQL connection URL.
- `SECRET_KEY`: long, random Flask session/CSRF secret.
- `SETUP_SECRET`: long, one-time secret required by `/setup`.
- `OWNER_EMAIL`: owner's account email. Defaults to
  `sgallaher@oakgrove.school`.
- `RESEND_API_KEY`: Resend API key. Keep it in deployment secrets; do not
  commit it.
- `RESEND_FROM_EMAIL`: verified sender address in Resend. Defaults to
  `sgallaher@oakgrove.school`.
- `PUBLIC_BASE_URL`: public HTTPS origin of the app, for example
  `https://notes.example.com`. Verification links use this value rather than
  the incoming request host.

Visit `/setup` once to build or upgrade the database tables and create the
initial super-admin for `OWNER_EMAIL`. Choose its password on the setup page.
If that account already exists, its password is replaced and the account is
promoted. Access to the one-time `SETUP_SECRET` authorizes this initial setup.
Only a salted password hash is stored in PostgreSQL; the account password is
not an environment variable. The setup route is disabled after a successful
setup. Existing users are kept as general users and their notes are retained.

After deploying a database schema update to an existing installation, run
`python create_tables.py` with the app's `DATABASE_URL` to create or upgrade
the tables before restarting the app.

The owner can invite a proposed admin from the admin dashboard. The invitee
receives a one-time email link that expires after 24 hours and creates their
own password when accepting. Only a hash of the invitation token is stored.
`RESEND_API_KEY` is different from an account password: Resend needs the
original API key to send email, so store it as a deployment secret and do not
hash it yourself.

New registrations are not added to `users` until the user confirms the
time-limited email link. Note reports are stored for review and emailed to all
active admins in the app's single shared group. Admins can hide or delete notes,
review reports, and make general users dormant. A super-admin can manage admin
roles as well. User roles are `0` super-admin, `1` admin, `2` general user, and
`3` dormant user.

For email verification links, set `PUBLIC_BASE_URL` to the app's public HTTPS
origin. Sending email also requires a Resend API key in `RESEND_API_KEY` and a
verified sender address in `RESEND_FROM_EMAIL`. Set these in the hosting
platform's secret/configuration settings and restart the app after changing
them.

Set the environment variables in the hosting platform's secret/configuration
settings. Do not put secret values in source control.