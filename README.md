<div align="center">

# ✈️ TrippFlow

**AI-powered travel planning, day-wise itineraries, smart budgets, and curated packages — all in one platform.**

</div>

---

## 📖 About TrippFlow

**TrippFlow** is a full-stack AI travel planner that turns a destination, budget, and travel style into a structured, visual trip plan in seconds. It eliminates the manual effort of researching attractions, organizing day-wise schedules, estimating expenses, and plotting places across India. Powered by a **5-agent LangGraph workflow** (research, itinerary, budget, images, and geocoding), every generated trip includes interactive **Leaflet maps** and **Recharts** cost breakdowns. Visitors can try the app immediately through **guest sessions** with starter **TripCoins**, link their **Google account** via Firebase Auth, and purchase additional credits securely through **Razorpay**. A role-protected **Admin Dashboard** lets administrators monitor users, trips, payments, and analytics while managing curated travel packages backed by **Cloudinary** image storage.

---

## 🛠️ Tech Stack

<table>
<tr>
<td width="50%" valign="top">

### 💻 Languages

<p>
  <img src="https://skillicons.dev/icons?i=ts,js,html,css" alt="Languages" />
</p>
<p>
  <img src="https://img.shields.io/badge/SQL-4479A1?style=flat-square&logo=postgresql&logoColor=white" alt="SQL" />
</p>

- **TypeScript** & **JavaScript** (Frontend & Backend)
- **HTML5** & **CSS3**
- **SQL** (PostgreSQL migrations via Prisma)

</td>

<td width="50%" valign="top">

### 🌐 Frontend

<p>
  <img src="https://skillicons.dev/icons?i=react,vite,redux,tailwind" alt="Frontend" />
</p>
<p>
  <img src="https://img.shields.io/badge/React_Router-CA4245?style=flat-square&logo=reactrouter&logoColor=white" alt="React Router" />
  <img src="https://img.shields.io/badge/Leaflet-199900?style=flat-square&logo=leaflet&logoColor=white" alt="Leaflet" />
  <img src="https://img.shields.io/badge/Recharts-22B5BF?style=flat-square&logo=chartdotjs&logoColor=white" alt="Recharts" />
  <img src="https://img.shields.io/badge/shadcn%2Fui-000000?style=flat-square&logo=shadcnui&logoColor=white" alt="shadcn/ui" />
</p>

- **React 19**, **Vite**, **Redux Toolkit** & **React Router v7**
- **Tailwind CSS v4**, **shadcn/ui**, **Base UI** & **Motion**
- **Axios**, **Leaflet** (`react-leaflet`) & **Recharts**

</td>
</tr>

<tr>
<td width="50%" valign="top">

### 🏗️ Backend

<p>
  <img src="https://skillicons.dev/icons?i=nodejs,express" alt="Backend" />
</p>
<p>
  <img src="https://img.shields.io/badge/LangGraph-1C3C3C?style=flat-square&logo=langchain&logoColor=white" alt="LangGraph" />
  <img src="https://img.shields.io/badge/LangChain-1C3C3C?style=flat-square&logo=langchain&logoColor=white" alt="LangChain" />
  <img src="https://img.shields.io/badge/Zod-3E67B1?style=flat-square&logo=zod&logoColor=white" alt="Zod" />
</p>

- **Node.js 22** & **Express 5** REST API
- **LangGraph** & **LangChain** (5-agent trip generation workflow)
- **Cookie-based Auth & RBAC** (Guest sessions, `USER` & `ADMIN`)
- **Helmet**, **CORS**, **CSRF Protection**, **Rate Limiting**, **Zod** & **Multer**

</td>

<td width="50%" valign="top">

### 🗄️ Database & Storage

<p>
  <img src="https://skillicons.dev/icons?i=postgres,prisma,redis" alt="Database & Caching" />
</p>
<p>
  <img src="https://img.shields.io/badge/Cloudinary-3448C5?style=flat-square&logo=cloudinary&logoColor=white" alt="Cloudinary" />
</p>

- **PostgreSQL** (`pg` + `@prisma/adapter-pg`)
- **Prisma 7 ORM** (Users, GuestSessions, Trips, Transactions, Packages)
- **Redis** (`ioredis` caching, idempotency & generation locks)
- **Cloudinary** (Travel package cover image storage)

</td>
</tr>

<tr>
<td width="50%" valign="top">

### 🔌 APIs & Integrations

<p>
  <img src="https://skillicons.dev/icons?i=firebase" alt="Firebase Auth" />
</p>
<p>
  <img src="https://img.shields.io/badge/Google_Gemini-8E75B2?style=flat-square&logo=googlegemini&logoColor=white" alt="Google Gemini" />
  <img src="https://img.shields.io/badge/Razorpay-02042B?style=flat-square&logo=razorpay&logoColor=3395FF" alt="Razorpay" />
  <img src="https://img.shields.io/badge/Tavily_Search-0EA5E9?style=flat-square&logo=google&logoColor=white" alt="Tavily Search" />
  <img src="https://img.shields.io/badge/Geoapify-2563EB?style=flat-square&logo=openstreetmap&logoColor=white" alt="Geoapify" />
  <img src="https://img.shields.io/badge/OpenStreetMap-7EBC6F?style=flat-square&logo=openstreetmap&logoColor=white" alt="OpenStreetMap" />
