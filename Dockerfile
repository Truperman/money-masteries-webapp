FROM node:22-alpine AS trading-master
WORKDIR /src
COPY trading-master/package.json trading-master/package-lock.json ./
RUN npm ci
COPY trading-master/ ./
# The shared partner-link config (src/affiliateLinks.ts imports ../../assets/revamp/affiliate-links.js).
COPY assets/revamp/affiliate-links.js /assets/revamp/affiliate-links.js
# Public funnel-speak already called by the marketing page. No member token is baked in.
ENV VITE_MM_SPEAK_URL=https://money-masteries-webapp-genie-production.up.railway.app/funnel-speak
RUN npm run build

FROM node:22-alpine AS niche-masteries
WORKDIR /src
COPY niche-masteries/package.json niche-masteries/package-lock.json ./
RUN npm ci
COPY niche-masteries/ ./
# Same shared partner-link config as trading-master (src/affiliateLinks.ts imports ../../assets/revamp/affiliate-links.js).
COPY assets/revamp/affiliate-links.js /assets/revamp/affiliate-links.js
# Same lifelike funnel-speak voice as trading-master (vite.config.ts defaults to this value too). No token is baked in.
ENV VITE_MM_SPEAK_URL=https://money-masteries-webapp-genie-production.up.railway.app/funnel-speak
RUN npm run build

FROM nginx:1.28-alpine
# Node runs the live voice session server next to nginx (see docker-entrypoint.sh).
RUN apk add --no-cache nodejs
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY sw.js /usr/share/nginx/html/sw.js
COPY index.html /usr/share/nginx/html/index.html
COPY shopify-privacy.html /usr/share/nginx/html/shopify-privacy.html
COPY compensation.html /usr/share/nginx/html/compensation.html
COPY surplus-course.html /usr/share/nginx/html/surplus-course.html
COPY pages /usr/share/nginx/html/pages
COPY assets /usr/share/nginx/html/assets
COPY downloads /usr/share/nginx/html/downloads
COPY --from=trading-master /src/dist /usr/share/nginx/html/trading-master
COPY --from=niche-masteries /src/dist-rei /usr/share/nginx/html/agents/rei
COPY --from=niche-masteries /src/dist-commerce /usr/share/nginx/html/agents/commerce
COPY server/grok-voice /app/server/grok-voice
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
