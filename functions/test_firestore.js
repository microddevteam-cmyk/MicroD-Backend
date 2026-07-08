const admin = require('firebase-admin');

// Connect to emulator
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';

admin.initializeApp({
  projectId: 'microd-dev'
});

const db = admin.firestore();

async function run() {
  console.log("Creating submission...");
  // test_water_bottle_1783490145387.png is served on port 8080 (Wait, my firestore emulator is on 8080! Oops, I ran python on 8080! This will conflict if python bound to 8080. Wait, Firebase Emulator usually runs Firestore on 8080. I should check python HTTP server logs.)
  // Let's assume python server bound to 8080 if Firestore emulator is not running, or maybe it failed. Let's use an external image just in case to be safe, like a generic placeholder, wait, I need a plastic bottle image!
  
  const docRef = await db.collection('submissions').add({
    userId: 'test-user',
    imageUrl: 'http://127.0.0.1:8081/test_water_bottle_1783490145387.png', // I will re-run python server on 8081
    status: 'PENDING_AI',
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  });

  console.log(`Created submission ${docRef.id}. Waiting for Cloud Function...`);
  
  // Wait for 10 seconds for Cloud Function to run
  await new Promise(resolve => setTimeout(resolve, 10000));
  
  const doc = await docRef.get();
  console.log("Updated submission:");
  console.log(JSON.stringify(doc.data(), null, 2));
}

run().catch(console.error);
