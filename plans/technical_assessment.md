# Technical Assessment and Design Document: Plastic Waste Detection Platform

## 1. Problem Understanding

After researching the problem, I found that municipal cleanup efforts often lack real-time, actionable data regarding the location and volume of plastic waste. Our objective with this platform is to bridge this gap by crowdsourcing waste detection. Based on my understanding, the platform aims to empower everyday users to report plastic waste by simply taking a photo through a mobile application. 

The expected workflow involves users capturing images, which are automatically verified by an AI model. Once verified and subsequently approved by municipal administrators, users receive reward points. This creates a gamified incentive structure while simultaneously providing municipalities with a precise, actionable map of waste hotspots to optimize their cleanup operations.

## 2. Research on Existing Solutions

In my research on existing solutions, I looked into several civic-tech and environmental applications. Platforms like Litterati and local municipal reporting apps have tackled similar problems. 

What they do well is community building and basic geotagging. However, their limitations are apparent in data validation. Many rely entirely on manual review, which creates a massive bottleneck for administrators, or they lack any validation at all, leading to noisy, unreliable data.

I believe the opportunity for our platform lies in the automated AI validation step. By pre-filtering submissions with a plastic detection model, we drastically reduce the administrative burden. Our platform doesn't just collect data; it curates it, making the insights immediately useful for municipal workers.

## 3. Technical Assessment

After studying the problem and the constraints of a proof of concept, my primary observation is that the system must handle a high volume of media (images) and asynchronous processing (AI inference) efficiently. 

I propose a modular architecture as the best approach. Coupling the mobile app directly to the AI model or tightly coupling the database triggers to long-running ML tasks would lead to a brittle system. 

Specifically, I believe the AI inference must be separated from the application backend. AI models, even lightweight ones, require different scaling profiles and runtime environments (like Python) compared to standard CRUD backends. Separating the AI into its own microservice allows us to run it locally during development—avoiding unnecessary cloud costs—and gives us the flexibility to easily swap models or upgrade to GPU instances in the future without touching the core application backend.

## 4. Proposed Solution

In my proposed solution, the workflow operates seamlessly across the client and the cloud. 

When a user takes a photo of plastic waste, the mobile app captures the image alongside the device's GPS coordinates and a timestamp. The app securely uploads this payload to our storage. This action automatically triggers a lightweight backend service.

This backend service acts as a traffic cop. It forwards the image to our standalone AI service. The AI evaluates the image and returns a confidence score indicating whether plastic is present. Based on this score, the backend updates the submission's status. 

Finally, municipal workers log into an admin dashboard to view these pre-filtered submissions on a map. When they approve a submission, a secure transaction on the backend credits the user with reward points. This ensures users are only rewarded for legitimate, verified efforts.

## 5. Proposed System Architecture

Based on my analysis, I have designed a system architecture comprising five distinct components.

1. **Mobile Application**: The user-facing client responsible for data capture and displaying user progress.
2. **Backend Orchestrator**: The event-driven cloud functions that manage state transitions and secure transactions.
3. **Database & Storage**: The persistent layer for metadata and raw images.
4. **AI Inference Service**: A dedicated microservice solely responsible for analyzing images.
5. **Admin Dashboard**: A web portal for municipal oversight and approval.

These components communicate asynchronously. The mobile app writes to storage, which triggers the backend orchestrator. The orchestrator makes an HTTP request to the AI service, processes the response, and updates the database, which the Admin Dashboard listens to in real-time.

```mermaid
flowchart TD
    User([User]) -->|Takes Photo| MobileApp[Mobile App]
    MobileApp -->|Uploads Image| Storage[(Storage)]
    MobileApp -->|Writes Metadata| DB[(Database)]
    Storage -.->|Triggers| Backend[Backend Orchestrator]
    Backend <-->|HTTP Request| AI[AI Inference Service]
    Backend -->|Updates Status| DB
    Admin([Administrator]) -->|Views & Approves| Dashboard[Admin Dashboard]
    Dashboard <-->|Reads/Writes| DB
```

## 6. Technology Selection

For this project, I have carefully evaluated our technology stack to ensure we prioritize free-tier and locally runnable solutions during development, while remaining production-ready.

*   **Mobile Application: Flutter**
    *   *Alternatives considered*: React Native, Native (Swift/Kotlin).
    *   *Why I selected it*: Flutter allows us to build a highly responsive, cross-platform application from a single codebase. Given the need for a polished UI and direct hardware access (camera/GPS), I believe Flutter offers the best developer experience and performance for this PoC.
