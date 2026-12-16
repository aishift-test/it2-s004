# TradeDesk — the demo video

**The file:** `tradedesk-tour.mp4` · 6 minutes 43 seconds · 1280 × 800 · 12 MB

It shows the whole app working, in order. A voice explains each step, and the
same words are written at the bottom of the screen. The mouse moves and the app
is really being used — nothing is a picture of a screen.

## About the voice

The voice is a **computer voice**, made offline. It is clear and it never
stumbles, but it is not a person.

If you want a human voice on it, it is easy: play the video with the sound
turned down, and read the lines below out loud at the times shown. They are the
same lines the computer voice is saying, so the picture already waits for them.
Speak at your own pace — the caption changes when the next line starts, and you
will hear the gap coming.

## What is in the demo

The trader in the video is made up: *Sharma Textiles Pvt Ltd*, a cloth business
in Surat, with eight buyers, six invoices and one quotation turned into an
invoice. Everything is typed into a fresh, empty browser, so nothing in the
video is your own data.

---

## 1. What this is   (0:00 – 0:08)

- `0:00` TradeDesk. A free web app for a small trader in India.

*The title card is on screen.*

## 2. The problem   (0:09 – 0:33)

- `0:09` A trader sells cloth to a shop.
- `0:12` The shop needs a bill with tax on it, because the shop claims that tax back.
- `0:19` Written by hand, that bill is slow, and one wrong number spoils the tax return.
- `0:27` This is what a month of trading looks like inside TradeDesk.

## 3. Your details, once   (0:35 – 0:58)

- `0:35` Everything starts with your own details, and you type them once.
- `0:40` Your state decides the tax split. Same state, CGST and SGST. Another state, IGST.
- `0:50` Everything is kept in this browser. There is no server to send it to.

## 4. Find buyers   (0:59 – 1:20)

- `0:59` TradeDesk will not invent a buyer. A made-up name wastes your day.
- `1:06` So it gives you seventeen real places to look, with a note on each one.
- `1:11` Already have a list? Paste it in, and the app matches your columns by name.

## 5. Your buyer list   (1:21 – 2:00)

- `1:21` Every buyer gets a stage, so you can see who is warm and who is cold.
- `1:28` You can search by name, city, or product.
- `1:34` Each buyer has a follow-up date, and notes with the date saved with them.
- `1:43` The app tells you who is due for a call, so nothing is forgotten.
- `1:50` And a buyer that nothing has been written about for two weeks is marked, so silence is not mistaken for calm.

## 6. Code and tax rate   (2:02 – 2:37)

- `2:02` Every product needs a code called HSN, and a tax rate.
- `2:07` Type what you are selling.
- `2:13` Sixteen thousand eight hundred and twenty-five codes are inside the app.
- `2:19` But it never guesses your tax rate. It shows you the slabs, and you confirm one.
- `2:28` Confirmed. The app writes down that you confirmed it.

## 7. What to charge   (2:40 – 3:23)

- `2:40` Now the hard part. What do you charge? Type what one unit costs you.
- `2:47` Add packing and transport, so the price is the real cost.
- `2:56` Say how much profit you want, and the app works out the price.
- `3:03` It always rounds up, so rounding can add to your profit, never take from it.
- `3:11` Save it with a name, and that price is there for every quotation after this.

## 8. Market prices   (3:23 – 3:38)

- `3:23` For market prices there is no free feed, so the app asks you what you saw.
- `3:30` It tells you how old each price is, so an old price cannot look current.

## 9. A quotation   (3:39 – 4:09)

- `3:39` A quotation picks a saved buyer and a saved price. Nothing is typed twice.
- `3:46` The tax split is worked out from your state and the buyer’s state.
- `3:52` Every quotation has a number, a date, and a date it is valid until.
- `3:59` When the buyer says yes, one button turns it into a tax invoice.

## 10. The invoice   (4:09 – 4:46)

- `4:09` The invoice arrives filled in from the quotation. Nothing to retype.
- `4:15` Mark it Issued, and the number is fixed from then on. The app asks you to confirm.
- `4:24` Now record the money that actually arrived.
- `4:30` You never type the balance. The app works it out from the payments.
- `4:40` Part paid, and the balance is worked out for you.

## 11. An invoice that is late   (4:48 – 5:11)

- `4:48` Not every invoice gets paid on time.
- `4:52` Ask for the late ones, and the list shows only those.
- `4:58` Each one says how late it is, and how much is still to come in.
- `5:04` Put the filter back, and every invoice is there again.

## 12. The dashboard   (5:13 – 5:49)

- `5:13` The dashboard answers three questions every morning. What came in?
- `5:19` What is still owed, and how late it is.
- `5:24` And who to chase today. A buyer who has gone quiet comes first.
- `5:31` The follow-up date has passed and nothing has been written for two weeks. After them, the most overdue comes first.
- `5:41` Every line here is built from a date you already typed. There is no second list to keep.

## 13. A period, and Excel   (5:51 – 6:22)

- `5:51` One row of buttons changes the period everywhere.
- `5:56` This financial year runs from April to March, the way a GST return is filed.
- `6:03` What is still owed stays as it stands today, and the app says so.
- `6:10` Every table exports to Excel, and the file matches what is on screen.

## 14. That is TradeDesk   (6:21 – 6:43)

- `6:21` Free. No account. Works on a phone. Your records stay in your browser.
- `6:29` It makes the documents. It does not file your return, and it says so.
- `6:35` TradeDesk. Find buyers, price the work, get paid.

---

## How the video was made

A script drives the real app in a real browser: it clicks, types and scrolls, and
a caption bar is drawn over the page as it goes. The recording is the browser
window.

Before the recording, the script makes the voice: it speaks every line on its own
and measures how long it takes. The recording then holds each line on screen for
exactly that long, so the voice and the caption always start together. After the
recording, the spoken clips are laid onto a silent track at the moments the lines
appeared, and that track is joined to the picture.

The script is not part of the app — it is a build tool, and it is kept out of
this folder so the app stays plain HTML, CSS and JavaScript.

Two things the video does **not** do: it never touches your own records (it uses
a fresh, empty browser and made-up data), and it does not pretend the app is
e-invoicing. The app says so on the screen too.
