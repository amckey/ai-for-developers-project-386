# Cal Clone backend

Rails JSON API implementing the contract in `../api/main.tsp`. It uses one process-local in-memory store, seeds the five example event types at startup, and loses changes when restarted.

## Commands

- `bundle install`
- `bundle exec rails server -p 3000`
- `bundle exec rails test`

Ruby 4.0.6 is selected in `.ruby-version`. Puma is forced into single-process mode because the store and booking mutex cannot coordinate multiple workers.

Owner defaults can be changed with `OWNER_TIME_ZONE`, `OWNER_WORK_DAYS`, `OWNER_WORK_START`, and `OWNER_WORK_END`.
