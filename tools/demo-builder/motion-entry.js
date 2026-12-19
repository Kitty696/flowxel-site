// Small Motion (https://motion.dev, MIT licence) build for the demo sites: animate, inView, stagger.
// Rebuild: npm i motion esbuild && npx esbuild motion-entry.js --bundle --minify --format=iife --global-name=Motion --outfile=motion.js
export { animate } from 'motion/mini';
export { inView, stagger } from 'motion';
