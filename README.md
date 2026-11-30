# Lebanon Trails

Lebanon Trails is a website that provides access to various hiking trips around Lebanon, providing comfort and maximizing hikers' enjoyment of the country's landscapes, from the northern mountains to the southern coast.

![Lebanon Trails home page](docs/home.jpg)

## Features
- Browse 19 trails across Lebanon, with photos from past hikes
- Trail pages with region, difficulty, distance and a full-screen photo gallery
- Join or leave upcoming group hikes, with live spots-left counts
- Organize a new group hike or edit an existing one
- Light and dark mode, on phone, tablet and desktop

**Live site:** https://lebanon-trails-team.surge.sh
**Repository:** https://github.com/Doha-gitt/lebanon-trails

## Team
- Doha Sanaknaki
- Sarah Ghanawi
- Tala Daouk

## Topic and data entities
Topic: Lebanon Trails & Group Hikes
Main entities: **Trails**, **Group Hikes**, **Users**.

- **Trail:** name, region, difficulty, distance, description, cover photo and a gallery of photos from past hikes.
- **Group hike:** the trail it takes place on, title, date, start time, meeting point, duration, guide, number of spots (total and taken), description and what to bring.
- **User:** an account used by the Login and Register forms.

## Built with
- React (functional components and hooks) with Vite
- Tailwind CSS v4, with the team colours defined in `src/index.css`
- React Router for navigation between pages
- Git and GitHub, with one branch per feature merged through pull requests

