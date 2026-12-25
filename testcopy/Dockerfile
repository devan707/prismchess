# Test copy only. Builds the game and runs it with made-up data. Not used by the real site.
FROM oven/bun:1-debian AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN sed -i -E 's#"https://europe-west[0-9]-npm\.pkg\.dev/[^"]*"#""#' bun.lock && bun install --frozen-lockfile || bun install
COPY . .
ENV VITE_SUPABASE_URL=https://test-copy.invalid VITE_SUPABASE_PUBLISHABLE_KEY=test-copy VITE_SUPABASE_PROJECT_ID=test-copy
RUN rm -f .env && bun run build && mv dist /tmp/dist-after
# The live game's opening, built beside it so /measure can compare the two.
RUN cp testcopy/before/LoadingScreen.tsx src/components/shell/ && cp testcopy/before/__root.tsx src/routes/ && bun run build && mv dist dist-before && mv /tmp/dist-after dist
RUN bunx vite build --config testcopy/angles/vite.config.mjs || echo "no direction check page"

FROM postgrest/postgrest:v12.2.3 AS rest

FROM postgres:16-bookworm
WORKDIR /app
COPY --from=build /usr/local/bin/bun /usr/local/bin/bun
COPY --from=rest /bin/postgrest /usr/local/bin/postgrest
COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-before ./dist-before
COPY --from=build /app/node_modules ./node_modules
COPY supabase/migrations ./supabase/migrations
COPY testcopy ./testcopy
ENTRYPOINT []
CMD ["bash", "testcopy/start.sh"]
