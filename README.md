<p align="center"><img src="docs/banner.png" alt="Eat Well. Save it. Find it. Cook it. An Android app that turns recipe links and videos into recipes you can cook from."></p>

<p align="center">
  <img src="docs/badge-android.svg" alt="Android 8 or later">
  <img src="docs/badge-version.svg" alt="Version 1.3">
  <a href="LICENSE"><img src="docs/badge-licence.svg" alt="MIT licence"></a>
  <img src="docs/badge-privacy.svg" alt="No ads or tracking">
</p>

<p align="center"><b><a href="../../releases/latest">Download the app</a></b> &nbsp;·&nbsp; <a href="#install-it-on-your-phone">Install guide</a> &nbsp;·&nbsp; <a href="#if-something-goes-wrong">Help</a></p>

I save a lot of recipes on social media and almost never go back to them. Then every day I ask myself the same question: what am I going to cook?

Eat Well is my answer. Share a link with it and you get a short recipe: photo, ingredients, then steps. Tell it what you have at home and it shows which of your recipes you can make.

## Contents

- [What it does](#what-it-does)
- [Install it on your phone](#install-it-on-your-phone)
- [Save your first recipe](#save-your-first-recipe)
- [Turn on the video reader](#turn-on-the-video-reader) (optional)
- [Everyday use](#everyday-use)
- [If something goes wrong](#if-something-goes-wrong)
- [Questions](#questions)
- [Privacy and security](#privacy-and-security)
- [For developers](#for-developers)
- [Credits and licence](#credits-and-licence)

## What it does

| Feature | What you get |
|---|---|
| **Reads recipe websites** | Paste a link and get the photo, the ingredients and short steps. |
| **Reads recipe videos** | Google Gemini watches TikTok, Instagram and YouTube videos and writes the recipe down. Optional, and you need your own Google key. |
| **Uses your measures** | Metric, US or UK. Cups, ounces and °F are converted for you. |
| **Adjusts the portions** | Choose how many people you cook for and the amounts change. |
| **Shows what you can cook** | Add the ingredients you have and see which recipes match and what is missing. |
| **Keeps it organised** | Make, name and reorder your own categories. |

<p align="center">
  <img src="docs/home.png" width="250" alt="Recipe list with categories">
  <img src="docs/kitchen.png" width="250" alt="Recipes that match the ingredients at home">
  <img src="docs/recipe.png" width="250" alt="A recipe scaled to two servings">
</p>

## Install it on your phone

You need an Android phone with Android 8 or later. There is no iPhone version.

1. On your phone, open the [latest release](../../releases/latest).
2. Under **Assets**, tap **EatWell.apk** to download it.
3. Open the downloaded file. If Android asks, allow your browser to install apps.
4. Tap **Install**, then **Open**.

**On a Samsung phone**, Auto Blocker may stop the install. Go to **Settings > Security and privacy > Auto Blocker**, turn it off, install the app, then **turn it back on**.

**To update later**, download the new version and install it over the old one. Do not delete the app first, because that deletes your recipes.

> Google is introducing checks for apps from outside the Play Store, starting in 2027. If this app is not registered when they reach your country, installing it may take extra steps.

<details>
<summary>How to check that your copy is the real one</summary>

Only download the app from this repository. The certificate that signs it has this SHA-256 fingerprint:

```
1cb45d77cabb353477b72d562b91125b3e489f1a57a769cbd7712100782093b5
```

With the Android build tools installed, run `apksigner verify --print-certs EatWell.apk` and compare.

</details>

## Save your first recipe

<p align="center"><img src="docs/add.png" width="250" alt="The Add a recipe screen"></p>

**The quick way**

1. Find a recipe in Chrome, Instagram, TikTok or YouTube.
2. Tap **Share** and choose **Eat Well**.
3. Check the recipe, pick a category and tap **Save recipe**.

**With a copied link**

1. Copy the link to the recipe.
2. In Eat Well, tap **+**, then **Paste**.
3. Pick a category and tap **Save recipe**.

You can also paste the text of a recipe, or type one in yourself.

Without the video reader, the app reads the caption under a video. If the full recipe is not there, it tells you. You can then save the photo and link and come back to it later.

## Turn on the video reader

<p align="center"><img src="docs/video-reader.png" width="250" alt="The Video reader screen in Settings"></p>

Many recipe videos do not have the recipe in the caption. With the video reader, Google Gemini watches the video, listens to it and reads the text on screen.

You use your own Google key and pay Google directly. I estimate about 1 US cent for a one-minute video.

1. In Eat Well, open **Settings > Video reader** and tap **Open AI Studio**.
2. Sign in with your Google account and accept the terms.
3. Click **Set up billing**, choose your country and add a payment method. If Google asks you to prepay, the minimum is 5 US dollars.
4. Set a limit so there are no surprises: open **Spend**, then **Monthly spend cap > Edit spend cap**.
5. Go to **API keys**, click **Create API key** and copy the key.
6. Back in Eat Well, tap **Paste**, then **Check and save**.

**Good to know**

- Prepaid credit expires after 12 months and Google does not normally refund it.
- In the EEA, the UK and Switzerland, Google requires the paid version for apps like this one.
- Google's terms require you to be 18 or older, and describe the service as meant for professional rather than consumer use.
- Treat the key like a password. Do not share it or show it in a screenshot.

**Without a key**, tap **Copy the question and open Gemini** on the same screen. Add the video in the free Gemini app, copy the answer and paste it into Eat Well.

## Everyday use

| I want to | Do this |
|---|---|
| Cook for more or fewer people | Open a recipe and tap **+** or **−** under **Portions** |
| Find something to cook | Tap **My kitchen** and add what you have at home |
| Switch to grams or cups | **Settings > Measuring system** |
| Add or rename a category | Tap **Edit** next to **Food category** |
| Correct a recipe | Open it, tap **⋯**, then **Edit recipe** |
| Read a saved video again | Open the recipe, tap **⋯**, then **Read it again from the video** |
| Send a recipe to someone | Open it, tap **⋯**, then **Share as text** |
| Keep my recipes safe | **Settings > Save a copy**, now and then |
| Move to a new phone | **Save a copy** on the old phone, **Restore** on the new one |

## If something goes wrong

| What you see | What to do |
|---|---|
| Android will not install the app | See the Samsung note [above](#install-it-on-your-phone), or allow installs for the browser you used |
| "Not quite there" on a website | Tap **Open the page here and get it**. Some sites need a tap or a sign-in first |
| The video could not be opened | Open the page inside the app, play the video for a few seconds, then tap **Get recipe**. Or save the video to your phone and share it to Eat Well |
| Google does not accept your key | Copy the whole key again and check that billing is set up |
| Google's limit is reached | Wait a minute and try again |
| Your Google credit is used up | Top it up in Google AI Studio |
| A step or amount looks wrong | Check the video, then correct the recipe with **⋯ > Edit recipe** |

Instagram and TikTok change often and sometimes refuse access, so not every video works.

Still stuck? [Open an issue](../../issues) and say which phone you have, what you tapped and what you saw. Add the link to the recipe if you can. **Never post your Google key.**

## Questions

**Is it free?** Yes. Only the video reader costs money, and you pay that to Google.

**Does it work without internet?** Your saved recipes do. Reading a new one needs a connection.

**Which languages does it read?** Recipes in English, French and Polish work best. The app itself is in English, and it can write recipes from videos in English, in French or in the language of the video.

**Can I trust the recipes it writes from videos?** Check them. AI can mishear an amount or miss an ingredient, so check allergens and cooking times before you cook.

**May I use recipes from other people?** Use the app for your own cooking and keep the link to the original. The recipe, photo and video belong to their creators, so do not republish them. The terms of Instagram, TikTok and YouTube also restrict automated access and downloads, and following them is your responsibility.

## Privacy and security

No account, no ads and no tracking. Your recipes and your key stay on your phone. The app goes online only to open the links you give it, and to Google when you turn on the video reader.

This is a hobby project and has not had an independent security audit. Read [PRIVACY.md](PRIVACY.md) for what goes where, and [SECURITY.md](SECURITY.md) for the known limits and how to report a problem privately.

## For developers

The screens are plain HTML, CSS and JavaScript inside a small Java app, with no third-party code libraries.

| Folder or file | What is in it |
|---|---|
| `www/` | The screens. `reader.js` reads recipes, `units.js` converts and scales, `video.js` talks to Gemini, `app.js` draws the screens |
| `java/` | The Android part: storage, downloads, sharing |
| `res/` | Icon and theme |
| `tests/` | Automatic tests |
| `docs/` | Pictures for this page |

**Build it** on Ubuntu with JDK 21:

```
sudo apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java android-framework-res
bash build.sh
```

The app is written to `out/EatWell.apk`. The first build creates your own signing key in `key/`. Never publish that folder. Your build has a different signature, so it cannot update a copy installed from this page.

**Test it:**

```
pip install playwright pillow
playwright install chromium
python3 tests/ui.py
```

`tests/pages.py` checks the reader against saved pages from real recipe sites. Version 1.3 reads 1,109 of 1,152 in full (96%).

Suggestions and pull requests are welcome. For a bigger change, please open an issue first.

## Credits and licence

- I built this by describing what I needed to an AI, [Claude](https://claude.ai), and testing the app on my own phone.
- Typeface: [Figtree](https://github.com/erikdkennedy/figtree), SIL Open Font License.
- Test pages: [recipe-scrapers](https://github.com/hhursev/recipe-scrapers).
- The look was inspired by a healthy-food app design concept. If it is yours, please open an issue so I can credit you.

Eat Well is free to use, change and share under the [MIT licence](LICENSE). It is not connected to Google, Instagram, TikTok or YouTube.
