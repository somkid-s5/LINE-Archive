# KebDee Setup & Deployment Guide 🛠️

This manual provides detailed, step-by-step instructions for setting up, configuring, and deploying **KebDee** (เก็บดี) in both local development and production environments.

---

## Table of Contents
1. [System Architecture Overview](#1-system-architecture-overview)
2. [Local Quick Start](#2-local-quick-start)
3. [Environment Configuration (`.env`)](#3-environment-configuration-env)
4. [Dual Import Guide](#4-dual-import-guide)
   - [A. Offline Chat Log Import (.txt)](#a-offline-chat-log-import-txt)
   - [B. Real-Time LINE Webhook Sync](#b-real-time-line-webhook-sync)
5. [Docker Production Deployment](#5-docker-production-deployment)
6. [Troubleshooting & FAQ](#6-troubleshooting--faq)

---

## 1. System Architecture Overview

KebDee runs on Next.js (App Router) backed by SQLite database via Prisma ORM.

```mermaid
graph TD
    User([User Browser]) -->|UI Interactivity| NextJS[Next.js App Router]
    LINE[LINE Messaging Server] -->|Webhook Events| WebhookAPI[API: /api/webhook/line]
    UploadModal[Upload Modal] -->|Multipart File Upload| ImportAPI[API: /api/import]
    
    WebhookAPI -->|Process & Save| DB[(SQLite Database)]
    ImportAPI -->|Parse & Write| DB
    ImportAPI -->|Save Attachments| FileStorage[(public/storage/)]
    WebhookAPI -->|Download Media| FileStorage
    
    NextJS -->|Query Rooms/Messages| DB
    NextJS -->|Serve Media Assets| FileStorage
```

---

## 2. Local Quick Start

### Step 1: Install Dependencies
Ensure you have Node.js 18+ (Node 20 recommended) installed on your system. Run the following command in the project root:
```bash
npm install
```

### Step 2: Set Up Environment File
Create a `.env` file in the project root (see [Environment Configuration](#3-environment-configuration-env) below).

### Step 3: Run Database Migrations
Initialize the SQLite database schema using Prisma:
```bash
# Generate the Prisma Client
npx prisma generate

# Create the schema in dev.db
npx prisma db push
```

> [!NOTE]
> Since KebDee uses `@prisma/adapter-better-sqlite3` to ensure thread safety and query performance, Prisma uses a custom loader. If you modify `prisma/schema.prisma`, always run `npx prisma generate` again to update type definitions in `src/generated/prisma`.

### Step 4: Run the Development Server
Start the local server with hot reloading:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your web browser.

---

## 3. Environment Configuration (`.env`)

Configure the following variables in your `.env` file:

```env
# Database file path (Relative to the application root)
DATABASE_URL="file:./dev.db"

# LINE Messaging API Configuration (Optional: Only required for Real-Time Sync Bot)
# Obtain these from the LINE Developers Console (https://developers.line.biz/)
LINE_CHANNEL_ACCESS_TOKEN="your_channel_access_token_here"
LINE_CHANNEL_SECRET="your_channel_secret_here"

# Your personal LINE User ID (For identifying your own messages as "isSelf: true" in group chats)
MY_LINE_USER_ID="U123456789abcdef123456789abcdef"
```

---

## 4. Dual Import Guide

KebDee supports importing messages offline via `.txt` exports or live capturing via LINE bot webhooks.

### A. Offline Chat Log Import (.txt)

1. Open a chat room in the LINE mobile or desktop app.
2. Select **Settings** > **Export Chat History** / **Backup Chat History** to download a `.txt` file.
3. If you have exported files/photos, place them in a folder.
4. On the KebDee dashboard, click the **"Import Chat"** (`+`) button.
5. Drag and drop the `.txt` file into the modal.
6. (Optional) Drag and drop associated media files (photos, videos, audio clips, documents) to pair them.
7. Click **"Import"**. KebDee will automatically parse dates, senders, and map files matching LINE export signatures (e.g. `[Photo]`, `[Video]`, `[File]`).

> [!TIP]
> **Matching Rule**: The parser scans for LINE export indicators and checks if the uploaded file's name matches the reference in the chat log (e.g. if the chat says `[File] document.pdf` and you upload a file named `document.pdf`, it will automatically be paired and readable directly from the chat simulator!).

---

### B. Real-Time LINE Webhook Sync

To sync group chats or personal chats in real-time, configure a webhook bot:

1. **LINE Console**: Create a provider and a **Messaging API** channel in the [LINE Developers Console](https://developers.line.biz/).
2. **Channel Settings**: Copy the **Channel Secret** and **Channel Access Token** into your `.env` file.
3. **Tunneling**: Since LINE requires HTTPS webhooks, use **ngrok** to tunnel your local port `3000`:
   ```bash
   ngrok http 3000
   ```
4. **Webhook URL**: Copy the HTTPS URL from ngrok and append `/api/webhook/line` (e.g., `https://xxxx-xx-xx-xx.ngrok-free.app/api/webhook/line`).
5. **Set on LINE**: Paste this into the **Webhook URL** field in the LINE Messaging API settings, and click **Verify**. Enable the **Use Webhook** switch.
6. **Bot Settings**:
   - In the LINE Official Account Manager, enable **Join groups and multi-person chats**.
   - Disable **Auto-reply messages** to prevent the bot from replying autonomously.
7. **Test Sync**: Invite the Bot to any group. When you send messages, the bot automatically captures texts, downloads images/audio/videos, stores them in `public/storage/`, and saves entries to the SQLite database.

---

## 5. Docker Production Deployment

KebDee is production-ready using Docker and Docker Compose. It leverages a volume mount to ensure SQLite databases and user media persist across container rebuilds.

### Deployment Files

1. **`Dockerfile`**: A multi-stage optimized builder that compiles Next.js and rebuilds the `better-sqlite3` native library for the container environment.
2. **`docker-compose.yml`**: Mounts `local_data` to store the database and files outside the container.

### Step-by-Step Production Launch

1. Check your `docker-compose.yml` configuration:
   ```yaml
   version: '3.8'
   services:
     web:
       build:
         context: .
         dockerfile: Dockerfile
       container_name: line-archive-web
       ports:
         - "3000:3000"
       environment:
         - PORT=3000
         - NODE_ENV=production
         - DATABASE_URL=file:/app/db/dev.db
         # Configure your LINE credentials if using webhooks:
         - LINE_CHANNEL_ACCESS_TOKEN=your_token
         - LINE_CHANNEL_SECRET=your_secret
         - MY_LINE_USER_ID=your_id
       volumes:
         - ./local_data/db:/app/db
         - ./local_data/storage:/app/public/storage
       restart: always
   ```

2. Spin up the container in detached mode:
   ```bash
   docker-compose up -d --build
   ```

3. View running logs:
   ```bash
   docker-compose logs -f
   ```

The application database will be saved in `./local_data/db/dev.db`, and all media files will reside under `./local_data/storage/` in your host directory.

---

## 6. Troubleshooting & FAQ

#### Q1: Error: `better-sqlite3` compiler version mismatch
* **Cause**: Node modules were installed or compiled on your host environment (e.g., Windows/macOS) and copied straight into the Docker container which runs Linux.
* **Fix**: In the `Dockerfile`, `RUN npm rebuild better-sqlite3` handles this. Make sure your `node_modules` is listed in your `.dockerignore` file so it is not copied into the build context.

#### Q2: What happens if I import the same chat log file twice?
* **Behavior**: The import api checks if the room exists. When importing, you have an option to overwrite existing rooms or create new records. The backend cleans up previous storage attachments and database logs when an overwrite import is triggered.

#### Q3: Webhook verification fails
* **Checklist**:
  1. Is ngrok running on the correct port? (`3000`)
  2. Are the `LINE_CHANNEL_ACCESS_TOKEN` and `LINE_CHANNEL_SECRET` variables 100% correct?
  3. Ensure no trailing spaces exist in your `.env` configuration.
  4. Ensure you use the **HTTPS** URL rather than HTTP.
