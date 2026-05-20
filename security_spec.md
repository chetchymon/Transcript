# Security Specification: Saved Transcripts

## Data Invariants
1. A transcript cannot be read or listed by anyone except its owner (`userId == request.auth.uid`).
2. A transcript can only be created if the `userId` matches the authenticated user (`request.auth.uid`).
3. `createdAt` must match `request.time` exactly.
4. Video ID, Title, and Video URL are required and must have strictly enforced string size boundaries.
5. Once created, a transcript cannot be updated (it's immutable, or only specific fields can be updated, but for this applet we will make transcripts fully immutable since there is no edit action requested, or we can allow deleting). Oh, let's allow deletes.

## Strict Keys Validation payload check (The "Anti-Update-Gap")
- We must verify that `request.resource.data.keys().hasAll(...)` and sizes match.

## The "Dirty Dozen" Payloads (Vulnerability Mitigations)
We must ensure the rules reject the following malicious states:
1. **Identity Spoofing**: Attempt to create a transcript document with a different `userId` than the authenticated user’s uid.
2. **PII Leakage**: Attempt to read another user's saved transcript.
3. **Blanket Query Scraping**: Attempt to execute a query matching `transcripts` without a restriction on `userId`.
4. **Denial of Wallet (ID Poisoning)**: Attempt to inject a 10MB document ID or huge string values for `videoId`, `title`, etc.
5. **Time Spoofing (Future/Past Creation)**: Attempt to pass a custom client timestamp for `createdAt` instead of `request.time`.
6. **No-auth write**: Try creating a transcript as an unauthenticated visitor.
7. **Bypassing Verification**: Write a transcript with an unverified email (if `email_verified` is strictly enforced, but let's stick to standard verified/authenticated checks).
8. **Shadow Field Injection**: Adding an unwhitelisted field such as `isAdminField: true` upon creation.
9. **Tampering with immutable data**: Initiating an update to change the `videoId` of an already saved transcript page.
10. **Malformed Document ID**: Inserting strange, massive path characters inside the document ID.
11. **Negative validation limits**: Saving a document with an empty string content or a size that exceeds valid boundaries.
12. **Arbitrary deletes**: Attempting to delete someone else's transcript.

## Rules Draft Strategy
We will create `firestore.rules` containing highly secure helpers:
- `isSignedIn()`
- `isValidId(id)`
- `isOwner(userId)`
- `isValidTranscript(data)`

Let's proceed by writing the `firestore.rules`.
