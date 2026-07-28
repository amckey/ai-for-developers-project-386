FROM node:22-bookworm-slim AS frontend-build

WORKDIR /app
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/package.json
RUN npm ci

COPY main.tsp tspconfig.yaml ./
COPY api api
COPY frontend frontend
RUN npm run build:frontend

FROM ruby:4.0.6-slim AS backend-build

RUN apt-get update \
    && apt-get install --no-install-recommends -y build-essential libyaml-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV BUNDLE_DEPLOYMENT=1 \
    BUNDLE_PATH=/usr/local/bundle \
    BUNDLE_WITHOUT=development:test
COPY backend/Gemfile backend/Gemfile.lock ./
RUN bundle install

FROM ruby:4.0.6-slim

RUN apt-get update \
    && apt-get install --no-install-recommends -y libyaml-0-2 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV RAILS_ENV=production \
    RACK_ENV=production \
    BUNDLE_DEPLOYMENT=1 \
    BUNDLE_WITHOUT=development:test \
    BUNDLE_PATH=/usr/local/bundle \
    SECRET_KEY_BASE_DUMMY=1 \
    PORT=3000

COPY --from=backend-build /usr/local/bundle /usr/local/bundle
COPY backend ./
COPY --from=frontend-build /app/frontend/dist ./public

RUN groupadd --system --gid 1000 rails \
    && useradd rails --uid 1000 --gid 1000 --create-home --shell /bin/bash \
    && chown -R rails:rails /app

USER rails
EXPOSE 3000
CMD ["bundle", "exec", "puma", "-C", "config/puma.rb"]
