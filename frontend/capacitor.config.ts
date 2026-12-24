import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "uz.educore.lms",
  appName: "EduCore",
  webDir: "dist",
  server: {
    url: process.env.CAP_SERVER_URL || undefined,
    cleartext: true,
    androidScheme: "https",
  },
  android: {
    adjustMarginsForEdgeToEdge: "auto",
  },
};

export default config;
