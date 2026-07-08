import asyncio
from fastapi.testclient import TestClient
from main import app
import json

client = TestClient(app)

def test_predict():
    image_path = r"C:\Users\HP\.gemini\antigravity\brain\2571b868-8a72-49f8-b937-f10a1971135b\test_water_bottle_1783490145387.png"
    with open(image_path, "rb") as f:
        response = client.post(
            "/predict",
            files={"file": ("test_bottle.png", f, "image/png")}
        )
    assert response.status_code == 200
    print("Response JSON:")
    print(json.dumps(response.json(), indent=2))

if __name__ == "__main__":
    test_predict()
