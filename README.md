# The Quality Lab

Kirtan Kayastha's portfolio uses one React Three Fiber canvas. `src/CameraRig.tsx` defines the camera path. `src/motion.ts` maps scroll positions to stops and `src/lab.ts` shares state through Zustand. `src/Overlay.tsx` contains the semantic HTML shown over the world and in Lite Mode.

## Local setup

Use Node 22.12+ and npm. Run `npm ci` and `npm run dev`, then open the local URL Vite prints. Run `npm run lint`, `npm run build` and `npm run preview` for a production check.

Edit `src/data.js` for portfolio text, links, project slugs and room descriptions. Both download buttons use `public/Kirtan Kayastha CV.pdf`. `prepare.mjs` copies that file to `public/resume.pdf` for existing links, compresses the WebXR generic hand with Draco, copies the license and local decoder, and stages MediaPipe WASM before development and production builds. The terrain, sky, water and gallery artwork are procedural shaders, so they require no downloaded texture maps. To refresh the Lite Mode hand after editing the pose, run `node poster.mjs`. Static page metadata lives in `index.html`. Set `og:image` to an absolute HTTPS URL once the deployment domain is known.

## Navigation

Scroll to travel, use Menu or the side indicator to jump, and select a skill to highlight its node. Scroll through the gallery, swipe, drag, or focus an artifact and use Left, Right and Enter. Escape closes the dialog. Share a room using `#skills` or a project using `#projects/expense-tracker`. The browser updates the title and description as you travel. Social crawlers that ignore fragments or JavaScript will use the site's default preview.

Reduced motion and unavailable WebGL automatically select the HTML layout. Lite Mode also persists across visits. The desktop renderer reduces resolution, particle count, bloom and fluid costs under sustained load. Small screens omit the fluid pass. Device tilt uses orientation events where the browser makes them available.

## Deploy

Import the repository into Vercel as a Vite project, use `npm run build` and publish `dist`. On Netlify, import the project with the same build command and publish directory. Install dev dependencies during the build. Deploy at the domain root so `/resume.pdf`, `/hand.glb` and `/wasm` resolve. No secrets or server functions are needed.

Camera tracking requires HTTPS or localhost and explicit permission. The browser fetches the model from Google Storage on activation and processes video locally. Check tracking on a camera-equipped desktop. Leaving the hero or switching to Lite Mode stops capture. The contact form opens an email draft in the visitor's mail app. Visitors send the email themselves.

## Browser checks

Run `npx playwright install chromium` once. Start `npm run preview -- --host localhost` on port 4173 after a build and run `node check.mjs` in another terminal. The test covers desktop and mobile layouts, camera stops, gallery navigation, touch input, direct links, denied camera access, the draft form and fallbacks. It captures screenshots in the project root. Software WebGL checks do not measure physical GPU performance.
