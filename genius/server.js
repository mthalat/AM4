import express from "express";
  import { GoogleGenerativeAI } from "@google/generative-ai";
  import { fileURLToPath } from "url";
  import path from "path";

  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const app = express();
  const PORT = process.env.PORT || 3000;

  const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY || "");
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  app.use(express.json({ limit: "20mb" }));
  app.use(express.static(path.join(__dirname, "public")));

  app.get("/api/healthz", (_req, res) => res.json({ status: "ok" }));

  app.post("/api/fridge/scan", async (req, res) => {
    try {
      const { image } = req.body;
      if (!image) return res.status(400).json({ error: "Image required" });
      const match = image.match(/^data:(.+);base64,(.+)$/);
      const mimeType = match ? match[1] : "image/jpeg";
      const base64Data = match ? match[2] : image;
      const result = await model.generateContent([
        { inlineData: { data: base64Data, mimeType } },
        `افحص الصورة وأخرج قائمة المكونات الغذائية. أعد JSON فقط:
  {"ingredients":["مكون1","مكون2"]}
  باللغة العربية. إذا لم تجد طعاماً أعد قائمة فارغة.`
      ]);
      const content = result.response.text();
      const m = content.match(/\{[\s\S]*\}/);
      const parsed = m ? JSON.parse(m[0]) : { ingredients: [] };
      res.json({ ingredients: parsed.ingredients || [] });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "فشل تحليل الصورة" });
    }
  });

  app.post("/api/fridge/recipes", async (req, res) => {
    try {
      const { ingredients } = req.body;
      if (!ingredients?.length) return res.status(400).json({ error: "أرسل المكونات" });
      const result = await model.generateContent(
        `أنت طاهٍ محترف. المكونات: ${ingredients.join("، ")}
  اقترح 3 وصفات. أعد JSON فقط:
  {"recipes":[{"name":"","description":"","matchedIngredients":[],"missingIngredients":[],"steps":[],"calories":0,"cookTime":"","difficulty":"سهل","servings":2}]}`
      );
      const content = result.response.text();
      const m = content.match(/\{[\s\S]*\}/);
      const parsed = m ? JSON.parse(m[0]) : { recipes: [] };
      res.json({ recipes: parsed.recipes || [] });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "فشل اقتراح الوصفات" });
    }
  });

  app.get("/{*path}", (_req, res) => {
    res.sendFile(path.join(__dirname, "public/index.html"));
  });

  app.listen(PORT, () => console.log("Server running on port " + PORT));
  