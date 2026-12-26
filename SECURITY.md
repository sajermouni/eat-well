# Security

Hobby project, built with AI and tested automatically. It has not had an independent security audit.

## How users are protected

- The only permission is internet access. The app cannot see your contacts, camera or location, and it only sees the photos, videos and backups you pick or share yourself.
- All connections are encrypted. Unencrypted ones are blocked.
- The app's own screens cannot load anything from the internet. Web pages open in a separate view that cannot reach your recipes or key.
- Text from websites, videos and backups is always shown as plain text and never run as code.
- The screens can check whether an API key exists but cannot read it back. The key is sent only to Google.
- Backups are checked field by field and cannot replace existing recipes or photos.
- The in-app page always shows which site you are on.

## Known limits

- The API key is protected by Android's app storage but not encrypted separately. On a rooted or infected phone it could be read. Use a key just for this app, with a spending limit.
- Sign-ins made inside the app stay on the phone until you sign out in Settings. Prefer not to sign in at all.
- Another app on the phone could send links to Eat Well without asking, which could use up some Gemini credit.
- Photos and videos are opened by Android's own decoders. Keep your phone updated.
- There are no automatic updates. Watch this repository for new releases.

## Reporting a problem

Please do not open a public issue for a security problem. Use **Security > Report a vulnerability** in this repository.
