import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // A gift with a broken name in it should fail here, not in front of her.
  const personal = loadEnv(mode, process.cwd()).VITE_PERSONAL;
  if (personal) {
    try {
      JSON.parse(personal);
    } catch (error) {
      throw new Error(`VITE_PERSONAL is not valid JSON: ${(error as Error).message}`);
    }
  }

  return {
    // Relative URLs, so the build runs from a domain root, a sub-path or a static host unchanged.
    base: './',
    plugins: [react()],
    build: {
      target: 'es2022',
      // The engine (three + gsap) is its own lazy chunk; the entry screen paints before it arrives.
      chunkSizeWarningLimit: 900,
    },
  };
});
