# Professional app, Part 1: kya badla aur kaise dekhein

Sab kuch isi phone/computer par chalta hai. Koi login nahi, koi data bahar nahi jaata. Ye kaam abhi `pro-app-part1` branch par hai (push ya merge nahi hua).

## Chalane ka tareeka

Terminal mein:
```
cd d:\chess\chess-coach
npm run dev
```
Jo address dikhe (aam taur par http://localhost:5173), use Chrome mein kholo. Band karne ke liye terminal mein Ctrl+C.

Ye command final check mein nahi chalayi gayi (automatic tests app khud chalu karte hain). Agar address alag ho, to terminal mein jo address dikhe wahi use karo.

Agar is browser mein aapki purani progress hai, to wo "खिलाड़ी 1" naam ki profile ban jayegi. Kuch mitega nahi, aur welcome sawal dobara nahi aayenge. Welcome dekhne ke liye: प्रोफ़ाइल → नई प्रोफ़ाइल.

## Kya dikhega, aur kaise try karein

**1. Neeche 5 tabs** (neeche ke buttons): होम, सीखो, खेलो, पहेली, प्रोफ़ाइल. Board screen par tabs nahi dikhte, sirf board.

**2. Simple Home:** naam, rating, aaj ka sabak (ek bada button), aaj ki paheli. Adhoora game ya sudharne wali galti ho to wo bhi. Bas.

**3. Bhai-behen ke liye profiles (4 tak):**
- प्रोफ़ाइल → नई प्रोफ़ाइल. Har bachche ki progress, rating aur settings alag.
- Badalne ke liye neeche list mein naam dabao.
- Galti se नई प्रोफ़ाइल dab gaya? Welcome par **रहने दो** dabao (ya phone ka back button). Nayi profile hat jaati hai aur pehle wale bachche ki profile khul jaati hai.
- Naam/tasveer badalne ya mitane ke liye upar **बदलो** dabao.

**4. Nickname:** welcome mein "आपका नाम क्या रखें?" aata hai. Mazedaar naam suggest hota hai, asli naam ki zaroorat nahi.

**5. Expert option:** welcome ke "आप कितना खेलते हो?" mein chautha jawab **"मैं अच्छा खेलता हूँ"**. Isse sabak endgame (game ka aakhri hissa, jab board par kam mohre hon) se shuru, coach पूरी ताकत par, bolta kam hai, aur "बिना मदद खेलो" on. Sab baad mein badal sakte ho.

**6. Rating (madad lene par kam points):**
- खेलो → नया गेम, aur game poora karo. Result screen par rating kitni badli, dikhega.
- Ishara ya "चाल वापस" liya to jeet ke points thode kam (har baar 10%). Coach ne khud galti par roka to aadha (5%). Zyada se zyada 60% kam.
- Haarne par ghatne wale points par madad ka koi asar nahi.
- Game beech mein chhoda to na rating badhti hai, na ghatti hai.
- Game ke beech coach ka level badla, to jeet ya barabari us game ke sabse aasaan level ke hisaab se gini jaati hai. Haar sirf us level ke hisaab se jo bachche ne khud chuna tha; coach ne khud aasaan khela ho to bhi haar mein zyada points nahi katte.
- प्रोफ़ाइल mein rating aur uska graph (2 rated game ke baad).

**7. बिना मदद खेलो:** खेलो tab ka switch. On karke naya game: coach rokta nahi, ishara aur चाल वापस band, poore points. Galtiyan game ke baad dikhata hai.

**8. Levels aur badges:** sabak ke sitare, paheli, game aur sudhari galti se पॉइंट (points jo level badhate hain; English mein "points") milte hain. प्रोफ़ाइल mein level aur 13 badges. Pehla sabak poora karke dekho, "नया बैज!" aayega.

**9. दोस्त के साथ खेलो:** खेलो tab → board ghumana hai ya nahi chuno → शुरू करो. Do log ek hi phone par. Na rating, na ishara, aur adhoora game save nahi hota.

**10. 3D board:** board ab thoda tilted hai aur mohre khade dikhte hain. Seedha board chahiye to: प्रोफ़ाइल → सेटिंग → **बोर्ड** → सीधा.

**11. Chaal ki awaaz:** chalne, maarne aur shah par alag awaaz. Band karne ke liye: सेटिंग → **चाल की आवाज़** → नहीं.

## Kya test NAHI hua

Computer par automatic tests pass hain. Par ye cheezein kisi ne asli mein check nahi ki:
- Asli phone ya APK (Android phone par install karne wali file). (Is computer par APK nahi bana. Tareeka `phase-4.md` mein hai.)
- Asli awaaz aur mic (tests mein nakli awaaz hai).
- Saste 3 GB phone par smoothness. Desktop Chrome ko jaan-boojh kar 4 guna dheema karke dekha: purana drag (mohra ungli ke saath) average lagbhag 17 ms per frame aaya, jo kaafi smooth hai. Naya tareeka (mohre ki ek flat copy ungli ke saath chalti hai) is test mein nahi napa gaya.
- Asli touch screen par ungli se mohra kheenchna.
- Hindi text kisi teacher ne nahi padha. Khaas taur par "तुम" wali boli (jaise "खेलो", "चुनो") aur प्राइवेसी ka text dekhna hai.
- Legal review: abhi kisi lawyer ne Part 1 bhi nahi dekha. Part 1 mein sab kuch phone par hi rehta hai. Ise doosron ko dene se pehle lawyer se check karwana hai ya nahi, ye aapka faisla hai. Part 2 (parent login) tabhi chalu hoga jab lawyer approve karega.

Phone par dekhne layak: 3D board par mohra kheenchna, awaaz ka volume, aur chaal ki awaaz coach ki boli ke upar to nahi aati.

## Chhoti baatein jo abhi baaki hain

- "प्रगति मिटाओ" ke baad welcome mein purane naam ki jagah naya random naam bhara aata hai. Aage badhne se pehle apna wala likh do.
