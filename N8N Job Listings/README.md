# n8n Job Listings Automator

An automated system to streamline job searching by ingesting, scoring, and notifying of relevant job opportunities autonomously.

This project moves from a functional script to a robust, operations-ready backend with event-driven automation.

## 🚀 Key Features

- **Automated Ingestion:** Scraping and parsing job data from LinkedIn and RSS feeds using Puppeteer and PandaExtract.
- **Intelligent Scoring:** Custom ranking logic to score jobs based on role function, skill overlap, and location fit.
- **Persistent Storage:** PostgreSQL integration for tracking job history and notification states.
- **Operations Hardening:** Structured logging with Winston and centralized error handling for system stability.
- **Event-Driven Automation:** Non-blocking asynchronous webhook triggers that feed high-priority matches into n8n workflows.

## 🛠️ Tech Stack

- **Backend:** Node.js, Express
- **Database:** PostgreSQL
- **Automation:** n8n, Webhooks
- **Tools:** Puppeteer, Winston, Dotenv, Axios

## 📋 Prerequisites

- Node.js (v18+)
- PostgreSQL installed and running
- n8n instance (local or cloud)
- PandaExtract PRO License (Optional, for enhanced scraping)

## ⚙️ Setup

1. **Clone the repository:**

   ```bash
   git clone <your-repo-link>
   cd "n8n Job Listings"
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Configure environment:**
   Copy `.env.example` to `.env` and fill in your credentials.

   ```bash
   cp .env.example .env
   ```

4. **Initialize Database:**

   ```bash
   npm run setup:db
   ```

5. **Test Connection:**
   ```bash
   npm run test:connection
   ```

## 📂 Architecture

- `src/index.js`: Main entry point.
- `src/lib/`: Core logic modules (Scraper, Scorer, DB Service, Logger).
- `src/config/`: System and database configurations.
- `scripts/`: Maintenance and setup scripts.
- `workflows/`: n8n workflow exports for import.

## 🛡️ Operations & Reliability

The system is built to handle failures gracefully:

- **Async Webhooks:** Triggers are non-blocking; the main API stays alive even if the webhook fails.
- **Tiered Logging:** Structured `info` and `error` logs for easy debugging.
- **Centralized Errors:** A global error handler prevents the application from crashing on unexpected exceptions.

## 📝 Design Decisions

The goal wasn't just to "automate," but to think like an operations engineer:

- How do we handle LinkedIn selector changes? (Structured error logs)
- How do we ensure API performance? (Asynchronous triggers)
- How do we avoid duplicate notifications? (PostgreSQL state management)

---

_Created as part of an engineering journey into backend architecture and automation._
