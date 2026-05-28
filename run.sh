#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
uvicorn server.main:app --reload --port 8000
