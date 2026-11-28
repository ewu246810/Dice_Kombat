# Dice Kombat

A browser based fantasy combat prototype. Roll for procedurally generated gear, upgrade your die with Dice Coins, and take your build into the Ashen Peaks or Endless survival mode.

## Run locally

The account and save features use the included Django server. In Terminal, from this folder, run:

```sh
source .venv/bin/activate
python manage.py migrate
python manage.py runserver
```

Open `http://127.0.0.1:8000` in your browser. Keep the server running while you play. Create an account or log in from the top-right buttons. New accounts keep your current guest progress; returning accounts load their saved game. Progress is stored in this folder's local SQLite database (`db.sqlite3`).

You can still open `index.html` directly for a guest-only preview, but account sign-in and server saves require the Django server.

## Game loop

- Roll at the Dice Altar for randomized weapons, armor, and charms.
- Upgrade the die in the Dice Forge to improve rarity odds and item strength.
- Win Adventure battles and clear Endless waves to earn Dice Coins.
- Collect gear, equip new weapons, and see how many Endless waves you can survive.

Guest progress is saved in browser storage. When signed in, Dice Kombat also syncs coins, die upgrades, items, and equipped gear to the account's database record. This local setup stores accounts on this computer; using accounts on a hosted site or across devices requires deploying Django with a persistent database.
