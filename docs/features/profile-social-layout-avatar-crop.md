# Profile Social Layout & Avatar Crop

## Scope
- Refresh `/profile` into a social-profile-inspired identity header while preserving the existing profile form, account summary, security navigation, role/status semantics, and responsive layout.
- Render profile avatars as circles throughout the profile hero.
- Make the avatar itself the upload trigger; show a camera/change affordance on hover and keyboard focus.
- Add a client-side 1:1 circular crop workflow with drag-to-position and zoom before upload.

## Avatar pipeline
- Accept JPEG, PNG, WebP source files up to 2 MiB and validate decoded dimensions (64–4096 px).
- Crop in-browser to a 512 × 512 JPEG (quality 0.9); original source image is not uploaded.
- Keep the established canonical Storage object path `<auth.uid()>/avatar` to remain compatible with existing profile constraints and Storage RLS policies.
- Update only the signed-in user's `user_profiles.avatar_url` and use the public profile-avatars bucket for the profile image.
- Remove operation clears the profile pointer and removes the same canonical object.

## UX
- Circular avatar with a camera badge; clicking the image opens the file picker directly.
- Crop dialog uses a circular 1:1 viewport, drag positioning, zoom slider, cancel, and save.
- Localized copy added for Indonesian and English.
- Responsive social-style cover/header and identity block; no social feed or public profile exposure is introduced.

## Validation / follow-up
- CI must pass TypeScript, ESLint, and production build.
- Verify upload, crop positioning, overwrite, remove, and sidebar avatar refresh using an authenticated account.
- Verify mobile crop dialog and keyboard focus/accessible labels.
