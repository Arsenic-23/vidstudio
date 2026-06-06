# Studio - AI Video Production Platform

## Deployment Documentation

### Prerequisites

- Node.js 18+ 
- PostgreSQL 14+
- FFmpeg (for render workers)
- Chrome/Chromium (for Remotion rendering)

### Quick Start (Development)

```bash
# Install dependencies
npm install

# Set up environment
cp .env.example .env
# Edit .env with your database URL and API keys

# Generate Prisma client
npx prisma generate

# Run migrations
npx prisma migrate dev

# Seed database with themes, voices, fonts
npx prisma db seed

# Start development server
npm run dev
```

### Environment Variables

See `.env.example` for all required variables:

- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Secret for JWT tokens
- `ANTHROPIC_API_KEY` - Claude AI for scene planning
- `ELEVENLABS_API_KEY` - Voice narration
- `YOUTUBE_API_KEY` - Asset search
- `GOOGLE_CUSTOM_SEARCH_KEY` - Image search
- `S3_*` - Storage configuration (Hetzner)

### Architecture

```
Traditional Video Flow:
  Setup → Scene Planning → Narration → Footage Selection → Editor → Render MP4

Avatar Video Flow:
  Avatar Upload → Scene Planning → Narration → B-roll Selection → Editor → Render
```

### Modules

1. **Authentication** - JWT sessions, signup/login/reset
2. **Dashboard** - Project list, video list, render history
3. **Setup Screen** - Theme, script, voice, background, estimation
4. **Scene Planning** - AI-powered scene splitting with entity/location extraction
5. **Narration** - ElevenLabs/Abhibots TTS with word-level timing
6. **Visual Intelligence** - Multi-source asset search + AI generation fallback
7. **Timeline Generator** - Automated timeline with 6 layer types
8. **Remotion Editor** - Full video editor with 197 animation templates
9. **Editor Features** - Undo/redo, snapping, shortcuts, export
10. **Asset Libraries** - Fonts, music, SFX, stock footage
11. **Avatar Mode** - Avatar video + B-roll overlay workflow
12. **Render Infrastructure** - Queue system with Hetzner workers
13. **Storage** - S3-compatible storage for all media
14. **Database** - Full schema with all required tables

### Database Schema

Tables: `users`, `sessions`, `password_resets`, `projects`, `themes`, `voices`, `scenes`, `assets`, `videos`, `timelines`, `templates`, `renders`, `render_jobs`, `music_tracks`, `sound_effects`, `fonts`

### Render Workers (Hetzner)

Deploy render workers on Hetzner dedicated servers:

```bash
# On render worker server
npm install
npx prisma generate

# Set environment variables
export RENDER_WEBHOOK_SECRET=your-webhook-secret
export DATABASE_URL=postgresql://...

# Start worker
node scripts/render-worker.js
```

### Production Deployment

1. Set up PostgreSQL database
2. Configure all environment variables
3. Run `npx prisma migrate deploy`
4. Run `npx prisma db seed`
5. Build: `npm run build`
6. Start: `npm start`

### API Endpoints

```
Auth:
  POST /api/auth/register
  POST /api/auth/login
  POST /api/auth/logout
  POST /api/auth/reset
  GET  /api/auth/session

Projects:
  GET    /api/projects
  POST   /api/projects
  GET    /api/projects/:id
  PATCH  /api/projects/:id
  DELETE /api/projects/:id

Pipeline:
  POST /api/projects/:id/plan      (Scene Planning)
  POST /api/projects/:id/narrate   (Narration)
  POST /api/projects/:id/footage   (Visual Intelligence)
  POST /api/projects/:id/timeline  (Timeline Generation)
  GET  /api/projects/:id/timeline
  POST /api/projects/:id/render    (Queue Render)
  GET  /api/projects/:id/render    (Render Status)

Libraries:
  GET /api/library/fonts
  GET /api/library/music
  GET /api/library/sfx
  GET /api/library/stock

Other:
  GET  /api/themes
  GET  /api/voices
  GET  /api/videos
  GET  /api/renders
  POST /api/upload
  POST /api/render/webhook
```

### Acceptance Criteria

- [x] Milestone 1: Setup screen + cost estimation
- [x] Milestone 2: Scene planning + narration sync
- [x] Milestone 3: Visual matching + AI fallback
- [x] Milestone 4: Remotion editor + all 6 layers
- [x] Milestone 5: MP4 rendering + queue system
