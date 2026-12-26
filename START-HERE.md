# Yahan se shuru karo

Is folder mein sab kuch hai jo Antigravity mein Claude ko chahiye.

| File | Kaam |
|---|---|
| `docs/PRD.md` | Poora plan: kya banana hai, kaise, kis order mein |
| `AGENTS.md` | Claude ke liye niyam. Antigravity ise khud padhta hai |
| `prototype/` | Chalta hua prototype, uska code, tests aur screenshots |

## Setup

1. Zip kholo aur `chess-coach` folder ko apni drive mein rakho.
2. Antigravity mein **yahi folder** kholo, iske andar ka koi folder nahi.
3. Model mein Claude chuno aur Planning mode on rakho.
4. Neeche ka pehla prompt paste karo.

## Prompts, ek ek karke

Har prompt ke baad ruko, khud chalakar dekho, phir agla do.

**1. Samajhna**
> docs/PRD.md aur AGENTS.md poora padho, aur prototype/site ka code dekho. Abhi koi code mat likho. Mujhe simple Hinglish mein batao ki tum kya banaoge, aur jo baat clear nahi hai uske sawal pucho.

**2. Phase 0**
> Phase 0 ka plan docs/plans/phase-0.md mein likho aur mujhe dikhao. Main haan bolun tab hi code likhna.

**3. Phase 1**
> Phase 1 ka plan banao. Prototype ke tests pehle port karo, phir code. Khatam hone par test ka asli output dikhao aur batao ki main ise apne browser mein kaise kholun.

**4. Phase 2**
> Phase 2 ka plan banao: bina kisi AI API ke coach, aur student ke khelne ke hisaab se andaaz badalna (PRD 8.8). Facts ke tests pehle likho. Ant mein 50 alag galtiyon par coach ke Hindi jawab ek file mein do, jise main chess coach se check karwaunga.

**5. Phase 3**
> Phase 3 ka plan banao: openings, puzzles aur naye lessons. Sirf PRD section 4 ke allowed sources use karo. Lessons ki list alag file mein do, jise main chess coach se check karwaunga.

**6. Phase 4**
> Phase 4 ka plan banao: Android app. Mere phone par test build kaise dalun, wo step by step batao.

**Yahan ruko.** 10 academies ko apne phone par dikhao. Price har baar yahi bolo: Pro ₹299, Basic ₹99, per student per month, GST alag. Unka jawab likh lo. 3 advance dein tabhi Phase 5 par jao.

**7. Phase 5**
> Phase 5 ka plan banao: parent login aur consent, student code, aur khule sawalon ke liye AI (PRD 8.7). AI provider ke bachchon wale niyam dobara padho. API key sirf server par rakhna, aur mujhe batao ki key kahan daalni hai. Teeno AI ka blind test (PRD 8.7) karo aur jawab bina naam ke ek file mein do, jise main chess coach se check karwaunga. Test pass kiye bina AI chalu mat karna.

**Pilot:** 2-3 academies, 4 hafte. Phir faisla karo ki AI ke saath launch karna hai ya bina AI ke.

**8. Phase 6 aur 7**
> Phase 6 ka plan banao: academy coach ka dashboard, homework aur weekly report.

**Kuch toot jaye to**
> Ye galti aa rahi hai: [yahan paste karo]. Pehle asli wajah dhundho aur mujhe batao, phir theek karo. Andaze se code mat badlo.

## Aapke faisle

1. **Code open source rakhna hai ya nahi.** Stockfish free hai, par app ke andar dene par app ka code bhi public karna padta hai. App bech phir bhi sakte ho. Selling se pehle ek vakeel se pooch lena.
2. App ka naam.
3. Kaunsa chess coach lessons check karega. Wahi 60 achhe jawab bhi likhega, jinse AI ka andaaz banega.
4. AI ka provider. Claude Sonnet, GPT-6.2 Sol aur Sarvam ka blind test hoga, jo sabse achha samjhaye wahi lagega. ₹299 ka price sabse mehnge wale ka kharcha bhi utha leta hai.
5. Vakeel: bachchon ke data ki consent, aur Stockfish ka license.

## Prototype chalana

```
cd prototype
npx serve site
```

Is tarah chalane par coach ki awaaz phone ya computer ki free wali hogi, aur khule sawalon ke jawab nahi aayenge, kyunki wo hissa sirf Claude ke andar chalta hai. Phase 2 aam sawalon ke jawab free mein deta hai, aur Phase 5 khule sawalon ke liye AI jodta hai.

## Web app online (GitHub Pages) aur coach card

Coach card ke link `https://maheshsharma4381.github.io/chess/` par khulte hain. Isse chalu karne ke liye ek baar:

1. GitHub par repo kholo: Settings → Pages.
2. "Source" mein **GitHub Actions** chuno.
3. Uske baad har baar `main` par push hone par web app apne aap update ho jaayega ("Pages" workflow).

Coach ka page: `https://maheshsharma4381.github.io/chess/#class`. Bacche Profile → "कोच को भेजें" se WhatsApp par card bhejte hain.
