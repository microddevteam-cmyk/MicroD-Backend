# Phase 4.3: Custom Plastic Detection AI – Architecture & Training Design

This document details the blueprint for evolving the MVP AI (using a generic COCO model) into a highly specialized, context-aware plastic waste classification engine. It covers the immediate dataset and training strategy, as well as the architectural foundation for future contextual and anti-abuse layers.

## Milestone 4.3.1: Candidate Dataset Research

To build a robust custom YOLOv8 model for plastic waste, we evaluated several leading environmental and waste datasets.

### 1. TACO (Trash Annotations in Context)
- **Content**: ~5,000 high-resolution images of litter in diverse environments (beaches, streets, forests).
- **Annotations**: COCO-format bounding boxes and segmentation masks. Excellent quality.
- **Classes**: 60 distinct categories (e.g., clear plastic bottle, plastic film).
- **Suitability**: **High**. Provides excellent environmental diversity and realistic litter contexts.

### 2. WaDaBa (Waste Database)
- **Content**: ~4,000 images focused specifically on municipal plastic waste on sorting belts.
- **Annotations**: Controlled lighting, various deformation levels (crushed bottles).
- **Suitability**: **Medium**. Excellent for detecting damaged plastics, but lacks the natural background diversity needed for user-submitted mobile photos.

### 3. Plastic Litter Project (PLP)
- **Content**: Primarily remote sensing (UAV/Satellite) images of artificial plastic targets at sea.
- **Suitability**: **Low**. The scale and perspective (top-down aerial) do not match ground-level smartphone photography.

### 4. Roboflow Universe
- **Content**: Thousands of community-contributed datasets (e.g., "Ocean Plastics Waste Detection", "Garbage Classification").
- **Suitability**: **High**. Great for augmenting specific underrepresented classes (like specialized food containers or fishing nets), though annotation quality varies wildly and must be manually verified.

### 5. Kaggle Garbage Classification
- **Content**: Typically 6 to 12 broad classes (Cardboard, Glass, Metal, Paper, Plastic, Trash).
- **Suitability**: **Medium**. Good for broad material classification, but too coarse for identifying specific plastic polymer types (e.g., it groups PET bottles and PVC pipes into a single "Plastic" class).

---

## Milestone 4.3.2: Final Dataset Strategy

To maximize generalization for smartphone-captured images, we will employ a **Curated Hybrid Strategy**:

1. **Primary Foundation (TACO Dataset)**: We will extract all plastic-related classes from TACO. This provides the crucial "in-the-wild" background diversity (grass, pavement, sand) that our users will experience.
2. **Deformation Augmentation (WaDaBa)**: We will sample WaDaBa images to train the model on crushed, torn, or heavily weathered plastics, which TACO sometimes lacks.
3. **Class Balancing (Roboflow Universe)**: We will selectively pull from Roboflow to balance underrepresented classes in TACO (e.g., `pvc_pipe`, `electronic_plastic`).

**Relabeling Strategy**: We will merge overly granular TACO classes (e.g., `clear_plastic_bottle` and `other_plastic_bottle`) into a unified `plastic_bottle` class to improve model confidence, relying on the Semantic Proxy Mapping engine to infer the polymer type (PET) probabilistically.

---

## Milestone 4.3.3: Plastic Waste Object Taxonomy

The YOLO model will be trained to detect the following specific object classes, chosen for their distinct visual features and strong correlation to specific polymer types:

| Object Class | Justification / Visual Profile | Target Polymer |
| :--- | :--- | :--- |
| `plastic_bottle` | Ubiquitous. Cylindrical, often transparent. | PET / HDPE |
| `detergent_container` | Opaque, thick walls, distinct handles. | HDPE |
| `plastic_cup` | Conical, thin-walled, often stacked or crushed. | PP / PS |
| `plastic_bag` | Amorphous, highly reflective, thin film. | LDPE |
| `plastic_wrapper` | Crinkled, colorful, small aspect ratio. | PP (Film) |
| `clamshell_container`| Transparent food packaging with hinges. | PET / PS |
| `foam_container` | Opaque, matte texture (Styrofoam). | EPS / PS |
| `bottle_cap` | Small, circular, highly dense color. | PP / HDPE |
| `pvc_pipe` | Cylindrical, rigid, industrial context. | PVC |
| `miscellaneous_plastic`| Fallback class for unrecognizable plastic fragments. | OTHER |

---

## Milestone 4.3.4: Redesigned Knowledge Base

The `material_knowledge_base.json` will be updated to map our new custom taxonomy. The API contract remains identical; only the data changes.

