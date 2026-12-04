# Learnova Learning Management System

Learnova is a course-based learning platform for students and instructors.

## Features

- Browse and search published courses by title, skill, instructor, or category.
- Create an account, sign in, and manage a learner profile.
- Enroll in courses, watch lessons, and track completion.
- Purchase paid courses using the configured payment providers.
- View course certificates after completion.
- Create, edit, publish, and manage courses as an instructor.
- Instructors can switch between instructor and student workspaces; student accounts remain limited to the student workspace.
- Review course analytics, student progress, and course feedback.
- Students can privately message instructors they have enrolled courses with; each student-instructor pair has one inbox conversation, visible only to those two participants.
- Manage instructor accounts as an administrator, including permanent deletion of instructor-owned LMS data.

## Run locally

Requirements: Node.js and a MongoDB database.

1. Configure `server/.env` using `server/.env.example`. Set `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters, and `ADMIN_EMAIL` to the trusted administrator account. Configure payment and email providers if those features are needed.
2. From the project root, run `npm install --prefix server` and `npm install --prefix client`.
3. Start the API with `npm run server` and the frontend with `npm run dev` in separate terminals.
4. Open the Vite URL (normally `http://localhost:5173`). Set `VITE_API_URL` in `client/.env` only if the API is not at `http://localhost:5000/api`.
5. Register an account. The email in `ADMIN_EMAIL` receives administrator access; instructors can create and manage courses after adding the instructor role. Instructors can also open the read-only student workspace.

Optional demo courses can be added by running `npm run seed:demo` from `server` after configuring MongoDB. Do not seed a production database.

## Deploy to Render

The root `render.yaml` defines a Render Blueprint for the API and static web client. Push the project to a GitHub repository, then create a Blueprint in Render from that repository.

- Enter the existing MongoDB Atlas connection string for `MONGODB_URI`. Create a database user with only the permissions the app needs, and allow connections from the Render service.
- Render generates `JWT_SECRET`. Do not replace it with a short or publicly shared value.
- The default service URLs in `render.yaml` assume the names `learnova-api` and `learnova-web`. If Render assigns different URLs, update `CLIENT_ORIGIN` on the API and `VITE_API_URL` on the static site, then redeploy.
- Add `BREVO_API_KEY` and `EMAIL_FROM` to the API service to enable email verification, sign-in links, and password resets. Create a Brevo API key and verify the sender address in Brevo first.
- The API sends password-reset links to the email address on the registered account. Email settings in `server/.env` are local only; enter them under the Render API service's Environment settings (or provide them when syncing the Blueprint). Render's free web services block outbound SMTP ports, so the app uses Brevo's HTTPS API.
- Add `GEMINI_API_KEY` to enable AI features. Add the required payment-provider secrets only when configuring real checkout.
- `PAYMENT_SANDBOX_SIMULATOR` is set to `false` so production does not advertise simulated payments.

After deployment, set the API's HTTPS URL in `client/.env.mobile` as `VITE_API_URL`, then run `npm run mobile:android`. Email and payment redirects return to the deployed web client; linking those redirects directly into the installed mobile app requires additional Android App Links/iOS Universal Links configuration.

## Checks

- Frontend production build: `npm run build`
- Backend tests: `npm --prefix server test`

See [server/README.md](./server/README.md) for API and backend configuration details.
"# lenorva" 
