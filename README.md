# Campaign Atlas

An interactive D&D atlas you can flip through like a book. It has maps with clickable locations, lore documents, shared party notes, and live pings. It's a static site: GitHub Pages hosts it and Firebase stores the data. Everyone signs in with their Google account.

## Try it locally

ES modules don't load from `file://`, so run a tiny server from this folder:

```bash
python -m http.server 8123
```

Then open http://localhost:8123. Until you fill in the Firebase config, the atlas runs in **demo mode**: sample content, saved only in that browser, and the **DM** button toggles DM mode with no sign-in.

## Going live

### 1. Firebase (about 10 minutes)

1. In the [Firebase console](https://console.firebase.google.com), create a project (or reuse one).
2. **Build → Authentication → Sign-in method**: enable **Google**. That's the only provider needed. Anyone can sign in, but the rules decide what they can do: only the DM can edit.
3. **Build → Firestore Database → Create database** (production mode, any region).
4. **Firestore → Rules**: paste in `firestore.rules`, replace `you@example.com` in `dmEmails()` with your Google address, and click **Publish**.
5. **Project settings → Your apps → Web app (`</>`)**: register an app and copy the `firebaseConfig` object.

### 2. Configure the site

Edit `js/config.js`:
- paste in your `firebaseConfig`
- set `DM_EMAILS` to the same Google address you put in the rules

### 3. Import the atlas from your own computer

`js/seed.js` holds the starter pages, pins **and DM secrets**, so it's loaded into Firebase locally and never published.

```bash
python -m http.server 8124
```

Open http://localhost:8124 (Firebase allows `localhost` sign-in by default), click **DM**, sign in with Google, and click **Import the starter atlas**. You only do this once. From then on, all edits happen in the atlas itself.

### 4. Publish on GitHub Pages

1. Create a new **public** repository on GitHub. Free Pages hosting needs a public repo; that's fine, because `.gitignore` keeps `js/seed.js` out of it.
2. From this `atlas` folder, push it:

   ```bash
   git init -b main
   git add .
   git commit -m "Sollaran Archonate atlas"
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```

3. On GitHub, go to **Settings → Pages**, set Source to *Deploy from a branch*, and pick `main` and `/ (root)`.
4. After a minute the atlas is live at `https://<you>.github.io/<repo>/`.
5. In Firebase, go to **Authentication → Settings → Authorized domains** and add `<you>.github.io` so your DM sign-in works there.

Share that link with your players. That's all they need.

### Updating the site later

Edit pages, pins and secrets inside the atlas; they're saved to Firebase instantly and need no redeploy. You only push again when files change, such as new map images or code updates:

```bash
git add .
git commit -m "Describe the change"
git push
```

## Shops

**Generate one (DM):** open a town pin or a map's About panel, click **+ Generate a shop here**, pick the kind of shop and the settlement size, reroll until you like it, then **Save shop**. You can add the proprietor to People and drop a pin for the shop on the map.

- **Size sets the stock:** hamlets carry a few plain goods; cities carry more, finer goods (“fine”) and rare finds (“under the counter”).
- **Weekly restock:** once the calendar is running (see below), every shop restocks on each **Firstday**. Before that, stock refreshes every 7 days from when the shop was created. **Restock now** forces it.
- **Renown matters:** the nearest tracked standing (the town, then its map, then the dukedom) sets prices (+10 is 25% off, −10 is 60% more). Below 0 the fine goods are held back; from +3 the rare goods appear; at Reviled (−7 or lower) they won’t trade at all.
- **Buying:** anyone can click **Buy**. Stock goes down and the purchase goes in the **Market → Ledger** (DM) / **My purchases** (players). Tick **Settled** once you’ve taken the gold; **void** undoes a purchase and returns the stock.

- **27 kinds of shop**, from general stores and smiths to temples, inns, shipwrights, vintners, the Quartermaster and the Black Market. **Services** (lodging, healing, passage…) never run out.
- **Black Market:** hidden from players by default, and renown works in reverse: the less the law likes the party, the better the deals.
- **Your own touches (Edit on a shop):** *house specials* that are always in stock, and your own price for any generated item.
- **Haggling:** once per player, per shop, per week (a calendar week, from Firstday). The atlas rolls the d20 and adds the player's Persuasion bonus (they set it once; after that only the DM can change it, under **Market → Ledger → Party Persuasion**). The total decides: 5 or less +20%, 6–9 +10%, 10–14 no change, 15–19 10% off, 20–24 15% off, 25+ 20% off, for the rest of that week. Every attempt shows in the ledger; you can reset one from the shop.

Item names and prices follow the D&D 5e SRD 5.1 (CC BY 4.0); magic item prices are suggestions.

## Loot

Everything lives under **Market → Loot**.

- **Generate loot (DM):** pick party level, one creature or a hoard, and where it’s found (bandit camp, sunken ship, crypt…). Reroll the whole thing or any line, edit names, quantities and coins, add a specific magic item. Then **Give to the party now** or **Hide it here** as a secret cache at a place (reveal it from that place, or from Loot, when they find it).
- **Loot** is the party’s shared stash: coins, items and a history. Players can see it; only the DM changes it. **Claim…** gives an item (or part of a stack) to someone; **Split evenly** / **Take coins** / **Add coins** handle the purse.
- **Unidentified magic items** show players only a description. A player can pay **Identify an item** (20 gp, at Arcane Curios and Temples). The item shows “being studied”, and the DM’s browser reveals it the next time the DM opens the atlas. The DM can **reveal** anything for free (e.g. an *identify* spell at the table).
- **My magic items (DM):** your homebrew, mixed into loot by rarity (mix / prefer / only). Tick “in shops” to let one appear under the counter in big-city Arcane Curios, Exotic Imports and Black Markets.

## Backpacks

Every character carries one **backpack**: their coins (platinum, gold, silver, copper) and the things they own. It's made the first time a player opens the atlas. Open it with the backpack button in the top bar.

**The switch.** Backpacks are **off** until you turn them on, so nothing changes for the players until you're ready. As the DM, open the backpack button (you see everyone's), give each player their starting coins (**Give coins**), then press **Switch on**. Switch it off again and everything goes back to settling gold with you at the table; coins already in backpacks stay put.

