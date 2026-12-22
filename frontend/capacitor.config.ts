import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "uz.oquvmarkaz.lms",
  appName: "O'quv Markaz",
  webDir: "dist",
  server: {
    // Render'ga deploy qilingandan keyin URL'ni shu yerga qo'yishingiz mumkin,
    // yoki ilova ichidagi offline/bundled dist orqali ishlaydi:
    url: process.env.CAP_SERVER_URL || undefined,
    cleartext: true,
    androidScheme: "https",
  },
};

export default config;
