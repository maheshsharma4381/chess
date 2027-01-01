# Login chalu karne ke liye aapke kaam (owner setup)

Database, security rules aur "account mitaiye" function pehle se "chess" project mein lag chuke hain.
Ab ye 5 kaam bache hain. Inme se 1 aur 4 mein ek secret (password jaisi cheez) aata hai: use sirf Supabase mein khud paste kariye, chat mein mat bhejiye.

**Abhi ki sthiti (28 Dec 2026):** step 2 ho gaya hai, aur Email OTP Length 6 kar di gayi hai. Step 3 ke templates Supabase tabhi badalne deta hai jab custom SMTP (step 4) laga ho, isliye pehle step 4 kariye, phir step 3. Step 5 us GitHub account se hoga jiske paas repo ki Settings hain.

Aapka project: **chess** (vms300406's Org), project ref `qmfcfxejneqoafiagqsm`.
Project ka address: `https://qmfcfxejneqoafiagqsm.supabase.co`

---

## 0. Email aur password se login (mail ke bina)

Jab tak mail (step 4) nahi laga, website par email-code ki jagah **email aur password** wala login dikhta hai. Uske liye Supabase mein:
- **Authentication → Sign In / Providers → User Signups → Confirm email** band (warna naya khata confirm ke email ka intezaar karega, jo mail ke bina nahi pahunchega).
- **Authentication → Sign In / Providers → Email → Minimum password length** `8` (app bhi 8 se chhota password nahi leta).

Dhyan dein: confirm band hone par email ki jaanch nahi hoti, aur "password bhool gaye" mail ke bina nahi ho sakta. Login page par "पासवर्ड भूल गए?" dabane se yahi bataya jaata hai: jis phone par abhi bhi login hain, wahan **मेरा खाता → पासवर्ड बदलिए** se badal lijiye. Mail lagne par Confirm email wapas chalu kar sakte hain.

Login ke baad "मैं" tab ke khate wale dibbe mein **मेरा खाता** page hai. Wahan:
- password badalna;
- baaki sab phone aur browser se logout;
- is phone ke profile kahan save hain, ye dekhna;
- khata mitana.

## 1. Google se login (Google client ID)

1. https://console.cloud.google.com kholiye, apne Google account se.
2. Upar project chuniye → **New Project** → naam `Chess Coach` → **Create**.
3. Baayein menu: **APIs & Services → OAuth consent screen** (ya "Google Auth Platform").
   - User type: **External**
   - App name: `Chess Coach`, support email: aapka email
   - Developer contact: aapka email → Save
   - "Audience" mein app ko **Publish / In production** kar dijiye, warna sirf test users login kar payenge.
4. **Clients (Credentials) → Create client → OAuth client ID**
   - Application type: **Web application**
   - Name: `Chess Coach web`
   - **Authorized redirect URIs** mein ye ek line jodiye:
     `https://qmfcfxejneqoafiagqsm.supabase.co/auth/v1/callback`
   - **Create**. Ek **Client ID** aur ek **Client secret** milega.
5. Supabase dashboard → chess project → **Authentication → Sign In / Providers → Google**
   - **Enable** on kariye
   - Client ID aur Client secret paste kariye → **Save**.
6. Google ka button website par tab tak chhupa hai. Upar ka kaam hone ke baad GitHub → repo → **Settings → Secrets and variables → Actions → Variables** mein `GOOGLE_LOGIN` = `1` jodiye; agli build se "Google से लॉगिन" dikhne lagega. (Android app ke liye `.env.local` mein `VITE_GOOGLE_LOGIN=1`.)

## 2. Login ke baad wapas kahan aana hai (Redirect URLs) — ho gaya

Supabase → **Authentication → URL Configuration**
- **Site URL:** `https://maheshsharma4381.github.io/chess/`
- **Redirect URLs** mein ye do jodiye:
  - `https://maheshsharma4381.github.io/chess/**`
  - `app.chesscoach.coach://login` (Android app ke liye)
- **Save**.

(Ye 28 Dec 2026 ko laga diya gaya.)

## 3. Email par 6 ankon ka code (link nahi)

App email par **code** maangta hai, link nahi. Isliye email ka text badalna hai.

Dhyan dein: Supabase templates tabhi badalne deta hai jab step 4 (custom SMTP) laga ho. Usse pehle email mein sirf link jaata hai, code nahi, aur email se login nahi hoga.

Supabase → **Authentication → Emails → Templates**. Do templates badalne hain: **Magic Link** aur **Confirm signup**.
Dono mein:
- **Subject:** `Chess Coach का लॉगिन कोड`
- **Body** (pura purana text hata kar ye daaliye):

```html
<h2>Chess Coach</h2>
<p>आपका लॉगिन कोड: <strong style="font-size:24px;letter-spacing:4px">{{ .Token }}</strong></p>
<p>ये कोड ऐप में डालिए। कोड किसी को न बताएँ।</p>
<p>Your login code: <strong>{{ .Token }}</strong></p>
```

**Save** dabaiye. **Authentication → Sign In / Providers → Email** mein **Email OTP Length** `6` hona chahiye (ye 28 Dec 2026 ko 8 se 6 kar diya gaya; app 6 ank hi leta hai).

## 4. Sabko email jaaye (Brevo, muft)

Supabase ka apna mailer sirf aapki team ke email par, aur ghante mein 2-3 email hi bhejta hai. Asli users ke liye muft **Brevo** jodiye (300 email roz, muft):

1. https://www.brevo.com par muft account banaiye.
2. Brevo mein **Senders, Domains & Dedicated IPs → Senders** mein apna email verify kariye (jis email se bhejna hai).
3. **SMTP & API → SMTP** tab: wahan **Login** aur ek **SMTP key** banegi (key secret hai).
4. Supabase → **Authentication → Emails → SMTP Settings → Enable custom SMTP**:
   - Sender email: Brevo mein verify kiya hua email
   - Sender name: `Chess Coach`
   - Host: `smtp-relay.brevo.com`
   - Port: `587`
   - Username: Brevo ka SMTP **Login**
   - Password: Brevo ki **SMTP key**
   - **Save**.
5. Supabase → **Authentication → Rate Limits** mein "emails per hour" thoda badha dijiye (jaise 30).
6. **"पासवर्ड भूल गए?" chalu karna:**
   - Supabase → **Authentication → Emails → Templates → Reset password**. Email usi bhasha mein jaata hai jo app mein chuni hai (app `?lang=en` ya `?lang=hi` bhejti hai).
     Subject:

     ```
     {{ if eq .RedirectTo "https://maheshsharma4381.github.io/chess/?lang=en" }}Your Chess Coach code{{ else }}Chess Coach का कोड{{ end }}
     ```

     Body mein purana sab hata kar ye daaliye, phir **Save**:

     ```html
     {{ if eq .RedirectTo "https://maheshsharma4381.github.io/chess/?lang=en" }}
     <h2>Chess Coach</h2>
     <p>Your code to make a new password:</p>
     <p><strong style="font-size:28px;letter-spacing:4px">{{ .Token }}</strong></p>
     <p>Enter this code in the app. Do not share it with anyone. If you did not ask for it, ignore this email.</p>
     {{ else }}
     <h2>Chess Coach</h2>
     <p>नया पासवर्ड बनाने का कोड:</p>
     <p><strong style="font-size:28px;letter-spacing:4px">{{ .Token }}</strong></p>
     <p>यह कोड ऐप में डालिए। कोड किसी को न बताएँ। आपने नहीं माँगा, तो इस ईमेल को छोड़ दीजिए।</p>
     {{ end }}
     ```
   - GitHub → repo → **Settings → Secrets and variables → Actions → Variables** mein `PASSWORD_RESET` = `1` jodiye. Agli build se button email par code bhejega. (Android app ke liye `.env.local` mein `VITE_PASSWORD_RESET=1`.)
   - `EMAIL_LOGIN` mat jodiye, agar email-password wala login hi rakhna hai: wo use hata kar sirf code wala login dikhata hai.
7. Email code wala login abhi website par chhupa hai. Mail chalu hone ke baad GitHub → repo → **Settings → Secrets and variables → Actions → Variables** mein `EMAIL_LOGIN` = `1` jodiye; agli build se "ईमेल पर कोड भेजें" dikhne lagega. (Android app ke liye `.env.local` mein `VITE_EMAIL_LOGIN=1`.)

## 5. Website ko project se jodna (GitHub variables)

Ye do cheezein public hain (secret nahi), security rules unhe surakshit rakhte hain.

GitHub → repo `maheshsharma4381/chess` → **Settings → Secrets and variables → Actions → Variables** tab → **New repository variable**:

| Name | Value |
|---|---|
| `SUPABASE_URL` | `https://qmfcfxejneqoafiagqsm.supabase.co` |
| `SUPABASE_ANON_KEY` | Supabase → **Settings → API Keys → Legacy API Keys → anon (public) → Copy** |

Agli baar main par push hone par website in se build hogi aur "लॉगिन करें" dikhne lagega.

**Android app ke liye:** project folder mein `.env.local` naam ki file banaiye (ye git mein nahi jaati), usme do lines:

```
VITE_SUPABASE_URL=https://qmfcfxejneqoafiagqsm.supabase.co
VITE_SUPABASE_ANON_KEY=<wahi anon key>
```

phir `npm run android`.

---

## Jaanch (sab hone ke baad)

1. Website kholiye → मैं → लॉगिन करें → 18+ tick → "ईमेल पर कोड भेजें" → email mein aaya code daaliye.
2. Kuch khel kar doosre browser mein usi email se login kariye: progress wapas aani chahiye.
3. Ek class banaiye, invite link doosre browser mein kholkar judiye, homework dijiye.
4. Google se login bhi ek baar try kariye.

Koi step atke to screenshot bhej dijiye.

## 6. Dost ke saath live game (link se)

Ye button website par tab tak chhupa hai jab tak ye do kaam nahi hote. Kram yahi rakhiye.

1. **Server par naya hissa lagana.** Supabase → chess project → **SQL Editor → New query**.
   - `supabase/migrations/0005_friend_games.sql` ki poori file paste kariye → **Run**. "Success" aana chahiye. Ise sirf ek baar chalaiye.
   - Phir New query → `supabase/tests/friend.sql` ki poori file paste kariye → **Run**. Yahan laal rang mein **`FRIEND OK`** aana sahi hai: jaanch pass hui aur uska sab data wapas hat gaya. Kuch aur likha aaye to aage mat badhiye, wo line mujhe bhejiye.
2. **Website par button dikhana.** GitHub → repo → **Settings → Secrets and variables → Actions → Variables** mein `FRIEND_GAME` = `1` jodiye. Agli build se "दोस्त के साथ" mein link wala game dikhega. (Android app ke liye `.env.local` mein `VITE_FRIEND_GAME=1`.)

Band karna ho to `FRIEND_GAME` hata dijiye aur build dobara chalaiye.
