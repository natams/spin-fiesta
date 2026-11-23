# Spin Fiesta: a free to play roulette demo

I built Spin Fiesta to show how I think about onboarding, daily return and the first purchase in a free to play casino game. It is a small roulette game made with plain HTML, CSS and JavaScript, with no libraries. All coins are play money and nothing real is ever charged or paid.

## How the game works

* A new player sees a welcome popup and claims 5 coins to start. The "first 5 coins are on us" headline is only shown to new players.
* A returning player claims 2 coins once per day. Missed days do not stack.
* Every coin placed is one bet. Players can put as many coins as they have on red, black, any number from 0 to 36, splits and corners, and stack several coins on one spot.
* Each tap on a spot adds one more coin to it. Undo removes the last coin placed and Clear bets removes them all.
* The number board follows a real roulette table (rows of 1-2-3, 4-5-6 and so on). Players can bet on a single number, a split between two neighbouring numbers (tap the line between them) or a corner of four numbers (tap where they meet). On desktop, hovering a split or corner lights up the numbers it covers.
* Before spinning, the board shows the total bet and the max win: the biggest payout the current bets could bring.
* Payouts per coin: red or black 3, a number 40, a split 20 and a corner 10. Like a real table, splits and corners pay in proportion to how many numbers they cover. 5 coins on 36 pays 200.
* Winning several spins in a row builds a streak and earns bonus coins.
* When the coins run out, a popup invites the player to come back tomorrow for 2 coins or buy more.
* The coin shop and prize shop are for show. Tapping a pack or a prize shows a "this is a demo" message and never adds or removes coins. The taps are still tracked to measure purchase intent.

## Where everything lives

All the content is written directly in `index.html`: headlines, bets, payouts, coin packs, prizes, popups and every message the game shows. If you change a number there, the game follows. The main settings are the `data-` attributes on the `#app` element, and the `data-split-payout` and `data-corner-payout` attributes on the number board. Together they control starter coins, daily coins, bet cost, split and corner payouts, the size of big and mega wins, and the streak bonus.

## Try it yourself

1. Open `index.html` in a browser.
2. Add `?variant=B` to the address to see the second headline for the A/B test.
3. Open "Event log" at the bottom of the page to watch the tracked events.
4. To play again as a new player, clear the site's storage in your browser (keys start with `sf_`).

## A few details

* The layout works on mobile and desktop.
* Wins come with confetti, a coin rain, a banner that grows with the size of the win, and optional sound.
* Progress is saved in the browser, and the game still works if storage is blocked.
* Double clicks are blocked while the wheel is spinning.
* It respects reduced motion settings and works with a keyboard.
* Tracked events include page_view, variant_assigned, welcome_bonus, daily_bonus, bet_added, bet_undo, spin_start, spin_result, win_big, win_mega, out_of_coins, buy_attempt and redeem_attempt.

## Strategy and next steps

[Write your own notes here: what problem the design solves, what you would test next and what you would measure.]

## Disclaimer

This is a portfolio demo. All coins are play money and prizes have no cash value.
