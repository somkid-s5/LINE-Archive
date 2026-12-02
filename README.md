<p align="center">
  <img src="docs/images/dashboard.png" alt="KebDee empty-state dashboard" width="100%" />
</p>

<h1 align="center">KebDee (เก็บดี) 📥💬</h1>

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

**KebDee** (เก็บดี) is an offline-first dashboard designed to serve as a secure archive and real-time backup repository for your LINE chat rooms. It provides a LINE-like Chat Simulator UI to read, search, filter, and inspect text messages, and a folder-based Media Gallery to sort, preview, and download chat media (photos, videos, audio clips, and files).

<p align="center">
  <img src="docs/images/dashboard.png" alt="KebDee Dashboard UI" width="100%" />
</p>

---

## 🗺️ System Flow & Architecture

KebDee supports dual sync modes: manual import of offline chat exports, and real-time capture via the LINE Messaging API. Below is the system flow and integration diagram:

```mermaid
graph TD
    %% Define styles
    classDef main fill:#e6f9ed,stroke:#06C755,stroke-width:2px,color:#05a346;
    classDef ext fill:#f3f4f6,stroke:#9ca3af,stroke-width:2px;
    classDef storage fill:#eff6ff,stroke:#3b82f6,stroke-width:2px,color:#1e3a8a;

    subgraph ExternalServices["External Services"]
        LineApp["LINE Mobile / Desktop App"]
        LineServer["LINE Messaging Server API"]
        LineCDN["LINE CDN / Media Server"]
    end

    subgraph KebDeeServer["KebDee self-hosted App (Next.js)"]
        WebhookAPI["Webhook API<br/>(/api/webhook/line)"]
        ImportAPI["Import API<br/>(/api/import)"]
        WebUI["Web UI Dashboard & Gallery<br/>(React / Client)"]
    end

    subgraph DataStorage["Data & Asset Storage"]
        SQLiteDB[("SQLite Database<br/>(dev.db via Prisma)")]
        LocalMedia[("Media File Storage<br/>(public/storage/)")]
    end

    %% Flows
    %% Manual import path
    LineApp -->|1. Export Chat log .txt & media| UserComputer(["User's Computer"])
    UserComputer -->|2. Drag & Drop Upload| ImportAPI
    ImportAPI -->|3. Save parsed messages| SQLiteDB
    ImportAPI -->|3. Write attachment files| LocalMedia

    %% Real-time Sync path
    LineApp -->|1. Send Message / Media| LineServer
    LineServer -->|2. HTTP POST Event Payload| WebhookAPI
    WebhookAPI -->|3. Query Media binary| LineCDN
    LineCDN -->|4. Return Media payload| WebhookAPI
    WebhookAPI -->|5. Insert text & metadata| SQLiteDB
    WebhookAPI -->|5. Save downloaded media| LocalMedia

    %% Web UI presentation
    WebUI -->|Read rooms, messages & senders| SQLiteDB
    WebUI -->|Retrieve images, videos & audio| LocalMedia
    Browser(["User's Browser"]) -->|View Chat Simulator & Gallery| WebUI

    %% Apply styles
    class WebhookAPI,ImportAPI,WebUI main;
    class LineApp,LineServer,LineCDN ext;
    class SQLiteDB,LocalMedia storage;
```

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
* **Production Docker Container**: Multi-stage Docker setup equipped with volume mounts to securely persist your database and media files.

---

## Tech stack

| Component | Technology | Description |
|---|---|---|
| **Framework** | Next.js 16 (App Router) | High performance server-side rendering and API routes |
| **Database** | SQLite + Prisma ORM | Lightweight, zero-configuration local database with robust schema validation |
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
Create a `.env` file in your root folder:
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

## 📖 Complete Manual

For detailed instructions on setting up LINE Messaging Webhooks, deploying in Production via Docker Compose, and troubleshooting native sqlite libraries, see our complete manual:

👉 **[Detailed Setup & Deployment Guide (SETUP.md)](SETUP.md)**
