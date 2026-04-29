#!/bin/bash
echo "==============================================="
echo "  Locaitra - Creating setup files..."
echo "==============================================="
echo

# ---- .env (backend) ----
cat > .env << 'EOF'
MOTHER_COMPANY_ID=000000000000000000000001
NODE_ENV=development
WEB_URL=http://localhost:5173/
SESSION_SECRET=locaitra-dev-secret-key-2024
LLM_PROVIDER=gemini
EOF
echo "[OK] .env created"

# ---- client/.env (frontend) ----
cat > client/.env << 'EOF'
VITE_LOCHERE_ID=000000000000000000000001
VITE_GCP_BUCKET=
VITE_PROJECTS_FOLDER=projects
EOF
echo "[OK] client/.env created"

# ---- config/keys_dev.js ----
if [ ! -f config/keys_dev.js ]; then
    cp config/keys_dev.example.js config/keys_dev.js
    echo "[OK] config/keys_dev.js created"
else
    echo "[--] config/keys_dev.js already exists, skipped"
fi

echo
echo "==============================================="
echo "  Done! All setup files are ready."
echo
echo "  Next step: run this command in Terminal:"
echo
echo "      npm run dev"
echo "==============================================="
echo
