---
paths:
  - "src/**"
  - "docs/settings.md"
  - "test/built-in-notes.test.ts"
---

# Retry notes

- Every built-in text sent to a model, prompts, notes and checks alike, uses
  none of the words or phrases it tells the model to cut, such as "just",
  "actually" or a stock phrase. A model copies the words it is given. A
  sentence that asks the model for nothing is cut. Built-in text works for a
  model that thinks and one that does not, and for a small local model as well
  as a large one.
- The built-in retry notes carry a mark worked out from their text. Changing
  their text tells every user who took them that they have changed, so do it
  on purpose.
