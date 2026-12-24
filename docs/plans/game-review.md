# Game review: kya badla aur kaise dekhein

Game khatam hone ke baad ab poore game ki jaanch hoti hai, aur coach bolkar samjhata hai. Sab kuch isi phone/computer par chalta hai, koi data bahar nahi jaata. Ye kaam abhi `game-review` branch par hai (push ya merge nahi hua).

## Chalane ka tareeka

Terminal mein:
```
cd d:\chess\chess-coach
npm run dev
```
Jo address dikhe (aam taur par http://localhost:5173), use Chrome mein kholo. Band karne ke liye terminal mein Ctrl+C.

Ye command final check mein nahi chalayi gayi (automatic tests app khud chalu karte hain). Agar address alag ho, to terminal mein jo address dikhe wahi use karo.

## Sabse jaldi try karne ka tareeka (2 minute)

1. **खेलो** tab → "दोस्त के साथ खेलो" wale dabbe mein **शुरू करो**.
2. Ye 4 chaalein chalo (mohre par click, phir khane par click): **f2 → f3**, **e7 → e5**, **g2 → g4**, **d8 → h4**. Kaale ki maat ho jayegi.
3. Result screen par bada button **गेम रिव्यू** dabao.
4. Upar "जाँच रहे हैं…" dikhega. Poora hone par coach khud khaas chaalein sunayega.

Coach ke saath bhi aise hi: **खेलो** → **नया गेम**, game **poora** karo (maat ya barabari), phir **गेम रिव्यू**. Beech mein chhoda hua game save nahi hota review ke liye.

## Review mein kya dikhega

- **Har chaal par nishaan:** शानदार, अच्छी, ठीक, चूक, गलती, बड़ी गलती.
- **कोच से सुनो:** 3 tak khaas mauke: sabse kamzor chaal, jahan se game palta, aur ek achhi chaal (jab ho). **छोड़ें** se rok sakte ho.
- **Aage-peeche:** neeche ke teer wale buttons, keyboard ke ← → , chaalon ki list, ya graph par click.
- **क्यों?:** us chaal ka kaaran. Coach wahi kaaran bolta hai jo app ne sach mein check kiya hai. Kaaran na mile to seedha bolta hai.
- **खुद कोशिश करो:** sirf गलती ya बड़ी गलती par. Board us chaal se pehle wali jagah par khulta hai.
- **गेम का सार** (neeche, jaanch poori hone par): सटीकता (100 mein se kitna sahi khela), ओपनिंग / मिडिलगेम / एंडगेम alag (jab us hisse mein 3 ya zyada chaalein hon), aur **सुधार कहाँ करें**: sabse aam galti par ek salah. Puzzles ka button tabhi dikhta hai jab milti-julti puzzle maujood ho.
- **पुराने गेम:** प्रोफ़ाइल tab mein aakhri 20 poore game. Is update se pehle khele game yahan nahi aayenge.

## Kuch niyam, jo jaan lena achha hai

- **Coach ne jo chaal rok kar wapas karayi,** review mein bachche ki **pehli koshish** hi gini jaati hai. List mein us chaal par nishaan hota hai.
- **मेरी गलतियाँ:** coach wale game ki गलती aur बड़ी गलती ek baar wahan jud jaati hain. Dost wale game ki kabhi nahi.
- **खुद कोशिश करो** par पॉइंट aur "sudhar gayi" tabhi gina jaata hai jab wo galti aaj dohrane wali ho. Warna sirf practice hai.
- **Tez khiladi:** welcome mein jinhone **अक्सर खेलता हूँ** ya **मैं अच्छा खेलता हूँ** chuna, unhe sabse achhi chaalon ki line aur आकलन (kaun kitna aage hai, number mein) bhi dikhta hai. Try karne ke liye: प्रोफ़ाइल → नई प्रोफ़ाइल.
- Coach ki chaal ho ya dost wale game ki, galat chaal ka kaaran "आप" keh kar nahi bataya jaata, seedha bataya jaata hai.
- Jaanch beech mein chhod di to wapas aane par wahin se aage chalti hai. Ek baar poori ho gayi to dobara khulne par turant dikhta hai.

## Speed aur size

- **40 chaal ke game ki jaanch:** desktop Chrome mein lagbhag **13 second**; Chrome ko 4 guna dheema karke lagbhag **15 second**. Dhyan rahe: ye slow-down sirf screen wale hisse ko dheema karta hai, chess engine (jo chaalein jaanchta hai) poori speed par hi chala. **Asli 3 GB phone par nahi napa gaya.** Har position ko fix 150 millisecond milte hain, isliye phone par samay lagbhag itna hi rehne ki ummeed hai, par engine kam gehrai tak dekh payega. Ye andaza hai, naapa hua nahi.
- **Pehli baar app kholne ka size** (chess engine chhod kar): 1 MB ki had download hone wale size par gini jaati hai, aur wo lagbhag **562 KB** hai, yaani had poori hoti hai. Asli hosting (jahan app internet par rakhi jayegi) files ko chhota karke bhejti hai ya nahi, ye check nahi hua. Review ki screen alag file hai jo kholne par hi aati hai.

## Kya test NAHI hua

Computer par automatic tests pass hain. Par ye cheezein kisi ne asli mein check nahi ki:
- Asli phone ya APK (Android phone par install karne wali file).
- Asli awaaz (tests mein nakli awaaz hai).
- Saste 3 GB phone par jaanch ka samay aur smoothness.
- Screen reader (dekh na paane wale ke liye screen padhne wala software).
- English screen aankhon se nahi dekhi gayi.
- Hindi review kisi teacher ne nahi padha.
- Review karne wale chess coach ne taareef aur kamzori wali nayi lines check nahi ki. Ye coach ko dikhani zaroori hain.

Phone par dekhne layak: 360 px jaisi chhoti screen par board ke neeche list aur graph tak pahunchna, aur coach ki boli ki raftaar.

## Chess coach ko dikhane wali nayi lines

"सुधार कहाँ करें" ki ye lines nayi hain:

| Galti | Hindi | English |
|---|---|---|
| `losesExchange` | अपना रूक किसी घर पर रखने से पहले देखिए कि सामने वाले का घोड़ा या बिशप उसे मार तो नहीं सकता। | Before you put your rook on a square, check that no knight or bishop can take it. |
| `kingStuckInCentre` | अपने किंग को सुरक्षित रखने के लिए जल्दी कैसल कीजिए। | Castle early to keep your king safe. |
| `earlyQueen` | क्वीन को बाहर लाने से पहले अपने घोड़े और बिशप बाहर निकालिए। | Bring your knights and bishops out before your queen. |
| `movedTwiceInOpening` | ओपनिंग में एक ही मोहरे को दोबारा चलने से पहले दूसरे मोहरे बाहर निकालिए। | In the opening, bring out other pieces before you move the same one again. |
| `undevelopedPieces` | ओपनिंग में पहले अपने घोड़े और बिशप बाहर निकालिए। | In the opening, bring out your knights and bishops first. |
| `givesUpCentre` | ओपनिंग में किनारे के प्यादों से पहले बीच के घरों पर ध्यान दीजिए। | In the opening, look after the centre before the edge pawns. |
| `openFileForRook` | अपने रूक को ऐसी खड़ी लाइन पर लाइए जिस पर आपका कोई प्यादा न हो। | Put your rook on a file where you have no pawn. |
| `stalemateRisk` | जब आप आगे हों, तो चाल चलने से पहले देखिए कि सामने वाले के पास कोई चाल बचेगी या नहीं। | When you are ahead, check before you move that the other side will still have a move. |

Aakalan mein maat wali line bhi nayi hai: "सफ़ेद 3 चाल में मात दे सकता है" (काला ke liye bhi aisi hi) / "White mates in 3".
