# Plastic Waste Detection Platform Architecture & Implementation Plan

This document outlines the architectural design and implementation plan for the plastic waste detection and reporting platform. The goal is to build a scalable, modular, and production-ready foundation that fulfills the proof of concept (PoC) requirements while allowing seamless future expansion.

## Development Principles

Build the application incrementally.

First implement the complete workflow using a mocked AI response to verify uploads, database operations, reward logic, and the admin dashboard.

Use the following mocked response during initial development:

```json
{
  "plastic": true,
  "confidence": 0.95
}
```

Once the end-to-end pipeline is stable, replace the mock service with a pretrained plastic detection model.

Avoid introducing production infrastructure or unnecessary complexity during the proof of concept unless explicitly requested.

## 1. System Architecture Overview

The system is designed with a strict separation of concerns, decoupling the mobile presentation layer from the backend business logic and the AI inference engine.

### Core Components
1. **Mobile Application (Flutter)**: The primary user interface for reporting waste, viewing history, and tracking rewards.
2. **Backend Services (Firebase Cloud Functions)**: Acts as the orchestrator. Handles event-driven logic, secures transactions (e.g., rewarding points), and mediates communication between the database and AI service.
3. **Database & Storage (Firebase Firestore & Cloud Storage)**: Stores application data and raw media files.
4. **AI Inference Service (Python/FastAPI)**: An independent microservice dedicated solely to running the plastic detection model.
5. **Admin Dashboard (React)**: A portal for municipal workers to verify submissions and view geographical data.

## 2. Key Architectural Decisions

> [!TIP]
> **Decoupling AI from Firebase Functions**
> The AI inference service will remain an independent FastAPI microservice. During development it can run locally to simplify testing and debugging. Deploying the service to Google Cloud Run should be treated as a future deployment step rather than a requirement for the proof of concept. The architecture should allow migration to Cloud Run without requiring changes to the application.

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
- Replace the mocked AI endpoint with a pretrained plastic/object detection model after the end-to-end workflow has been verified.
- Write Cloud Functions to trigger on submission and call the AI service.
- Implement the point-awarding logic in Cloud Functions.

### Phase 4: Admin Dashboard & Maps
- Scaffold Admin Dashboard (React).
- Implement Google Maps API integration to display verified locations.
- Implement the Admin approval workflow.

## User Review Required

Please review the proposed architecture, specifically the decision to separate the AI inference into its own Cloud Run microservice and the use of Clean Architecture for the Flutter app.

## Open Questions

1. **State Management**: Do you have a preference between `Riverpod` or `BLoC` for the Flutter application? (I recommend Riverpod for its compile-time safety and less boilerplate).
2. **AI Model**: Use an existing pretrained plastic/object detection model for the PoC. Do not train a custom model or download large datasets unless explicitly instructed. The focus of this project is application development and AI integration rather than machine learning research.
