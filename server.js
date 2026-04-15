const express = require('express');
const cors = require('cors');
const { chromium } = require('playwright');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname)); // serve screenshots

// ======================
// TEST API
// ======================
app.post('/test', async (req, res) => {
    const { url } = req.body;

    if (!url) {
        return res.json({ error: "URL is required" });
    }

    const browser = await chromium.launch({
        args: ['--no-sandbox', '--disable-setuid-sandbox'] // 🔥 required for Render
    });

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

        results.push({
            test: "Page Load",
            status: "Passed",
            title: title
        });

        // ======================
        // BROKEN LINKS
        // ======================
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

        results.push({
            test: "Broken Links",
            status: brokenLinks.length === 0 ? "Passed" : "Failed",
            brokenCount: brokenLinks.length,
            sample: brokenLinks.slice(0, 5)
        });

        // ======================
        // BROKEN IMAGES
        // ======================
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

        results.push({
            test: "Broken Images",
            status: brokenImages.length === 0 ? "Passed" : "Failed",
            brokenCount: brokenImages.length,
            sample: brokenImages.slice(0, 5)
        });

        await browser.close();

        res.json({
            results,
            screenshot: screenshotPath
        });

    } catch (err) {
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
// ROOT ROUTE (OPTIONAL)
// ======================
app.get('/', (req, res) => {
    res.send("🚀 Website Tester API is running");
});

// ======================
// SERVER START (IMPORTANT FOR RENDER)
// ======================
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});