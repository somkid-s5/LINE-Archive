<p align="center">
  <img src="assets/readme/cover.svg" alt="KebDee product cover" width="100%" />
</p>

<h1 align="center">KebDee — LINE Archive</h1>

<p align="center">
  A self-hosted offline viewer and backup search dashboard for your <b>LINE Chat histories</b>.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/Prisma-7-2D3748?style=for-the-badge&logo=prisma" alt="Prisma" />
  <img src="https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite" alt="SQLite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=for-the-badge&logo=tailwind-css" alt="TailwindCSS" />
  <img src="https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker" alt="Docker" />
</p>

---

## Overview

**KebDee** is a self-hosted archive and search dashboard for manually exported LINE chats and events delivered to a configured LINE Messaging API bot. It does not automatically retrieve all personal LINE chat history. It provides a LINE-like Chat Simulator UI to read, search, filter, and inspect text messages, and a folder-based Media Gallery to sort, preview, and download chat media (photos, videos, audio clips, and files).

<p align="center">
  <img src="docs/images/dashboard.png" alt="KebDee Dashboard UI" width="100%" />
</p>

---

## System flow

Manual imports and webhook events are parsed into local SQLite records and media storage. Webhook capture applies only to events the configured bot is permitted to receive.

For integration and deployment details, see [SETUP.md](SETUP.md).

---

## Product previews

The dashboard above is an existing application screenshot with an empty chat list. The following are design mockups, not verified live screenshots:

<p align="center">
  <b>1. Main Chat Simulator Dashboard</b><br/>
  <img src="stitch_assets/main_dashboard.png" alt="Main Dashboard Preview" width="85%" style="border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.08);" />
</p>

<br/>

<p align="center">
  <b>2. Interactive Media Gallery Inspector</b><br/>
  <img src="stitch_assets/media_gallery.png" alt="Media Gallery Preview" width="85%" style="border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.08);" />
</p>

<br/>

<p align="center">
  <b>3. Smart Import Modal (Supports Drag & Drop)</b><br/>
  <img src="stitch_assets/import_chat.png" alt="Import Modal Preview" width="85%" style="border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.08);" />
</p>

---

## Features

* **Dual Sync Options**:
  * 🔄 **Real-Time Sync**: Integrates with a LINE Messaging API Webhook bot to stream events directly into the database, downloading images, videos, and audio attachments automatically.
  * 📂 **Manual Log Import**: A simple drag-and-drop import system that accepts LINE `.txt` chat histories alongside exported media folders.
* **LINE Chat Simulator UI**: A responsive mimic of the classic LINE green/blue interface, with bubble colors matching outgoing/incoming directions, centered date headers, and custom inline templates for multimedia.
* **Advanced Text Search**: Instantly filter chats using keywords, media type categories (Photos, Videos, Audio, Files), and sender filters.
* **Folder-based Gallery View**: Grid view for media attachments, supporting search, sorting by date, filtering by sender, and lightbox image previews.
* **Docker packaging**: Multi-stage Docker setup equipped with volume mounts to persist your database and media files.

---

## Tech stack

| Component | Technology | Description |
|---|---|---|
| **Framework** | Next.js 16.2 (App Router), React 19 | High performance server-side rendering and API routes |
| **Database** | SQLite + Prisma 7.8 | Lightweight, zero-configuration local database with robust schema validation |
| **Driver** | `@prisma/adapter-better-sqlite3` | Native high-speed SQLite driver suited for concurrent connections |
| **Styling** | TailwindCSS v4 | Modern, fast styling and responsive design tokens |
| **Icons** | Lucide React | Clean, scalable vector iconography |

---

## Local development

### 1. Install Dependencies
```bash
npm ci
```

### 2. Configure Environment (`.env`)
Copy `.env.example` to `.env` in the root folder and configure local values:
```env
DATABASE_URL="file:./dev.db"

# Optional: Add these if you want real-time webhook sync:
LINE_CHANNEL_ACCESS_TOKEN="your_channel_access_token"
LINE_CHANNEL_SECRET="your_channel_secret"
MY_LINE_USER_ID="your_line_user_id"
```

### 3. Migrate Database
```bash
npx prisma generate
npx prisma db push
```

### 4. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to access the dashboard. Use synthetic chat data for demos; keep personal messages, media, tokens and database files out of Git. Webhook capture is limited to events delivered to the configured LINE bot.

---

## Verification

```bash
npm run lint
npm run build
```

Use synthetic imports and an isolated instance. Review authentication, access controls, webhook validation and media exposure before any network-facing deployment.

## Documentation

For detailed instructions on setting up LINE Messaging Webhooks, deploying in Production via Docker Compose, and troubleshooting native sqlite libraries, see our complete manual:

[Detailed setup and deployment guide](SETUP.md)
