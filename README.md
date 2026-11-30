<div align="center">

<!-- Animated Wave Hero Banner -->
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:138808,50:0f4c81,100:FF9933&height=210&section=header&text=YojnaSetu%20(%E0%A4%AF%E0%A5%8B%E0%A4%9C%E0%A4%A8%E0%A4%BE%E0%A4%B8%E0%A5%87%E0%A4%A4%E0%A5%81)&fontSize=46&fontColor=ffffff&animation=fadeIn&fontAlignY=38&desc=A%20Bridge%20Between%20People%20and%20Government%20Schemes&descAlignY=60&descSize=18" width="100%" alt="YojnaSetu Animated Banner" />

<!-- Animated Typing Tagline -->
<a href="https://yojanasetu-w1sn.onrender.com/">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=20&duration=3200&pause=900&color=FF9933&center=true&vCenter=true&width=680&lines=Aapki+Awaaz%2C+Aapka+Haq.+%F0%9F%8E%99%EF%B8%8F;Discover+Government+Schemes+Simply+by+Speaking;Voice-First+AI+Assistant+%E2%80%A2+Hindi+%26+English;Zero-Friction+Eligibility+Matching+%26+Document+Checklists" alt="Typing SVG" />
</a>

<br />

<!-- Live Deployment & Status Badges -->
[![Live Demo](https://img.shields.io/badge/🚀_Live_Demo-yojanasetu--w1sn.onrender.com-138808?style=for-the-badge)](https://yojanasetu-w1sn.onrender.com/)
[![API Health](https://img.shields.io/badge/🩺_API_Health-Check_Status-0f4c81?style=for-the-badge)](https://yojanasetu-w1sn.onrender.com/api/health)
[![Docker Ready](https://img.shields.io/badge/🐳_Docker-Multi--Stage_Build-2496ED?style=for-the-badge&logo=docker&logoColor=white)](./Dockerfile)

<br />

> **🏆 Hackathon Submission by Team Prayas** — built for **Build Out Loud: a voice-first hackathon by Scaler and Wispr**.

![React](https://img.shields.io/badge/React_18-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite_6-646CFF?style=flat-square&logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js_%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-000000?style=flat-square&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB_Optional-47A248?style=flat-square&logo=mongodb&logoColor=white)

<p>
  <a href="#-live-deployment"><strong>🚀 Live Demo</strong></a> •
  <a href="#-how-it-works"><strong>🗣️ How It Works</strong></a> •
  <a href="#-key-features"><strong>✨ Features</strong></a> •
  <a href="#%EF%B8%8F-system-architecture"><strong>🏗️ Architecture</strong></a> •
  <a href="#-scheme-categories"><strong>📋 Schemes</strong></a> •
  <a href="#-quick-start"><strong>⚙️ Quick Start</strong></a>
</p>

</div>

---

## 🚀 Live Deployment

> **Hackathon Live Link:** **[https://yojanasetu-w1sn.onrender.com/](https://yojanasetu-w1sn.onrender.com/)**
>
> **API Health Endpoint:** **[https://yojanasetu-w1sn.onrender.com/api/health](https://yojanasetu-w1sn.onrender.com/api/health)**

*Note: Hosted on Render's free tier — if the service has been idle for 15+ minutes, the initial request may take ~30–50 seconds to wake up.*

---

## 🏆 Hackathon Submission — Build Out Loud: a voice-first hackathon by Scaler and Wispr

**Team:** Prayas

This project is a submission for **Build Out Loud: a voice-first hackathon by Scaler and Wispr**. All submission requirements are satisfied:

| # | Requirement | Status |
| :---: | :--- | :--- |
| 1 | GitHub repository is **public** | ✅ |
| 2 | `docker-compose.yml` is present for one-command startup | ✅ |
| 3 | App is exposed on **port 3000** (`ports: - "3000:3000"`) and renders the app (not a default server page) | ✅ |
| 4 | App **starts and shows its main screen without any secret keys** (Wispr / AI / TTS all have in-browser or rule-based fallbacks) | ✅ |
| 5 | `.env.example` with placeholder values is included; app runs with **no `.env` file** | ✅ |

### ▶️ One-command run (Docker)

From the project root:

```bash
docker compose up -d
```

Then open **http://localhost:3000** in your browser — the app starts in ~2 seconds with **no API keys required**.

To stop it:

```bash
docker compose down
```

---

## 🗣️ How It Works

**YojnaSetu** is a voice-first, bilingual (**Hindi** & **English**) AI platform built for Bharat—helping rural citizens, farmers, widows, senior citizens, daily-wage workers, and low-income students discover central government welfare schemes simply by speaking.

| Step | Action | What Happens |
| :---: | :--- | :--- |
| **1** | **🎙️ Speak (बोलिए)** | Tap the microphone and speak naturally in Hindi or English about your age, occupation, income, or situation (or type in the chat box). |
| **2** | **🔍 Match (खोजिए)** | The conversational engine extracts your profile and evaluates structured eligibility rules across verified central-government schemes. |
| **3** | **📄 Apply (आवेदन कीजिए)** | View personalized scheme cards with *why* you qualify, required documents checklist, step-by-step application guidance, and official portal links. |

---

## ✨ Key Features

- **🎙️ Voice-First Input with Automatic Fallback:** Powered by **Wispr Flow** server-side transcription (with `ffmpeg` audio normalization to 16 kHz PCM WAV) and automatic fallback to **Browser Web Speech Recognition**.
- **🔊 Spoken Responses (TTS):** Supports **Sarvam AI** (`bulbul:v3`), **Google TTS**, or zero-key **Browser Web Speech Synthesis**.
- **🧠 Pluggable AI + Deterministic Rule Engine:** Works with **Sarvam AI**, **OpenAI-compatible**, or **Google Gemini** models—and gracefully falls back to a deterministic rule-based engine (`AI_PROVIDER=none`) so it works even with zero API keys.
- **🌐 Bilingual Experience (Hindi & English):** Full UI localization and bilingual scheme summaries, eligibility criteria, document checklists, and apply steps.
- **💾 Zero-Config Persistence:** Connects to **MongoDB** when `MONGODB_URI` is provided, or automatically falls back to an in-memory session store.
- **🐳 Single-Port Production Build:** Express serves both `/api/*` endpoints and the compiled Vite/React SPA (`client/dist`) from a single container.

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    User["👤 Citizen (Browser / Mic)"] -->|Voice / Text| UI["⚛️ React + Vite SPA\n(/, /assistant, /dashboard)"]
    UI -->|/api/*| API["⚡ Express Server\n(server/src/index.js)"]

    subgraph Voice & Speech
        API -->|ffmpeg 16kHz WAV| Wispr["🎙️ Wispr Flow API"]
        API --> TTS["🔊 TTS Engine\n(Sarvam / Google / Browser)"]
    end

    subgraph Intelligence & Data
        API --> AI["🧠 AI & Conversation\n(Sarvam / Gemini / OpenAI / Rule-Based)"]
        AI --> Rules["📊 Eligibility Engine\n(server/src/services/eligibility.js)"]
        API --> DB[("🗄️ MongoDB\n(or In-Memory Store)")]
    end

    Rules -->|Matched Schemes + Checklists| UI
```

---

## 📋 Scheme Categories

<details>
<summary><strong>Click to expand all 8 supported welfare categories &amp; examples</strong></summary>

<br />

| Category (English) | श्रेणी (हिंदी) | Example Schemes |
| :--- | :--- | :--- |
| **Agriculture & Farmers** | कृषि एवं किसान | PM-KISAN (`pm-kisan`) |
| **Health** | स्वास्थ्य | Ayushman Bharat – PM-JAY |
| **Pension & Social Security** | पेंशन एवं सामाजिक सुरक्षा | Central pension & social security schemes |
| **Education & Scholarship** | शिक्षा एवं छात्रवृत्ति | Student scholarships & financial aid |
| **Housing & Basic Amenities** | आवास एवं मूलभूत सुविधाएँ | Housing & basic amenity support |
| **Employment & Livelihood** | रोज़गार एवं आजीविका | Employment & skill livelihood programs |
| **Women & Child Welfare** | महिला एवं बाल कल्याण | Women & child welfare initiatives |
| **Savings & Financial Security** | बचत एवं वित्तीय सुरक्षा | Savings & financial inclusion schemes |

</details>

---

## 🔌 API Endpoints

<details>
<summary><strong>Click to inspect available REST API routes</strong></summary>

<br />

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health, storage backend, and active AI/Voice/TTS integration status |
| `GET` | `/api/schemes` | List all schemes (supports `?category=` filter) |
| `GET` | `/api/schemes/featured` | Featured schemes for the home page |
| `GET` | `/api/schemes/categories` | All scheme categories (bilingual) |
| `POST` | `/api/schemes/match` | Match a user profile against scheme eligibility rules |
| `POST` | `/api/session` | Create a new conversation session |
| `POST` | `/api/session/:id/message` | Send a user message and receive AI + scheme recommendations |
| `POST` | `/api/voice/transcribe` | Transcribe uploaded audio via Wispr Flow |
| `POST` | `/api/tts` | Synthesize spoken audio response |

</details>

---

## ⚙️ Quick Start

<details>
<summary><strong>💻 Option 1: Run Locally (Development)</strong></summary>

```bash
# 1. Install root, server, and client dependencies
npm run install:all

# 2. Configure environment variables (optional — works even with defaults)
cp .env.example server/.env

# 3. Start both backend (port 5001) and Vite frontend (port 5173)
npm run dev
```

</details>

<details>
<summary><strong>🐳 Option 2: Run with Docker Compose</strong></summary>

```bash
# Builds the React client + Express server + ffmpeg into a single container on port 3000
docker compose up --build
```

Then open **http://localhost:3000**.

</details>

<details>
<summary><strong>🔑 Environment Variables Reference</strong></summary>

<br />

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `5001` (`3000` in Docker) | Server listening port |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin (set to your live URL in production) |
| `MONGODB_URI` | *(empty)* | MongoDB connection string; falls back to in-memory store if unset |
| `AI_PROVIDER` | `none` | `sarvam` \| `openai` \| `gemini` \| `none` |
| `TTS_PROVIDER` | `none` | `sarvam` \| `google` \| `browser` \| `none` |
| `WISPR_FLOW_API_KEY` | *(empty)* | Wispr Flow API key for server-side voice transcription |

See [`.env.example`](./.env.example) for the full list of provider-specific keys (`SARVAM_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `GOOGLE_TTS_API_KEY`).

</details>

---

<div align="center">

**Built with ❤️ for Bharat by Team Prayas • [Try the Live App →](https://yojanasetu-w1sn.onrender.com/)**

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:FF9933,50:0f4c81,100:138808&height=100&section=footer" width="100%" alt="Footer Wave" />

</div>
