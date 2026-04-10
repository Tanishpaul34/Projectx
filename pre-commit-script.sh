#!/bin/bash
npx eslint . --ext .js,.ts,.tsx || true
npm run build --if-present
