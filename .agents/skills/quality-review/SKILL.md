---
name: quality-review
description: Audit ProofPocket AI for broken interactions, bugs, AI slop, security gaps, and visual inconsistencies.
---
# Quality Review
Before declaring a feature complete:
1. Inspect changed files and surrounding architecture.
2. Check for placeholders, fabricated data, duplicated or overly complex code.
3. Verify buttons, forms, search, filters, and navigation.
4. Test loading, empty, success, and failure states.
5. Check browser console and server logs.
6. Verify API behaviour and database persistence where credentials exist.
7. Check responsive layout and accessibility.
8. Check secrets, authorization, and document access.
9. Fix discovered defects and retest.
Only report tests that were actually executed.
