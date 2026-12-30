# Test runs on GitHub

Types, all tests, the build, and pictures of the pages. A run takes two to four minutes and is free, because this repository is public.

```
python3 .github/tests/run.py my-branch                                   # types, all tests, build
python3 .github/tests/run.py my-branch --pictures "home play"            # and pictures, phone and computer width, light and dark
python3 .github/tests/run.py my-branch --pictures some --compare main    # and old and new side by side, with how much differs
python3 .github/tests/run.py my-branch --database --pictures "home-in"   # with an empty test database: every database file runs, signed-in pages work
python3 .github/tests/run.py --get 123456                                # what came out of a run that's already there
```

It needs `gh`. It starts the run, waits, prints the result and saves everything in `test-run/`. The branch has to be pushed. The names of the pages are in `pictures.py`; `some`, `all` and any address such as `/forum/new` work too.

Without the script: Actions > Tests > Run workflow. Or write `[test]`, `[pictures home play]`, `[compare main]` or `[database]` in the message of a commit you push. Any other push starts nothing.

- A new run of a branch stops the older one.
- It has no secrets and can't reach the live game, its database, the AI, email or payments: `prepare.sh` closes those addresses. It never deploys.
- It doesn't run on pull requests, so nobody else can start it.
- Everything it prints and saves can be seen by anyone. Never put a key or something private in it.
