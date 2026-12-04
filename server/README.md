# Learnova LMS API

The API uses Express and MongoDB/Mongoose. Configure `MONGODB_URI` and `JWT_SECRET` (at least 32 characters) in `.env`, then run `npm install` and `npm run dev` from this directory. The health endpoint is `GET /api/health`.

## Learning API

Public course catalogue:

- `GET /api/courses?search=&category=`
- `GET /api/courses/categories`
- `GET /api/courses/:courseId`

Student workspace read routes require `Authorization: Bearer <token>` and are available to student, instructor, and administrator accounts. Enrollment, payment, lesson-progress, review submission, and private messaging routes remain student-only:

- `GET /api/student/dashboard`
- `GET /api/student/certificates`
- `GET /api/student/reviews`
- `POST /api/student/enrollments`
- `POST /api/student/enrollments/:enrollmentId/lessons/:lessonId/complete`
- `GET /api/student/payments/methods`
- `POST /api/student/payments/:provider/checkout` and `/verify` for configured providers

Private messaging is available only to the two conversation participants:

- A student can start one instructor-level conversation with instructors they have enrolled courses with; the server checks enrollment and never trusts a client-selected recipient without verification.
- `GET /api/student/messages/instructors` lists instructors linked to the student's enrollments.
- `GET|POST /api/student/messages/conversations` lists a student's inbox or starts a conversation with an eligible instructor.
- `GET|POST /api/student/messages/conversations/:conversationId/messages` reads or replies in the student's own conversation.
- `GET /api/instructor/messages/conversations` lists only conversations addressed to the signed-in instructor.
- `GET|POST /api/instructor/messages/conversations/:conversationId/messages` reads or replies only in that instructor's own conversations.
- Inbox updates are polled every 15 seconds; messaging is not a live WebSocket chat.

Instructor routes:

- `GET /api/instructor/dashboard`
- `GET|POST /api/instructor/categories`
- `GET /api/instructor/courses` and `POST /api/instructor/courses`
- `PATCH /api/instructor/courses/:courseId`
- `PATCH /api/instructor/courses/:courseId/publication`
- `GET /api/instructor/students`
- `GET /api/instructor/reviews`

Administrator-only instructor management:

- `GET /api/admin/instructors` lists non-administrator instructor accounts.
- `DELETE /api/admin/instructors/:instructorId` permanently deletes one instructor and, in the same MongoDB transaction, their owned courses, related student enrollments/progress, course reviews, course payments, conversations, messages, and account. Managed course covers, lesson videos, and profile photos are removed after the database transaction commits. Shared categories are retained.
- Courses without an `instructor` owner reference are not attributed by name and are not deleted.
- This operation requires a MongoDB replica set or cluster that supports transactions.

## Authentication and configuration

- `POST /api/auth/register`, `POST /api/auth/login`, and `GET /api/auth/me`
- `PATCH /api/auth/me` updates the signed-in user's profile.
- `POST /api/auth/me/roles` adds the instructor role to a signed-in account.
- Password reset uses `POST /api/auth/forgot-password` and `POST /api/auth/reset-password`. The email contains a one-time link that proves access to the registered email; the password changes only after the link's token is verified. Links expire after one hour.
- Account verification, sign-in, and password-reset emails use the Brevo transactional email API over HTTPS. Configure `BREVO_API_KEY`, `EMAIL_FROM` (a sender verified in Brevo), and optionally `EMAIL_FROM_NAME`. Render's free web services block outbound SMTP ports, so direct Gmail SMTP is not available there. Set `CLIENT_ORIGIN` to the frontend origin for CORS and email links.
- Configure payment provider credentials in `.env` before enabling paid checkout. Unconfigured providers are not available for real payments.

## Demo data and tests

Run `npm run seed:demo` to add sample courses after configuring MongoDB. Do not seed a production database. Run `npm test` for the backend test suite.

The repository also contains optional library and commerce modules; the primary client application is the Learnova course LMS.
