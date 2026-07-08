# MicroD: AI Intelligence Roadmap & Product Vision (Phase 5)

This document outlines the strategic roadmap for evolving the MicroD AI pipeline from a basic Proof of Concept (PoC) into a production-grade Waste Intelligence Platform. It defines the multi-stage reasoning pipeline, the transition from Vision Language Models (Gemini) to custom computer vision architectures, and the long-term product vision.

---

## 1. Phase 5 — AI Intelligence Roadmap

The objective of Phase 5 is to transition from basic "plastic detection" to comprehensive **waste understanding**. The inference pipeline will be explicitly divided into seven distinct reasoning and operational stages.

### Stage 1: Plastic Detection
The foundation of the pipeline. The model must accurately draw bounding boxes around specific plastic objects (e.g., bottles, bags, wrappers) regardless of orientation, lighting, or background complexity.

### Stage 2: Waste vs. Non-Waste Determination
The most critical evolution for real-world viability is distinguishing between discarded plastic (litter) and plastic currently in use.
- **Not Waste**: A TV remote held in a hand, a plastic patio chair, a wall-mounted switchboard.
- **Waste**: A crushed bottle on the roadside, a wrapper on the grass, a plastic bag floating in water.
*This stage requires the AI to analyze the surrounding scene context, object condition (e.g., crushed/dirty), and human interaction to make a probabilistic "litter" determination.*

### Stage 3: Material & Polymer Estimation
- **Probabilistic Semantic Mapping**: RGB imagery cannot conduct chemical analysis. Therefore, the system will not claim scientific certainty regarding polymer types. Instead, it will use visual cues (e.g., the shape of a milk jug, the transparency of a beverage bottle) to make a *semantic proxy estimation* of the most likely polymer (PET, HDPE, PP) and its corresponding recyclability category (Curbside, Specialized).

### Stage 4: Confidence & Reasoning
The API must return explainable AI metrics:
- Separate confidence scores for **Detection**, **Waste Determination**, and **Material Estimation**.
- Human-readable reasoning codes explaining the visual cues that led to the decision (e.g., "R_CRUSHED_BOTTLE_IN_GRASS").

### Stage 5: Anti-Abuse Prevention
To protect the integrity of the reward system, the AI must actively detect gamification attempts:
- **Abuse Cases**: Users photographing household items from their kitchen pantry, repeatedly photographing the same piece of trash from different angles, or submitting stock images.
- **Prevention Methods**: Implementing image embedding similarity checks (to block duplicate objects), behavioral analysis (submission velocity), and indoor scene detection heuristics.

### Stage 6: Human-in-the-loop Learning
Every decision made in the React Admin Dashboard (Approve/Reject) will automatically be ingested as labeled training data.
- The pipeline will establish a feedback loop where images that confused the PoC model are corrected by human moderators, continuously expanding our proprietary, highly-curated dataset of real-world user submissions.

### Stage 7: Future Custom Model Migration
Once the proprietary dataset reaches a critical mass, the Gemini PoC will be seamlessly swapped for our own custom-trained computer vision model (e.g., YOLOv8 + MobileNet Scene Classifier). Because the API contract has been strictly maintained, this migration will require zero changes to the Flutter, Firebase, or React codebases.

---

## 2. Future AI Architecture

### Why Gemini was selected for the PoC
Training a custom, production-grade model requires significant time, compute, and an extensive dataset. Gemini 2.5 Flash allowed us to bypass the training bottleneck by leveraging its zero-shot visual reasoning capabilities, instantly validating the end-to-end software pipeline (Flutter ➔ Storage ➔ Cloud Functions ➔ FastAPI ➔ Firestore ➔ React).

### Why a Custom Model (YOLO) is Better for Production
While powerful, VLMs like Gemini are computationally expensive, prone to latency, and introduce external API dependencies. A custom YOLO model optimized for Edge or localized GPU inference is vastly superior for production because it offers sub-100ms latency, zero API costs, deterministic behavior without LLM hallucinations, and strict data privacy.

### The Power of API Abstraction
By forcing Gemini to conform to the exact `PredictionResponse` JSON schema designed for YOLO, we established a strict abstraction layer in the FastAPI service. This guarantees that when the inference engine inside FastAPI is eventually swapped, the rest of the MicroD ecosystem will remain completely unaffected. 

---

## 3. Dataset Strategy

To execute the migration to a custom model, we will employ a multi-tiered data strategy:

1. **Public Datasets**: We will bootstrap the model using open-source datasets.
   - **TACO (Trash Annotations in Context)**: Provides the crucial "in-the-wild" background diversity (grass, pavement, beaches) necessary for generalizing to mobile photography.
   - **WaDaBa (Waste Database)**: Provides examples of extreme physical deformation (crushed/torn plastics) to train the Object Condition analysis.
   - **Roboflow Universe**: Targeted subsets will be used to balance underrepresented classes (e.g., medicine bottles, clamshell containers).
2. **Synthetic Augmentation**: We will use libraries like Albumentations to simulate mobile-specific noise, varying lighting conditions, and motion blur.
3. **Proprietary Dataset Creation (Active Learning)**: The most valuable data will come directly from our users. By logging every submission and utilizing the Admin Dashboard decisions as ground-truth labels, we will build a continuously growing, highly specific dataset tailored exactly to the camera quality and angles of our actual user base.

---

## 4. Long-Term Product Vision

MicroD is designed to scale far beyond an application that rewards users for picking up plastic. The product will evolve through five distinct stages:

1. **Plastic Detection**: *(Current)* The ability to identify plastic in an image.
2. **Waste Detection**: The ability to distinguish between useful plastic items and discarded litter.
3. **Waste Intelligence Platform**: Aggregating metadata across thousands of submissions to track which polymers are most frequently littered in specific regions.
4. **Municipality Decision Support System**: Selling aggregated data dashboards to local governments to help them identify illegal dumping hotspots, optimize waste collection routes, and deploy cleanup crews efficiently based on AI severity scores.
5. **Environmental Analytics Platform**: A global, predictive data network capable of generating real-time heatmaps, citizen engagement analytics, and ESG (Environmental, Social, and Governance) reporting for corporate sustainability initiatives.