**With backpacks on**, a player's gold moves by itself, each change as one all-or-nothing step (a purchase can never take the coins and lose the item):

- **Buying** takes the price from the backpack and puts the goods in it. Repairs, identification and exchange fees come out of it too. If they can't afford it, nothing happens.
- **Selling** takes the goods out and pays the gold in.
- **The G.E.C.:** deposits come out of the backpack and withdrawals go back in; coins are exchanged in the backpack (less the fee); writs are bought with its coins and cashed into it. A writ in someone's backpack can only be cashed by them.
- **Paying makes change by itself.** Platinum is only spent when it has to be.

**The DM's tools.** Open a player's backpack to see what they carry and their **History**: every coin that moves is a line there (what, how much, and what was left). **Give coins / Take coins / Set coins** always leave a line too; they open four boxes (platinum, gold, silver, copper) to put numbers in, and a place for the reason. In Loot, **give to a character…** puts an item in a character's backpack (choose them from a drop-down of the party, or name someone else), **Take coins** (choose who) and **Split evenly** (tick who shares) move the party's coins into backpacks, and **Generate loot** lets you decide who gets what before you drop it: each item line has its own "goes where" choice (a character, or the party's Loot), a stack can be split (**split…**) between people, the coins can go to one person or be **shared evenly** between the characters you tick, and a "Who gets what" summary shows the result. One press drops everything into the bags, all or nothing. **Match them to backpacks by name** ties items claimed in the past (by typing a name) to that player's backpack.

**Giving to each other.** Players can give coins (**Give coins to a player…**, with the same four coin boxes) and things (**give…** beside an item, or part of a stack) to another player, chosen from a drop-down of the party (with an amount, or how many of a stack). It is instant: it leaves the giver's backpack and lands in the receiver's in one all-or-nothing step, a line goes into both histories (you see them as the DM), and the receiver is told the next time they have the atlas open. Each player's name is kept in `roster` (written by the player themselves) so the others can be listed. The rules only let coins go *up* in another player's backpack by exactly what the giver's went down by in the same step, and only let an item change holder (or a part of a stack be split off) with the original reduced to match, so giving can't create coins or goods or take them from someone.

**How safe is it?** The database rules (in `firestore.rules`) keep each player's coins their own: only they and the DM can see them; a player can't change their coins without a matching ledger line in the same step; and coins only go **up** through a sale, a cashed writ or a savings withdrawal. That stops mistakes and casual poking. It doesn't stop a determined cheat, because the page works out prices and the G.E.C. balances can still be edited by someone who knows how. Every move is in the History for you to see.

## The calendar

The Sacred Calendar of the Sollaran Archonate: twelve months of 28 days (336 days a cycle), seven days to a week, four seasons of three months. Every month begins on a Firstday, so the weekday of any date follows from it. The calendar button in the top bar (a page marked with today's day) opens it: today is highlighted in a month grid, with the season's painting, the seasons and months at a glance, **Coming up**, and the list of holidays. Players see it once it has been started.

**Starting it (DM).** Open the calendar and set today's date (it asks for the month, day and cycle). From then on the date **moves by itself**, one day for each real day, turning over at midnight Eastern, even when nobody has the atlas open. (It is worked out from the date it was set and the real clock, so it needs no server.)

**Moving it (DM).** Under *Move the calendar*: +1 day, +3 days, +1 week, +1 month, or any number of days (with a reason that goes in the history), **Set the exact date**, **Pause** (the date stands still, for weeks the party is away from the table) and **Resume**. Every move is in the **History of the date** (DM only), and **Undo the last move** takes one back. Moving the date reports the holidays it passed over.

**Reminders (DM only).** Pin a note to a date (by date, or days from today). A diamond marks it on your month grid; when it comes due the calendar button gets a red dot, a note appears when you open the atlas, and it sits at the top of the calendar until you press **Done**. Moving the date reports the reminders it went over. They live in the DM-only `reminders` collection, so players cannot read them. **Journal entries** carry an in-game date too (filled in from the calendar, changeable, optional).

**What follows it.** Every shop restocks on each Firstday, and haggling and the weekly selling limits count calendar weeks. The two festivals switch on by themselves on their dates (7 Harmonis and 7 Artharis, three days each), and the banner names any holiday that is on. The old festival switches in Market still work, and *Festivals switch on by themselves* can be turned off. Before the calendar is started nothing changes: shops keep their own 7-day timers. The G.E.C.'s interest and rent and the gaming houses' daily limits still run on real time.

**Holidays.** Five come with the calendar (Day of Founding, Bertram's Rye Ale Festival, Day of Reckoning, Festival of the Sacred Harmony, the Final Benediction). Add your own: name, month, day, every cycle or once, how many days it lasts, a colour and a note. A holiday can be **hidden from players**; the database rules keep it from them.

**The files.** `js/calendar-data.js` holds all the date maths (tested on its own). The date is the document `config/calendar` (`{ day, since, paused }`); holidays are `holidays`; the history is `calendarLog`. The season paintings, holiday and month emblems and the sun are in `img/`.

## The combat tracker (DM)

The crossed swords in the top bar open a tracker in a dock down the left of the page, beside whatever map or panel is showing. It stays open as you turn pages, and the fight is kept in the database (`combat/current`), so a refresh does not lose it. Only the DM can read it (`enemies`, `encounters` and `combat` are DM-only in the rules), apart from the turn order the DM chooses to show the players (see below). The tracker has no tokens: it is the list.

**Enemies.** The *Enemies* tab is your library: name, Armor Class, hit points, initiative bonus, a colour, the attacks and a free text. **Paste a stat block** into the box and press *Fill in from the text* to fill in what it can find (name, AC, hit points, the Dexterity or Initiative bonus, and the Actions as the attacks); you check it and save.

**Starter monsters.** Under your list is a collapsible list of 58 common monsters (commoners and bandits, through spellcasters, undead, a minotaur and a wyvern, up to a young and an adult red dragon), weakest first, with the same search. Add them to a fight straight away, or press *copy to my list* to keep one and change it. Their numbers follow the System Reference Document 5.1 (© Wizards of the Coast, CC-BY 4.0), which the page says under the list; check them against your own books. They live in `js/bestiary-data.js`, whose tests check that each one's hit points match its dice, each damage figure matches its dice, and each initiative bonus matches its Dexterity.

**A fight.** *Add to the fight*: players from the party (with the initiative they rolled) and enemies from the library (how many, and *group* to give them one initiative and one turn); several are numbered, each with its own hit points. Tick two or more to **group** them under one initiative. Every group and every creature has a colour from ten (a group's colour carries to the ones in it unless one has its own). **Roll initiative for enemies** rolls a d20 plus each bonus (once per group); players' numbers are typed in. **Start combat** sorts everyone and starts round 1; **Next turn** and **Back** move the turn and count the rounds, skipping defeated enemies (never players). Damage and healing are typed into a box beside each creature's hit points. **End combat** sends the enemies away and keeps the players.

**Conditions, reactions and abilities.** Each creature has a *Reaction ready/used* tick (it comes back at the start of its turn) and *+ condition*: pick one of twenty or type your own, with an optional number of rounds (it counts down at the end of that creature's turn and clears itself) and a note. A creature can have temporary hit points (damage comes off them first) and death saves (always for players; *death saves* on an enemy turns them on; three failures reads Dead, three successes Stable). Abilities with limited uses are picked up from a pasted or starter stat block: *Legendary actions* (back at the start of its turn), *Legendary Resistance (3/Day)*, and anything marked *(Recharge 5–6)*, which is rolled for by itself at the start of that creature's turn and has a dice button to roll by hand. *+ ability* adds one of your own.

**Hit dice, challenge rating, difficulty.** An enemy can have hit dice and a challenge rating. *Roll each new enemy's hit points from its hit dice* (in Table options) gives each copy its own. With the party's level set, the tracker shows how hard the fight is (Easy, Medium, Hard or Deadly by the standard guideline: experience adjusted for the number of monsters) and the experience earned so far, and says what the fight was worth when it ends.

**Undo, the keys, the timer, the log.** *Undo* (or Ctrl+Z) takes back the last change, up to forty. N goes to the next turn and B back, when no box is being typed in. A *turn timer* (Table options) counts down each turn. The *Log* tab keeps damage, healing, conditions, new rounds and recharge rolls, newest first, and stays after the fight ends.

**Concentration.** Anything with a condition starting "Concentrat" (the picker has *Concentrating*) is asked for a Constitution save when it takes damage: the DC is 10, or half the damage if that is more, shown on its card with *Kept it* and *Lost it* (which ends the condition). It is worked out for you when you press the damage button on an enemy; for a player, whose damage you do not track, type the damage in the *Concentrating. Hit for:* box. Dropping to 0, or being stunned, paralyzed, petrified, unconscious or incapacitated, ends it by itself. Each is in the log.

**Players send their own initiative.** Before the fight, *Ask players for initiative* gives each player a box on their own screen (*Roll for initiative!*): they type the total of their d20 and bonus and send it, and it lands in your list. A player who is not in the fight yet is added with their number; a player can send again to change it; starting or ending the fight closes the question; an old answer is never used for a new question. Answers are kept in `initiative/{player}` (the DM reads them; each player can only write their own, a name and a whole number) and the question in `turnorder/ask`.

**Your players' hit points.** A player's row has the same hit point boxes as an enemy's: type their most hit points once and they start at full health; armor is the *AC* chip. Damage and healing work the same (temporary hit points soak damage first), and a player's damage now asks for a concentration check by itself. At 0 a player is *Down* but stays in the turn order, with death saves: a hit while down is a failed save (three is death; a stable player hit again starts over), and healing brings them back with the saves cleared. The most hit points, current hit points and armor of each player are remembered in the fight document (`sheet`), so when you take them out of the fight, clear the list, or start another, they come back as they were left (*forget* in the add list drops one). *Long rest* (before the fight starts) puts every player back to full with no temporary hit points, conditions or death saves; Undo takes it back. Players are shown only that a friend is *Down*; never hit points or armor.

**Preparing fights, and running one.** Fights are made in one place and run in another. The **Prep** tab is where fights are made and kept, as many as the session needs (`encounters`). *+ New fight* names one and opens it, with the whole party in it to start with. Take players out with their ×, or add them back (one at a time, *Add everyone*, or someone by name; what is remembered of a player's hit points and armor is shown beside them). Add creatures from *Your creatures*, the starter monsters or a *Quick creature* (how many, and *group* for one shared initiative), change how many of each with *−* and *+*, or *remove* a kind. It shows what the fight is worth (the enemies only) and, with the party level set, how hard it is for the players in it. Every change is kept as it is made, and the page says *✓ Saved* (the *Save* button just makes sure). Nothing there touches the Fight tab until you press **Run**.

**Groups in a prepared fight can be edited.** Under *Groups (name and colour)* in the Prep builder each group has a colour (the dot), a name, and *ungroup*; a kind of creature that is not in a group has a colour dot of its own and *group them* (two or more become one group with one initiative). A group's colour is the colour it comes into the fight in. **Each side has its own colour to start with: enemies are red, allies blue and the party green.** (A creature you saved with a colour of its own keeps it; grey in the creature form means none chosen, so it follows its side. Any colour can still be changed with the dot.) Fights already saved or running keep the colours they have.

**Defeated enemies.** An enemy at 0 hit points leaves the fight's list and goes into a folded list called *Defeated enemies* beneath it (with a count), so the list is only those still fighting and is easier to scroll through as the fight goes. Press its heading to open it; the choice is remembered. Healing one brings it straight back. An enemy that goes down on its own turn stays in the list until that turn has passed. A group moves there when every one in it is down. Downed allies and players stay in the list.

**The list turns round with the fight.** Once the fight has started, the Fight tab's list begins with whoever has the turn, then the rest in order, then those who have already gone this round (marked *Already gone this round*), so the turn is always right under the Next turn button and nothing needs scrolling. *Next turn* takes the list back to the top. Switch it off under Table options (*Keep whoever has the turn at the top of the list*) to keep the list in plain initiative order.

**Folding groups in the fight.** In the Fight tab each group has a ▾ button that folds it to its header and one line (*3 of 3 standing*, how many are hurt, any conditions), so a big fight takes less room; the header keeps its initiative and roll button. *Fold all groups* and *Open all groups* do every group at once, and what is folded is remembered. *Next turn* (and N, B) scrolls the list to whoever has the turn now. The fight is saved and the turn order shared with the players before the tracker is drawn, and if the turn order cannot be sent a message says so.

**Naming a creature.** A creature in a prepared fight can have a name of its own: press *rename* on its line in the Prep builder and a box appears for each creature of that kind. Type the name (the marine captain becomes Captain Maren Voss) and it keeps its armor, hit points, attacks and side, becomes a line of its own, and is kept with the fight; it comes into the Fight tab under that name, and its token and the turn order use it. A name may not end in a number (the tracker's own numbering, Goblin 2, Goblin 3, would renumber it) and two on the same side may not share one; it says so if they do. In the Fight tab the name of any creature can still be clicked to change it for this fight only (it now shows a small pencil).

**Loot on a fight.** Each prepared fight has a *Loot* section in the Prep builder: the same generator as the Loot tab (party level, a creature's pockets or a hoard, where it is found, and your homebrew), or build it by hand, or both. *Roll loot* puts a pile on the fight; change any coin or line, *↻* a line for another, *×* to take it out, *+ Add a line* or *+ Add a specific magic item*, and *Roll it again* (it asks first) to start over. It is saved with the fight (`encounters/{id}.loot`, the DM's own collection), a magic item keeping what it really is, and the fight's card in the list says *loot: 120 gp, 3 items*. Nothing reaches the players until you hand it out. While the fight runs, and after *End combat* too (the tracker remembers which fight it was, in `combat/current.over`), a bar at the top of the Fight tab shows the loot and **Hand out the loot**. Press it and choose: everything to the party's Loot or to one character's backpack, the coins shared evenly (or to one person), and each thing to someone different if you like, with a *Who gets what* summary before you press **Give it out now**. It goes out in one all-or-nothing step, exactly as the generator does it (coins into purses, things into backpacks or the party's Loot, magic items unidentified with their true name kept in `lootTruth`, a line in the Loot log "Found at the fight's name"), and the fight then says *The loot is handed out* (*hand it out again* undoes that mark; it hands out nothing by itself). Clearing the Fight tab takes the offer away from it, but the loot stays on the fight in Prep, where it can still be handed out. No rules change: the loot is part of the DM-only fight.

**Allies: NPCs and animals on the players' side.** Switch *Add as* to **Ally** above the creature lists and what you add fights for the players: the guards and the captain on their ship, a hired sword, a hunting dog, a mount. They have their own list in the fight (*Allies in this fight*), with the same *−* / *+* / *remove*, and groups and quick creatures work the same way. Any creature can be either side: your own list, the starter monsters (which now include guards, a captain, a spy, a gladiator and animals such as a mastiff, horses and a giant eagle) or one you make up. In the Fight tab an ally is a row marked *Ally*, run just as an enemy is (hit points, armor, conditions, reactions, abilities, concentration, a turn in the order); *Roll initiative for enemies and allies* rolls for them, and one at 0 hit points goes down and is skipped. They are worth no experience and are left out of the difficulty. The players are shown their allies in the turn order (with the same words for how they are, never numbers), and you can hide one. On a battle map an ally's token is a friend's: it stays visible on the TV even in fog.

**Placing, moving and resizing an area of effect.** Once an area is down it is finished: it stays where it is and nothing follows the mouse, and clicking the map beside it does nothing. Drag it by its body to move it (it comes to rest on the grid, with its size and, for a cone or line, its aim kept, and it stops at the edge of the picture). Picking a shape or a spell starts a new one and takes the old one away; *Clear the shape* takes it away too. A white dot marks its edge (the far end of a cone or line): drag it to make the area exactly the size it should be on the picture, whatever the grid says (a cone or line also turns to point at the dot). *Bigger* and *Smaller* change it by a tenth, and typing the feet (or the width of a line) changes the area that is down as well as the next one. The size is worked out from how far the dot is from where the area starts, so no grid is needed.

The **Fight** tab only runs the fight you picked: **Run** puts that fight there (its players and its enemies, replacing whatever was there; it asks first if a fight is going), and the tab says *Running: the fight's name*. There is nothing to add or save on the Fight tab. **Clear** empties it at any time, without changing any prepared fight, and *choose another fight* goes back to Prep. *roll hit points* (beside Run) rolls each enemy's hit points from its hit dice. **Initiatives are set on purpose:** type a player's number in its box and it waits (the box turns gold and a ✓ appears) until you press **Enter** or click the ✓, so a slip or a click elsewhere never moves anyone in the order; Escape takes back what was typed, what is typed stays when the list is redrawn, and *Start combat* is held back, saying who, while one is typed but not set. Players who turn up late can send their initiative (*Ask players for initiative*) and are added to the fight. *Your enemies* and the starter monsters both fold away (and stay folded). The Creatures tab (the old Enemies tab) is only the list: it adds nothing to a fight.

**Showing the players the turn order.** Switch on *Show the players the turn order* in Table options and every player sees a small card over the map: the round, whose turn it is (and *Your turn!* for the one it is), who is next, the order, conditions, and, if you allow it, a word for each enemy's health (Unhurt, Hurt, Bloodied, Down). Never armor, attacks, notes or hit point numbers: the page writes a cut-down copy to `turnorder/current` for that, and the rest of the fight stays yours alone. *hide from players* keeps one enemy off the list until you want it seen. It goes quiet when the fight ends or the switch is turned off.

**A window of its own.** The button beside the title opens the tracker alone (`?tracker`), to drag onto a second screen. The two stay in step, live. The logic is in `js/combat-data.js` (tested on its own).

## Battle maps (DM)

The **Maps** tab of the combat dock is a library of battle maps, kept apart from the atlas's own maps (they are not pages and never appear in the contents). **A new map**: a name, a picture (shrunk to fit a TV, 2560 across at most) and how many squares across it is; it can start fully fogged. **Open** puts it over the page beside the dock, with the controls above it.

**The enemies are kept off the list unless you want them on it.** Under *Show the players the turn order* is *and show the enemies in the order*, off to begin with: the players' cards and the TV list the party and its allies only, nobody is marked as having the turn while it is an enemy's, no "turn" line names an enemy, and an enemy's token does not glow on the TV, so the players are not told when the bad guys go. Tick it to show them (with a word for their health, if that is on). The list on the TV is a slim strip down the side (it fills the window only when there is no map on the TV). A fight that was begun before this option existed has it off.

**On the TV.** *Open the table window* opens a window of its own with only the map, to drag onto the TV; it uses your own sign-in and shows whatever map you *Put on the TV*, live. There the fog is solid; on your screen it is see-through. *Blank the TV* (or *On the TV: blank it*) puts the waiting screen up. While a fight is running and *Show the players the turn order* (Table options) is on, the TV also shows whose turn it is (a glow on the token and the round and name in the corner) and, under each creature's token, a word for how hurt it is (Unhurt, Hurt, Bloodied, Down, if *with a word for each enemy's health* is ticked) and its conditions. With that option off, the TV shows none of it, only the tokens.

**Turn order on the TV (for fights with miniatures).** You do not need a battle map or tokens for the TV to be useful. With *Show the players the turn order* ticked and a fight started, the table window also lists the turn order down the side: the round and whose turn it is, then each creature in order with a word for how hurt it is and its conditions, exactly what the players' own turn order card shows (hidden creatures left out, a creature that is down struck through). It sits beside the map, or fills the window when there is no map on the TV (or the TV is blanked), so with minis on the table the TV can show just this. *Turn order on the TV* (in the Maps tab and the map's controls) switches the panel off if you would rather not have it. The **TV window** link on the Fight tab opens the table window without going through the Maps tab.

**Fog.** The fog is a light one: a layer over the picture, one block for each square, with soft edges. *Reveal* and *Fog* paint it away or back with a brush 1, 2, 3 or 5 squares wide, or a *Box*; *Reveal all* and *Fog all* do the whole map. Because the map is only ever on your own signed-in windows (no player's screen can read it), there is nothing for a player to look under.

**Tokens follow the fight.** Whoever joins the fight gets a token on the map that is open (or the one on the TV if none is open), and a map opened or put on the TV while a fight is on, with no tokens yet, gets the whole fight. When creatures leave the fight (it is ended or cleared, another is run, or one is removed) their tokens come off by themselves; tokens that were never the fight's, like a door, stay. Only your main window does this. Undo brings a creature back, with a new token at the start. *Add the fight* and *Clear the gone* are still there for anything missed.

**Tokens.** *Add the fight* puts a token on the map for each player and enemy in the tracker that has none (named and coloured after them, with their letters, "G2" for Goblin 2); *+ Token* adds one of your own (a door, an NPC). Drag a token and it settles on the middle of a square. Click one to change it: size (1 to 4 squares), colour, *Show on the TV*, or remove. The token of the creature whose turn it is glows, and a defeated enemy's (or a player at 0) is greyed with a cross. **Tokens on the TV** switches every token on or off for the table at once. Enemy tokens standing in fog, tokens switched off, and creatures you have hidden from the players are never on the TV; your own screen shows them faded.

**The files.** `js/battle-data.js` has the logic (tested on its own); a map is `battlemaps/{id}` (the DM only) with the picture in pieces in `pictures/{id}~{n}` (kind `battle`; no player can read them), and what is on the TV is `tabletop/live`. Battle maps are in backups.

## Handouts

The envelope button in the top bar is **Handouts**. The DM writes them there: a title, some words (the same simple formatting as the journal) and an optional picture, or only a picture. **Show…** puts one on the players' screens at once, as a card over the map: tick *Everyone* or choose players by name. It stays in each player's Handouts list afterwards, with a dot on the button for anything unread; one a player opens is remembered in their browser. *Show again* makes it pop up again, **Take back** removes it from their screens and lists (closing it for anyone reading it), *Preview* shows it as a player sees it, and editing one that is out updates their copies quietly, without a new pop-up. Deleting a handout takes everything with it.

Under the hood: the DM keeps handouts in `handouts/{id}` (nobody else can read them). Showing one writes a copy for each person in `reveals/{id}__{everyone or a player}`; a player can read only the copies for everyone or for them (two small queries, merged), and a picture (kept in `pictures/{id}`, as for pins) is readable only once a copy exists for them. `js/handouts-data.js` holds the logic that needs no database (which copies to write and take back, what counts as unread) and is tested on its own. The DM's handouts are in backups; the copies are not (they are made by showing).

## Backup and restore (DM)

Open Contents and press **Backup and restore**. **Download a backup now** saves everything (pages, pins, pictures, people, DM secrets, renown, journal, shops, purchases, loot, backpacks, the calendar and settings) to one `.json` file on your computer. Players' private notes are not included, and the file holds your secrets, so keep it private. A quiet nudge appears when it has been more than two weeks.

To recover, choose a backup file under **Put things back**. The atlas compares it with what is there now and lists what is **missing** (deleted since) and what has **changed** (pages, pins, people, shops and the like that were edited). Tick what you want back; only those items are written. Nothing is ever deleted, things made since the backup are left alone, and money, stock and history are only offered when something has been deleted (so a restore never rewinds coins). A safety copy of the atlas as it is now is downloaded before anything is written. The logic is in `js/backup.js`; the DM may recreate purchases, sales, haggles, notes and persuasion bonuses in the rules so these can be put back.

## Tests

The atlas has tests that run on the Firebase **emulators** (a pretend copy on your own computer, never your real data). From this folder: `cd tests`, `npm install` once, then `node run.mjs` runs everything, or `node run.mjs unit`, `rules` or `e2e` for one kind. The browser tests (`e2e`) open the real page as a DM and two players.

## Who's signed in, and locking it to your party

Firebase keeps the list for you: **Authentication → Users** shows every Google account that has signed in, with first and last sign-in dates.

While `party()` in `firestore.rules` is empty, anyone with the link and a Google account can open the atlas. When you have everyone's address:

1. In `firestore.rules`, fill in the list, lowercase: `function party() { return ['player.one@gmail.com', 'player.two@gmail.com']; }`
2. Paste the rules into **Firestore → Rules** and click **Publish**.

No redeploy is needed. Anyone not on the list gets a polite "you're not on the party list" screen. You (the DM) always get in.

## Adding your maps

**Default (free):** put the image in `maps/` (from the `archonate maps` folder, add it to `tools/build_maps.py` and run it to get a WebP copy), commit and push, then in the atlas click **DM → Contents (☰) → + Add a page** and type the path, e.g. `maps/new-map.webp`.

**Optional in-app uploads:** set `ENABLE_UPLOADS = true` in `js/config.js`, enable **Storage** in Firebase (it requires the pay-as-you-go Blaze plan; a campaign's worth of maps costs close to nothing), and publish `storage.rules` with your email. An **Upload…** button then appears in the editors.

Large maps: anything up to ~8000 px wide works well. Very large PNGs load faster if you convert them to `.webp` or high-quality `.jpg`.

## Using it

| Who | What |
|---|---|
| Everyone | Flip pages with the arrows, the dog-eared corners, or the ← → keys. Click pins to read about places. Press `/` to search. |
| Everyone | Add notes to any place or page. Tick **Private** to keep a note to yourself. |
| Everyone | **Ping** (the crosshair button, or right-click the map) shows a ripple on everyone's screen. |
| Everyone | **Copy link** on a place gives a URL that opens straight to that pin. |
| Everyone | **People** (the two-figure button) lists every NPC, grouped and searchable. Each person shows where they're found, and each place lists the people there. |
| Everyone | **Renown** (the laurel button) shows the party's standing in each place and group: its tier, what that means, and a history of every change and why. Places also show it in their About panel. |
| DM | Start tracking renown from a place's About panel or the Renown list, adjust it with **+1 / −1** (and a reason), add place-specific perks, hide a standing, and edit the tiers. |
| DM | **Edit mode** (quill): click the map to add a location, and drag pins to move them. |
| DM | Pins and pages can be **hidden from players** for secrets and prep. |
| DM | A pin can **link to another page**, e.g. a city pin that opens the city map. |
| DM | Pins and document pages take a **picture**: click or drop one into the box in the editor. It's shrunk and stored in the atlas (no GitHub upload) and only loads when someone opens that pin or page. |
| DM | **Nested under** (in Edit page) puts a page inside another in Contents, e.g. a town under its dukedom and an inn under its town. Contents shows them as a tree with ▸/▾ to open and close each branch. |
| DM | In descriptions, `[[Place Name]]` or `[[Person Name]]` makes a link to that place, page or person. |
| DM | Add people from the People list or with **+ Add a person here** on any place. Set their group, portrait, where they're found, and DM secrets. |

Formatting in descriptions: `# heading`, `**bold**`, `*italic*`, `- list`, `> quote`, `---`.

## Files

```
index.html          page shell
css/atlas.css       all styling
js/config.js        campaign title, Firebase config, DM emails
js/app.js           the atlas UI
js/store-firebase.js  Firebase backend (anonymous players, Google DM)
js/calendar-data.js   the calendar: dates, weekdays, holidays and the clock
js/combat-data.js     the combat tracker: groups, initiative, rounds, hit points
js/bestiary-data.js   the starter monsters (SRD 5.1)
js/store-local.js     demo backend (browser storage)
js/seed.js          demo content
js/markdown.js      tiny safe markdown renderer
firestore.rules     database security rules
storage.rules       upload rules (only if uploads are on)
maps/               your map images
img/                the calendar: season paintings, holiday and month emblems, the sun
```