</p>

- **Firebase Auth** (Google Sign-In & session cookie verification)
- **Google Gemini** (`@langchain/google-genai` LLM reasoning)
- **Razorpay** (TripCoins checkout & HMAC payment verification)
- **Tavily Search** (Live destination research & image lookup)
- **Geoapify** (Geocoding) & **OpenStreetMap** (Map tiles)

</td>

<td width="50%" valign="top">

### ☁️ Deployment & DevOps

<p>
  <img src="https://skillicons.dev/icons?i=docker,git,github" alt="DevOps" />
</p>
<p>
  <img src="https://img.shields.io/badge/Render-46E3B7?style=flat-square&logo=render&logoColor=000000" alt="Render" />
  <img src="https://img.shields.io/badge/ESLint-4B32C3?style=flat-square&logo=eslint&logoColor=white" alt="ESLint" />
  <img src="https://img.shields.io/badge/npm-CB3837?style=flat-square&logo=npm&logoColor=white" alt="npm" />
</p>

- **Docker** (`server/Dockerfile` multi-step build & Prisma generate)
- **Render** (Backend proxy-aware production deployment)
- **Git**, **GitHub**, **ESLint** & **npm**

</td>
</tr>
</table>

## System Architecture

TrippFlow is an AI-powered travel planner where guests, registered users, and admins interact with a React web app backed by an Express REST API that runs a 5-agent LangGraph workflow, persists data in PostgreSQL, caches state in Redis, and integrates with external auth, payment, AI, and mapping services.

```mermaid
flowchart TB
    Users(["Users<br/>Guest · User · Admin"])

    subgraph Frontend["Frontend"]
        Client["TrippFlow Web App<br/>React 19 · TypeScript · Vite<br/>Redux · Tailwind · Leaflet · Recharts"]
    end

    subgraph Backend["Backend (Express 5 · TypeScript · RBAC)"]
        API["REST API Gateway<br/>Helmet · CORS · Rate Limit · CSRF"]
        AuthMod["Auth & Sessions<br/>Guest & Google Sign-In"]
        TripMod["Trips & Packages<br/>Trip CRUD · TripCoins · Admin"]
        PayMod["Payments<br/>Orders · Verification · Ledger"]
    end

    subgraph AIEngine["AI Pipeline (LangGraph)"]
        AI["5-Agent Workflow<br/>Research → Itinerary → Budget → Image → Map"]
    end

    subgraph Storage["Database & Storage"]
        PG[("PostgreSQL (Prisma ORM)<br/>Users · Trips · Packages · Transactions")]
        Redis[("Redis<br/>Caching · Idempotency · Locks")]
        Cloud[("Cloudinary<br/>Package Cover Images")]
    end

    subgraph External["External Integrations"]
        ExtAuth["Firebase Auth & Razorpay"]
        ExtAI["Google Gemini · Tavily · Geoapify"]
    end

    Users -->|"HTTPS"| Client
    Client -->|"REST Requests (Cookies)"| API
    API -.->|"JSON Response"| Client

    API --> AuthMod
    API --> TripMod
    API --> PayMod

    TripMod -->|"Generate Trip"| AI
    AI --> ExtAI

    AuthMod --> PG
    TripMod --> PG
    PayMod --> PG

    TripMod --> Redis
    AI --> Redis
    TripMod --> Cloud

    AuthMod --> ExtAuth
    PayMod --> ExtAuth

    classDef user fill:#e0f2fe,stroke:#0284c7,stroke-width:1.5px,color:#0f172a
    classDef frontend fill:#eef2ff,stroke:#4f46e5,stroke-width:1.5px,color:#0f172a
    classDef backend fill:#f0fdf4,stroke:#16a34a,stroke-width:1.5px,color:#0f172a
    classDef ai fill:#faf5ff,stroke:#9333ea,stroke-width:1.5px,color:#0f172a
    classDef data fill:#fffbeb,stroke:#d97706,stroke-width:1.5px,color:#0f172a
    classDef ext fill:#f8fafc,stroke:#64748b,stroke-width:1.5px,color:#0f172a

    class Users user
    class Client frontend
    class API,AuthMod,TripMod,PayMod backend
    class AI ai
    class PG,Redis,Cloud data
    class ExtAuth,ExtAI ext

    style Frontend fill:#f8faff,stroke:#c7d2fe,stroke-width:1px,color:#1e293b
    style Backend fill:#f7fef9,stroke:#bbf7d0,stroke-width:1px,color:#1e293b
    style AIEngine fill:#fcfaff,stroke:#e9d5ff,stroke-width:1px,color:#1e293b
    style Storage fill:#fffdf5,stroke:#fde68a,stroke-width:1px,color:#1e293b
    style External fill:#f8fafc,stroke:#cbd5e1,stroke-width:1px,color:#1e293b
```
