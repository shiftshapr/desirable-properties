# The edition workflow: from open proposals to a published book

How the steering page (`/steering`) takes an edition of *The Layered Web* from its last open proposals to a
published book. Captured from Version 1.1 on 30 December 2026, so Version 1.2 and later can use the same flow.

The rules live in Gov Hub (`services/book_review.py`, `services/dp_v11_steering.py`), the page in
`challenge-site/src/components/steering/` (`BookReviewPanel.tsx`, `V11SteeringTodo.tsx`), and the PDF job in
`scripts/edition_pdfs.py`. See also [EDITIONS.md](EDITIONS.md).

## The stages

| # | Stage | Who acts | Where | It is finished when |
| --- | --- | --- | --- | --- |
| 1 | Decide the proposals | Co-editors and steering members | Steering page list | Nothing is open for the edition |
| 2 | Publish the credits | A steering member | Acknowledgements page on Gov Hub | The new Contributors and Editors lists are in the text |
| 3 | Make the review PDF | A steering member | "Make the review PDF" | The PDF passed its checks and is on the page |
| 4 | Read, comment, approve | Anyone signed in comments; steering members approve | Review box | The deadline has passed and two steering members have approved |
| 5 | Answer the comments | A steering member | Under each comment | Every comment is answered: changed, no change, or later, with a note |
| 6 | Finish the edition page | Whoever edits the book repo | `desirableproperties-book/content/local/edition-next.md` | No `[release date]` or `[number to come]` is left |
| 7 | Make the final PDF and check it | A steering member | "Make a new PDF from the current text" | The newest PDF matches the current text |
| 8 | Publish the edition | A steering member | "Publish Version X" | The page says it is published |
| 9 | Make the print and e-reader files | By hand, from the released edition | `scripts/v1-book-pdf/README.md` | Interior, cover and EPUB are made and checked |
| 10 | Put it on sale | The owner | The bookseller's site | The listing is live |

Stage 7 is needed even when no comment changed the text, because stage 6 always changes the edition page.

## What the page shows at each stage

**1. Deciding.** The list of open items, with filters. The review box explains that the PDF comes once nothing is
open. The PDF button is there for steering members but switched off, with "N proposals are still open below."

**2. Credits.** The steering page has no step for this. It must happen before stage 3, or readers see old names.

**3. Making the PDF.** After the button is pressed: "The PDF has been asked for. It is made within about 20 minutes
and appears here by itself." Then: "The PDF is being made and checked now." If it fails: "The last PDF could not be
made", with the reason for steering members. The job runs every 15 minutes; making Version 1.1's took under 2 minutes.

**4. Review.** Page count and size, the deadline, and "Download the review PDF" (or "Sign in to download and comment").
Below that: "Steering approval: N of 2 needed", with a note field and a way to take an approval back; the comments,
each with an optional part of the book and page number; and "Edits made since the first review PDF".

**5. Answering.** Steering members answer under each comment. An answered comment can no longer be removed by its
author. New comments are refused after the deadline.

**6 and 7. Finishing the text.** "Make a new PDF from the current text" stays available to steering members.

**8. Publishing.** Until everything is settled, steering members see "Before it can be published:" and what is left:

- proposals still open
- comments still open, or without an answer
- steering approvals still needed
- a new PDF being made
- a blank left on the edition page
- text that changed after the newest PDF

Then a tick box and the button appear. Publishing cannot be undone. It publishes every changed part, records the
steering decision (approvals, comment counts and the list of edits), releases the edition and opens the next one.
The website and final PDFs follow, usually within an hour. If it stops part way, pressing the button again continues.

**9 and 10. Print and sale.** Not on the page. The paperback cover comes last, because its spine depends on the
final page count.

## Version 1.1 as it happened

Pacific time, 30 December 2026.

| Stage | What happened |
| --- | --- |
| 1 | Last votes 11:57 AM. 615 changes accepted. |
| 2 | Credits published 3:57 PM: 84 contributors, 25 editors. |
| 3 | Asked for 4:07 PM, ready 4:16 PM: 898 pages, 18 MB, all checks passed. |
| 4 | Open now. Comments close 31 December, 11:00 AM. |
| 5 to 10 | Still to come. |

## What must change before Version 1.2 can use this

1. **The comment deadline is written into the code for 1.1 only** (`COMMENTS_CLOSE` in `services/book_review.py`).
   An edition with no deadline there never closes its comments, so it could never be published. A steering member
   should set the deadline when asking for the review PDF.
2. **The open-items list is built for Version 1.1** (`dp_v11_steering`, `V11SteeringTodo`). It needs to follow
   whichever edition is in progress.
3. **Approvals carry over to a newer PDF.** An approval of the first PDF still counts after the text changes; the page
   only marks it as given on an earlier PDF. Decide whether stage 7 should ask for approval again.
4. **Stages 2, 6, 9 and 10 are not on the page,** so nothing reminds anyone to do them.
5. **Nobody is told when a stage opens.** No email goes out when the review PDF is ready.
6. **The stages are not shown as a sequence.** The page should show all of them, open each when the one before it is
   finished, say who acts next, and keep who finished each one and when.
