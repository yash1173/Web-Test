const express = require('express');
const cors = require('cors');
const { chromium } = require('playwright');

const app = express();

app.use(cors());          // 🔥 IMPORTANT
app.use(express.json());
app.use(express.static(__dirname));
// ======================
// TEST API
// ======================
app.post('/test', async (req, res) => {
    const { url } = req.body;

    if (!url) {
        return res.json({ error: "URL is required" });
    }

    const browser = await chromium.launch();
    const page = await browser.newPage();

    let results = [];

    try {
        // ======================
        // PAGE LOAD
        // ======================
        await page.goto(url, { timeout: 15000 });

        const title = await page.title();

        const screenshotPath = `screenshot-${Date.now()}.png`;
        await page.screenshot({ path: screenshotPath });

        console.log("Page loaded");

        results.push({
            test: "Page Load",
            status: "Passed",
            title: title
        });

        // ======================
        // BROKEN LINKS
        // ======================
        console.log("Checking broken links...");

        let brokenLinks = [];

        const links = await page.$$eval('a', a => a.map(x => x.href));
        const uniqueLinks = [...new Set(links)];

        for (let link of uniqueLinks) {
            if (!link || !link.startsWith('http')) continue;

            const newPage = await browser.newPage();

            try {
                const response = await newPage.goto(link, { timeout: 5000 });

                if (!response || response.status() >= 400) {
                    brokenLinks.push(link);
                }

            } catch {
                brokenLinks.push(link);
            }

            await newPage.close();
        }

        console.log("Broken links found:", brokenLinks.length);

        results.push({
            test: "Broken Links",
            status: brokenLinks.length === 0 ? "Passed" : "Failed",
            brokenCount: brokenLinks.length,
            sample: brokenLinks.slice(0, 5)
        });

        // ======================
        // BROKEN IMAGES
        // ======================
        console.log("Checking broken images...");

        let brokenImages = [];

        const images = await page.$$eval('img', i => i.map(x => x.src));
        const uniqueImages = [...new Set(images)];

        for (let imgUrl of uniqueImages) {
            if (!imgUrl || imgUrl.startsWith('data:')) continue;

            const imgPage = await browser.newPage();

            try {
                const response = await imgPage.goto(imgUrl, { timeout: 5000 });

                if (!response || response.status() >= 400) {
                    brokenImages.push(imgUrl);
                }

            } catch {
                brokenImages.push(imgUrl);
            }

            await imgPage.close();
        }

        console.log("Broken images found:", brokenImages.length);

        results.push({
            test: "Broken Images",
            status: brokenImages.length === 0 ? "Passed" : "Failed",
            brokenCount: brokenImages.length,
            sample: brokenImages.slice(0, 5)
        });

        // ======================
        // RESPONSE
        // ======================
        await browser.close();

        res.json({
            results,
            screenshot: screenshotPath
        });

    } catch (err) {
        console.log("ERROR:", err.message);

        await browser.close();

        res.json({
            results: [
                {
                    test: "Page Load",
                    status: "Failed",
                    error: err.message
                }
            ]
        });
    }
});

// ======================
// START SERVER
// ======================
app.listen(3000, () => {
    console.log("Server running on http://localhost:3000");
});