# Security Specification & Hardened Rules Audit

## 1. Data Invariants
1. `school_settings`: Only verified admins (`moovicreature@gmail.com` or registered `/admins/{uid}`) can modify school timings and settings; public visitors may read.
2. `staff_public`: Contains only public display fields (name, designation, subject, qualification, teacherType, photoDataUrl) without personal PII (no personal phone, home address, or Aadhar). Only verified admins or verified creators (`createdBy == request.auth.uid`) can create, and only admins can update/delete.
3. `admissions`: Contains student PII (`phone`, `address`, `aadharLast4`). Reading (`get` and `list`) is strictly restricted to `isAdmin()` or the creating authenticated user (`resource.data.createdBy == request.auth.uid`). Non-admins cannot self-approve (`status` must remain `'Pending'` on non-admin create/update).
4. `marksheets`: Only `isAdmin()` can create, update, or delete marksheets. Public students may only read/list marksheets where `resource.data.isPublished == true`.
5. `exam_schedules`, `notices`, `holidays`, `syllabus`: Publicly readable for students and parents; only `isAdmin()` can create, update, or delete.
6. All document IDs are validated with `isValidId()` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars), all strings enforce `.size()`, all timestamps (`createdAt`, `updatedAt`) match `request.time`, and all creates/updates enforce `keys().hasAll(...)` / `keys().hasOnly(...)` / `affectedKeys().hasOnly(...)`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated Marksheet Forge**: Unauthenticated client attempts `create` on `/marksheets/fake1` -> `PERMISSION_DENIED`.
2. **Unpublished Marksheet Leak**: Unauthenticated student attempts `get` on `/marksheets/draft1` where `isPublished == false` -> `PERMISSION_DENIED`.
3. **Unauthenticated Admission PII Scrape**: Unauthenticated user attempts `list` on `/admissions` -> `PERMISSION_DENIED`.
4. **Cross-User Admission Read**: Authenticated non-admin user attempts `get` on another user's `/admissions/adm2` -> `PERMISSION_DENIED`.
5. **Self-Approved Admission**: Non-admin authenticated user submits `/admissions/adm3` with `status: "Approved"` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection on Notice**: Admin attempts to write extra `isOfficialFake: true` ghost field on `/notices/n1` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Client uses a 300-character or slash-containing document ID on `/notices/...` -> `PERMISSION_DENIED`.
8. **Timestamp Spoofing**: Client sets `createdAt` to a past timestamp instead of `request.time` -> `PERMISSION_DENIED`.
9. **Immutable Creator Tamper**: Client attempts to change `createdBy` during update on `/admissions/adm1` -> `PERMISSION_DENIED`.
10. **Unverified Email Admin Spoof**: User with unverified email token (`email_verified: false`) matching admin email attempts write -> `PERMISSION_DENIED`.
11. **Oversized String Resource Exhaustion**: Client sends > 350KB payload in `summary` or `title` -> `PERMISSION_DENIED`.
12. **Privilege Escalation**: Non-admin user attempts to create `/admins/{uid}` -> `PERMISSION_DENIED`.
