#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

npm run build
rsync -avz --delete dist/ ypw.io:~/nginx/data/piano.ypw.io/

echo "发布完成：https://piano.ypw.io"
