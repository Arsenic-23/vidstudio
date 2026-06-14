# Vidstudio - Enterprise-Grade AI Video Production Platform

[![Demo Video](https://img.shields.io/badge/Demo-Video_Walkthrough-blue?style=for-the-badge&logo=googledrive&logoColor=white)](https://drive.google.com/file/d/18VSKPw8PO2m4s_FXibNSRhT29hmYG-z8/view?usp=sharing)

Vidstudio is a high-performance web application designed for automated, template-driven, and AI-assisted video editing and rendering. Built with Next.js, Prisma, and Remotion, the platform orchestrates complex audio synthesis, stock footage matching, multi-layer timelines, and remote headless rendering.

The platform is designed around a **zero-fail architecture**: if any external AI or stock footage API times out or fails to authenticate, the engine seamlessly degrades to robust, deterministic local fallbacks without interrupting the video creation pipeline.

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18+
- **PostgreSQL** 14+
- **FFmpeg** (required on render workers)
- **Google Chrome / Chromium** (required for Remotion rendering)

### Local Development Setup
1. **Install Dependencies:**
   ```bash
   npm install
   ```
2. **Configure Environment:**
   ```bash
   cp .env.example .env
   # Edit .env with your database credentials and API keys
   ```
3. **Database Migration & Seeding:**
   ```bash
   npx prisma generate
   npx prisma migrate dev
   npx prisma db seed
   ```
4. **Launch Next.js App:**
   ```bash
   npm run dev
   ```
5. **Open Remotion Studio (Optional):**
   ```bash
   npm run remotion:studio
   ```

---

## 🏗 System Architecture & Pipelines

Vidstudio coordinates its workflows through a sequential pipeline, feeding state directly from one stage to the next.

```
+------------------+     +------------------+     +------------------+
|  1. Script Gen   | --> | 2. Scene Planner | --> |   3. Narration   |
| Ollama/Anthropic |     |  Text Segmenter  |     |   TTS Synthesis  |
+------------------+     +------------------+     +------------------+
                                                                |
+------------------+     +------------------+                   v
|  6. MP4 Render   | <-- |   5. Timeline    | <-- | 4. Asset Match   |
| Remotion/FFmpeg  |     |   Layer Builder  |     |  Stock Scrapers  |
+------------------+     +------------------+     +------------------+
```

### 1. Script Generation Pipeline
- **API Entrypoint:** `POST /api/projects/generate-script`
- **Behavior:** Accepts a prompt, tone, and duration preference. Queries the LLM cascade (Ollama `llama3` -> Anthropic `claude-3-opus`).
- **Zero-Fail Fallback:** If LLMs are unconfigured or fail to respond, a deterministic text template matching the user's prompt is returned.

### 2. Scene Planning & Segmentation Pipeline
- **API Entrypoint:** `POST /api/projects/:id/plan`
- **Behavior:** Tokenizes the script using a canonical token-matching regex. Segments tokens along sentence boundaries (`. ! ? …`) into contiguous, non-overlapping scene segments. It then queries the LLM to enrich each scene with `visualType`, `entities`, `locations`, `mood`, and stock search queries.
- **Zero-Fail Fallback:** If the LLM fails, a regex-based heuristic analyzes the text structure (e.g., matching percents/numbers for `STAT_CARD`, quotes for `DOCUMENT`, dynamic verbs for `VIDEO`) to seed metadata.

### 3. Narration & TTS Synthesis Pipeline
- **API Entrypoint:** `POST /api/projects/:id/narrate`
- **Behavior:** Submits the script to the configured TTS provider (ElevenLabs or Abhibots). Character-level alignments are parsed and mapped back onto the canonical script tokens using a monotonic alignment algorithm to ensure perfect synchronization.
- **Zero-Fail Fallback:** If TTS is offline, the system generates a **silent PCM WAV** of equivalent length based on average reading speeds and aligns word boundaries.

### 4. Asset Selection & Visual Intelligence
- **API Entrypoint:** `POST /api/projects/:id/footage`
- **Behavior:** Queries stock platforms (Pexels, Pixabay, Vecteezy, Google Images, YouTube, or Google Veo) in parallel using the AI-generated search queries. A ranking engine scores assets from `0` to `115` based on text similarity, resolution, duration fitness, and exact keyword matches.
- **Zero-Fail Fallback:** Low-scoring or missing assets are resolved via a keyless local stock library of categories (Tech, Office, Nature, City) or Picsum placeholders.

### 5. Timeline Generation Pipeline
- **API Entrypoint:** `POST /api/projects/:id/timeline`
- **Behavior:** Compiles all selected assets, word timings, and narration audio into a multi-layered JSON representation containing 6 standard layers:
  1. **Layer 0 (Footage):** Video B-roll and images with overlapping transition crossfades.
  2. **Layer 1 (Text Overlay):** Title overlays.
  3. **Layer 2 (Captions):** Dynamic, word-synchronized caption blocks.
  4. **Layer 3 (Transitions):** Dissolve, wipe, or slide animations applied onto clips.
  5. **Layer 4 (Animations):** Sub-keyframes (like Ken Burns zoom) mapped directly to visual elements.
  6. **Layer 5 (Audio):** Studio sound effects and background music beds.

### 6. Video Rendering Pipeline
- **API Entrypoint:** `POST /api/projects/:id/render`
- **Behavior:** Triggers a headless browser build using Remotion.
  - **Inline Mode:** Executes local Puppeteer rendering in a background process.
  - **Dedicated Workers:** Dispatches the job to a queue handled by dedicated rendering servers (e.g. Hetzner workers running `scripts/render-worker.js`), which fetch absolute asset URLs, stitch them with FFmpeg, and upload the final `.mp4` to S3-compatible cloud storage.

---

## 💾 Database Schema Overview

```
User (id, email, passwordHash, credits)
  |-- Session (id, token, expiresAt)
  |-- Project (id, title, format, script)
        |-- Scene (id, sceneNumber, visualType, entities, locations)
              |-- Asset (id, type, source, url, relevanceScore)
        |-- Timeline (id, data, duration, fps, width, height)
        |-- Render (id, status, progress, outputUrl, error)
              |-- RenderJob (id, priority, attempts, payload)
```

- **Core Assets Library:** Preloaded via the database seed script:
  - `Theme`: Global color tokens and Google Fonts configurations.
  - `Voice`: ElevenLabs/Abhibots identifier mapping.
  - `MusicTrack` & `SoundEffect`: URLs, BPM, and tags for timeline matching.

---

## ⚙️ Environment Variables

Copy the `.env.example` file to `.env` and configure:

```env
# Database
DATABASE_URL="postgresql://user:pass@host:5432/dbname"

# LLM (Cascade Routing)
OLLAMA_URL="http://localhost:11434"
OLLAMA_MODEL="llama3"
ANTHROPIC_API_KEY="your-api-key"
ANTHROPIC_BASE_URL="https://api.anthropic.com"
ANTHROPIC_MODEL="claude-3-5-sonnet"

# Narration (Speech Synthesizers)
ELEVENLABS_API_KEY="your-api-key"
ABHIBOTS_API_KEY="your-api-key"

# Visuals (Stock API Keys)
PEXELS_API_KEY="your-api-key"
PIXABAY_API_KEY="your-api-key"
VECTEEZY_API_KEY="your-api-key"
YOUTUBE_API_KEY="your-api-key"
GOOGLE_CUSTOM_SEARCH_KEY="your-api-key"
GOOGLE_SEARCH_ENGINE_ID="your-cx-id"

# Storage & Rendering
S3_ENDPOINT="https://s3.yourprovider.com"
S3_BUCKET="your-bucket-name"
S3_ACCESS_KEY="access-key"
S3_SECRET_KEY="secret-key"
RENDER_WORKER_URL="http://render-worker-ip:3001"
RENDER_INLINE="true"
```

---

## 🛠️ Codebase Tour

### Key Directories
- [`/src/app`](file:///Users/utkarsh/dev/vidrush/src/app): Next.js routing structure containing `/api` pipelines and client-side view pages.
- [`/src/lib/planning`](file:///Users/utkarsh/dev/vidrush/src/lib/planning): Scene segmentation rules and AI enrichment heuristics.
- [`/src/lib/narration`](file:///Users/utkarsh/dev/vidrush/src/lib/narration): Text-to-speech engine and word-level character alignment logic.
- [`/src/lib/footage`](file:///Users/utkarsh/dev/vidrush/src/lib/footage): Search providers and scoring criteria for visual assets.
- [`/src/lib/timeline`](file:///Users/utkarsh/dev/vidrush/src/lib/timeline): Timeline compilation building 6 layered tracks from scenes and narration files.
- [`/src/components/remotion`](file:///Users/utkarsh/dev/vidrush/src/components/remotion): Remotion composition player and 197 custom animation templates.
- [`/scripts/render-worker.ts`](file:///Users/utkarsh/dev/vidrush/scripts/render-worker.ts): Executable worker script designed to run headless video compilation on remote dedicated rendering instances.
