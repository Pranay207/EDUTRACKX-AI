import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://dbifnnqrrezrwgoigmii.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRiaWZubnFycmV6cndnb2lnbWlpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMzMDY5NjIsImV4cCI6MjA4ODg4Mjk2Mn0.sRt2lUtpAx5nXbFu5W2qzw6Ha6jo1rQGKoG2jPLvJ0g";

export const supabase = createClient(supabaseUrl, supabaseKey);
export const authProviderConfig = {
  googleEnabled: String(import.meta.env.VITE_ENABLE_GOOGLE_AUTH || "false").toLowerCase() === "true",
};