```json
{
  "metadata": {
    "version": "mapping-v2.0.0",
    "updatedAt": "2026-08-01T00:00:00Z",
    "author": "MicroD AI Team",
    "description": "Semantic proxy mapping for custom MicroD YOLOv8 model.",
    "supportedObjectClasses": ["plastic_bottle", "detergent_container", "plastic_cup", "plastic_bag", "plastic_wrapper", "clamshell_container", "foam_container", "bottle_cap", "pvc_pipe", "miscellaneous_plastic"]
  },
  "mappings": {
    "plastic_bottle": {
      "displayName": "Plastic Bottle",
      "polymerType": "PET",
      "materialClass": "Thermoplastic",
      "recyclability": "CURBSIDE",
      "estimationConfidence": 0.90,
      "reasonCode": "R_PET_BOTTLE"
    },
    "detergent_container": {
      "displayName": "Detergent Jug",
      "polymerType": "HDPE",
      "materialClass": "Thermoplastic",
      "recyclability": "CURBSIDE",
      "estimationConfidence": 0.95,
      "reasonCode": "R_HDPE_JUG"
    },
    "foam_container": {
      "displayName": "Styrofoam Container",
      "polymerType": "PS",
      "materialClass": "Thermoplastic",
      "recyclability": "SPECIALIZED",
      "estimationConfidence": 0.85,
      "reasonCode": "R_EPS_FOAM"
    }
    // ... mappings for all other classes
  }
}
```

---

## Milestone 4.3.5: YOLO Training Pipeline Design

When we proceed to implementation, the training pipeline will follow these specifications:

1. **Base Model**: `yolov8s.pt` (Small). Offers the best balance of inference speed for the FastAPI service and accuracy for 10 custom classes.
2. **Data Split**: 80% Train, 10% Validation, 10% Test.
3. **Preprocessing**: 
   - Auto-orient based on EXIF data.
   - Resize to 640x640 (standard YOLOv8 resolution).
4. **Augmentation (Crucial for Mobile Photos)**:
   - Random Rotation: ±15°
   - Brightness/Contrast: ±20% (to simulate varying outdoor lighting)
   - Mosaic Augmentation: Enabled (helps detect small items like `bottle_cap`)
5. **Hyperparameters**:
   - Epochs: 100 (with early stopping patience of 20).
   - Optimizer: AdamW
   - Learning Rate: 0.001
6. **Export Strategy**: The final PyTorch model (`best.pt`) will be exported to **ONNX** format (`best.onnx`) for optimized CPU/GPU inference in our FastAPI deployment.

---

## Milestone 4.3.6: Stage 2 - Waste Classification Layer (Architecture)

**Goal**: Determine if a detected plastic object is actual discarded waste vs. an item in active use.

**Architecture Approach**:
Stage 2 will utilize a **Scene Context Classifier** running in parallel with YOLOv8. 
1. **Input**: The same image sent to the API.
2. **Model**: A lightweight CNN (e.g., MobileNetV3) trained on scene classification (indoor vs. outdoor, litter vs. organized environment).
3. **Logic**:
   - If YOLO detects a `plastic_bottle` AND the Scene Classifier predicts `desktop/indoor_table` with high confidence ➔ `wasteConfidence` = Low.
   - If YOLO detects a `plastic_bottle` AND the Scene Classifier predicts `pavement/grass/beach` ➔ `wasteConfidence` = High.
4. **Integration**: The FastAPI `/predict` endpoint will aggregate both model outputs and expose a new `wasteConfidenceScore` in the JSON response.

---

## Milestone 4.3.7: Stage 3 - Anti-Abuse Layer (Architecture)

**Goal**: Prevent users from repeatedly submitting the same piece of trash or gaming the reward system.

**Architecture Approach**:
Stage 3 will implement an **Image Embeddings & Behavioral Pipeline**:
1. **Visual Similarity (Duplicate Detection)**: 
   - Pass incoming images through a feature extractor (e.g., ResNet50 trunk) to generate a compact 512-dimensional embedding vector.
   - Store these vectors in a vector database (like Pinecone or pgvector).
   - Compute Cosine Similarity against the user's past 50 submissions. If similarity > 0.95, flag as `DUPLICATE_IMAGE_ABUSE`.
2. **Behavioral Analysis**:
   - Track submission velocity (e.g., 5 submissions within 60 seconds).
   - Cross-reference GPS EXIF data (if available) to detect clustering.
3. **Integration**: This layer will sit in the Cloud Functions (or as a separate FastAPI endpoint) and execute *before* rewarding points in Firestore, updating a `suspicionScore` field on the user profile.

> [!IMPORTANT]  
> **User Review Required**: Please review the dataset strategy, custom taxonomy, and future staging architectures. If approved, we can officially freeze the Phase 4.3 architecture.
