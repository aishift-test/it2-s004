# Notes

- What: the Day 1 landing page for "Breakthrough Author Live" (a 4-week book challenge for coaches), built to match the real page at go.coachfoundation.com and the words in `brief/`.
- Where: `landing-page/index.html` — one file, HTML + CSS + a little JavaScript. The founder photo is `landing-page/bhaskar-jha.jpg`. The words and the sample picture are in `brief/`.
- Done: all 11 sections, header and footer. Measured the real page in a browser and copied its numbers: colours (#1b2a4a navy, #faf7f2 cream, #c9a84c gold), fonts (Source Sans 3, Playfair Display, Cormorant Garamond), 10px side gap, 61px top bar, 253x53 buttons, 370x210 video. Rounded white cards with soft shadows, gold-bordered photo, stat cards with italic numbers, bonus icon tiles with divider lines, week and "for you" cards. Every button now scrolls to the price box (it had no target before). Checked at 320, 375, 390, 430, 768, 1024, 1440, 1920 px: no sideways scrolling, nothing off screen, no errors, menu and FAQ both work.
- Next: 1) The video box is empty on purpose (plain black) — add the video when you have it. 2) Set the real checkout link: at the bottom of `landing-page/index.html`, change `var CHECKOUT_URL = ""`.
- Live page: https://aishift-test.github.io/it2-s004/landing-page/
