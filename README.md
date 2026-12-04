# Socratic Spectrum Backend

This backend serves the assessment questions and philosopher profiles, compares a person's answers with those profiles, and saves the submitted result. This guide explains the matching process in plain language and then gives the exact calculation.

## How philosopher affinity works

### Reading your result

**Affinity** ranks thinkers by the direction and amount of supported agreement in your answers. **Weighted agreement** describes how closely your answers align on the statements we could compare. Two exact matches can give 100% agreement while still yielding a modest affinity score. The result also shows evidence confidence and how much affinity would vary if you removed one answer. The match cards show positive affinity above 50 and keep ties at the display cutoff.

The 30-question assessment and 32-entry directory are still available. This calibration covers 32 positions across 11 thinkers and records one ambiguous position. At least two supported directional comparisons are required to rank a thinker. A skip, an explicit neutral answer, or an ambiguous or missing profile position supplies no directional evidence. Questions without any calibrated position have zero scoring weight. The other directory entries are available for exploration.

### Where the positions come from

Each scored entry in the versioned calibration catalog has a source, edition, passage locator, rationale and relevance rating. **Close textual support** means the passage closely supports the quiz claim. **Inferred** means the position needs a documented interpretive step. For instance, the rating of 5 for Epictetus on attending to what we control is an editorial mapping from the *Enchiridion*. Aristotle’s position on flourishing without wealth or comfort is recorded as ambiguous because the statement leaves the minimum level of material support unclear. [Epictetus, *Enchiridion*, §§1 and 8](https://classics.mit.edu/Epictetus/epicench.html) · [Aristotle, *Nicomachean Ethics*, I.8](https://classics.mit.edu/Aristotle/nicomachaen.1.i.html)

Unlisted positions are explicitly treated as missing by the scorer. The database and directory still carry legacy illustrative values for compatibility. The ranking reads positions exclusively from the calibration catalog, so existing database profiles work without reseeding. The catalog records the exact wording for each calibrated statement.

### From answers to affinity

1. **Question weight.** Multiply global significance by the discrimination factor. Significance starts at 1 and reaches 1.15 for selected statements that directly express core themes such as moral universality, reason, liberty or institutions. The only discrimination adjustment is 1.10 on question 22, where sourced readings of Kant and Mill point in opposite directions on duties and consequences. This is an editorial distinction within the roster. Rescale the full calibrated set so each of the three domains has the same total weight and the average calibrated question weight is 1. Weights stay fixed when users skip questions. [Kant, *Groundwork*, §I](https://www.earlymoderntexts.com/assets/pdfs/kant1785.pdf) · [Mill, *On Liberty*, ch. I](https://www.earlymoderntexts.com/assets/pdfs/mill1859.pdf#page=9)
2. **Effective weight.** Multiply question weight by the position’s relevance and evidence confidence. Relevance is 1 for a central application of the cited doctrine or 0.75 for a partial application. Evidence confidence is 1 for close textual support or 0.60 for an inference. These values are editorial settings.
3. **Similarity.** Use the distance between answers on the quiz’s 1–5 scale. An exact match scores 1, a one-step difference scores 0.75, and a four-step difference scores 0.
4. **Shared denominator.** Affinity starts at 50. Add each weighted comparison as a positive or negative contribution around that midpoint. Divide by 4 plus the total question weight of all answered directional items with calibration anywhere in the catalog. A profile with only two supported answers and one with five use the same denominator. Missing positions add zero signal, so a narrow profile cannot boost its score by averaging only its strongest matches. An undocumented disagreement still cannot lower its score.

```text
similarity_i = 1 - abs(user_i - position_i) / 4
effective_i = question_weight_i × relevance_i × evidence_confidence_i
agreement   = 100 × sum(effective_i × similarity_i) / sum(effective_i)
affinity    = 50 + 100 × sum(effective_i × (similarity_i - 0.5))
                    / (4 + sum(question_weight_i over answered calibrated items))
```

In a simplified example with eight answered questions of weight 1, two exact matches of effective weight 1 give 100% agreement and 58.3% affinity. Four exact matches give the same agreement and 66.7% affinity. Four exact opposites give 0% agreement and 33.3% affinity. Ranking uses the unrounded score. The distance calculation treats the ordered answer steps as equally spaced.

### Confidence and validation

Evidence coverage is effective weight divided by all answered calibrated question weight. Confidence is **moderate** when at least three comparisons span two domains, effective weight is at least 2, coverage is at least 50%, fewer than 25% of the effective weight comes from differences of three or four steps, and removing any one calibrated answer keeps the score on the same side of 50. Other ranked results receive **low** confidence. The displayed sensitivity range includes the full score and each recalculation with one answer omitted. The range describes score sensitivity and may include variants with too few comparisons to rank.

The tests verify source metadata and question alignment, the weighting formula, score bounds, exact ties, sparse and missing positions, contradictions, neutral and skipped answers, extreme and mixed inputs, sensitivity, and browser/API parity. Self-profile tests verify that the scorer recovers exact agreement from its own encoded positions. The API route tests use stubbed storage.

The weights and confidence thresholds have no empirical calibration against participant responses or independent expert ratings. Affinity is a reading aid. Confidence describes the amount, breadth and consistency of the available evidence. The sensitivity range is a one-answer stress test. Profiles with better-documented positions can have more influence, and questions that express nearby ideas may still count correlated evidence more than once. Results can change when passages, interpretations, or weights change.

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
- `POST /submit` — accepts `{ "answers": [1, 2, ...] }`, with one value per current assessment question, each an integer from 1 to 5 or `null` for skipped. The website also sends `statements` in display order. Success returns `{ "calibrationVersion": "phase1-v1", "scores": [...] }`. When evidence is insufficient, `scores` is empty and the response still includes the version. Update clients that expect a bare scores array to read `scores` from the response object. The calibration catalog supplies the scoring roster. MongoDB philosopher records supply the directory.

Set `PORT` to change the API port and `FRONTEND_ORIGIN` to restrict browser requests to a specific website origin.

## See the score calculations while developing

To inspect one submission's calculations in the **backend terminal**, add this to `backend/.env`:

```env
SCORE_DEBUG=true
```

Restart the backend, submit the assessment from the website, and watch the terminal running `npm run dev`. For each attempt, the log shows the submitted answers and each ranked thinker's affinity, weighted agreement, coverage, sensitivity, topic averages, and sourced answer comparisons.

These logs include users' answers, which can reveal personal beliefs. Keep this switch off when collecting real responses. Debug logs are also disabled whenever `NODE_ENV=production`, even if `SCORE_DEBUG=true` is present.
