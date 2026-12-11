# Face check-in accuracy test

**Purpose:** decide whether face check-in is reliable enough to use on real crews, before relying on it. Nothing in the automated tests proves this: they use a fake face engine.

**Status:** not yet run. See [STATUS.md](STATUS.md), item 1.

## Before you start

- Fix or replace `scripts/face-sanity.mjs` (see STATUS.md) so the real engine loads.
- Use the **face lab** in the contractor app (Profile, then "Test face check-in", route `/c/face-lab`). It shows similarity scores, timing, liveness results and the device and backend in use.
- Get **informed consent in the worker's own language** from every participant. Tell them what is captured, that nothing is kept beyond the test, and that they can say no. Do not test on anyone who hasn't agreed.
- Test on the phones workers really use: at least one low-end Android (about ₹10,000) and one mid-range Android. Add an iPhone if any crew leads use one.

## Who and how many

- At least **3 crews of 8 to 12 workers** (about 30 people), mixed ages and skin tones, with and without beards.
- Each person enrols once, then is tested in every condition below.

## Conditions

| Condition | Notes |
|---|---|
| Indoors, good light | Baseline |
| Outdoors, direct sun | Harsh shadows, squinting |
| Early morning or evening, low light | Typical site start and end |
| Wearing a helmet | Chin strap on, brim shadow |
| Dusty face / after work | Cement dust, sweat |
| Phone held by someone else (kiosk mode) | The lead holds the phone for the worker |

## What to record, per attempt

Person ID (not name), phone model, condition, genuine or impostor attempt, similarity score, liveness passed or not, time from camera start to result, and whether the user needed a retry.

- **Genuine attempts:** each person scans as themselves, 3 times per condition.
- **Impostor attempts:** each person is scanned as a *different* member of the **same crew** (the realistic case, since matching is 1:N within a crew), at least 5 per crew per condition.
- **Spoof attempts:** hold up a printed photo and a photo on another phone. Liveness should reject these.

## Pass criteria (starting proposal, adjust with your lawyer and ops team)

- At least **95% of genuine attempts succeed within 2 tries**, in every condition except "dust" and "low light", which need at least 90%.
- At most **1% of impostor attempts** are accepted (false accepts).
- **Median time to result of 5 seconds or less** on the low-end Android.
- **No printed-photo or screen-photo spoof** passes liveness.
- No clear difference in failure rates between skin tones. If there is one, do not ship face check-in as is.

## Using the results

1. Plot genuine and impostor scores and pick `FACE_MATCH_THRESHOLD` where false accepts meet the target.
2. If a condition fails (for example helmets), decide whether to change the prompts, add a "remove helmet for one second" step, or use supervisor confirmation for that case.
3. If the results are poor overall, keep face scan optional and lean on the other layers: GPS geofence, random spot checks, and the supervisor's daily confirmation.
4. Write down the results, phones and conditions in an issue or pull request so others can see them.

A face mismatch must never reduce a worker's pay on its own. It should go to supervisor review.
