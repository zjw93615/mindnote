
#!/bin/bash
# Start server in background
uvicorn app.main:app --port 8001 > uvicorn.log 2>&1 &
PID=$!

echo "Server started with PID $PID. Waiting for it to initialize..."
# Wait for server to start
sleep 5

# Run verification
python verify_features.py

# Stop server
echo "Stopping server..."
kill $PID
