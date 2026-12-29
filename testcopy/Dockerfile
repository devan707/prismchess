# Test copy only. Builds the game and runs it with made-up data. Not used by the real site.
FROM oven/bun:1-debian AS build
WORKDIR /app
SHELL ["/bin/bash", "-c"]
COPY package.json bun.lock ./
RUN sed -i -E 's#"https://europe-west[0-9]-npm\.pkg\.dev/[^"]*"#""#' bun.lock && bun install --frozen-lockfile || bun install
COPY . .
ENV VITE_SUPABASE_URL=https://test-copy.invalid VITE_SUPABASE_PUBLISHABLE_KEY=test-copy VITE_SUPABASE_PROJECT_ID=test-copy
RUN bunx tsc --noEmit 2>&1 | tail -20; test ${PIPESTATUS[0]} -eq 0 && echo TYPES-OK
# Lovable's newer build puts everything in .output for its own servers. This copy runs the plain one.
RUN sed -i 's/export default defineConfig({/export default defineConfig({ nitro: false,/' vite.config.ts
RUN rm -f .env && bun run build && ls dist/server/server.js
RUN bun test > /tmp/t.log 2>&1; grep -aE "\(fail\)|error:|Expected|Received" /tmp/t.log | head -40; tail -6 /tmp/t.log
RUN REPO=/app FONTS=/app/testcopy/story/fonts/ bun testcopy/story/build.mjs /app/story.html
RUN REPO=/app FONTS=/app/testcopy/story/fonts/ bun testcopy/story/yard.mjs /app/yard.html
RUN REPO=/app FONTS=/app/testcopy/story/fonts/ bun testcopy/story/king.mjs /app/king.html
RUN bunx vite build --config testcopy/angles/vite.config.mjs || echo "no direction check page"

FROM postgrest/postgrest:v12.2.3 AS rest

FROM postgres:16-bookworm
WORKDIR /app
COPY --from=build /usr/local/bin/bun /usr/local/bin/bun
COPY --from=rest /bin/postgrest /usr/local/bin/postgrest
COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY supabase/migrations ./supabase/migrations
COPY testcopy ./testcopy
COPY src/quests/frame ./src/quests/frame
COPY --from=build /app/story.html ./testcopy/story.html
COPY --from=build /app/yard.html ./testcopy/yard.html
COPY --from=build /app/king.html ./testcopy/king.html
ENTRYPOINT []
CMD ["bash", "testcopy/start.sh"]
