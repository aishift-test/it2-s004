# TradeDesk — the demo video

**The file:** `tradedesk-tour.mp4` · 6 minutes 30 seconds · 1280 × 800 · 11 MB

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

## 1. What this is   (0:01 – 0:08)

- `0:01` TradeDesk. A free web app for a small trader in India.

*The title card is on screen.*

## 2. The problem   (0:08 – 0:34)

- `0:09` A trader sells cloth to a shop.
- `0:13` The shop needs a bill with tax on it, because the shop claims that tax back.
- `0:20` Written by hand, that bill is slow, and one wrong number spoils the tax return.
- `0:28` This is what a month of trading looks like inside TradeDesk.

## 3. Your details, once   (0:34 – 0:59)

- `0:36` Everything starts with your own details, and you type them once.
- `0:41` Your state decides the tax split. Same state, CGST and SGST. Another state, IGST.
- `0:51` Everything is kept in this browser. There is no server to send it to.

## 4. Find buyers   (0:59 – 1:22)

- `1:01` TradeDesk will not invent a buyer. A made-up name wastes your day.
- `1:07` So it gives you seventeen real places to look, with a note on each one.
- `1:13` Already have a list? Paste it in, and the app matches your columns by name.

## 5. Your buyer list   (1:22 – 1:52)

- `1:24` Every buyer gets a stage, so you can see who is warm and who is cold.
- `1:30` You can search by name, city, or product.
- `1:36` Each buyer has a follow-up date, and notes with the date saved with them.
- `1:45` The app tells you who is due for a call, so nothing is forgotten.

## 6. Code and tax rate   (1:52 – 2:29)

- `1:54` Every product needs a code called HSN, and a tax rate.
- `2:00` Type what you are selling.
- `2:06` Sixteen thousand eight hundred and twenty-five codes are inside the app.
- `2:12` But it never guesses your tax rate. It shows you the slabs, and you confirm one.
- `2:21` Confirmed. The app writes down that you confirmed it.

## 7. What to charge   (2:29 – 3:15)

- `2:33` Now the hard part. What do you charge? Type what one unit costs you.
- `2:40` Add packing and transport, so the price is the real cost.
- `2:48` Say how much profit you want, and the app works out the price.
- `2:56` It always rounds up, so rounding can add to your profit, never take from it.
- `3:04` Save it with a name, and that price is there for every quotation after this.

## 8. Market prices   (3:15 – 3:30)

- `3:17` For market prices there is no free feed, so the app asks you what you saw.
- `3:23` It tells you how old each price is, so an old price cannot look current.

## 9. A quotation   (3:30 – 4:02)

- `3:32` A quotation picks a saved buyer and a saved price. Nothing is typed twice.
- `3:40` The tax split is worked out from your state and the buyer's state.
- `3:45` Every quotation has a number, a date, and a date it is valid until.
- `3:53` When the buyer says yes, one button turns it into a tax invoice.

## 10. The invoice   (4:02 – 4:40)

- `4:03` The invoice arrives filled in from the quotation. Nothing to retype.
- `4:09` Mark it Issued, and the number is fixed from then on. The app asks you to confirm.
- `4:19` Now record the money that actually arrived.
- `4:25` You never type the balance. The app works it out from the payments.
- `4:35` Part paid, and the balance is worked out for you.

## 11. An invoice that is late   (4:40 – 5:05)

- `4:43` Not every invoice gets paid on time.
- `4:47` Ask for the late ones, and the list shows only those.
- `4:54` Each one says how late it is, and how much is still to come in.
- `4:59` Put the filter back, and every invoice is there again.

## 12. The dashboard   (5:05 – 5:36)

- `5:08` The dashboard answers three questions every morning. What came in?
- `5:14` What is still owed, and how late it is.
- `5:19` And who to chase today. Late invoices first, the most overdue at the top.
- `5:28` Every line here is built from a date you already typed. There is no second list to keep.

## 13. A period, and Excel   (5:36 – 6:09)

- `5:39` One row of buttons changes the period everywhere.
- `5:44` This financial year runs from April to March, the way a GST return is filed.
- `5:51` What is still owed stays as it stands today, and the app says so.
- `5:58` Every table exports to Excel, and the file matches what is on screen.

## 14. That is TradeDesk   (6:09 – 6:30)

- `6:09` Free. No account. Works on a phone. Your records stay in your browser.
- `6:16` It makes the documents. It does not file your return, and it says so.
- `6:23` TradeDesk. Find buyers, price the work, get paid.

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
