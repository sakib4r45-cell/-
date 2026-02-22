import express from "express";
import { createServer as createViteServer } from "vite";
import { createClient } from "@supabase/supabase-js";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Supabase Client Initialization
const supabaseUrl = process.env.VITE_SUPABASE_URL || "https://rcitkopgajwmllgdsdpp.supabase.co";
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || "";
const supabase = createClient(supabaseUrl, supabaseKey);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/mosques", async (req, res) => {
    const { data, error } = await supabase
      .from("mosques")
      .select("*")
      .order("created_at", { ascending: false });
    
    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
  });

  app.post("/api/mosques", async (req, res) => {
    const { id, name, address, contributor, menu, mapsUrl } = req.body;
    const { error } = await supabase
      .from("mosques")
      .insert([{ id, name, address, contributor, menu, mapsUrl }]);
    
    if (error) return res.status(500).json({ error: error.message });
    res.status(201).json({ success: true });
  });

  app.post("/api/mosques/:id/verify", async (req, res) => {
    const { id } = req.params;
    const { type } = req.body;
    
    // Get current counts
    const { data: mosque, error: fetchError } = await supabase
      .from("mosques")
      .select("verifiedCount, incorrectCount")
      .eq("id", id)
      .single();
    
    if (fetchError) return res.status(500).json({ error: fetchError.message });

    const update = type === 'correct' 
      ? { verifiedCount: (mosque.verifiedCount || 0) + 1 }
      : { incorrectCount: (mosque.incorrectCount || 0) + 1 };

    const { error: updateError } = await supabase
      .from("mosques")
      .update(update)
      .eq("id", id);
    
    if (updateError) return res.status(500).json({ error: updateError.message });
    res.json({ success: true });
  });

  app.get("/api/feedbacks", async (req, res) => {
    const { data, error } = await supabase
      .from("feedbacks")
      .select("*")
      .order("created_at", { ascending: false });
    
    if (error) return res.status(500).json({ error: error.message });
    res.json(data);
  });

  app.post("/api/feedbacks", async (req, res) => {
    const { id, userName, comment, timestamp } = req.body;
    const { error } = await supabase
      .from("feedbacks")
      .insert([{ id, userName, comment, timestamp }]);
    
    if (error) return res.status(500).json({ error: error.message });
    res.status(201).json({ success: true });
  });

  // Cleanup Logic: Every day at 8:00 PM (20:00)
  setInterval(async () => {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const cleanupTime = new Date();
    cleanupTime.setHours(20, 0, 0, 0);

    if (now >= cleanupTime) {
      // Check if cleaned up today using a simple table or metadata if possible
      // For simplicity with Supabase, we can use a 'system_state' table if it exists
      const { data: lastCleanup, error: fetchError } = await supabase
        .from("system_state")
        .select("value")
        .eq("key", "last_cleanup")
        .maybeSingle();
      
      if (!fetchError && (!lastCleanup || lastCleanup.value !== today)) {
        console.log("Running 8 PM cleanup on Supabase...");
        
        // Delete all mosque entries
        const { error: deleteError } = await supabase
          .from("mosques")
          .delete()
          .neq("id", "0"); // Delete all
        
        if (!deleteError) {
          await supabase
            .from("system_state")
            .upsert({ key: "last_cleanup", value: today });
        }
      }
    }
  }, 60000);

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist/index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
