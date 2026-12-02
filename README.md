# Socratic Spectrum Backend

This backend serves the assessment questions and philosopher profiles, compares a person's answers with those profiles, and saves the submitted result. This guide explains the matching process in plain language and then gives the exact calculation.

## How philosopher affinity works

### Start with the idea

Imagine matching your answers against two thinkers. You agree with the first thinker on the only two statements we can compare. You also mostly agree with the second thinker across eight statements. The second comparison has more evidence behind it, so it can rank higher even though the first comparison has perfect agreement.

The result shows **affinity**, which determines the ranking, and **agreement**, which describes how closely you answered the statements we could compare. Match cards also show the number of answers used and how many areas they span. The three broad areas are worldview, ethics, and public life.

### Which answers count

Choose from 1 (strongly disagree) through 5 (strongly agree), or choose **Unsure / skip**. An unanswered question counts as skipped. A neutral answer expresses a midpoint, so it contributes no directional evidence. A thinker is scored only where their profile has a curated position on the question. When fewer than two answers can be compared with a thinker, that thinker receives no rank. If nobody has two usable comparisons, the website invites you to review your answers.

### From one answer to the overall result

A comparison earns 100 points for an exact match and loses 25 points for each step between the two answers. For example, if you choose 5 and the profile says 4, that answer earns 75 points. Opposite endpoints (1 and 5) earn 0.

| Steps apart | Points |
| --- | --- |
| 0 | 100 |
| 1 | 75 |
| 2 | 50 |
| 3 | 25 |
| 4 | 0 |

Let `n` be the number of usable comparisons and `total` be the sum of their points.

```text
agreement = total / n
affinity  = (total + 4 × 50) / (n + 4)
```

Think of the adjustment as starting at 50 with the weight of four comparisons. Real answers then pull affinity toward the observed agreement. With more usable answers, the observed agreement gets more weight. The midpoint and the weight of four are starting settings for the quiz. They have yet to be calibrated against real response data.

| Example | Agreement | Affinity |
| --- | ---: | ---: |
| Two exact matches | 100% | (200 + 200) / 6 = 66.7% |
| Eight comparisons totaling 725 points | 90.625% | (725 + 200) / 12 = 77.1% |
| Eight opposite-endpoint comparisons | 0% | (0 + 200) / 12 = 16.7% |

The scorer ranks by the unrounded affinity and rounds for display. Ties share a rank, including at the cutoff for the match cards. The cards require affinity above 50. A tie such as Marcus Aurelius and Epictetus reflects their currently identical scored positions. Topic coverage is displayed as context. Each compared question contributes equally to the calculation. Affinity is a reading and reflection aid based on interpretations of the thinkers' work. It represents no probability or scientific measurement.

### Where scoring happens

- `backend/affinity.js` computes affinity, raw agreement, rank, and the per-question evidence.
- `backend/assessment.js` holds the canonical question text, order, and topics. The API checks it before scoring positional profiles. The browser also sends the ordered statements it displayed, so the API can catch stale or reordered quizzes of the same length.
- The separately deployed frontend uses the API result. It carries the same scorer for the built-in assessment when the API is unavailable. With both repositories checked out side by side, the backend suite checks that the scorer and assessment match.

### Check extreme and mixed answers

Run `npm test` in `backend/`. The suite uses the actual curated seed transformation and exercises all-strongly-agree, all-strongly-disagree, alternating extremes in both directions, mixed answers, and each matchable thinker's own curated answers. It also checks ties, sparse evidence, neutral and skipped submissions, and the API's handling of reordered questions. The route tests use stubbed storage.

## Run locally

From the repository root, enter the `backend/` folder and run:

```sh
cd backend
npm install
```

Create a `.env` file in that `backend/` folder containing `MONGO_URI=your-mongodb-connection-string`, then run:

```sh
npm run seed
npm run dev
```

The API uses port 5000 by default.

The frontend lives in the separate `SocraticSpectrum-frontend` repository. It has local fallback questions and profiles for development, but uses the API when the API is available.

## API endpoints

- `GET /health` — reports whether the API is running and whether MongoDB is connected.
- `GET /questions` — returns ordered questions with their topic labels; the assessment uses questions 1–30.
- `GET /philosophers` — returns the thinker library and profile data needed by the website.
- `POST /submit` — accepts `{ "answers": [1, 2, ...] }`, with one value per current assessment question, each an integer from 1 to 5 or `null` for skipped. The website also sends `statements` in display order. The response is a ranked array and can be empty when no profile has enough evidence.

Set `PORT` to change the API port and `FRONTEND_ORIGIN` to restrict browser requests to a specific website origin.

## See the score calculations while developing

To inspect one submission's calculations in the **backend terminal**, add this to `backend/.env`:

```env
SCORE_DEBUG=true
```

Restart the backend, submit the assessment from the website, and watch the terminal running `npm run dev`. For each attempt, the log shows the submitted answers and each ranked thinker's affinity, raw agreement, coverage, topic averages, and answer comparisons.

These logs include users' answers, which can reveal personal beliefs. Keep this switch off when collecting real responses. Debug logs are also disabled whenever `NODE_ENV=production`, even if `SCORE_DEBUG=true` is present.
