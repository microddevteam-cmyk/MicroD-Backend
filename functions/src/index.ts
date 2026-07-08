/* eslint-disable max-len */
import * as admin from "firebase-admin";
import {getFirestore, FieldValue} from "firebase-admin/firestore";
import {onDocumentCreated} from "firebase-functions/v2/firestore";
import {onCall, HttpsError} from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";

admin.initializeApp();
const db = getFirestore();

// 1. onSubmissionCreated
export const onSubmissionCreated = onDocumentCreated("submissions/{submissionId}", async (event) => {
  const snapshot = event.data;
  if (!snapshot) {
    return;
  }

  const submission = snapshot.data();

  if (submission.status !== "PENDING_AI") {
    return;
  }

  const aiServiceUrl = process.env.AI_SERVICE_URL;
  if (!aiServiceUrl) {
    logger.error("AI_SERVICE_URL environment variable is not set");
    return;
  }

  try {
    // Fetch the actual image from Firebase Storage using the imageUrl
    if (!submission.imageUrl) {
      throw new Error("Submission is missing imageUrl");
    }
    
    const imageResponse = await fetch(submission.imageUrl);
    if (!imageResponse.ok) {
      throw new Error(`Failed to fetch image from Storage: ${imageResponse.statusText}`);
    }
    
    const imageBlob = await imageResponse.blob();
    const formData = new FormData();
    formData.append("file", imageBlob, "image.jpg");

    const response = await fetch(`${aiServiceUrl}/predict`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`AI Service returned status ${response.status}`);
    }

    const result = await response.json();
    
    // Fallback for older API or new API contract
    const isPlastic = result.containsPlastic !== undefined ? result.containsPlastic : result.plastic;
    const confidence = result.highestConfidence !== undefined ? result.highestConfidence : result.confidence;

    // Update submission with AI result and processedAt timestamp
    await snapshot.ref.update({
      status: isPlastic ? "PENDING_ADMIN" : "AI_REJECTED",
      aiConfidence: confidence,
      prediction: result, // Store the entire rich prediction payload
      processedAt: FieldValue.serverTimestamp(),
    });

    logger.info("Submission processed successfully", {id: snapshot.id, isPlastic, confidence});
  } catch (error) {
    // If the AI service fails or times out, the function completes without updating the document,
    // leaving it safely in "PENDING_AI" state for later retry/manual review.
    logger.error("Error calling AI service", error);
  }
});

// 2. moderateSubmission
export const moderateSubmission = onCall(async (request) => {
  // 1. Verify Authentication
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be authenticated to moderate submissions.");
  }
  const uid = request.auth.uid;

  // 2. Verify Admin Status
  const adminDoc = await db.collection("admins").doc(uid).get();
  if (!adminDoc.exists) {
    throw new HttpsError("permission-denied", "User does not have admin privileges.");
  }

  // 3. Validate Input Payload
  const {submissionId, action, reason} = request.data;
  if (!submissionId || typeof submissionId !== "string") {
    throw new HttpsError("invalid-argument", "submissionId is required and must be a string.");
  }
  if (action !== "APPROVE" && action !== "REJECT") {
    throw new HttpsError("invalid-argument", "action must be either 'APPROVE' or 'REJECT'.");
  }
  if (action === "REJECT" && (!reason || typeof reason !== "string")) {
    throw new HttpsError("invalid-argument", "reason is required when rejecting a submission.");
  }

  const submissionRef = db.collection("submissions").doc(submissionId);

  try {
    await db.runTransaction(async (transaction) => {
      // 4. Verify Submission Exists and Status
      const submissionDoc = await transaction.get(submissionRef);
      if (!submissionDoc.exists) {
        throw new HttpsError("not-found", "Submission not found.");
      }

      const submission = submissionDoc.data();
      if (submission?.status !== "PENDING_ADMIN") {
        throw new HttpsError("failed-precondition", `Submission must be in PENDING_ADMIN status. Current status: ${submission?.status}`);
      }

      const userId = submission.userId;
      if (!userId) {
        throw new HttpsError("internal", "Submission is missing a userId.");
      }

      const userRef = db.collection("users").doc(userId);

      // 5. Execute Action Workflow
      if (action === "APPROVE") {
        const pointsToAward = 10;

        // Update submission
        transaction.update(submissionRef, {
          status: "APPROVED",
          pointsAwarded: pointsToAward,
          approvedAt: FieldValue.serverTimestamp(),
          processedAt: FieldValue.serverTimestamp(),
          approvedBy: uid,
          moderationReason: null,
        });

        // Increment user's total points securely
        transaction.update(userRef, {
          totalPoints: FieldValue.increment(pointsToAward),
        });
      } else if (action === "REJECT") {
        // Update submission
        transaction.update(submissionRef, {
          status: "REJECTED",
          pointsAwarded: 0,
          rejectedAt: FieldValue.serverTimestamp(),
          processedAt: FieldValue.serverTimestamp(),
          rejectedBy: uid,
          moderationReason: reason,
        });

        // User points remain untouched for rejection
      }
    });

    return {success: true, message: `Submission successfully ${action === "APPROVE" ? "approved" : "rejected"}.`};
  } catch (error) {
    logger.error(`Error processing ${action} for submission ${submissionId}`, error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", `An error occurred: ${error instanceof Error ? error.message : String(error)}`);
  }
});