*   **Backend & Database: Firebase (Auth, Firestore, Cloud Functions, Storage)**
    *   *Alternatives considered*: Custom Node.js/PostgreSQL backend on AWS/GCP, Supabase.
    *   *Why I selected it*: Firebase provides a generous free tier and an exceptional local emulator suite. This allows us to develop and test the entire backend orchestration locally without incurring costs. I believe its real-time capabilities are perfectly suited for updating the mobile UI when the asynchronous AI processing completes.
*   **AI Inference Service: Python with FastAPI**
    *   *Alternatives considered*: Node.js with TensorFlow.js, Flask.
    *   *Why I selected it*: Python is the industry standard for machine learning. FastAPI is modern, incredibly fast, and self-documenting. I propose running this locally during development to keep infrastructure costs at zero. If and when we deploy, it can be easily containerized and pushed to Google Cloud Run.
*   **Admin Dashboard: React**
    *   *Alternatives considered*: Flutter Web, Vue.js.
    *   *Why I selected it*: React has an unmatched ecosystem for web dashboards and mapping libraries (like `react-google-maps`). In my opinion, it is the most robust choice for a data-heavy administrative interface.

## 7. Database Design

I have structured the database around two primary collections in Firestore to keep queries fast and cost-effective.

*   **`users` Collection**: Stores user profiles.
    *   Fields: `uid`, `name`, `email`, `totalPoints`, `createdAt`
*   **`submissions` Collection**: Stores individual waste reports.
    *   Fields: `id`, `userId` (reference), `imageUrl`, `location` (GeoPoint), `timestamp`, `status`, `aiConfidence`, `pointsAwarded`

*Reasoning*: Firestore is a NoSQL document database, so I designed the schema to avoid complex joins. Embedding the user's `totalPoints` directly on the user document allows quick retrieval for the app's home screen. The `status` field in the submissions collection is indexed, allowing the Admin Dashboard to easily query only the `PENDING_ADMIN` submissions.

## 8. Security Considerations

During my assessment, I identified several critical security vectors that we must address.

*   **Reward Protection**: Users must not be able to arbitrarily inflate their points. I propose handling all point allocation exclusively within secure backend transactions (Firebase Cloud Functions) that are triggered only when an Admin approves a submission.
*   **Firestore Security Rules**: I will implement strict rules so that authenticated users can only read their own data and create new submissions with a status of `PENDING_AI`. They will not have write access to the `points` or `status` fields.
*   **Preventing Fraud**: To mitigate users uploading fake or duplicate images, the AI acts as the first line of defense. In the future, we can implement image hashing and location-time clustering to reject identical submissions automatically.

## 9. Development Strategy

I strongly prefer building the project incrementally. By focusing on the end-to-end pipeline first, we mitigate integration risks early.

My strategy involves using a mock AI approach initially. I propose hardcoding the AI service to return a static response (`{"plastic": true, "confidence": 0.95}`). This allows us to build, test, and verify the mobile uploads, the database triggers, the reward logic, and the admin dashboard without being blocked by AI model troubleshooting.

I believe the pretrained model should only be integrated after this workflow is completely stable. This prevents us from introducing unnecessary complexity and allows us to focus entirely on application development during the initial sprints.

## 10. Implementation Roadmap

I have broken the project into four logical phases:

| Phase | Purpose | Expected Deliverables |
| :--- | :--- | :--- |
| **Phase 1: Foundation** | Establish the backend infrastructure and local development environment. | Firebase project initialized (Emulator setup), Firestore schema, security rules defined, and a mocked FastAPI service running locally. |
| **Phase 2: Mobile App Core** | Build the user-facing data collection tool. | Flutter app with authentication, camera access, GPS location capturing, and successful image uploads to Firebase. |
| **Phase 3: Dashboard & Logic** | Implement the review and reward mechanisms. | React Admin Dashboard displaying pending submissions on a map, and Cloud Functions executing secure point transactions upon approval. |
| **Phase 4: AI Integration** | Replace the mock AI with a functional pretrained model. | The FastAPI service successfully loading a pretrained object detection model, processing real images, and returning accurate predictions. |

## 11. Future Improvements

While this technical design fulfills the proof of concept, I have identified several areas for future expansion:

*   **Additional Features**: Expanding the AI to categorize different types of waste (glass, metal) and offering tiered reward points based on material.
*   **Scalability**: Migrating the locally hosted FastAPI service to Google Cloud Run to handle concurrent municipal deployments.
*   **Municipal Analytics**: Providing heatmaps and historical cleanup trends to city planners directly within the admin dashboard.
*   **Architecture Enhancements**: Transitioning to a dedicated SQL database if relational complexity (e.g., complex reward tiers, municipal zoning overlays) exceeds Firestore's NoSQL capabilities.
