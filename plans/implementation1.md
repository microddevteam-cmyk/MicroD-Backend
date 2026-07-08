# Plastic Waste Detection Platform Architecture & Implementation Plan

This document outlines the architectural design and implementation plan for the plastic waste detection and reporting platform. The goal is to build a scalable, modular, and production-ready foundation that fulfills the proof of concept (PoC) requirements while allowing seamless future expansion.

## 1. System Architecture Overview

The system is designed with a strict separation of concerns, decoupling the mobile presentation layer from the backend business logic and the AI inference engine.

### Core Components
1. **Mobile Application (Flutter)**: The primary user interface for reporting waste, viewing history, and tracking rewards.
2. **Backend Services (Firebase Cloud Functions)**: Acts as the orchestrator. Handles event-driven logic, secures transactions (e.g., rewarding points), and mediates communication between the database and AI service.
3. **Database & Storage (Firebase Firestore & Cloud Storage)**: Stores application data and raw media files.
4. **AI Inference Service (Cloud Run - Python/FastAPI)**: An independent microservice dedicated solely to running the plastic detection model.
5. **Admin Dashboard (Flutter Web)**: A portal for municipal workers to verify submissions and view geographical data.

## 2. Key Architectural Decisions

> [!TIP]
> **Decoupling AI from Firebase Functions**
> Instead of running the TensorFlow/YOLO model directly inside a Firebase Cloud Function (which can suffer from cold starts, memory limits, and lack of specialized hardware), I propose deploying the AI model as an independent REST API using Python (FastAPI) on Google Cloud Run. 
> *Why?* This allows the AI service to scale independently, makes swapping models trivial, and opens the door to GPU acceleration in the future without impacting the rest of the backend.

> [!IMPORTANT]
> **Clean Architecture in Flutter**
> The mobile app will be structured using Clean Architecture principles, separated into Presentation, Domain, and Data layers. We will use Riverpod (or BLoC, pending your preference) for state management. This ensures the UI is completely agnostic of Firebase or any specific API.

> [!WARNING]
> **Security & Fraud Prevention (Duplicate Submissions)**
> Even in a PoC, we must plan for gamification abuse. We will implement Firestore Security Rules to prevent users from arbitrarily awarding themselves points. Points will only be awarded via a secure backend transaction after Admin approval. 

## 3. Data Model (Firestore)

*   **`users` Collection**: 
    *   `uid`, `name`, `email`, `totalPoints`, `createdAt`
*   **`submissions` Collection**: 
    *   `id`, `userId`, `imageUrl`, `location` (GeoPoint), `timestamp`
    *   `status`: Enum (`PENDING_AI`, `AI_REJECTED`, `PENDING_ADMIN`, `APPROVED`, `REJECTED`)
    *   `aiConfidence`: (number)
    *   `wasteType`: (string, defaults to 'plastic' for now)
    *   `pointsAwarded`: (number)

## 4. End-to-End Workflow

1.  **Capture**: User takes a photo via the Flutter app. App fetches GPS coordinates.
2.  **Upload**: App uploads the image to Firebase Storage and creates a `submission` document in Firestore with status `PENDING_AI`.
3.  **Trigger**: A Firebase Cloud Function triggers on the new `submission` document creation.
4.  **Analyze**: The Cloud Function sends the image URL to the Python AI Inference Service.
5.  **Evaluate**: The AI service returns a prediction.
    *   If Plastic: Cloud Function updates submission status to `PENDING_ADMIN`.
    *   If No Plastic: Cloud Function updates status to `AI_REJECTED`.
6.  **Admin Review**: Admin views `PENDING_ADMIN` submissions on the dashboard map.
7.  **Reward**: Admin approves the submission. A secure Cloud Function transaction updates the status to `APPROVED` and increments the user's `totalPoints`.

## 5. Implementation Phases

### Phase 1: Foundation & Backend setup
- Set up Firebase Project (Auth, Firestore, Storage, Functions).
- Define Firestore schema and strict security rules.
- Set up the Python FastAPI AI microservice boilerplate (with a mock model initially).

### Phase 2: Mobile App Core (Flutter)
- Scaffold Flutter project with Clean Architecture folders.
- Implement Authentication UI and logic.
- Implement Camera and Location capturing features.
- Implement Firebase upload logic (Data layer) and connect to UI.

### Phase 3: AI Integration & Backend Logic
- Integrate an actual (lightweight) model into the AI service.
- Write Cloud Functions to trigger on submission and call the AI service.
- Implement the point-awarding logic in Cloud Functions.

### Phase 4: Admin Dashboard & Maps
- Scaffold Admin Dashboard (Flutter Web).
- Implement Google Maps API integration to display verified locations.
- Implement the Admin approval workflow.

## User Review Required

Please review the proposed architecture, specifically the decision to separate the AI inference into its own Cloud Run microservice and the use of Clean Architecture for the Flutter app.

## Open Questions

1. **State Management**: Do you have a preference between `Riverpod` or `BLoC` for the Flutter application? (I recommend Riverpod for its compile-time safety and less boilerplate).
2. **AI Model**: Do you already have a trained YOLO/TensorFlow model, or should we use a pre-trained generic object detection model for the initial PoC?
3. **Admin Dashboard Tech**: I proposed using Flutter Web for the admin dashboard to share code and context with the mobile app. Are you comfortable with this, or would you prefer a React/Next.js web app?
