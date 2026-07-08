# Phase 4.4: Final Taxonomy Specification & Dataset Mapping

Based on the architectural refinements, we have expanded our taxonomy from 10 to **20 highly specific classes** to support robust municipal waste categorization. The knowledge base schema has also been extended with `taxonomyVersion` and placeholder metadata for the future Waste Classification (Stage 3) and Object Condition Analysis (Stage 4) layers.

## 1. Final 20-Class Taxonomy (`taxonomy-v1.0.0`)

The taxonomy avoids broad assumptions. If a polymer cannot reasonably be inferred from an RGB image (like food containers that could be PP, PET, or PS), the semantic proxy mapping explicitly returns `UNKNOWN` to prevent false confidence.

| ID | Class Name | Target Polymer | Stage 3 Visual Cues (Future Placeholder) |
| :--- | :--- | :--- | :--- |
| `0` | `clear_beverage_bottle` | **PET** | crushed, missing_cap, dirty |
| `1` | `colored_beverage_bottle` | **PET** | crushed, dirty |
| `2` | `milk_jug` | **HDPE** | crushed |
| `3` | `detergent_container` | **HDPE** | - |
| `4` | `shampoo_bottle` | **HDPE** | empty, dirty |
| `5` | `medicine_bottle` | UNKNOWN | empty |
| `6` | `spray_bottle` | **HDPE** | broken_trigger |
| `7` | `plastic_bag` | **LDPE** | torn, knotted |
| `8` | `plastic_wrapper` | **PP** | torn |
| `9` | `clamshell_container` | UNKNOWN | broken, dirty_food |
| `10` | `food_tub` | **PP** | dirty_food |
| `11` | `bottle_cap` | **PP** | weathered |
| `12` | `plastic_cup` | UNKNOWN | crushed, stacked |
| `13` | `plastic_cutlery` | **PS** | broken |
| `14` | `styrofoam_cup` | **PS** | bitten, weathered |
| `15` | `styrofoam_container`| **PS** | broken, dirty_food |
| `16` | `plastic_straw` | **PP** | bent |
| `17` | `plastic_plate` | UNKNOWN | broken, dirty_food |
| `18` | `trash_bag` | **LDPE** | knotted, torn |
| `19` | `miscellaneous_plastic`| UNKNOWN | - |

---

## 2. Class-to-Dataset Mapping Strategy

Because no single open-source dataset contains this exact highly-granulated 20-class taxonomy, we will curate and remap data from multiple sources:

### Primary Source: TACO (Trash Annotations in Context)
*Provides excellent "in-the-wild" background diversity (grass, beaches, pavement).*

**TACO Remapping Strategy**:
- `Clear plastic bottle` ➔ `clear_beverage_bottle`
- `Other plastic bottle` ➔ `colored_beverage_bottle` / `shampoo_bottle`
- `Plastic bottle cap` ➔ `bottle_cap`
- `Single-use carrier bag`, `Polypropylene bag` ➔ `plastic_bag`
- `Garbage bag` ➔ `trash_bag`
- `Crisp packet`, `Other plastic wrapper` ➔ `plastic_wrapper`
- `Clear plastic cup`, `Other plastic cup` ➔ `plastic_cup`
- `Styrofoam piece` ➔ `styrofoam_cup` / `styrofoam_container`
- `Plastic straw` ➔ `plastic_straw`
- `Plastic utensils` ➔ `plastic_cutlery`

### Secondary Source: Roboflow Universe (Targeted Augmentation)
*We will selectively pull subsets to fill gaps in TACO's distribution.*

**Roboflow Targeted Downloads**:
- **"Detergent Bottles Dataset"** ➔ `detergent_container`
- **"Milk Jugs Classification"** ➔ `milk_jug`
- **"Medical Waste"** ➔ `medicine_bottle`
- **"Spray Bottles"** ➔ `spray_bottle`
- **"Takeout Containers"** ➔ `clamshell_container`, `food_tub`

### Tertiary Source: WaDaBa (Waste Database)
*Provides extreme deformation examples to train the model on highly crushed/damaged plastics.*
- **WaDaBa "PET_Crushed"** ➔ `clear_beverage_bottle`
- **WaDaBa "HDPE_Deformed"** ➔ `detergent_container`, `milk_jug`

---

## 3. Schema & Script Updates Completed
1. **Proper EXIF Handling**: Updated `preprocess.py` to use `PIL.ImageOps.exif_transpose` instead of the simulated placeholder, ensuring rotated mobile uploads are processed correctly.
2. **Knowledge Base Schema**: Extended `material_knowledge_base.json` to include:
   - `taxonomyVersion: "taxonomy-v1.0.0"`
   - `stage2_waste_classification` (Placeholder for future waste heuristics)
   - `stage3_object_condition` (Placeholder array for expected visual cues)

> [!IMPORTANT]
> **User Review Required**: Please review the 20-class taxonomy and the dataset mapping strategy. If this specification meets all requirements for the custom model, approve it to officially **freeze the taxonomy**. Only then will we begin dataset downloading and training execution!
