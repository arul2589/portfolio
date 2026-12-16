# Admin panel

Open `https://<your-site>/admin`. Everything you edit there is saved on the server (the `portfolio-data` volume) and shows on the site straight away. Redeploying the image never erases it.

## What you can edit
Home page text, profile and links, projects (add, edit, hide, reorder), skills for the knowledge graph, photo and resume uploads, password, earlier versions and a reset to the original content.

## First-time setup
1. Deploy with `ADMIN_SETUP_CODE` set to a random one-time code (environment variable of the Docker project).
2. Open `/admin`, enter the code and choose a password (12+ characters).
3. Setup then switches itself off for good. You can remove the variable afterwards.

## Security notes
- Passwords are hashed with scrypt. Sessions are random, HTTP-only, SameSite=Strict, Secure cookies that last 8 hours.
- Five wrong passwords block sign-in for 15 minutes.
- Saved content is validated on the server (lengths, allowed values, http(s) links only). Text is rendered as plain text, never as HTML.
- Uploads are checked by their file signature (JPG, PNG, WebP for the photo; PDF for the resume) and size.
- Each save keeps the previous version (last 30). Use Security, Earlier versions to restore.
- If the admin server is down or the saved content cannot be read, the site shows the content built into the image.

## How it fits together
One image, two containers: `topology-portfolio` (nginx, the site) and `portfolio-admin` (node, `server/`). Traefik sends `/api`, `/admin` and `/uploads` to the admin container and everything else to nginx. The site reads `/api/content` once when it opens.
