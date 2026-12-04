# Socratic Spectrum Backend

This backend serves the assessment questions and philosopher profiles, compares a person's answers with those profiles, and saves the submitted result. This guide explains the matching process in plain language and then gives the exact calculation.

## The idea in one minute

Imagine each answer is a point on a ruler:

1. **Strongly disagree**
2. **Disagree**
3. **Neither agree nor disagree**
4. **Agree**
5. **Strongly agree**

Each thinker has a profile with an estimated answer from 1 to 5 for each question. But a thinker is compared only on questions that have a reasonable connection to their ideas. A missing or uncertain position is left out; it is not treated as a neutral opinion.

The backend calculates one mean across all supported answers for each thinker. Every supported question counts once. The result is a **similarity score for exploration**, not the chance that a philosopher would agree with you and not a scientific or definitive label.

## What happens when someone submits

1. The website sends the answers to `POST /submit` as an array of integers from 1 to 5.
2. The backend loads the ordered assessment questions and thinker profiles from MongoDB.
3. It checks that the submitted answer count matches the number of questions (currently 30).
4. It skips profiles that are not intended to be scored or have an incompatible profile.
5. It compares answers with each profile only on that profile's supported questions.
6. It averages the differences across all supported questions for that thinker. It does not drop a profile because its supported questions span fewer topics.
7. It sorts the profiles from highest similarity to lowest, saves the answers and ranked scores, and returns the ranked list to the website.

If the answer list is malformed, the backend returns an error rather than trying to guess what the answers mean.

## How one answer is compared

The profile's weight is the answer the profile is estimated to lean toward. The simplest example is a user who answers **5** and a profile with weight **4**:

```text
answer difference = |5 - 4| = 1
similarity         = 1 - (1 / 4) = 0.75
answer score       = 0.75 × 100 = 75%
```

The absolute difference is divided by 4 because the largest possible gap on a 1–5 scale is four steps.

| Difference between answers | Similarity for that question |
| ---: | ---: |
| 0 steps | 100% |
| 1 step | 75% |
| 2 steps | 50% |
| 3 steps | 25% |
| 4 steps | 0% |

In code, that is:

```js
1 - Math.abs(userAnswer - profileWeight) / 4
```

Each supported answer contributes equally. There is no extra multiplier for a particular answer such as gender equality. An answer at the opposite end of the scale from a thinker’s mapped position already receives 0% similarity for that item. We avoid an extra penalty multiplier so one disputed answer cannot overwhelm all the other evidence in a profile.

For precision, the final calculation is:

```text
N                  = number of supported questions for this thinker
total difference   = sum(|user answer - profile weight|) for those questions
final percent      = round(100 × (1 - total difference / (4 × N)))
```

## Which answers count for a thinker?

The `supportedQuestions` list stored in MongoDB contains **1-based question numbers** that have a mapped profile position. For example, `22` means assessment question 22. A profile stores a weight for all 30 questions, but unsupported questions are ignored during matching.

The seed script builds this list from an explicit per-thinker allowlist. A stored value of `3` means the project does not have a clear enough position to score, so that item is left out. It must not create an artificial match with a user who chose the middle answer. There is no requirement to invent two positions in every topic; profiles with fewer than two supported answers stay in the library but are not ranked. The broad **Islamic Philosophy** entry stays library-only because it represents many schools rather than one thinker.

Several questions now distinguish different ideas instead of repeating broad claims: Q3 asks about craving and attachment as sources of suffering; Q6 asks whether understanding emotions' causes can make us less ruled by them; Q12 asks whether morality is possible without belief in a creator god; Q15 asks whether art is shaped by social and material conditions (currently mapped to Marx); Q18 asks whether a person can flourish without wealth or material comfort; Q22 compares outcomes with rules; and Q25 asks whether practiced habits matter more than intentions alone. Each question is scored only for profiles with a reviewed connection. For Q22, the current comparison is between John Stuart Mill and Immanuel Kant; other thinkers are not given a made-up position for it.

The profile audit corrected several mismatches: Marx's position on universal moral principles now points away from that claim; Ayn Rand's positions on individual choice and objective moral principles now point toward them; and Śaṅkara is not scored on whether emotions can be trusted as guides to what matters or whether death ends existence. The quiz wording changed for the emotion question, so the old Śaṅkara mapping is discarded. These remain interpretive summaries of complex work; the project does not fill gaps just to make every profile look complete.

These supported-question links and 1–5 profile weights are curated interpretations. They are not direct survey responses from historical philosophers, and reasonable scholars may disagree about some interpretations. The app is designed to be clear about that limit.

## How the total item mean works

Questions are grouped into three topics:

- **Worldview** — questions about meaning, knowledge, reality, nature, and existence.
- **Ethics** — questions about right and wrong, character, emotion, happiness, and how to live.
- **Public life** — questions about freedom, institutions, equality, society, and acting with others.

For each thinker, the backend sums the absolute differences on supported questions, divides by the largest possible difference (four points) times the number of supported questions, and subtracts that from 1. This makes the result one transparent average over the items actually compared. The result also reports the number of answers used and the number of areas represented; those counts show how broad the evidence is behind the percentage.

### A small example

Suppose four supported answers differ from a thinker's profile by 0, 1, 2, and 3 points:

```text
Total difference = 0 + 1 + 2 + 3 = 6
Final similarity = 1 - 6 / (4 × 4) = 62.5% ≈ 63%
```

This thinker would show **63% similarity**. The result also includes how many answers were compared and how many areas were represented, so a reader can see the amount of coverage behind the score.

## How to read the result

- A higher percentage means the user's answers are closer to the profile values on the questions counted for that thinker.
- It does **not** mean that the user is that philosopher, agrees with every part of their philosophy, or has an 80% probability of agreeing with them.
- The “based on” count may differ between thinkers because their work speaks clearly to different questions.
- The website shows the three highest-scoring profiles as conversation starters. It does not claim that the first result is the one correct answer.
- Some broad traditions may stay visible in the library without receiving a score if they cannot fairly be represented as one shared profile.

## Where the logic lives

- `backend/server.js` — validates submissions, loads data, filters compatible profiles, calculates scores, sorts them, and saves results.
- `backend/seedQuestions.js` — defines the 30 assessment statements and assigns each to a topic.
- `backend/seedPhilosophers.js` — defines thinker profiles, profile values, coverage checks, short descriptions, and suggested reading.
- `backend/models/Question.js`, `backend/models/Philosopher.js`, and `backend/models/Result.js` — describe the MongoDB records.

The scoring is deterministic: the same questions, profile data, and answers produce the same score. It does not use a trained AI model or generate a new opinion at submission time.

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
- `POST /submit` — accepts `{ "answers": [1, 2, ...] }`, with one value per current assessment question, each an integer from 1 to 5.

Set `PORT` to change the API port and `FRONTEND_ORIGIN` to restrict browser requests to a specific website origin.

## See the score calculations while developing

To inspect one submission's calculations in the **backend terminal**, add this to `backend/.env`:

```env
SCORE_DEBUG=true
```

Restart the backend, submit the assessment from the website, and watch the terminal running `npm run dev`. For each attempt, the log shows the submitted answer numbers, question topics, profiles skipped and why, each supported question's answer/profile comparison and similarity, topic averages, final ranking, and the top three.

These logs include users' answers, which can reveal personal beliefs. Keep this switch off when collecting real responses. Debug logs are also disabled whenever `NODE_ENV=production`, even if `SCORE_DEBUG=true` is present.
