#!/bin/bash
# Prints the pictures and logs into the run's own log, where run.py picks them up: a Claude session can read that log, but not GitHub's file store.
[ -d out ] || exit 0
echo "=====FILES====="; tar cz -C out . | base64 -w 8000; echo "=====END====="
