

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