## Running it locally
1. Install Node.js (version 20.19 or newer).
2. `git clone https://github.com/Doha-gitt/lebanon-trails.git`
3. `cd lebanon-trails`
4. `npm install`
5. `npm run dev`, then open the link it shows (usually http://localhost:5173).

Opening `index.html` directly in the browser shows a blank page. The site must be started with `npm run dev`.

To try logging in, use the demo account **doha@example.com** with password **trails123**, or register a new account. Accounts and changes reset when the page is refreshed.

## Screenshots

**Trail list:** search with suggestions, and filters for region, length and difficulty.
![Trail List page](docs/trail-list.jpg)

**Trail page:** cover photo, trail details and upcoming group hikes.
![Trail Detail page](docs/trail-detail.jpg)

**Photos from past hikes:** clicking a photo opens a full-screen viewer.
![Photo viewer](docs/photo-viewer.jpg)

**Group hike page:** after joining, the spots-left count goes down and the meeting details are shown.
![Group Hike Detail page after joining](docs/group-hike-joined.jpg)

**Organize a hike:** the form checks every field before the hike is published.
![Organize a hike form with an error message](docs/organize-hike.jpg)

**Dark mode**
![Trail page in dark mode](docs/dark-mode.jpg)

**On a phone**

<img src="docs/phone.jpg" alt="Group hike page on a phone" width="300">

## API documentation

**Live API:** https://lebanon-trails-api.onrender.com
**Interactive docs (Swagger):** https://lebanon-trails-api.onrender.com/api-docs (every endpoint can be tried from the page). The same description as JSON is at `/api-docs.json`.

Locally the API runs on `http://localhost:4000`.

**General rules**
- Requests and responses are JSON. Send `Content-Type: application/json` with a body.
- Endpoints marked **JWT** need the token from login or register in a header: `Authorization: Bearer <token>`. Without a valid token they answer `401`.
- Every error has the same shape: `{ "error": "message" }`, with the matching status code (`400` invalid input, `401` not logged in, `403` not allowed, `404` not found, `409` conflict, `500` server error).
- Ids are sent as strings. Trail ids are readable slugs (`"barouk"`), user and hike ids are numbers as text (`"3"`).

### Summary

| Method | Endpoint | Auth | What it does |
|---|---|---|---|
| GET | `/api/health` | – | Check that the API is running |
| POST | `/api/auth/register` | – | Create an account, returns a token |
| POST | `/api/auth/login` | – | Log in, returns a token |
| GET | `/api/auth/me` | JWT | The logged-in user |
| PUT | `/api/users/me` | JWT | Update your own account |
| DELETE | `/api/users/me` | JWT | Delete your own account |
| GET | `/api/trails` | – | List trails, with search, filters and sorting |
| GET | `/api/trails/:id` | – | One trail |
| GET | `/api/group-hikes` | – | List group hikes, soonest first |
| GET | `/api/group-hikes/joined` | JWT | Ids of the hikes you joined |
| GET | `/api/group-hikes/:id` | – | One group hike |
| POST | `/api/group-hikes` | JWT | Organize a new hike (you become the organizer) |
| PUT | `/api/group-hikes/:id` | JWT, organizer only | Edit a hike |
| DELETE | `/api/group-hikes/:id` | JWT, organizer only | Delete a hike |
| POST | `/api/group-hikes/:id/join` | JWT | Join a hike |
| DELETE | `/api/group-hikes/:id/join` | JWT | Leave a hike |

### Auth

**`POST /api/auth/register`**
Request body:
```json
{ "name": "Sarah", "email": "sarah@example.com", "password": "secret123" }
```
Response `201`:
```json
{ "token": "eyJhbGciOiJIUzI1NiIs...", "user": { "id": "4", "name": "Sarah", "email": "sarah@example.com" } }
```
Errors: `400` missing field, invalid email or password under 6 characters; `409` email already registered.
The password is hashed with bcrypt before it is saved; the token is a JWT valid for 7 days.

**`POST /api/auth/login`**
Request body: `{ "email": "sarah@example.com", "password": "secret123" }`
Response `200`: same shape as register (`token` and `user`).
Errors: `400` missing email or password; `401` wrong email or password.

**`GET /api/auth/me`** (JWT)
Response `200`: `{ "id": "4", "name": "Sarah", "email": "sarah@example.com" }`
Errors: `401` no token, or the token is invalid or expired.

### Users

**`PUT /api/users/me`** (JWT)
Request body (send only the fields to change): `{ "name": "Sarah G.", "email": "sarah.g@example.com", "password": "newSecret123" }`
Response `200`: the updated user (`id`, `name`, `email`).
Errors: `400` invalid field; `401` not logged in; `409` email already registered.

**`DELETE /api/users/me`** (JWT)
Response `204` (no body). The user's organized hikes and hike memberships are deleted with the account.

### Trails

**`GET /api/trails`**
Optional query parameters, which can be combined:

| Parameter | Values | Meaning |
|---|---|---|
| `search` | text, up to 50 characters | A word in the trail name or region starts with this text, not case sensitive. `s` finds Sirjbeil and Jbaa South; `chouf` finds the Chouf trails |
| `region` | a region name | Only trails in this region, not case sensitive |
| `difficulty` | `Easy`, `Moderate`, `Hard` | Only trails of this difficulty, not case sensitive |
| `length` | `short`, `medium`, `long` | Under 5 km, 5 to 8 km, over 8 km |
| `sort` | `name` (default), `shortest`, `longest` | Order of the results |

Example: `GET /api/trails?region=Keserwan&difficulty=Moderate&sort=longest`

Response `200`: a list of trails (an empty list `[]` when nothing matches):
```json
[
  {
    "id": "barouk",
    "name": "Barouk",
    "region": "Chouf",
    "difficulty": "Moderate",
    "distanceKm": 9,
    "description": "Cedar forest that turns from golden meadows in summer to deep snow in winter.",
    "cover": { "src": "/images/trails/barouk/cover.jpg", "alt": "Frozen lake below snowy hills and dramatic clouds" },
    "photos": [{ "src": "/images/trails/barouk/1.jpg", "alt": "Golden grass meadow below a cedar-covered hill" }]
  }
]
```
Errors: `400` when a parameter has a value that is not allowed (for example `sort=price`), is given twice, or `search` is longer than 50 characters.

**`GET /api/trails/:id`**
Example: `GET /api/trails/barouk`
Response `200`: one trail, same shape as above. Errors: `404` no trail with this id.

### Group hikes

A group hike looks like this:
```json
{
  "id": "3",
  "organizerId": "1",
  "trailId": "barouk",
  "title": "Snowshoeing in the Barouk cedars",
  "date": "2026-12-05",
  "startTime": "08:00",
  "meetingPoint": "Barouk cedar reserve entrance",
  "durationHours": 5,
  "guide": "Rami",
  "spotsTotal": 20,
  "spotsTaken": 12,
  "description": "A slow snowshoe walk through the cedar forest to the frozen lake.",
  "whatToBring": ["Waterproof boots", "Warm layers, hat and gloves"]
}
```

**`GET /api/group-hikes`**: all hikes, soonest first. Optional `?trailId=barouk` for the hikes on one trail. Response `200`: a list of hikes.

**`GET /api/group-hikes/joined`** (JWT): ids of the hikes the user has joined, e.g. `["1", "4"]`.

**`GET /api/group-hikes/:id`**: one hike. Errors: `404` no hike with this id.

**`POST /api/group-hikes`** (JWT)
Request body: every field of the hike above except `id`, `organizerId` and `spotsTaken` (`whatToBring` is optional). The logged-in user becomes the organizer.
Response `201`: the new hike. Errors: `400` missing or invalid field; `401` not logged in.

**`PUT /api/group-hikes/:id`** (JWT, organizer only)
Request body: same as POST. Response `200`: the updated hike.
Errors: `400` invalid field; `401` not logged in; `403` you are not the organizer; `404` no hike with this id.

**`DELETE /api/group-hikes/:id`** (JWT, organizer only)
Response `204` (no body). Errors: `401`, `403` not the organizer, `404`.

**`POST /api/group-hikes/:id/join`** (JWT)
Takes one spot. Response `201`: the hike with the new `spotsTaken`.
Errors: `401`; `404`; `409` already joined, or the hike is full.

**`DELETE /api/group-hikes/:id/join`** (JWT)
Frees your spot. Response `200`: the hike with the new `spotsTaken`.
Errors: `401`; `404`; `409` you had not joined this hike.

## Pages and contributions
- **Doha:** Trail Detail and Group Hike Detail.
  - Trail Detail shows each trail's cover photo, region, difficulty and distance, its upcoming group hikes, and a gallery of photos from past hikes with a full-screen photo viewer.
  - Group Hike Detail shows a hike's date, time, meeting point, guide and what to bring, with a Join button that updates the number of spots left across the site.
  - Also provided the trail photos (93 photos from 19 places), and set up the project skeleton, routes, colour theme, logo and the shared hike data used by several pages.
- **Sarah:** Home and Trail List.
  - Home has a photo slider of featured trails, a difficulty picker that shows matching trails, a grid of regions, the next upcoming group hikes, and hiking tips that can be shown or hidden.
  - Trail List: shows all trails as photo cards with their difficulty and length. A search box suggests matching trails and regions while you type, and visitors can filter by region, difficulty and length, sort by name or distance, and clear all filters at once. A message appears when no trail matches.
- **Tala:** Login, Register, and the Organize/Edit Hike form.
  - Login Page is an interactive user authentication view built with client-side state handling and input validation. It validates email formats and non-empty inputs, then checks the email and password against the mock user accounts before logging the user in and redirecting to the trail list. The navbar then shows the user's name and a Log out button.
  - Register Page is a new user onboarding interface that collects user credentials with real-time field validation. It verifies that all fields are populated, validates proper email formatting, ensures passwords meet a minimum character length, checks for matching password confirmations, rejects an email that is already registered, and appends the new account to local mock state before redirecting to login.
  - Organize Hike Form is a dynamic form component that handles publishing new community hikes and editing existing ones. It features comprehensive client-side validation including numerical bounds on duration and number of spots and calendar restrictions preventing past date selection, and updates the shared mock hikes array so the hike instantly appears on its own page, its trail's page and the home page.

## How mock data is used
There is no backend or database. All data lives in the browser:

- **Trails and group hikes** are JavaScript arrays in `src/data/mockData.js`. Trail photos are stored in `public/images/trails/`.
- **Group hikes are kept in React state** through a shared context (`useHikes()` in `src/context/HikesContext.js`), so every page reads the same up-to-date list.
- **Joining or leaving a hike** changes its number of spots taken in that state. The new count appears straight away on the hike page, the trail page and the home page.
- **The Organize/Edit form** adds a new hike or saves changes to an existing one in the same state (`addHike` and `updateHike`), so the hike then appears on the other pages.
- **Login and Register** check and add accounts in a mock list of users (`users` in `src/data/mockData.js`, kept in React state through `useAuth()` in `src/context/AuthContext.js`). The navbar then shows who is logged in.
- **Light or dark mode** is the only setting kept after a refresh (saved in the browser's local storage).

Everything else resets when the page is refreshed. The site only *appears* to save changes, as the project brief requires.

## Use of AI tools
- Our team used AI tools, including Claude (an AI assistant), to help write and improve the code, and for the colour theme and the page styling. We chose the content, photos, design and features, and reviewed and tested the results.

