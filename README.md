# PureSkin — Trợ Lý Chăm Sóc Da AI (AI Skincare Assistant)
Production-Ready React Native Mobile Application built with Expo & TypeScript, transformed directly from the official Figma design.

---

## 📱 Project Overview

**PureSkin** is an AI-driven personal skincare assistant designed to analyze facial skin conditions, deliver real-time diagnostic insights, tailor morning and evening routines, track skin score progression over time, and provide intelligent AI consultations.

The implementation faithfully matches the Figma design source:
- **Design Source**: [Figma: PureSkin](https://www.figma.com/design/3sv8GKjoGGNYViu45DAGqO/PureSkin--Copy-?node-id=0-1&p=f&m=dev)
- **Framework**: React Native with Expo SDK 58
- **Language**: TypeScript (Strict typing, 0 TS errors)
- **Styling**: Standard React Native StyleSheet with centralized design tokens (colors, typography, spacing, shadows) matching Figma exact hex values and layout geometry.

---

## 🏗️ Application Architecture

```
UX-UI/
├── App.tsx                      # Root Navigator & App Providers (Safe Area & Context)
├── app.json                     # Expo configuration (App name, orientation, splash)
├── package.json                 # Core dependencies & scripts
├── tsconfig.json                # TypeScript compiler config
└── src/
    ├── assets/
    │   └── images/              # High-fidelity Figma exported assets (.png)
    ├── components/
    │   ├── common/              # Reusable UI Atoms (Button, Card, Badge, Input, Header)
    │   └── layout/              # Layout Molecules (BottomTabBar with 5 active tabs)
    ├── constants/               # Mock data (Routines, scan results, articles, chat)
    ├── screens/                 # Mobile Screen Implementations
    │   ├── WelcomeScreen.tsx        # Welcome & Introduction screen
    │   ├── QuizScreen.tsx           # Multi-step Skin Type & Concern Quiz
    │   ├── LoginScreen.tsx          # Authentication (Sign In & Sign Up)
    │   ├── MainScreen.tsx           # Persistent Tab Container
    │   ├── AnalysisHubScreen.tsx    # Tab 1: Analysis Hub & Quick Scan
    │   ├── RoutineScreen.tsx        # Tab 2: Daily & Weekly Routines
    │   ├── ExploreScreen.tsx        # Tab 3: Curated Articles & Ingredients
    │   ├── ProgressScreen.tsx       # Tab 4: 30-Day Skin Score & SVG Charts
    │   ├── ProfileScreen.tsx        # Tab 5: User Profile & Account Settings
    │   ├── CameraScanModal.tsx      # Real-time Viewfinder & Face Scan Simulation
    │   ├── ScanResultModal.tsx      # Diagnostic Score Breakdown & AI Insights
    │   ├── ChatScreenModal.tsx      # Real-time AI Consultation & Voice Waveform
    │   └── ArticleDetailModal.tsx   # Rich Dermatological Article View
    ├── store/
    │   └── AppContext.tsx       # Global reactive state management
    ├── theme/                   # Centralized Design Tokens
    │   ├── colors.ts            # Palette (#55DBBA mint, pink accents, grays)
    │   ├── typography.ts        # Font sizes, weights, line heights
    │   ├── spacing.ts           # Padding, margins, border radii
    │   ├── shadows.ts           # Platform-optimized card and button elevations
    │   └── index.ts             # Theme barrel exports
    └── types/
        └── index.ts             # TypeScript definitions
```

---

## 🎨 Implemented Screens & Features

| # | Screen | Figma Node | Key Implemented Features |
|---|---|---|---|
| 1 | **Welcome & Intro** | `24:4` | Hero illustration, brand tagline, "Bắt đầu" CTA, "Bỏ qua giới thiệu" and "Đăng nhập" triggers. |
| 2 | **Skin Quiz** | `24:29` / `31:5` | Multi-step interactive quiz with progress indicator, single/multi-selection options, and validation. |
| 3 | **Authentication** | `104:21` / `104:87` | Clean tabbed Login & Register forms, password eye toggle, social logins (Google, Facebook), remember me. |
| 4 | **Analysis Hub (Tab 1)** | `37:115` | Latest scan card with score 82, metric trio (Hydration, UV damage, Elasticity), daily skincare tips, quick action CTAs. |
| 5 | **Routine Overview (Tab 2)** | `35:602` | Morning routine (4/5 completed), interactive checklist with strikethrough, evening routine (0/7), weekly specialized treatments. |
| 6 | **Explore Home (Tab 3)** | `37:2391` | Featured hero article banner, category pills ("Tất cả", "Cơ bản", "Chu trình", "Thành phần", "Đánh giá"), search bar. |
| 7 | **Progress & Charts (Tab 4)** | `114:800` | AI Skin Score (76, +12%), metric pills, smooth 30-day SVG trend chart curve with gradient area fill and data points. |
| 8 | **Profile Summary (Tab 5)** | `37:4010` | User avatar with camera badge, skin profile overview (Type, Concerns, Goals), account metadata, sign out trigger. |
| 9 | **Live Camera Scan** | `391:907` / `37:291` | Viewfinder guide with facial oval dashed boundary, lighting quality sensor, animated radar scanning beam, progress states. |
| 10 | **Scan Result Summary** | `37:355` | Detailed score breakdown (Pores 78, Wrinkles 85, Redness 72, Pigmentation 88), AI summary insight, quick consult trigger. |
| 11 | **AI Consultation & Voice** | `37:2204` / `70:145` | Real-time chat dialogue, intelligent contextual AI responses, quick query pills, voice recording modal with pulsing animation. |
| 12 | **Article Reader** | `63:4` | Full-screen modal reader with author bio, reading time, category tag, and curated dermatological advice. |

---

## 🚀 Getting Started

### Prerequisites
- Node.js `>= 22.12.0`
- npm `>= 10.9.0`
- Expo Go app on your physical mobile device (iOS / Android) or Android Studio / Xcode Simulator

### Installation
Dependencies are already installed in the workspace. If setting up on a new machine:
```bash
npm install
```

### Running the Application

Start the Expo development server:
```bash
npx expo start
```

- Press **`a`** to open in Android Emulator / Device.
- Press **`i`** to open in iOS Simulator (macOS required).
- Press **`w`** to open in Web browser.
- Or scan the QR code using the **Expo Go** mobile app.

### Testing & Validation Commands
- **TypeScript verification**:
  ```bash
  npx tsc --noEmit
  ```
- **Metro production bundling validation**:
  ```bash
  npx expo export -p android --no-bytecode
  ```

