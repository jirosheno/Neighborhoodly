# Database design

The MVP uses a local SQLite file and SQLAlchemy declarations in `Backend/neighborhoodly_api/app/main.py`.

- `users`: account, hashed password, role, profile visibility, rules-agreement timestamp.
- `neighborhoods`: district, approximate map center, six demo score dimensions.
- `complaints`: private report owner, area, category, text, coordinates, workflow state, priority, and explicit public-location flag.
- `posts`: author, neighborhood, category and discussion text.
- `comments`: post, author, optional parent comment and reply text.
- `likes`: user/post pair.
- `notifications`: recipient, message and read state.

Foreign keys connect user-authored records and area references. Seed data is inserted only when the database has no neighborhoods. The schema currently uses `create_all`, so deleting and rebuilding the local demo DB is the migration approach for this prototype.
