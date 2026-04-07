# Séance

Publish Markdown files to Ghost CMS. Two ways to do it: a browser-based uploader for quick manual posts, and a GitHub Action (coming soon) that syncs your repo's `.md` files to Ghost on every push.

## What's in the repo

```
docs/index.html  # Static web UI — drag-and-drop Markdown uploader
action.yml       # (planned) GitHub Action for CI/CD publishing
```

## Web UI

A single HTML file. No build step, no dependencies to install. Open it in a browser or host it on GitHub Pages.

### Setup

1. In your Ghost Admin, go to **Settings > Integrations > Add custom integration**
2. Copy the **Admin API Key** (looks like `64hexchars:64hexchars`)
3. Open `docs/index.html` in your browser
4. Paste your Ghost URL and API key, hit Save

Your credentials stay in `localStorage`. Nothing leaves your browser except the API calls to your Ghost instance.

### Usage

Drop `.md` files onto the upload area (or click to browse). Each file becomes a draft post in Ghost. You'll get a direct link to edit each one in Ghost Admin.

## Frontmatter

Séance reads YAML frontmatter from your Markdown files. All fields are optional; if you skip `title`, the filename gets used instead.

```yaml
---
title: How we migrated to Postgres
tags: [engineering, databases]
excerpt: What went wrong and what we'd do differently.
slug: postgres-migration
feature_image: https://cdn.example.com/og-image.png
featured: true
status: draft
---

Your post content starts here.
```

| Field | Type | What it does |
|-------|------|-------------|
| `title` | string | Post title. Falls back to filename. |
| `tags` | string or list | Assigns Ghost tags. Creates them if they don't exist. |
| `excerpt` | string | Custom excerpt shown in post previews. |
| `slug` | string | URL slug. Ghost auto-generates one if omitted. |
| `feature_image` | URL string | Featured image URL for the post. |
| `featured` | boolean | Pin post as featured. |
| `status` | string | `draft` (default) or `published`. |

## GitHub Action (planned)

The goal: keep your blog posts in a Git repo as `.md` files, and have a GitHub Action publish new or updated posts to Ghost on push. Teams get version control, pull request reviews, and a clear audit trail for every published change.

Planned features:
- Detect new/modified `.md` files per commit
- Create or update corresponding Ghost posts
- Support images via S3 URLs or repo-relative paths
- Configurable post directory and default status

## Running locally

Open the file directly:

```sh
open docs/index.html
```

If your Ghost instance blocks `file://` origins (CORS), serve it locally instead:

```sh
cd docs && python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## License

MIT
