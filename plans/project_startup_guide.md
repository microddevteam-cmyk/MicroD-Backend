# MicroD Master Startup Guide

To run the full MicroD stack locally without losing data, you will need **4 separate terminal windows**. This configuration is standard for these frameworks and **will not change** as long as we keep this tech stack.

---

### Terminal 1: Firebase Backend Emulators
Runs your local database, storage, authentication, and cloud functions.

```powershell
cd functions
npm run build
cd ..
firebase emulators:start --export-on-exit=./emulator_data --import=./emulator_data
```
> [!TIP]
> The `--export-on-exit` and `--import` flags are crucial. They ensure that when you stop the emulator (by pressing `Ctrl+C`), all your data (including Admin users and submitted images) is saved to a folder called `emulator_data` and automatically restored the next time you start it! *(Note: It is normal to see a small warning the very first time you run this if the folder doesn't exist yet).*

### Terminal 2: FastAPI AI Inference Service
Runs the YOLOv8 object detection backend.

```powershell
cd ai_service
.\venv\Scripts\Activate.ps1
uvicorn main:app --port 8000
```
> [!NOTE]
> It is completely normal to see `{"detail":"Not Found"}` if you visit the root URL. The API listens on specific routes like `/predict` and `/health`.

### Terminal 3: React Admin Dashboard
Runs the web dashboard for moderators.

```powershell
cd admin
npm run dev
```

### Terminal 4: Flutter Mobile App
Runs the mobile application on your device or emulator.

```powershell
cd mobile
flutter run
```

---

## Important Links & Ports Overview

Whenever the servers are running, you can access the following dashboards in your web browser:

| Service | Local URL | Description |
| :--- | :--- | :--- |
| **Firebase Emulator UI** | [http://localhost:4000](http://localhost:4000) | Manage your Firestore Database, Auth Users, and Storage files directly. |
| **React Admin Dashboard** | [http://localhost:5173](http://localhost:5173) | The frontend UI where admins can approve or reject AI submissions. |
| **FastAPI Swagger UI** | [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs) | Interactive API documentation to manually test the AI endpoints. |
| **FastAPI Health Check** | [http://127.0.0.1:8000/health](http://127.0.0.1:8000/health) | Quick endpoint to verify the AI backend is online. |

---

## Admin Account Setup (If Data Was Wiped)

If you ever accidentally wipe your emulator data, you will need to recreate your admin account to log into the React dashboard:

1. Open the **Firebase Emulator UI** ([http://localhost:4000](http://localhost:4000)).
2. Navigate to the **Authentication** tab and click **Add user**.
3. Enter `admin@microd.com` and a password (e.g., `password123`), then click **Save**.
4. **Copy the UID** of this newly created user.
5. Navigate to the **Firestore** tab.
6. Click **Start collection**, type `admins`, and click Next.
7. For the **Document ID**, paste the **UID** you copied.
8. Click **Save** (you do not need to add any fields to the document).

You can now log into the Admin Dashboard!
