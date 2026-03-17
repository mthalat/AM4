const express = require("express");
  const { GoogleGenerativeAI } = require("@google/generative-ai");
  const path = require("path");

  const app = express();
  const PORT = process.env.PORT || 3000;

  if (!process.env.GOOGLE_API_KEY) {
    console.error("ERROR: GOOGLE_API_KEY is not set");
    process.exit(1);
  }

  const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  app.use(express.json({ limit: "20mb" }));
  app.use(express.static(path.join(__dirname, "public")));

  app.get("/api/healthz", (req, res) => res.json({ status: "ok" }));

  app.post("/api/fridge/scan", async (req, res) => {
    try {
      const { image } = req.body;
      if (!image) return res.status(400).json({ error: "Image required" });
      const match = image.match(/^data:(.+);base64,(.+)$/);
      const mimeType = match ? match[1] : "image/jpeg";
      const base64Data = match ? match[2] : image;
      const result = await model.generateContent([
        { inlineData: { data: base64Data, mimeType } },
        'افحص الصورة وأخرج قائمة المكونات الغذائية. أعد JSON فقط:\n{"ingredients":["مكون1","مكون2"]}\nباللغة العربية.'
      ]);
      const content = result.response.text();
      const m = content.match(/\{[\s\S]*\}/);
      const parsed = m ? JSON.parse(m[0]) : { ingredients: [] };
      res.json({ ingredients: parsed.ingredients || [] });
    } catch (e) {
      console.error("Scan error:", e.message);
      res.status(500).json({ error: "فشل تحليل الصورة" });
    }
  });

  app.post("/api/fridge/recipes", async (req, res) => {
    try {
      const { ingredients } = req.body;
      if (!ingredients || !ingredients.length) return res.status(400).json({ error: "أرسل المكونات" });
      const result = await model.generateContent(
        'أنت طاهٍ محترف. المكونات: ' + ingredients.join('، ') +
        '\nاقترح 3 وصفات. أعد JSON فقط:\n{"recipes":[{"name":"","description":"","matchedIngredients":[],"missingIngredients":[],"steps":[],"calories":0,"cookTime":"","difficulty":"سهل","servings":2}]}'
      );
      const content = result.response.text();
      const m = content.match(/\{[\s\S]*\}/);
      const parsed = m ? JSON.parse(m[0]) : { recipes: [] };
      res.json({ recipes: parsed.recipes || [] });
    } catch (e) {
      console.error("Recipes error:", e.message);
      res.status(500).json({ error: "فشل اقتراح الوصفات" });
    }
  });

  app.use(function(req, res) {
    res.sendFile(path.join(__dirname, "public", "index.html"));
  });

  app.listen(PORT, "0.0.0.0", function() {
    console.log("Server running on port " + PORT);
  });
  