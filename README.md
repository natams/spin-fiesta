# Spin Fiesta and Coin Lab

This repository holds two connected portfolio projects:

* **Spin Fiesta** (`index.html`): a free to play roulette game demo.
* **Coin Lab** (`coin-lab.html`): an economy simulator that tests the coin economy of games like Spin Fiesta.

Each page links to the other: the "Economy simulator" button in the game's header opens Coin Lab, and "Play Spin Fiesta" in Coin Lab's header goes back to the game.

## Spin Fiesta

I built Spin Fiesta to show how I think about onboarding, daily return and the first purchase in a free to play casino game. It is a small roulette game made with plain HTML, CSS and JavaScript, with no libraries. All coins are play money and nothing real is ever charged or paid.

### How the game works

* A new player sees a welcome popup and claims 20 coins to start. The "first 20 coins are on us" headline is only shown to new players.
* A returning player claims 10 coins once per day. Missed days do not stack.
* Every coin placed is one bet. Players can put as many coins as they have on red, black, any number from 0 to 36, splits and corners, and stack several coins on one spot.
* Players pick a chip value first (1, 5, 10, 25 or 100), or tap Other and type their own number. The Other chip then shows that number. Each tap on a spot adds that many coins, so a big bet takes one tap instead of hundreds. If a chip is bigger than the coins left, the bet uses what is left.
* Undo removes the last chip placed and Clear bets removes them all.
* The number board follows a real roulette table (rows of 1-2-3, 4-5-6 and so on). Players can bet on a single number, a split between two neighbouring numbers (tap the line between them) or a corner of four numbers (tap where they meet). On desktop, hovering a split or corner lights up the numbers it covers.
* Before spinning, the board shows the total bet and the max win: the biggest payout the current bets could bring.
* Payouts per coin: red or black 3, a number 40, a split 20 and a corner 10. Like a real table, splits and corners pay in proportion to how many numbers they cover. 5 coins on 36 pays 200.
* A spin only counts as a win when it pays back more than the total bet. Win sizes are measured against the bet: 8 times the bet or more is a BIG WIN and 30 times or more is a MEGA WIN, so betting 100 coins and getting 43 back is not a win at all. When some of the bet comes back but less than was bet, the game says how many coins came back, without a celebration.
* Winning several spins in a row builds a streak and earns bonus coins.
* When the coins run out, a popup invites the player to come back tomorrow for 10 coins or buy more.
* The coin shop (50, 100 or 500 coins) and prize shop (a $5 gift card for 500 coins, a $10 gift card for 1,000 and a $25 cash prize for 2,500, like the redemptions in a sweepstakes game) are for show. Tapping a pack or a prize shows a "this is a demo" message and never adds or removes coins. The taps are still tracked to measure purchase intent.

### Where everything lives

All the content is written directly in `index.html`: headlines, bets, payouts, coin packs, prizes, popups and every message the game shows. If you change a number there, the game follows. The main settings are the `data-` attributes on the `#app` element, and the `data-split-payout` and `data-corner-payout` attributes on the number board. Together they control starter coins, daily coins, bet cost, split and corner payouts, how many times the bet counts as a big or mega win, and the streak bonus.

### Try it yourself

1. Open `index.html` in a browser.
2. Add `?variant=B` to the address to see the second headline for the A/B test.
3. Open "Event log" at the bottom of the page to watch the tracked events.
4. To play again as a new player, clear the site's storage in your browser (keys start with `sf_`).

### A few details

* The layout works on mobile and desktop.
* Wins come with confetti, a coin rain, a banner that grows with the size of the win, and optional sound.
* Progress is saved in the browser, and the game still works if storage is blocked.
* Big numbers are shown with commas, for example 1,000.
* The buy, redeem and out of coins popups have an X button to close them.
* Double clicks are blocked while the wheel is spinning.
* It respects reduced motion settings and works with a keyboard.
* Tracked events include page_view, variant_assigned, welcome_bonus, daily_bonus, chip_selected, chip_amount, bet_added, bet_undo, spin_start, spin_result, win_big, win_mega, out_of_coins, buy_attempt, redeem_attempt and lab_open.

## Coin Lab

I built Coin Lab to show how I think about the coin economy of a free to play game. You pick a game setup, press simulate, and thousands of pretend players move through the economy, so you can see who runs out of coins, how fast, and when a buy offer would make sense. Like the game, it uses plain HTML, CSS and JavaScript with no libraries, and the charts are drawn by hand on a canvas.

### How the page is organised

1. **Choose a setup.** Four presets (Spin Fiesta today, Fair roulette, Tight economy, Big daily gift) show different stories in one click. "Change the rules yourself" opens every setting.
2. **Run it.** One Simulate button. Longer runs show their progress inside the button.
3. **See what happens.** A verdict comes first (too generous, balanced or too tight) with a tip on what to try next, then three key numbers, then the details in tabs: running out, coin balance, first session and play styles. A note says when a buy offer would make sense.

You can pin a run as a baseline, change a rule and compare, and copy a short summary to paste into a post.

### What you can change

* Starter coins, daily coins and the cost of one bet
* The payout for red or black and for a number
* The mix of play styles: careful (red only), balanced (red plus a number) and risky (one number)
* How many pretend players, how many days, spins per day, the chance a player returns each day, and a random seed so the same number gives the same result

### How the model works

1. Every pretend player is new. On day 1 they open the game and get the starter coins.
2. On later days they come back with the chance you set, and get the daily coins when they do.
3. The wheel has 37 pockets like Spin Fiesta. Each spin deducts the bets and adds the payout if a bet wins.
4. Players spin until they reach the daily spin limit or can't afford a bet. The first time they can't is when the "out of coins" popup would appear.
5. Players never leave and never buy coins. The model doesn't include split and corner bets, which pay at the same rate as a number bet.

It's a model with assumed player behavior, not real player data. It uses play money and made up players, and no data from any employer.

### What I found

With the Spin Fiesta payouts, careful players almost never run out of coins and end with a large pile, while players who bet on single numbers run out within a few spins. [Add your own findings here, and what you would change.]

## Files

* `index.html`, `style.css`, `script.js`: Spin Fiesta. All game text and settings live in `index.html`.
* `coin-lab.html`, `coin-lab.css`, `coin-lab.js`: Coin Lab. All its text and messages live in `coin-lab.html`.
* `favicon.png`, `favicon.ico`, `og-image.jpg`: shared icons and the social preview image.

## Strategy and next steps

[Write your own notes here: what problem the design solves, what you would test next and what you would measure.]

## Disclaimer

These are portfolio demos. All coins are play money, prizes have no cash value, and Coin Lab uses made up players.
